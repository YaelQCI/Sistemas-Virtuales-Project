import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudentProfile } from './student-profile.entity';
import { UpsertStudentProfileDto } from './dto/upsert-student-profile.dto';

@Injectable()
export class StudentProfilesService {
  constructor(
    @InjectRepository(StudentProfile) private readonly profiles: Repository<StudentProfile>,
  ) {}

  findByUserId(userId: string): Promise<StudentProfile | null> {
    return this.profiles.findOneBy({ userId });
  }

  /** Crea el perfil del alumno o reemplaza sus datos si ya existe. */
  async upsert(userId: string, input: UpsertStudentProfileDto): Promise<StudentProfile> {
    await this.profiles.upsert({ ...input, userId }, ['userId']);
    return (await this.findByUserId(userId)) as StudentProfile;
  }
}
