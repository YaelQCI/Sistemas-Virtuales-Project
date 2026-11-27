import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPdfPathToTutorias1769500000000 implements MigrationInterface {
  name = 'AddPdfPathToTutorias1769500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Referencia relativa al FILE_STORAGE_PATH; nunca la ruta absoluta del archivo.
    await queryRunner.query(`ALTER TABLE "tutorias" ADD "pdf_path" character varying(255)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tutorias" DROP COLUMN "pdf_path"`);
  }
}
