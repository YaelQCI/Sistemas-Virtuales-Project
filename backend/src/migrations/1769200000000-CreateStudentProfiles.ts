import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateStudentProfiles1769200000000 implements MigrationInterface {
  name = 'CreateStudentProfiles1769200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "student_profiles" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "matricula" character varying(20) NOT NULL,
        "carrera" character varying(150) NOT NULL,
        "semestre" integer NOT NULL,
        CONSTRAINT "PK_student_profiles_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_student_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_student_profiles_user_id" ON "student_profiles" ("user_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_student_profiles_user_id"`);
    await queryRunner.query(`DROP TABLE "student_profiles"`);
  }
}
