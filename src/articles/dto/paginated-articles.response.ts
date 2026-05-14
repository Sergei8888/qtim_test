import { ApiProperty } from '@nestjs/swagger';
import { Article } from '../entities/article.entity';

class PaginationMeta {
  @ApiProperty({ example: 100, description: 'Total number of articles' })
  total: number;

  @ApiProperty({ example: 1, description: 'Current page' })
  page: number;

  @ApiProperty({ example: 10, description: 'Items per page' })
  limit: number;

  @ApiProperty({ example: 10, description: 'Total number of pages' })
  totalPages: number;
}

export class PaginatedArticlesResponse {
  @ApiProperty({ type: [Article] })
  data: Article[];

  @ApiProperty({ type: PaginationMeta })
  meta: PaginationMeta;
}
