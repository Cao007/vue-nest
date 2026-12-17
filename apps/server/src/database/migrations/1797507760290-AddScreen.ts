import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddScreen1797507760290 implements MigrationInterface {
  name = 'AddScreen1797507760290';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE \`sys_screen\` (\`id\` int UNSIGNED NOT NULL AUTO_INCREMENT, \`created_at\` datetime(6) NOT NULL COMMENT '创建时间' DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL COMMENT '更新时间' DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`name\` varchar(64) NOT NULL COMMENT '大屏名称', \`config\` longtext NOT NULL COMMENT '大屏配置（JSON：画布尺寸、背景与组件列表）', \`share_token\` varchar(64) NULL COMMENT '公开分享令牌，关闭分享时置空', \`share_enabled\` tinyint NOT NULL COMMENT '是否开启公开分享：1 开启 0 关闭' DEFAULT '0', \`share_expire_at\` datetime NULL COMMENT '分享链接过期时间，为空表示永久有效', \`remark\` varchar(255) NOT NULL COMMENT '备注' DEFAULT '', UNIQUE INDEX \`IDX_de55d8ce279b3eb29a120cccd4\` (\`share_token\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX \`IDX_de55d8ce279b3eb29a120cccd4\` ON \`sys_screen\``);
    await queryRunner.query(`DROP TABLE \`sys_screen\``);
  }
}
