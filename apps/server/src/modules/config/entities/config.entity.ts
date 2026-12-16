/** 实体：系统参数表 sys_config，config_key 唯一，builtin=1 的内置参数不可删除。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** 系统参数：站点名称、备案号等可在线调整的配置 */
@Entity('sys_config')
export class SysConfig extends BaseEntity {
  @Column({ length: 64, comment: '参数名称' })
  name: string;

  @Index({ unique: true })
  @Column({ name: 'config_key', length: 64, comment: '参数键' })
  configKey: string;

  @Column({ type: 'text', comment: '参数值' })
  configValue: string;

  @Column({ type: 'tinyint', default: 0, comment: '是否内置：1 内置（不可删除）' })
  builtin: number;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;
}
