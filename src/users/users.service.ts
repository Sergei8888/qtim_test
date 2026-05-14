import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(email: string, username: string, password: string): Promise<User> {
    const existing = await this.userRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }
    const user = this.userRepository.create({ email, username, password });
    try {
      return await this.userRepository.save(user);
    } catch (err) {
      // Handles the race condition where two concurrent requests pass the findOne check
      if (err instanceof QueryFailedError && (err as any).code === '23505') {
        throw new ConflictException('User with this email already exists');
      }
      throw err;
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    // Explicitly select password for authentication — normally excluded via select: false
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  async findById(id: number): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }
}
