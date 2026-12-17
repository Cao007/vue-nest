/** 数据字典服务：字典类型/字典项维护及按编码读取（带版本号缓存失效）。 */
import { ExcelService } from '@/common/excel/excel.service';
import { EXCEL_MAX_IMPORT_FILE_SIZE } from '@/common/excel/excel.types';
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { CacheKey } from '@/common/utils/cache-key';
import { escapeLikeKeyword } from '@/common/utils/like.util';
import { RedisService } from '@/redis/redis.service';
import type { ExcelImportResult } from '@admin/shared';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import dayjs from 'dayjs';
import { extname } from 'node:path';
import { Repository } from 'typeorm';
import { buildDictItemImportColumns, DICT_ITEM_EXPORT_COLUMNS } from './dict.excel';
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
    private readonly redisService: RedisService,
    private readonly excelService: ExcelService
  ) {}

  async listTypes(query: QueryDictTypeDto) {
    const builder = this.typeRepository
      .createQueryBuilder('type')
      .orderBy('type.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

    if (query.keyword) {
      builder.andWhere('(type.name LIKE :keyword OR type.code LIKE :keyword)', {
        keyword: `%${escapeLikeKeyword(query.keyword)}%`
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

    // 表间无外键：在同一事务内删除字典项与类型，避免中途失败留下「类型还在、字典项已删」的不一致状态
    await this.typeRepository.manager.transaction(async (manager) => {
      await manager.delete(SysDictItem, { typeId: id });
      await manager.remove(SysDictType, type);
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
    await this.assertItemValueUnique(dto.typeId, dto.value);

    const item = await this.itemRepository.save(this.itemRepository.create(dto));
    await this.bumpVersion();
    return item;
  }

  async updateItem(id: number, dto: UpdateDictItemDto) {
    const item = await this.itemRepository.findOne({ where: { id } });
    if (!item) throw BusinessException.notFound('字典项不存在');

    // 允许改挂到其他类型：先校验目标类型存在，避免产生指向不存在类型的孤儿字典项
    if (dto.typeId !== undefined && dto.typeId !== item.typeId) {
      const type = await this.typeRepository.findOne({ where: { id: dto.typeId } });
      if (!type) throw BusinessException.badRequest('字典类型不存在');
    }
    // 类型或键值变化时校验唯一性（与 sys_dict_item 上的唯一索引配合）
    const nextTypeId = dto.typeId ?? item.typeId;
    const nextValue = dto.value ?? item.value;
    if (nextTypeId !== item.typeId || nextValue !== item.value) {
      await this.assertItemValueUnique(nextTypeId, nextValue, id);
    }

    Object.assign(item, dto);
    const saved = await this.itemRepository.save(item);
    await this.bumpVersion();
    return saved;
  }

  /** 同一字典类型下键值唯一：excludeId 用于编辑时排除自身 */
  private async assertItemValueUnique(typeId: number, value: string, excludeId?: number): Promise<void> {
    const existing = await this.itemRepository.findOne({ where: { typeId, value } });
    if (existing && existing.id !== excludeId) {
      throw BusinessException.conflict(`字典值 ${value} 已存在`);
    }
  }

  async removeItem(id: number) {
    const item = await this.itemRepository.findOne({ where: { id } });
    if (!item) throw BusinessException.notFound('字典项不存在');

    await this.itemRepository.remove(item);
    await this.bumpVersion();
    return { success: true };
  }

  /** 导出某字典类型下的全部字典项，返回文件名与 xlsx 缓冲区 */
  async exportItems(typeId: number): Promise<{ filename: string; buffer: Buffer }> {
    const type = await this.typeRepository.findOne({ where: { id: typeId } });
    if (!type) throw BusinessException.notFound('字典类型不存在');

    const items = await this.itemRepository.find({
      where: { typeId },
      order: { sort: 'ASC', id: 'ASC' }
    });
    const buffer = await this.excelService.buildExportBuffer(
      `字典项-${type.name}`,
      DICT_ITEM_EXPORT_COLUMNS,
      items
    );
    return {
      filename: `字典项_${type.code}_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`,
      buffer
    };
  }

  /** 生成字典项导入模板：表头与填写说明批注，不含示例数据行 */
  buildItemImportTemplate(): Promise<Buffer> {
    return this.excelService.buildTemplateBuffer(
      '字典项导入模板',
      buildDictItemImportColumns(new Set(), new Map())
    );
  }

  /**
   * 导入字典项：
   * - 先校验文件类型/大小，再解析并按列规则校验每一行；
   * - 只要存在错误就整体不落库，返回失败行明细，由用户修正后重新上传；
   * - 全部通过后一次性写入，并刷新全局字典缓存版本。
   */
  async importItems(typeId: number, file: Express.Multer.File | undefined): Promise<ExcelImportResult> {
    const type = await this.typeRepository.findOne({ where: { id: typeId } });
    if (!type) throw BusinessException.badRequest('字典类型不存在');
    if (!file || !file.buffer || file.size === 0) throw BusinessException.badRequest('请选择要导入的文件');
    if (file.size > EXCEL_MAX_IMPORT_FILE_SIZE) {
      throw BusinessException.badRequest(
        `导入文件不能超过 ${Math.round(EXCEL_MAX_IMPORT_FILE_SIZE / 1024 / 1024)}MB`
      );
    }
    if (extname(file.originalname).toLowerCase() !== '.xlsx') {
      throw BusinessException.badRequest('仅支持 .xlsx 格式的 Excel 文件');
    }

    // 提前取出当前字典已有的键值用于查重，避免导入后出现重复键值
    const existingItems = await this.itemRepository.find({
      where: { typeId },
      select: { value: true }
    });
    const columns = buildDictItemImportColumns(new Set(existingItems.map((item) => item.value)), new Map());
    const { total, rows, errors } = await this.excelService.parseImportBuffer(file.buffer, columns);

    if (total === 0) throw BusinessException.badRequest('导入文件中没有可导入的数据行');
    if (errors.length > 0) return { total, success: 0, errors };

    const entities = rows.map((row) =>
      this.itemRepository.create({
        typeId,
        label: row.label,
        value: row.value,
        sort: row.sort ? Number(row.sort) : 0,
        status: row.status === '0' || row.status === '禁用' ? 0 : 1,
        tagType: row.tagType || '',
        remark: row.remark || ''
      })
    );
    // save(数组) 默认在事务中执行，保证整批写入要么全部成功要么全部回滚
    await this.itemRepository.save(entities);
    await this.bumpVersion();
    return { total, success: entities.length, errors: [] };
  }

  /** 递增全局字典版本号，使所有字典数据缓存整体失效 */
  private async bumpVersion(): Promise<void> {
    await this.redisService.incr(CacheKey.dictVersion);
  }
}
