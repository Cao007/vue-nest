/** 实体：数据大屏表 sys_screen，config 以 JSON 字符串保存画布与组件；分享令牌全局唯一且关闭分享时置空。 */
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** 数据大屏定义：低代码编辑器的画布配置与公开分享状态 */
@Entity('sys_screen')
export class SysScreen extends BaseEntity {
  @Column({ length: 64, comment: '大屏名称' })
  name: string;

  @Column({ type: 'longtext', comment: '大屏配置（JSON：画布尺寸、背景与组件列表）' })
  config: string;

  @Index({ unique: true })
  @Column({
    name: 'share_token',
    type: 'varchar',
    length: 64,
    nullable: true,
    default: null,
    comment: '公开分享令牌，关闭分享时置空'
  })
  shareToken: string | null;

  @Column({ name: 'share_enabled', type: 'tinyint', default: 0, comment: '是否开启公开分享：1 开启 0 关闭' })
  shareEnabled: number;

  @Column({
    name: 'share_expire_at',
    type: 'datetime',
    nullable: true,
    default: null,
    comment: '分享链接过期时间，为空表示永久有效'
  })
  shareExpireAt: Date | null;

  @Column({ length: 255, default: '', comment: '备注' })
  remark: string;
}
