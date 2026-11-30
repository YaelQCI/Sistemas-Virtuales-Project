import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnforceSingleOpenPeriod1769610000000 implements MigrationInterface {
  name = 'EnforceSingleOpenPeriod1769610000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Antes podían quedar varios abiertos: se conserva el que contiene la fecha de hoy y, si ninguno la
    // contiene, el de inicio más reciente. Los demás se cierran y `down` no los reabre.
    await queryRunner.query(`
      UPDATE "periods" SET "status" = 'cerrado'
      WHERE "status" = 'abierto' AND "id" <> (
        SELECT "id" FROM "periods" WHERE "status" = 'abierto'
        ORDER BY (CURRENT_DATE BETWEEN "start_date" AND "end_date") DESC, "start_date" DESC, "created_at" DESC, "id"
        LIMIT 1
      )`);
    // La base de datos decide entre altas simultáneas: solo cabe una fila con estado 'abierto'.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_periods_single_open" ON "periods" ("status") WHERE "status" = 'abierto'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_periods_single_open"`);
  }
}
