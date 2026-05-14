import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Article } from './entities/article.entity';
import { CreateArticleDto } from './dto/create-article.dto';
import { UpdateArticleDto } from './dto/update-article.dto';
import { QueryArticlesDto } from './dto/query-articles.dto';
import { RedisService } from '../redis/redis.service';

export interface PaginatedArticles {
  data: Article[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

const CACHE_TTL = 300;
const CACHE_PREFIX = 'articles:';

@Injectable()
export class ArticlesService {
  constructor(
    @InjectRepository(Article)
    private readonly articleRepository: Repository<Article>,
    private readonly redisService: RedisService,
  ) {}

  async findAll(query: QueryArticlesDto): Promise<PaginatedArticles> {
    const { page = 1, limit = 10, authorId, publishedFrom, publishedTo } = query;

    const cacheKey = `${CACHE_PREFIX}list:${JSON.stringify(query)}`;
    const cached = await this.redisService.get<PaginatedArticles>(cacheKey);
    if (cached) return cached;

    const qb = this.articleRepository
      .createQueryBuilder('article')
      .leftJoinAndSelect('article.author', 'author')
      .orderBy('article.publishedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (authorId) {
      qb.andWhere('article.authorId = :authorId', { authorId });
    }
    if (publishedFrom) {
      qb.andWhere('article.publishedAt >= :publishedFrom', { publishedFrom });
    }
    if (publishedTo) {
      qb.andWhere('article.publishedAt <= :publishedTo', { publishedTo });
    }

    const [data, total] = await qb.getManyAndCount();
    const result: PaginatedArticles = {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };

    await this.redisService.set(cacheKey, result, CACHE_TTL);
    return result;
  }

  async findOne(id: number): Promise<Article> {
    const cacheKey = `${CACHE_PREFIX}id:${id}`;
    const cached = await this.redisService.get<Article>(cacheKey);
    if (cached) return cached;

    const article = await this.articleRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!article) {
      throw new NotFoundException(`Article #${id} not found`);
    }

    await this.redisService.set(cacheKey, article, CACHE_TTL);
    return article;
  }

  async create(dto: CreateArticleDto, authorId: number): Promise<Article> {
    const article = this.articleRepository.create({
      title: dto.title,
      description: dto.description,
      publishedAt: new Date(dto.publishedAt),
      authorId,
    });
    const saved = await this.articleRepository.save(article);
    await this.invalidateCache();
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateArticleDto, userId: number): Promise<Article> {
    const article = await this.findOne(id);

    if (article.authorId !== userId) {
      throw new ForbiddenException('You are not allowed to modify this article');
    }

    const updateData: Partial<Article> = {};
    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.publishedAt !== undefined) updateData.publishedAt = new Date(dto.publishedAt);

    const updated = this.articleRepository.merge(article, updateData);
    await this.articleRepository.save(updated);
    await this.invalidateCache();
    return this.findOne(id);
  }

  async remove(id: number, userId: number): Promise<void> {
    const article = await this.findOne(id);

    if (article.authorId !== userId) {
      throw new ForbiddenException('You are not allowed to delete this article');
    }

    await this.articleRepository.remove(article);
    await this.invalidateCache();
  }

  private async invalidateCache(): Promise<void> {
    await this.redisService.delByPattern(`${CACHE_PREFIX}*`);
  }
}
