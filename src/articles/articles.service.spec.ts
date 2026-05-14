import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ArticlesService } from './articles.service';
import { Article } from './entities/article.entity';
import { RedisService } from '../redis/redis.service';

const mockAuthor = {
  id: 1,
  email: 'author@example.com',
  username: 'author',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockArticle: Partial<Article> = {
  id: 1,
  title: 'Test Article',
  description: 'Test description for the article',
  publishedAt: new Date('2026-01-01T00:00:00.000Z'),
  authorId: 1,
  author: mockAuthor as any,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockQueryBuilder = {
  leftJoinAndSelect: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  take: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  getManyAndCount: jest.fn(),
};

const mockRepository = {
  createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  merge: jest.fn(),
  remove: jest.fn(),
};

const mockRedisService = {
  get: jest.fn(),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
  delByPattern: jest.fn().mockResolvedValue(undefined),
};

describe('ArticlesService', () => {
  let service: ArticlesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArticlesService,
        { provide: getRepositoryToken(Article), useValue: mockRepository },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<ArticlesService>(ArticlesService);
    jest.clearAllMocks();
    mockRedisService.get.mockResolvedValue(null);
    mockRedisService.set.mockResolvedValue(undefined);
    mockRedisService.delByPattern.mockResolvedValue(undefined);
    mockRepository.createQueryBuilder.mockReturnValue(mockQueryBuilder);
    mockQueryBuilder.getManyAndCount.mockResolvedValue([[mockArticle], 1]);
  });

  describe('findAll', () => {
    it('should return paginated articles from database', async () => {
      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result.data).toHaveLength(1);
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
      expect(mockRedisService.set).toHaveBeenCalled();
    });

    it('should return cached result without hitting the database', async () => {
      const cachedResult = {
        data: [mockArticle],
        meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
      };
      mockRedisService.get.mockResolvedValueOnce(cachedResult);

      const result = await service.findAll({ page: 1, limit: 10 });

      expect(result).toEqual(cachedResult);
      expect(mockRepository.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('should apply authorId filter to query', async () => {
      await service.findAll({ page: 1, limit: 10, authorId: 1 });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'article.authorId = :authorId',
        { authorId: 1 },
      );
    });

    it('should apply publishedFrom and publishedTo filters', async () => {
      await service.findAll({
        page: 1,
        limit: 10,
        publishedFrom: '2026-01-01',
        publishedTo: '2026-12-31',
      });

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'article.publishedAt >= :publishedFrom',
        { publishedFrom: '2026-01-01' },
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        'article.publishedAt <= :publishedTo',
        { publishedTo: '2026-12-31' },
      );
    });

    it('should calculate totalPages correctly', async () => {
      mockQueryBuilder.getManyAndCount.mockResolvedValue([
        new Array(5).fill(mockArticle),
        25,
      ]);

      const result = await service.findAll({ page: 2, limit: 5 });

      expect(result.meta.totalPages).toBe(5);
      expect(result.meta.page).toBe(2);
    });
  });

  describe('findOne', () => {
    it('should return an article from database', async () => {
      mockRepository.findOne.mockResolvedValue(mockArticle);

      const result = await service.findOne(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['author'],
      });
      expect(result).toEqual(mockArticle);
      expect(mockRedisService.set).toHaveBeenCalled();
    });

    it('should return cached article without database call', async () => {
      mockRedisService.get.mockResolvedValueOnce(mockArticle);

      const result = await service.findOne(1);

      expect(result).toEqual(mockArticle);
      expect(mockRepository.findOne).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existing article', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(
        new NotFoundException('Article #999 not found'),
      );
    });
  });

  describe('create', () => {
    const createDto = {
      title: 'New Article Title',
      description: 'New article description text',
      publishedAt: '2026-05-14T00:00:00.000Z',
    };

    it('should create article, invalidate cache and return it', async () => {
      const newArticle = { ...mockArticle, id: 2 };
      mockRepository.create.mockReturnValue(newArticle);
      mockRepository.save.mockResolvedValue(newArticle);
      mockRepository.findOne.mockResolvedValue(newArticle);

      const result = await service.create(createDto, 1);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: createDto.title,
          description: createDto.description,
          authorId: 1,
          publishedAt: new Date(createDto.publishedAt),
        }),
      );
      expect(mockRepository.save).toHaveBeenCalled();
      expect(mockRedisService.delByPattern).toHaveBeenCalledWith('articles:*');
      expect(result).toEqual(newArticle);
    });
  });

  describe('update', () => {
    it('should update article fields, invalidate cache and return updated', async () => {
      const updateDto = { title: 'Updated Title' };
      const updatedArticle = { ...mockArticle, title: 'Updated Title' };

      mockRepository.findOne
        .mockResolvedValueOnce(mockArticle)
        .mockResolvedValueOnce(updatedArticle);
      mockRepository.merge.mockReturnValue(updatedArticle);
      mockRepository.save.mockResolvedValue(updatedArticle);

      const result = await service.update(1, updateDto, mockArticle.authorId);

      expect(mockRepository.merge).toHaveBeenCalledWith(
        mockArticle,
        expect.objectContaining({ title: 'Updated Title' }),
      );
      expect(mockRepository.save).toHaveBeenCalled();
      expect(mockRedisService.delByPattern).toHaveBeenCalledWith('articles:*');
      expect(result.title).toBe('Updated Title');
    });

    it('should convert publishedAt string to Date', async () => {
      const updateDto = { publishedAt: '2026-06-01T00:00:00.000Z' };
      const updatedArticle = {
        ...mockArticle,
        publishedAt: new Date('2026-06-01T00:00:00.000Z'),
      };

      mockRepository.findOne
        .mockResolvedValueOnce(mockArticle)
        .mockResolvedValueOnce(updatedArticle);
      mockRepository.merge.mockReturnValue(updatedArticle);
      mockRepository.save.mockResolvedValue(updatedArticle);

      await service.update(1, updateDto, mockArticle.authorId);

      expect(mockRepository.merge).toHaveBeenCalledWith(
        mockArticle,
        expect.objectContaining({
          publishedAt: new Date('2026-06-01T00:00:00.000Z'),
        }),
      );
    });

    it('should throw ForbiddenException when user is not the author', async () => {
      mockRepository.findOne.mockResolvedValue(mockArticle);

      await expect(service.update(1, { title: 'Hack' }, 999)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException when article does not exist', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update(999, { title: 'New Title' }, 1),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete article and invalidate cache', async () => {
      mockRepository.findOne.mockResolvedValue(mockArticle);
      mockRepository.remove.mockResolvedValue(mockArticle);

      await service.remove(1, mockArticle.authorId);

      expect(mockRepository.remove).toHaveBeenCalledWith(mockArticle);
      expect(mockRedisService.delByPattern).toHaveBeenCalledWith('articles:*');
    });

    it('should throw ForbiddenException when user is not the author', async () => {
      mockRepository.findOne.mockResolvedValue(mockArticle);

      await expect(service.remove(1, 999)).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when article does not exist', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.remove(999, 1)).rejects.toThrow(NotFoundException);
    });
  });
});
