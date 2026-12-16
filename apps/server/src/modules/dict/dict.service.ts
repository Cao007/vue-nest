/** 数据字典服务：字典类型/字典项维护及按编码读取（带版本号缓存失效）。 */
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  CreateDictItemDto,
  CreateDictTypeDto,
  QueryDictTypeDto,
  UpdateDictItemDto,
  UpdateDictTypeDto
} from './dto/dict.dto';
import { SysDictItem } from './entities/dict-item.entity';
import { SysDictType } from './entities/dict-type.entity';

export interface DictDataItem {
  label: string;
  value: string;
  tagType: string;
  sort: number;
}

/**
 * 数据字典：
 * - 管理端：类型与字典项 CRUD；
 * - 展示端：按 code 获取启用项，Redis 缓存 10 分钟，变更时通过版本号整体失效。
 */
@Injectable()
export class DictService {
  constructor(
    @InjectRepository(SysDictType) private readonly typeRepository: Repository<SysDictType>,
    @InjectRepository(SysDictItem) private readonly itemRepository: Repository<SysDictItem>,
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService
  ) {}

  async listTypes(query: QueryDictTypeDto) {
    const builder = this.typeRepository
      .createQueryBuilder('type')
      .orderBy('type.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(type.name LIKE :keyword OR type.code LIKE :keyword)', {
        keyword: `%${query.keyword}%`
      });
    }
    if (query.status !== undefined) {
      builder.andWhere('type.status = :status', { status: query.status });
    }

    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  async allTypes() {
    return this.typeRepository.find({ where: { status: 1 }, order: { id: 'ASC' } });
  }

  async createType(dto: CreateDictTypeDto) {
    const exists = await this.typeRepository.exists({ where: { code: dto.code } });
    if (exists) throw BusinessException.conflict(`字典编码 ${dto.code} 已存在`);
    return this.typeRepository.save(this.typeRepository.create(dto));
  }

  async updateType(id: number, dto: UpdateDictTypeDto) {
    const type = await this.typeRepository.findOne({ where: { id } });
    if (!type) throw BusinessException.notFound('字典类型不存在');

    // 改编码时需校验新编码唯一
    if (dto.code && dto.code !== type.code) {
      const exists = await this.typeRepository.exists({ where: { code: dto.code } });
      if (exists) throw BusinessException.conflict(`字典编码 ${dto.code} 已存在`);
    }

    Object.assign(type, dto);
    const saved = await this.typeRepository.save(type);
    await this.bumpVersion();
    return saved;
  }

  async removeType(id: number) {
    const type = await this.typeRepository.findOne({ where: { id } });
    if (!type) throw BusinessException.notFound('字典类型不存在');

    // 表间无外键，在同一事务中删除字典项和类型，避免留下孤儿数据
    await this.dataSource.transaction(async (manager) => {
      await manager.delete(SysDictItem, { typeId: id });
      await manager.remove(type);
    });
    await this.bumpVersion();
    return { success: true };
  }

  async listItems(typeId: number) {
    const type = await this.typeRepository.findOne({ where: { id: typeId } });
    if (!type) throw BusinessException.notFound('字典类型不存在');

    const items = await this.itemRepository.find({
      where: { typeId },
      order: { sort: 'ASC', id: 'ASC' }
    });
    return { type, items };
  }

  /** 前端按编码取字典数据（带缓存） */
  async dataByCode(code: string): Promise<DictDataItem[]> {
    // 缓存 key 带全局版本号：字典任意变更后版本递增，旧缓存自然失效
    const version = await this.redisService.getNumber(CacheKey.dictVersion);
    const cacheKey = CacheKey.dictData(code, version);
    const cached = await this.redisService.getJson<DictDataItem[]>(cacheKey);
    if (cached) return cached;

    const type = await this.typeRepository.findOne({ where: { code, status: 1 } });
    if (!type) return [];

    const items = await this.itemRepository.find({
      where: { typeId: type.id, status: 1 },
      order: { sort: 'ASC', id: 'ASC' }
    });
    const data: DictDataItem[] = items.map((item) => ({
      label: item.label,
      value: item.value,
      tagType: item.tagType,
      sort: item.sort
    }));

    await this.redisService.setJson(cacheKey, data, 600);
    return data;
  }

  async createItem(dto: CreateDictItemDto) {
    // 字典项通过 typeId 关联字典类型，创建前先校验父类型存在
    const type = await this.typeRepository.findOne({ where: { id: dto.typeId } });
    if (!type) throw BusinessException.badRequest('字典类型不存在');

    const item = await this.itemRepository.save(this.itemRepository.create(dto));
    await this.bumpVersion();
    return item;
  }

  async updateItem(id: number, dto: UpdateDictItemDto) {
    const item = await this.itemRepository.findOne({ where: { id } });
    if (!item) throw BusinessException.notFound('字典项不存在');

    if (dto.typeId !== undefined && dto.typeId !== item.typeId) {
      const type = await this.typeRepository.findOne({ where: { id: dto.typeId } });
      if (!type) throw BusinessException.badRequest('字典类型不存在');
    }

    Object.assign(item, dto);
    const saved = await this.itemRepository.save(item);
    await this.bumpVersion();
    return saved;
  }

  async removeItem(id: number) {
    const item = await this.itemRepository.findOne({ where: { id } });
    if (!item) throw BusinessException.notFound('字典项不存在');

    await this.itemRepository.remove(item);
    await this.bumpVersion();
    return { success: true };
  }

  /** 递增全局字典版本号，使所有字典数据缓存整体失效 */
  private async bumpVersion(): Promise<void> {
    await this.redisService.incr(CacheKey.dictVersion);
  }
}
