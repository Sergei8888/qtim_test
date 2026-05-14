import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { User } from '../../users/entities/user.entity';

@Entity('articles')
export class Article {
  @ApiProperty({ example: 1 })
  @PrimaryGeneratedColumn()
  id: number;

  @ApiProperty({ example: 'My First Article' })
  @Column({ length: 255 })
  title: string;

  @ApiProperty({ example: 'A detailed description of the article content.' })
  @Column({ type: 'text' })
  description: string;

  @ApiProperty({ example: '2026-05-14T12:00:00.000Z' })
  @Column({ name: 'published_at', type: 'timestamptz' })
  publishedAt: Date;

  @ApiProperty({ type: () => User })
  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'author_id' })
  author: User;

  @ApiProperty({ example: 1 })
  @Column({ name: 'author_id' })
  authorId: number;

  @ApiProperty()
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ApiProperty()
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
