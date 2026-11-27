import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTutorias1769400000000 implements MigrationInterface {
  name = 'CreateTutorias1769400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tutorias" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "period_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "teacher_id" uuid NOT NULL,
        "contact_number" smallint NOT NULL,
        "date" date NOT NULL,
        "topic" character varying(200) NOT NULL,
        "duration_minutes" integer NOT NULL,
        "summary" text NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tutorias_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tutorias_period" FOREIGN KEY ("period_id") REFERENCES "periods"("id"),
        CONSTRAINT "FK_tutorias_student" FOREIGN KEY ("student_id") REFERENCES "users"("id"),
        CONSTRAINT "FK_tutorias_teacher" FOREIGN KEY ("teacher_id") REFERENCES "users"("id"),
        CONSTRAINT "CHK_tutorias_contact_number" CHECK ("contact_number" IN (1, 2, 3)),
        CONSTRAINT "CHK_tutorias_duration" CHECK ("duration_minutes" > 0),
        CONSTRAINT "UQ_tutorias_student_period_contact" UNIQUE ("student_id", "period_id", "contact_number")
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "tutorias"`);
  }
}
