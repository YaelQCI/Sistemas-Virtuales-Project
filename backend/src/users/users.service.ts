import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { hashPassword } from '../auth/password';
import { User } from './user.entity';
import { UserRole } from './user-role.enum';
import { isUniqueViolation } from '../database/unique-violation';

export const CORREO_YA_REGISTRADO = 'Ya existe una cuenta con ese correo';
export const CUENTA_NO_EXISTE = 'La cuenta no existe';

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  active?: boolean;
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async create(input: CreateUserInput): Promise<User> {
    const email = input.email.trim().toLowerCase();
    if (await this.findByEmail(email)) {
      throw new ConflictException(CORREO_YA_REGISTRADO);
    }

    const user = this.users.create({
      email,
      passwordHash: await hashPassword(input.password),
      name: input.name,
      role: input.role,
      active: input.active ?? true,
    });
    try {
      return await this.users.save(user);
    } catch (error) {
      // Dos altas simultáneas con el mismo correo: la restricción única decide.
      if (isUniqueViolation(error)) {
        throw new ConflictException(CORREO_YA_REGISTRADO);
      }
      throw error;
    }
  }

  /** Desactiva la cuenta sin borrarla, para conservar su historial. */
  async deactivate(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException(CUENTA_NO_EXISTE);
    }
    if (user.active) {
      user.active = false;
      await this.users.save(user);
    }
    return user;
  }

  findAll(): Promise<User[]> {
    return this.users.find({ order: { name: 'ASC', email: 'ASC' } });
  }

  /** Nombre de cada usuario indicado, por identificador. */
  async findNames(ids: string[]): Promise<Map<string, string>> {
    const users = await this.users.find({ select: { id: true, name: true }, where: { id: In(ids) } });
    return new Map(users.map((user) => [user.id, user.name]));
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email: email.trim().toLowerCase() });
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }
}
