/** 实体：字典项表 sys_dict_item，通过 typeId 关联字典类型（无外键，删除类型时由 DictService 级联清理）。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** 字典项：同一字典类型下键值唯一，避免下拉与回显出现歧义 */
@Index('uk_dict_item_type_value', ['typeId', 'value'], { unique: true })
@Entity('sys_dict_item')
export class SysDictItem extends BaseEntity {
  @Index()
  @Column({ name: 'type_id', type: 'int', unsigned: true, comment: '所属字典类型 ID' })
  typeId: number;

  @Column({ length: 64, comment: '展示文本' })
  label: string;

  @Column({ length: 64, comment: '存储值' })
  value: string;

  @Column({ type: 'int', default: 0, comment: '排序' })
  sort: number;

  @Column({ type: 'tinyint', default: 1, comment: '状态：1 启用 0 禁用' })
  status: number;

  @Column({
    name: 'tag_type',
    length: 16,
    default: '',
    comment: '标签颜色：success/warning/danger/info/primary'
  })
  tagType: string;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;
}
