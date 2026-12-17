/** 系统参数服务：配置键全局唯一；读取带 Redis 缓存，所有写操作必须清理对应缓存。 */
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { escapeLikeKeyword } from '@/common/utils/like.util';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateConfigDto, QueryConfigDto, UpdateConfigDto } from './dto/config.dto';
import { SysConfig } from './entities/config.entity';

/**
 * 允许所有登录用户按键读取的公开参数（站点信息等）；
 * 其余参数可能包含第三方密钥，只能通过带 system:config:list 权限的分页接口读取。
 */
const PUBLIC_CONFIG_KEYS = new Set(['site.name', 'site.description', 'site.record_no']);

/** 系统参数：支持在线修改、按 key 读取（带缓存） */
@Injectable()
export class ConfigService {
  constructor(
    @InjectRepository(SysConfig) private readonly configRepository: Repository<SysConfig>,
    private readonly redisService: RedisService
  ) {}

  async list(query: QueryConfigDto) {
    const builder = this.configRepository
      .createQueryBuilder('config')
      .orderBy('config.id', 'ASC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(config.name LIKE :keyword OR config.config_key LIKE :keyword)', {
        keyword: `%${escapeLikeKeyword(query.keyword)}%`
      });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  /**
   * 按 key 读取公开参数值：命中缓存 5 分钟，未配置时返回空串且不缓存空值。
   * 非公开参数一律拒绝，避免任意登录用户按键读取第三方密钥等敏感配置。
   */
  async getValue(key: string): Promise<string> {
    if (!PUBLIC_CONFIG_KEYS.has(key)) {
      throw BusinessException.forbidden('该参数不允许直接读取，请使用参数管理接口');
    }

    // 缓存 key 带全局版本号：参数任意变更后版本递增，旧缓存自然失效，避免「读库回填」与更新并发产生脏值
    const version = await this.redisService.getNumber(CacheKey.configVersion);
    const cacheKey = CacheKey.configValue(key, version);
    const cached = await this.redisService.get(cacheKey);
    if (cached !== null) return cached;

    const config = await this.configRepository.findOne({ where: { configKey: key } });
    if (!config) return '';

    await this.redisService.set(cacheKey, config.configValue, 300);
    return config.configValue;
  }

  /** 新增参数：配置键全局唯一，重复时返回冲突错误 */
  async create(dto: CreateConfigDto) {
    const exists = await this.configRepository.exists({ where: { configKey: dto.configKey } });
    if (exists) throw BusinessException.conflict(`参数键 ${dto.configKey} 已存在`);
    const saved = await this.configRepository.save(this.configRepository.create(dto));
    await this.bumpVersion();
    return saved;
  }

  /** 修改参数：改键时校验新键唯一，保存后递增缓存版本使旧值失效 */
  async update(id: number, dto: UpdateConfigDto) {
    const config = await this.configRepository.findOne({ where: { id } });
    if (!config) throw BusinessException.notFound('参数不存在');

    if (dto.configKey && dto.configKey !== config.configKey) {
      const exists = await this.configRepository.exists({ where: { configKey: dto.configKey } });
      if (exists) throw BusinessException.conflict(`参数键 ${dto.configKey} 已存在`);
    }

    Object.assign(config, dto);
    const saved = await this.configRepository.save(config);
    await this.bumpVersion();
    return saved;
  }

  /** 删除参数：内置参数（builtin=1）不可删除，删除后递增缓存版本 */
  async remove(id: number) {
    const config = await this.configRepository.findOne({ where: { id } });
    if (!config) throw BusinessException.notFound('参数不存在');
    if (config.builtin === 1) throw BusinessException.business('内置参数不可删除');

    await this.configRepository.remove(config);
    await this.bumpVersion();
    return { success: true };
  }

  /** 递增全局参数版本号，使所有参数值缓存整体失效 */
  private async bumpVersion(): Promise<void> {
    await this.redisService.incr(CacheKey.configVersion);
  }
}
