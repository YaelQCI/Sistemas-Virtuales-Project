import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAssignments1769200000000 implements MigrationInterface {
  name = 'CreateAssignments1769200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "assignments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "period_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "teacher_id" uuid NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_assignments_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_assignments_period" FOREIGN KEY ("period_id") REFERENCES "periods"("id"),
        CONSTRAINT "FK_assignments_student" FOREIGN KEY ("student_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_assignments_teacher" FOREIGN KEY ("teacher_id") REFERENCES "users"("id"),
        CONSTRAINT "UQ_assignments_student_period" UNIQUE ("student_id", "period_id")
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "assignments"`);
  }
}
