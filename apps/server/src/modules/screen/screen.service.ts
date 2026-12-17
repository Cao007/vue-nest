/**
 * 数据大屏服务：
 * - 管理端：大屏 CRUD、公开分享令牌的开启/关闭/重置与过期时间维护；
 * - 公开端：按分享令牌返回只读大屏配置，校验启用状态与有效期，失效统一返回「不存在或已失效」避免枚举。
 */
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { escapeLikeKeyword } from '@/common/utils/like.util';
import { createDefaultScreenConfig, type ScreenConfig } from '@admin/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { CreateScreenDto, QueryScreenDto, UpdateScreenDto, UpdateScreenShareDto } from './dto/screen.dto';
import { SysScreen } from './entities/screen.entity';

/** 大屏配置最大序列化长度（约 1MB），避免异常大配置拖垮数据库与公开接口 */
const MAX_CONFIG_LENGTH = 1024 * 1024;

@Injectable()
export class ScreenService {
  constructor(@InjectRepository(SysScreen) private readonly screenRepository: Repository<SysScreen>) {}

  /** 分页查询大屏列表：不返回体积较大的 config，关键字匹配名称与备注 */
  async list(query: QueryScreenDto) {
    const builder = this.screenRepository
      .createQueryBuilder('screen')
      .select([
        'screen.id',
        'screen.name',
        'screen.remark',
        'screen.shareEnabled',
        'screen.shareToken',
        'screen.shareExpireAt',
        'screen.createdAt',
        'screen.updatedAt'
      ])
      .orderBy('screen.updatedAt', 'DESC')
      .addOrderBy('screen.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(screen.name LIKE :keyword OR screen.remark LIKE :keyword)', {
        keyword: `%${escapeLikeKeyword(query.keyword)}%`
      });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(
      list.map((item) => this.toListItem(item)),
      total,
      query
    );
  }

  /** 大屏详情：返回解析后的画布配置，供编辑器加载 */
  async detail(id: number) {
    const screen = await this.findEntity(id);
    return this.toDetail(screen);
  }

  /** 新增大屏：config 缺省时写入默认画布，分享默认关闭 */
  async create(dto: CreateScreenDto) {
    const saved = await this.screenRepository.save(
      this.screenRepository.create({
        name: dto.name,
        remark: dto.remark ?? '',
        config: this.stringifyConfig(dto.config),
        shareEnabled: 0,
        shareToken: null,
        shareExpireAt: null
      })
    );
    return this.toDetail(saved);
  }

  /** 修改大屏：仅覆盖传入的字段，config 传入时做序列化与体积校验 */
  async update(id: number, dto: UpdateScreenDto) {
    const screen = await this.findEntity(id);
    if (dto.name !== undefined) screen.name = dto.name;
    if (dto.remark !== undefined) screen.remark = dto.remark;
    if (dto.config !== undefined) screen.config = this.stringifyConfig(dto.config);

    const saved = await this.screenRepository.save(screen);
    return this.toDetail(saved);
  }

  /** 删除大屏：物理删除，已分发的分享链接随之失效 */
  async remove(id: number) {
    const screen = await this.findEntity(id);
    await this.screenRepository.remove(screen);
    return { success: true };
  }

  /**
   * 更新公开分享设置：
   * - 关闭分享时清空令牌与过期时间，旧链接立即失效；
   * - 开启分享时若无令牌或要求重置则生成新令牌，过期时间必须晚于当前时间。
   */
  async updateShare(id: number, dto: UpdateScreenShareDto) {
    const screen = await this.findEntity(id);

    if (!dto.enabled) {
      screen.shareEnabled = 0;
      screen.shareToken = null;
      screen.shareExpireAt = null;
    } else {
      if (dto.regenerate || !screen.shareToken) {
        screen.shareToken = this.generateShareToken();
      }
      const expireAt = dto.expireAt ? new Date(dto.expireAt) : null;
      if (expireAt && expireAt.getTime() <= Date.now()) {
        throw BusinessException.badRequest('过期时间必须晚于当前时间');
      }
      screen.shareEnabled = 1;
      screen.shareExpireAt = expireAt;
    }

    const saved = await this.screenRepository.save(screen);
    return {
      id: saved.id,
      shareEnabled: saved.shareEnabled,
      shareToken: saved.shareToken,
      shareExpireAt: saved.shareExpireAt
    };
  }

  /** 公开访问：按令牌查询，关闭分享、令牌不存在或已过期统一按 404 处理 */
  async findPublic(token: string) {
    if (!token) throw BusinessException.notFound('分享链接不存在或已失效');

    const screen = await this.screenRepository.findOne({ where: { shareToken: token } });
    if (!screen || screen.shareEnabled !== 1) {
      throw BusinessException.notFound('分享链接不存在或已失效');
    }
    if (screen.shareExpireAt && screen.shareExpireAt.getTime() <= Date.now()) {
      throw BusinessException.notFound('分享链接已过期');
    }

    return {
      name: screen.name,
      config: this.parseConfig(screen.config),
      updatedAt: screen.updatedAt
    };
  }

  private async findEntity(id: number): Promise<SysScreen> {
    const screen = await this.screenRepository.findOne({ where: { id } });
    if (!screen) throw BusinessException.notFound('大屏不存在');
    return screen;
  }

  /** 列表项：去掉 config，保留分享状态供列表展示与复制链接 */
  private toListItem(screen: SysScreen) {
    return {
      id: screen.id,
      name: screen.name,
      remark: screen.remark,
      shareEnabled: screen.shareEnabled,
      shareToken: screen.shareToken,
      shareExpireAt: screen.shareExpireAt,
      createdAt: screen.createdAt,
      updatedAt: screen.updatedAt
    };
  }

  /** 详情项：补充解析后的 config 对象，缺失字段由默认配置补齐 */
  private toDetail(screen: SysScreen) {
    return {
      ...this.toListItem(screen),
      config: this.parseConfig(screen.config)
    };
  }

  /** 生成 URL 安全的随机分享令牌（192 位熵），不暴露自增 ID 或可猜测规律 */
  private generateShareToken(): string {
    return randomBytes(24).toString('base64url');
  }

  /** 把配置对象规范化并序列化为 JSON 字符串，超出体积上限时拒绝保存 */
  private stringifyConfig(input?: Record<string, unknown>): string {
    const defaults = createDefaultScreenConfig();
    const raw = input ?? {};
    const config: ScreenConfig = {
      ...defaults,
      ...(raw as Partial<ScreenConfig>),
      widgets: Array.isArray((raw as Partial<ScreenConfig>).widgets)
        ? ((raw as Partial<ScreenConfig>).widgets as ScreenConfig['widgets'])
        : []
    };
    const serialized = JSON.stringify(config);
    if (serialized.length > MAX_CONFIG_LENGTH) {
      throw BusinessException.badRequest('大屏配置过大，请精简组件或配置内容');
    }
    return serialized;
  }

  /** 解析数据库中的配置 JSON，损坏或非法内容回退到默认空画布，保证读取链路不崩 */
  private parseConfig(raw: string): ScreenConfig {
    const defaults = createDefaultScreenConfig();
    try {
      const parsed = JSON.parse(raw) as Partial<ScreenConfig> | null;
      if (!parsed || typeof parsed !== 'object') return defaults;
      return {
        ...defaults,
        ...parsed,
        widgets: Array.isArray(parsed.widgets) ? parsed.widgets : []
      };
    } catch {
      return defaults;
    }
  }
}
