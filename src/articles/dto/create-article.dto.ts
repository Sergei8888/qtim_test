import { IsDateString, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateArticleDto {
  @ApiProperty({ example: 'My First Article', minLength: 3, maxLength: 255 })
  @IsString()
  @MinLength(3, { message: 'Title must be at least 3 characters' })
  @MaxLength(255, { message: 'Title must be at most 255 characters' })
  title: string;

  @ApiProperty({ example: 'A detailed description of the article content.', minLength: 10 })
  @IsString()
  @MinLength(10, { message: 'Description must be at least 10 characters' })
  description: string;

  @ApiProperty({ example: '2026-05-14T12:00:00.000Z', description: 'ISO 8601 date string' })
  @IsDateString({}, { message: 'publishedAt must be a valid ISO date string' })
  publishedAt: string;
}
