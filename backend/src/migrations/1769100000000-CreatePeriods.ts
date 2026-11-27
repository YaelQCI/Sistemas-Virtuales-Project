import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePeriods1769100000000 implements MigrationInterface {
  name = 'CreatePeriods1769100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "public"."periods_status_enum" AS ENUM('abierto', 'cerrado')`);
    await queryRunner.query(`
      CREATE TABLE "periods" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(100) NOT NULL,
        "start_date" date NOT NULL,
        "end_date" date NOT NULL,
        "status" "public"."periods_status_enum" NOT NULL DEFAULT 'abierto',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_periods_id" PRIMARY KEY ("id")
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "periods"`);
    await queryRunner.query(`DROP TYPE "public"."periods_status_enum"`);
  }
}
