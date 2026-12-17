import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDictItemUniqueAndLogIndexes1797514982600 implements MigrationInterface {
  name = 'AddDictItemUniqueAndLogIndexes1797514982600';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX \`uk_dict_item_type_value\` ON \`sys_dict_item\` (\`type_id\`, \`value\`)`
    );
    await queryRunner.query(
      `CREATE INDEX \`idx_login_log_created_at\` ON \`sys_login_log\` (\`created_at\`)`
    );
    await queryRunner.query(
      `CREATE INDEX \`idx_operation_log_created_at\` ON \`sys_operation_log\` (\`created_at\`)`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX \`idx_operation_log_created_at\` ON \`sys_operation_log\``);
    await queryRunner.query(`DROP INDEX \`idx_login_log_created_at\` ON \`sys_login_log\``);
    await queryRunner.query(`DROP INDEX \`uk_dict_item_type_value\` ON \`sys_dict_item\``);
  }
}
