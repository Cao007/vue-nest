/** 实体：字典类型表 sys_dict_type，code 唯一且为前端取值标识。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

/** 字典类型，例如「用户状态」「公告类型」 */
@Entity('sys_dict_type')
export class SysDictType extends BaseEntity {
  @Column({ length: 64, comment: '字典名称' })
  name: string;

  @Column({ length: 64, unique: true, comment: '字典编码，前端按此取值' })
  code: string;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 禁用' })
  status: number;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;
}
