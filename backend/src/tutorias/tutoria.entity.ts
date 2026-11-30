import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('tutorias')
@Index('UQ_tutorias_student_period_contact', ['studentId', 'periodId', 'contactNumber'], { unique: true })
export class Tutoria {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'period_id', type: 'uuid' })
  periodId: string;

  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @Column({ name: 'teacher_id', type: 'uuid' })
  teacherId: string;

  @Column({ name: 'contact_number', type: 'smallint' })
  contactNumber: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 200 })
  topic: string;

  @Column({ name: 'duration_minutes', type: 'int' })
  durationMinutes: number;

  @Column({ type: 'text' })
  summary: string;

  /** Referencia relativa al FILE_STORAGE_PATH del PDF adjunto; null si no hay adjunto. */
  @Column({ name: 'pdf_path', type: 'varchar', length: 255, nullable: true })
  pdfPath: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
