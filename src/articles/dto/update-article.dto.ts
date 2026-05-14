import { IsDateString, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateArticleDto {
  @ApiPropertyOptional({ example: 'Updated Article Title', minLength: 3, maxLength: 255 })
  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Title must be at least 3 characters' })
  @MaxLength(255, { message: 'Title must be at most 255 characters' })
  title?: string;

  @ApiPropertyOptional({ example: 'Updated description of the article.', minLength: 10 })
  @IsOptional()
  @IsString()
  @MinLength(10, { message: 'Description must be at least 10 characters' })
  description?: string;

  @ApiPropertyOptional({ example: '2026-06-01T00:00:00.000Z', description: 'ISO 8601 date string' })
  @IsOptional()
  @IsDateString({}, { message: 'publishedAt must be a valid ISO date string' })
  publishedAt?: string;
}
