/** 系统参数服务：配置键全局唯一；读取带 Redis 缓存，所有写操作必须清理对应缓存。 */
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateConfigDto, QueryConfigDto, UpdateConfigDto } from './dto/config.dto';
import { SysConfig } from './entities/config.entity';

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
        keyword: `%${query.keyword}%`
      });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  /** 按 key 读取参数值：命中缓存 5 分钟，未配置时返回空串且不缓存空值 */
  async getValue(key: string): Promise<string> {
    const cacheKey = CacheKey.configValue(key);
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
    return this.configRepository.save(this.configRepository.create(dto));
  }

  /** 修改参数：改键时校验新键唯一并清理旧键缓存，保存后总是清理当前键缓存 */
  async update(id: number, dto: UpdateConfigDto) {
    const config = await this.configRepository.findOne({ where: { id } });
    if (!config) throw BusinessException.notFound('参数不存在');

    if (dto.configKey && dto.configKey !== config.configKey) {
      const exists = await this.configRepository.exists({ where: { configKey: dto.configKey } });
      if (exists) throw BusinessException.conflict(`参数键 ${dto.configKey} 已存在`);
      await this.redisService.del(CacheKey.configValue(config.configKey));
    }

    Object.assign(config, dto);
    const saved = await this.configRepository.save(config);
    await this.redisService.del(CacheKey.configValue(saved.configKey));
    return saved;
  }

  /** 删除参数：内置参数（builtin=1）不可删除，删除后清理缓存 */
  async remove(id: number) {
    const config = await this.configRepository.findOne({ where: { id } });
    if (!config) throw BusinessException.notFound('参数不存在');
    if (config.builtin === 1) throw BusinessException.business('内置参数不可删除');

    await this.configRepository.remove(config);
    await this.redisService.del(CacheKey.configValue(config.configKey));
    return { success: true };
  }
}
