/** 后端模板：实体（按需）、DTO、Service、Controller、Module 与 Excel 导入导出。 */
import type { CodegenChildConfig, CodegenFieldConfig, CodegenSchema } from '@admin/shared';
import { toCamelCase } from '../naming';
import type { RenderedFile } from '../types';
import { escapeComment, escapeSingleQuote, escapeTemplateLiteral, generatedHeader } from './common';

export interface BackendRenderOptions {
  /** 已存在的手写实体信息：存在时跳过实体生成，其他文件引用它 */
  existingEntity?: { className: string; importPath: string };
  /** 已有手写子表实体：按表名映射 */
  existingChildren?: Record<string, { className: string; importPath: string }>;
}

/** 把 MySQL 列类型转换成 TypeORM @Column 的配置项文本 */
function buildColumnOptions(field: CodegenFieldConfig): string {
  const options: string[] = [];
  if (field.columnName !== field.name) options.push(`name: '${field.columnName}'`);

  const columnType = field.columnType.toLowerCase();
  const base = columnType.match(/^([a-z]+)/)?.[1] ?? 'varchar';
  const sizeMatch = columnType.match(/\(([^)]+)\)/);
  const unsigned = /\bunsigned\b/.test(columnType);

  if (base === 'varchar') {
    options.push(`length: ${sizeMatch?.[1] ?? 255}`);
  } else if (base === 'char') {
    options.push(`type: 'char', length: ${sizeMatch?.[1] ?? 1}`);
  } else if (
    ['text', 'tinytext', 'mediumtext', 'longtext', 'json', 'date', 'datetime', 'timestamp', 'time'].includes(
      base
    )
  ) {
    options.push(`type: '${base}'`);
  } else if (base === 'decimal' || base === 'numeric' || base === 'double' || base === 'float') {
    options.push(`type: '${base === 'numeric' ? 'decimal' : base}'`);
    if ((base === 'decimal' || base === 'numeric') && sizeMatch) {
      const [precision, scale] = sizeMatch[1].split(',').map((item) => item.trim());
      if (precision) options.push(`precision: ${precision}`);
      if (scale) options.push(`scale: ${scale}`);
    }
  } else if (['tinyint', 'smallint', 'mediumint', 'int', 'integer', 'bigint'].includes(base)) {
    options.push(`type: '${base === 'integer' ? 'int' : base}'`);
    if (unsigned) options.push('unsigned: true');
  } else if (base === 'enum') {
    const values = (sizeMatch?.[1] ?? '')
      .split(',')
      .map((item) => item.trim().replace(/^'|'$/g, ''))
      .filter(Boolean)
      .map((item) => `'${escapeSingleQuote(item)}'`);
    options.push(`type: 'enum'`);
    options.push(`enum: [${values.join(', ')}]`);
  }

  if (field.defaultValue !== null && field.defaultValue !== undefined && field.tsType !== 'Date') {
    if (field.tsType === 'number') {
      const numericDefault = Number(field.defaultValue);
      if (Number.isFinite(numericDefault)) {
        options.push(`default: ${numericDefault}`);
      }
    } else {
      options.push(`default: '${escapeSingleQuote(field.defaultValue)}'`);
    }
  }
  options.push(`comment: '${escapeSingleQuote(field.label)}'`);
  return options.join(', ');
}

/** 实体模板 */
function renderEntity(schema: CodegenSchema): string {
  const fields = schema.fields.filter((field) => !field.system);
  const body = fields
    .map((field) => {
      const type = field.tsType;
      return `  @Column({ ${buildColumnOptions(field)} })\n  ${field.name}: ${type};`;
    })
    .join('\n\n');

  return `${generatedHeader(`实体：${schema.businessName}表 ${schema.tableName}`)}
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

/** ${escapeComment(schema.businessName)} */
@Entity('${schema.tableName}')
export class ${schema.entityName} extends BaseEntity {
${body}
}
`;
}

/** 子表实体模板：包含外键列，不生成实体关系装饰器以避免影响表结构同步 */
function renderChildEntity(schema: CodegenSchema, child: CodegenChildConfig): string {
  const fields = child.fields.filter((field) => !field.system);
  const body = fields
    .map((field) => `  @Column({ ${buildColumnOptions(field)} })\n  ${field.name}: ${field.tsType};`)
    .join('\n\n');
  const fkOptions = `name: '${child.foreignKeyColumn}', type: '${child.foreignKeyType || 'int'}', comment: '${escapeSingleQuote(schema.businessName)}ID'`;
  return `${generatedHeader(`子表实体：${child.businessName}表 ${child.tableName}`)}
import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

/** ${escapeComment(child.businessName)} */
@Entity('${child.tableName}')
export class ${child.entityName} extends BaseEntity {
  @Column({ ${fkOptions} })
  ${child.foreignKey}: number;

${body}
}
`;
}

function isTreeParent(schema: CodegenSchema, field: CodegenFieldConfig): boolean {
  return schema.tree?.parentField === field.name;
}

/** 树形父字段允许留空（根节点），不生成必填校验 */
function isFieldRequired(schema: CodegenSchema, field: CodegenFieldConfig): boolean {
  return field.required && !isTreeParent(schema, field);
}

interface CreateFieldsBuild {
  blocks: string;
  hasRequired: boolean;
  hasOptional: boolean;
  needTypeTransform: boolean;
  validatorImports: Set<string>;
}

/** 构建 Create DTO 字段块（父表与子表复用） */
function buildCreateFieldBlocks(fields: CodegenFieldConfig[], schema: CodegenSchema): CreateFieldsBuild {
  const validatorImports = new Set<string>();
  let needTypeTransform = false;
  let hasOptional = false;
  let hasRequired = false;

  const blocks = fields
    .map((field) => {
      const required = isFieldRequired(schema, field);
      if (field.tsType === 'number') {
        needTypeTransform = true;
        validatorImports.add('IsNumber');
        if (required) {
          hasRequired = true;
          return `  @ApiProperty({ description: '${escapeSingleQuote(field.label)}' })
  @Type(() => Number)
  @IsNumber()
  ${field.name}: number;`;
        }
        hasOptional = true;
        validatorImports.add('IsOptional');
        return `  @ApiPropertyOptional({ description: '${escapeSingleQuote(field.label)}' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ${field.name}?: number;`;
      }

      const decorators: string[] = [];
      if (required) {
        hasRequired = true;
        decorators.push(`  @ApiProperty({ description: '${escapeSingleQuote(field.label)}' })`);
        decorators.push('  @IsString()');
        validatorImports.add('IsString');
        decorators.push(`  @IsNotEmpty({ message: '请输入${escapeSingleQuote(field.label)}' })`);
        validatorImports.add('IsNotEmpty');
        if (field.maxLength) {
          decorators.push(`  @MaxLength(${field.maxLength})`);
          validatorImports.add('MaxLength');
        }
        decorators.push(`  ${field.name}: string;`);
      } else {
        hasOptional = true;
        decorators.push(`  @ApiPropertyOptional({ description: '${escapeSingleQuote(field.label)}' })`);
        decorators.push('  @IsOptional()');
        validatorImports.add('IsOptional');
        decorators.push('  @IsString()');
        validatorImports.add('IsString');
        if (field.maxLength) {
          decorators.push(`  @MaxLength(${field.maxLength})`);
          validatorImports.add('MaxLength');
        }
        decorators.push(`  ${field.name}?: string;`);
      }
      return decorators.join('\n');
    })
    .join('\n\n');

  return { blocks, hasRequired, hasOptional, needTypeTransform, validatorImports };
}

/** DTO 模板：查询条件、父表 Create/Update 与子表 Create DTO */
function renderDto(schema: CodegenSchema): string {
  const queryFields = schema.fields.filter((field) => field.query && !field.system);
  const formFields = schema.fields.filter((field) => field.form && !field.system);
  const child = schema.children?.[0];
  const validatorImports = new Set<string>();
  let needTypeTransform = false;

  const queryBlocks = queryFields
    .map((field) => {
      if (field.tsType === 'number') {
        validatorImports.add('IsOptional');
        validatorImports.add('IsNumber');
        needTypeTransform = true;
        return `  @ApiPropertyOptional({ description: '${escapeSingleQuote(field.label)}' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ${field.name}?: number;`;
      }
      validatorImports.add('IsOptional');
      validatorImports.add('IsString');
      return `  @ApiPropertyOptional({ description: '${escapeSingleQuote(field.label)}（模糊搜索）' })
  @IsOptional()
  @IsString()
  ${field.name}?: string;`;
    })
    .join('\n\n');

  const parentBuild = buildCreateFieldBlocks(formFields, schema);
  parentBuild.validatorImports.forEach((item) => validatorImports.add(item));
  needTypeTransform = needTypeTransform || parentBuild.needTypeTransform;
  let hasOptionalCreate = parentBuild.hasOptional;
  let hasRequiredCreate = parentBuild.hasRequired;
  let createBlocks = parentBuild.blocks;
  const childDtoClasses: string[] = [];

  if (child) {
    const childFormFields = child.fields.filter((field) => field.form && !field.system);
    const childBuild = buildCreateFieldBlocks(childFormFields, schema);
    childBuild.validatorImports.forEach((item) => validatorImports.add(item));
    needTypeTransform = needTypeTransform || childBuild.needTypeTransform;
    if (childBuild.hasRequired) hasRequiredCreate = true;
    if (childBuild.hasOptional) hasOptionalCreate = true;
    childDtoClasses.push(
      `export class Create${child.entityName}Dto {${childBuild.blocks ? `\n${childBuild.blocks}\n` : ''}}`
    );

    validatorImports.add('IsOptional');
    validatorImports.add('IsArray');
    validatorImports.add('ValidateNested');
    needTypeTransform = true;
    hasOptionalCreate = true;
    const childBlock = `  @ApiPropertyOptional({ type: [Create${child.entityName}Dto], description: '子表：${escapeSingleQuote(child.businessName)}' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Create${child.entityName}Dto)
  children?: Create${child.entityName}Dto[];`;
    createBlocks = createBlocks ? `${createBlocks}\n\n${childBlock}` : childBlock;
  }

  const imports: string[] = [`import { PageQueryDto } from '@/common/dto/page.dto';`];
  const swaggerNames = new Set<string>(['PartialType']);
  if (queryFields.length > 0) swaggerNames.add('ApiPropertyOptional');
  if (formFields.length > 0 || child) {
    if (hasRequiredCreate) swaggerNames.add('ApiProperty');
    if (hasOptionalCreate) swaggerNames.add('ApiPropertyOptional');
  }
  const uniqueSwagger = [...swaggerNames].sort();
  imports.push(`import { ${uniqueSwagger.join(', ')} } from '@nestjs/swagger';`);
  if (needTypeTransform) imports.push(`import { Type } from 'class-transformer';`);
  if (validatorImports.size > 0) {
    imports.push(`import { ${[...validatorImports].sort().join(', ')} } from 'class-validator';`);
  }

  const childSection = childDtoClasses.length > 0 ? `\n${childDtoClasses.join('\n\n')}\n` : '';

  return `${generatedHeader(`${schema.businessName} DTO：分页查询条件与新增/编辑校验规则`)}
${imports.join('\n')}

export class Query${schema.entityName}Dto extends PageQueryDto {${queryBlocks ? `\n${queryBlocks}\n` : ''}}
${childSection}
export class Create${schema.entityName}Dto {${createBlocks ? `\n${createBlocks}\n` : ''}}

export class Update${schema.entityName}Dto extends PartialType(Create${schema.entityName}Dto) {}
`;
}

/** Excel 列定义文件：导出列与导入列共用表头，导入校验覆盖长度与数字格式 */
function renderExcel(schema: CodegenSchema, entityClass: string, entityImportPath: string): string {
  const constName = schema.resourceName.replace(/-/g, '_').toUpperCase();
  const fields = schema.fields.filter((field) => !field.system);
  const estimateWidth = (label: string): number =>
    Math.max(12, [...label].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 2 : 1), 0) + 4);

  const exportLines = fields
    .map(
      (field) =>
        `  { key: '${field.name}', header: '${escapeSingleQuote(field.label)}', width: ${estimateWidth(field.label)} }`
    )
    .join(',\n');

  const importFields = fields.filter((field) => field.form && field.tsType !== 'Date');
  const importLines = importFields
    .map((field) => {
      const label = escapeSingleQuote(field.label);
      const width = estimateWidth(field.label);
      const validations: string[] = [];
      let note = '';
      if (field.tsType === 'string') {
        if (field.maxLength) {
          validations.push(
            `validate: (value) => (value.length > ${field.maxLength} ? '${label}长度不能超过 ${field.maxLength} 个字符' : undefined)`
          );
          note = `最长 ${field.maxLength} 个字符`;
        }
      } else if (field.component === 'switch') {
        validations.push(
          `validate: (value) => (['1', '0', '启用', '禁用'].includes(value) ? undefined : '${label}只能填写 1、0、启用 或 禁用')`
        );
        note = '填写 1/0 或 启用/禁用';
      } else {
        validations.push(
          `validate: (value) => (Number.isFinite(Number(value)) ? undefined : '${label}必须为数字')`
        );
        note = '填写数字';
      }
      const segments = [
        `key: '${field.name}'`,
        `header: '${label}'`,
        `width: ${width}`,
        `required: ${isFieldRequired(schema, field) ? 'true' : 'false'}`,
        ...(note ? [`note: '${escapeSingleQuote(note)}'`] : []),
        ...validations
      ];
      return `  { ${segments.join(', ')} }`;
    })
    .join(',\n');

  return `${generatedHeader(`${schema.businessName} Excel 导入导出列定义`)}
import type { ExcelExportColumn, ExcelImportColumn } from '@/common/excel/excel.types';
import { ${entityClass} } from '${entityImportPath}';

export const ${constName}_EXPORT_COLUMNS: ExcelExportColumn<${entityClass}>[] = [
${exportLines}
];

export const ${constName}_IMPORT_COLUMNS: ExcelImportColumn[] = [
${importLines}
];
`;
}

interface ChildEntityInfo {
  className: string;
  importPath: string;
}

/** Service 模板 */
function renderService(
  schema: CodegenSchema,
  entityClass: string,
  entityImportPath: string,
  childInfo?: ChildEntityInfo
): string {
  const alias = toCamelCase(schema.entityName) || 'resource';
  const repository = `${alias}Repository`;
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date'
  );
  const hasTree = Boolean(schema.tree);
  const tree = schema.tree ?? undefined;
  const child = schema.children?.[0];
  const hasChildren = Boolean(child && childInfo);
  const hasExcel = Boolean(schema.excel);
  const constName = schema.resourceName.replace(/-/g, '_').toUpperCase();
  const serviceName = `${schema.entityName}Service`;
  const safeBusinessName = escapeSingleQuote(schema.businessName);

  const conditions = queryFields
    .map((field) => {
      if (field.tsType === 'number') {
        return `if (query.${field.name} !== undefined) {
      builder.andWhere('${alias}.${field.columnName} = :${field.name}', { ${field.name}: query.${field.name} });
    }`;
      }
      return `if (query.${field.name}) {
      builder.andWhere('${alias}.${field.columnName} LIKE :${field.name}', {
        ${field.name}: \`%\${query.${field.name}}%\`
      });
    }`;
    })
    .join('\n');

  const childEntityClass = childInfo?.className ?? '';
  const childAlias = child ? toCamelCase(child.entityName) || 'child' : '';

  const typeormImports = hasChildren ? 'DataSource, EntityManager, Repository' : 'Repository';
  const extraImports: string[] = [];
  if (hasExcel) {
    extraImports.push(
      `import type { ExcelImportResult } from '@admin/shared';`,
      `import { ExcelService } from '@/common/excel/excel.service';`,
      `import { EXCEL_MAX_IMPORT_FILE_SIZE, MAX_EXCEL_EXPORT_ROWS } from '@/common/excel/excel.types';`,
      `import { extname } from 'node:path';`,
      `import { ${constName}_EXPORT_COLUMNS, ${constName}_IMPORT_COLUMNS } from './${schema.resourceName}.excel';`
    );
  }
  if (hasChildren && child && childInfo) {
    extraImports.push(`import { ${childEntityClass} } from '${childInfo.importPath}';`);
  }

  const constructorArgs: string[] = [
    `@InjectRepository(${entityClass}) private readonly ${repository}: Repository<${entityClass}>`
  ];
  if (hasChildren && child) {
    constructorArgs.push(
      `@InjectRepository(${childEntityClass}) private readonly ${childAlias}Repository: Repository<${childEntityClass}>`
    );
    constructorArgs.push(`private readonly dataSource: DataSource`);
  }
  if (hasExcel) {
    constructorArgs.push(`private readonly excelService: ExcelService`);
  }

  // 列表
  const listMethod = hasTree
    ? `  async list(query: Query${schema.entityName}Dto) {
    const rows = await this.buildListQuery(query).orderBy('${alias}.id', 'ASC').getMany();
    return buildTree(rows);
  }`
    : `  async list(query: Query${schema.entityName}Dto) {
    const builder = this.buildListQuery(query)
      .orderBy('${alias}.id', 'DESC')
      .skip(query.skip)
      .take(query.take);
    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }`;

  // 详情
  const detailMethod =
    hasChildren && child
      ? `  async detail(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    const children = await this.${childAlias}Repository.find({
      where: { ${child.foreignKey}: id },
      order: { id: 'ASC' }
    });
    return { ...entity, children };
  }`
      : `  async detail(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    return entity;
  }`;

  // 新增
  let createMethod: string;
  if (hasChildren && child) {
    createMethod = `  async create(dto: Create${schema.entityName}Dto) {
    const { children, ...parentDto } = dto;
    return this.dataSource.transaction(async (manager) => {
      const parentRepository = manager.getRepository(${entityClass});
      const entity = await parentRepository.save(parentRepository.create(parentDto));
      const childItems = await this.saveChildren(manager, entity.id, children);
      return { ...entity, children: childItems };
    });
  }`;
  } else {
    const parentCheck =
      hasTree && tree
        ? `    if (dto.${tree.parentField} !== undefined && dto.${tree.parentField} !== null) {
      await this.assertParentAvailable(null, dto.${tree.parentField});
    }
`
        : '';
    createMethod = `  async create(dto: Create${schema.entityName}Dto) {
${parentCheck}    return this.${repository}.save(this.${repository}.create(dto));
  }`;
  }

  // 修改
  let updateMethod: string;
  if (hasChildren && child) {
    updateMethod = `  async update(id: number, dto: Update${schema.entityName}Dto) {
    const { children, ...parentDto } = dto;
    return this.dataSource.transaction(async (manager) => {
      const parentRepository = manager.getRepository(${entityClass});
      const entity = await parentRepository.findOne({ where: { id } });
      if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
      Object.assign(entity, parentDto);
      await parentRepository.save(entity);
      const childRepository = manager.getRepository(${childEntityClass});
      if (children !== undefined) {
        await childRepository.delete({ ${child.foreignKey}: id });
        await this.saveChildren(manager, id, children);
      }
      const items = await childRepository.find({
        where: { ${child.foreignKey}: id },
        order: { id: 'ASC' }
      });
      return { ...entity, children: items };
    });
  }

  private async saveChildren(
    manager: EntityManager,
    parentId: number,
    children?: Create${child.entityName}Dto[]
  ) {
    if (!children || children.length === 0) return [];
    const repository = manager.getRepository(${childEntityClass});
    const items = children.map((item) =>
      repository.create({ ...item, ${child.foreignKey}: parentId })
    );
    return repository.save(items);
  }`;
  } else if (hasTree && tree) {
    updateMethod = `  async update(id: number, dto: Update${schema.entityName}Dto) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    if (
      dto.${tree.parentField} !== undefined &&
      dto.${tree.parentField} !== null &&
      dto.${tree.parentField} !== entity.${tree.parentField}
    ) {
      await this.assertParentAvailable(id, dto.${tree.parentField});
    }
    Object.assign(entity, dto);
    return this.${repository}.save(entity);
  }`;
  } else {
    updateMethod = `  async update(id: number, dto: Update${schema.entityName}Dto) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    Object.assign(entity, dto);
    return this.${repository}.save(entity);
  }`;
  }

  // 删除
  let removeMethod: string;
  if (hasChildren && child) {
    removeMethod = `  async remove(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(${childEntityClass}).delete({ ${child.foreignKey}: id });
      await manager.getRepository(${entityClass}).remove(entity);
    });
    return { success: true };
  }`;
  } else if (hasTree && tree) {
    removeMethod = `  async remove(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    const child = await this.${repository}.findOne({ where: { ${tree.parentField}: id } });
    if (child) throw BusinessException.badRequest('存在子节点，无法删除');
    await this.${repository}.remove(entity);
    return { success: true };
  }`;
  } else {
    removeMethod = `  async remove(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${safeBusinessName}不存在');
    await this.${repository}.remove(entity);
    return { success: true };
  }`;
  }

  const treeHelpers =
    hasTree && tree
      ? `
  private async assertParentAvailable(id: number | null, parentId: number): Promise<void> {
    if (parentId === 0) return;
    if (id !== null && parentId === id) throw BusinessException.badRequest('不能选择自身作为上级');
    let current: ${entityClass} | null = await this.${repository}.findOne({ where: { id: parentId } });
    if (!current) throw BusinessException.notFound('上级${safeBusinessName}不存在');
    while (current) {
      if (id !== null && current.${tree.parentField} === id) {
        throw BusinessException.badRequest('不能选择自身或子节点作为上级');
      }
      const nextId = current.${tree.parentField};
      if (!nextId) break;
      current = await this.${repository}.findOne({ where: { id: nextId } });
    }
  }
`
      : '';

  const treeFunction =
    hasTree && tree
      ? `
function buildTree(rows: ${entityClass}[]): ${entityClass}[] {
  const map = new Map<number, ${entityClass} & { children?: ${entityClass}[] }>();
  const roots: Array<${entityClass} & { children?: ${entityClass}[] }> = [];
  for (const row of rows) map.set(row.id, { ...row, children: [] });
  for (const node of map.values()) {
    const parentId = node.${tree.parentField};
    const parent = parentId ? map.get(parentId) : undefined;
    if (parent) parent.children!.push(node);
    else roots.push(node);
  }
  for (const node of map.values()) {
    if (node.children && node.children.length === 0) delete node.children;
  }
  return roots;
}
`
      : '';

  const excelMethods = hasExcel
    ? `  async exportExcel(query: Query${schema.entityName}Dto): Promise<{ filename: string; buffer: Buffer }> {
    const rows = await this.buildListQuery(query)
      .orderBy('${alias}.id', 'DESC')
      .take(MAX_EXCEL_EXPORT_ROWS + 1)
      .getMany();
    const buffer = await this.excelService.buildExportBuffer(
      '${safeBusinessName}',
      ${constName}_EXPORT_COLUMNS,
      rows,
      { maxRows: MAX_EXCEL_EXPORT_ROWS }
    );
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    return { filename: \`${escapeTemplateLiteral(schema.businessName)}_\${stamp}.xlsx\`, buffer };
  }

  buildImportTemplate(): Promise<Buffer> {
    return this.excelService.buildTemplateBuffer('${safeBusinessName}导入模板', ${constName}_IMPORT_COLUMNS);
  }

  async importExcel(file: Express.Multer.File | undefined): Promise<ExcelImportResult> {
    if (!file || !file.buffer || file.size === 0) throw BusinessException.badRequest('请选择要导入的文件');
    if (file.size > EXCEL_MAX_IMPORT_FILE_SIZE) {
      throw BusinessException.badRequest(
        \`导入文件不能超过 \${Math.round(EXCEL_MAX_IMPORT_FILE_SIZE / 1024 / 1024)}MB\`
      );
    }
    if (extname(file.originalname).toLowerCase() !== '.xlsx') {
      throw BusinessException.badRequest('仅支持 .xlsx 格式的 Excel 文件');
    }
    const { total, rows, errors } = await this.excelService.parseImportBuffer(
      file.buffer,
      ${constName}_IMPORT_COLUMNS
    );
    if (total === 0) throw BusinessException.badRequest('导入文件中没有可导入的数据行');
    if (errors.length > 0) return { total, success: 0, errors };

    const importFields = ${safeJsonImportFields(schema)};
    const entities = rows.map((row) => {
      const payload: Record<string, unknown> = {};
      for (const field of importFields) {
        const raw = row[field.name];
        if (raw === undefined || raw === '') continue;
        payload[field.name] = field.tsType === 'number' ? Number(raw) : raw;
      }
      return this.${repository}.create(payload as Partial<${entityClass}>);
    });
    await this.${repository}.save(entities);
    return { total, success: entities.length, errors: [] };
  }
`
    : '';

  return `${generatedHeader(`${schema.businessName}服务：分页查询、详情、增删改${hasExcel ? '与导入导出' : ''}`)}
${!hasTree ? `import { toPageResult } from '@/common/dto/page.dto';\n` : ''}import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ${typeormImports} } from 'typeorm';
${extraImports.length ? `${extraImports.join('\n')}\n` : ''}import {
  Create${schema.entityName}Dto,
  ${child ? `Create${child.entityName}Dto,\n  ` : ''}Query${schema.entityName}Dto,
  Update${schema.entityName}Dto
} from './dto/${schema.resourceName}.dto';
import { ${entityClass} } from '${entityImportPath}';

@Injectable()
export class ${serviceName} {
  constructor(
    ${constructorArgs.join(',\n    ')}
  ) {}

${listMethod}

${detailMethod}

${createMethod}

${updateMethod}

${removeMethod}

  private buildListQuery(query: Query${schema.entityName}Dto) {
    const builder = this.${repository}.createQueryBuilder('${alias}');
${conditions ? `    ${conditions}\n` : ''}    return builder;
  }
${treeHelpers}${excelMethods}
}
${treeFunction}
`;
}

/** 生成导入字段元信息字面量，避免模板中拼接类型判断 */
function safeJsonImportFields(schema: CodegenSchema): string {
  const fields = schema.fields
    .filter((field) => field.form && !field.system && field.tsType !== 'Date')
    .map((field) => ({ name: field.name, tsType: field.tsType }));
  return JSON.stringify(fields);
}

/** Controller 模板 */
function renderController(schema: CodegenSchema): string {
  const permPrefix = `${schema.moduleName}:${schema.resourceName}`;
  const tag = schema.moduleName === 'system' ? `系统-${schema.businessName}` : schema.businessName;
  const safeBusinessName = escapeSingleQuote(schema.businessName);
  const safeTag = escapeSingleQuote(tag);
  const serviceVar = `${toCamelCase(schema.entityName)}Service`;
  const hasExcel = Boolean(schema.excel);

  const nestImports = hasExcel
    ? `Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, Res, UploadedFile, UseInterceptors`
    : `Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query`;
  const swaggerImports = hasExcel
    ? `ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiProduces, ApiTags`
    : `ApiBearerAuth, ApiOperation, ApiTags`;

  const excelEndpoints = hasExcel
    ? `  @Post('export')
  @Perms('${permPrefix}:export')
  @Log('${safeBusinessName}', '导出${safeBusinessName}')
  @RawResponse()
  @ApiOperation({ summary: '导出${safeBusinessName} Excel' })
  @ApiProduces(XLSX_CONTENT_TYPE)
  async exportExcel(@Body() query: Query${schema.entityName}Dto, @Res() res: Response): Promise<void> {
    const { filename, buffer } = await this.${serviceVar}.exportExcel(query);
    sendExcel(res, filename, buffer);
  }

  @Get('import/template')
  @Perms('${permPrefix}:import')
  @RawResponse()
  @ApiOperation({ summary: '下载${safeBusinessName}导入模板' })
  @ApiProduces(XLSX_CONTENT_TYPE)
  async downloadImportTemplate(@Res() res: Response): Promise<void> {
    const buffer = await this.${serviceVar}.buildImportTemplate();
    sendExcel(res, '${safeBusinessName}导入模板.xlsx', buffer);
  }

  @Post('import')
  @Perms('${permPrefix}:import')
  @Log('${safeBusinessName}', '导入${safeBusinessName}')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: EXCEL_MAX_IMPORT_FILE_SIZE, files: 1 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file']
    }
  })
  @ApiOperation({ summary: '导入${safeBusinessName}（校验通过后写入，存在错误时不落库）' })
  importExcel(@UploadedFile() file: Express.Multer.File) {
    return this.${serviceVar}.importExcel(file);
  }

`
    : '';

  return `${generatedHeader(`${schema.businessName}接口：分页查询与增删改${hasExcel ? '、Excel 导入导出' : ''}`)}
import { Log, Perms } from '@/common/decorators/auth.decorators';
${hasExcel ? `import { RawResponse } from '@/common/decorators/raw-response.decorator';\n` : ''}${hasExcel ? `import { sendExcel, XLSX_CONTENT_TYPE } from '@/common/excel/excel.response';\n` : ''}${hasExcel ? `import { EXCEL_MAX_IMPORT_FILE_SIZE } from '@/common/excel/excel.types';\n` : ''}import { ${nestImports} } from '@nestjs/common';
${hasExcel ? `import { FileInterceptor } from '@nestjs/platform-express';\n` : ''}import { ${swaggerImports} } from '@nestjs/swagger';
${hasExcel ? `import type { Response } from 'express';\n` : ''}import {
  Create${schema.entityName}Dto,
  Query${schema.entityName}Dto,
  Update${schema.entityName}Dto
} from './dto/${schema.resourceName}.dto';
import { ${schema.entityName}Service } from './${schema.resourceName}.service';

@ApiTags('${safeTag}')
@ApiBearerAuth()
@Controller('${schema.apiPath}')
export class ${schema.entityName}Controller {
  constructor(private readonly ${serviceVar}: ${schema.entityName}Service) {}

  @Get()
  @Perms('${permPrefix}:list')
  @ApiOperation({ summary: '分页查询${safeBusinessName}' })
  list(@Query() query: Query${schema.entityName}Dto) {
    return this.${serviceVar}.list(query);
  }

${excelEndpoints}  @Get(':id')
  @Perms('${permPrefix}:list')
  @ApiOperation({ summary: '${safeBusinessName}详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.${serviceVar}.detail(id);
  }

  @Post()
  @Perms('${permPrefix}:create')
  @Log('${safeBusinessName}', '新增${safeBusinessName}')
  @ApiOperation({ summary: '新增${safeBusinessName}' })
  create(@Body() dto: Create${schema.entityName}Dto) {
    return this.${serviceVar}.create(dto);
  }

  @Put(':id')
  @Perms('${permPrefix}:update')
  @Log('${safeBusinessName}', '修改${safeBusinessName}')
  @ApiOperation({ summary: '修改${safeBusinessName}' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Update${schema.entityName}Dto) {
    return this.${serviceVar}.update(id, dto);
  }

  @Delete(':id')
  @Perms('${permPrefix}:delete')
  @Log('${safeBusinessName}', '删除${safeBusinessName}')
  @ApiOperation({ summary: '删除${safeBusinessName}' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.${serviceVar}.remove(id);
  }
}
`;
}

/** Module 模板 */
function renderModule(
  schema: CodegenSchema,
  entityClass: string,
  entityImportPath: string,
  childInfo?: { className: string; importPath: string }
): string {
  const entities = childInfo ? `${entityClass}, ${childInfo.className}` : entityClass;
  const imports = [
    `import { Module } from '@nestjs/common';`,
    `import { TypeOrmModule } from '@nestjs/typeorm';`,
    ...(schema.excel ? [`import { ExcelModule } from '@/common/excel/excel.module';`] : []),
    `import { ${entityClass} } from '${entityImportPath}';`,
    ...(childInfo ? [`import { ${childInfo.className} } from '${childInfo.importPath}';`] : []),
    `import { ${schema.entityName}Controller } from './${schema.resourceName}.controller';`,
    `import { ${schema.entityName}Service } from './${schema.resourceName}.service';`
  ];
  const moduleImports = [`TypeOrmModule.forFeature([${entities}])`, ...(schema.excel ? ['ExcelModule'] : [])];
  return `${generatedHeader(`${schema.businessName}模块：注册实体仓储并导出 ${schema.entityName}Service`)}
${imports.join('\n')}

@Module({
  imports: [${moduleImports.join(', ')}],
  controllers: [${schema.entityName}Controller],
  providers: [${schema.entityName}Service],
  exports: [${schema.entityName}Service]
})
export class ${schema.entityName}Module {}
`;
}

/** 渲染一个资源的全部后端文件 */
export function renderBackendFiles(
  schema: CodegenSchema,
  options: BackendRenderOptions = {}
): RenderedFile[] {
  const baseDir = `apps/server/src/modules/${schema.resourceName}`;
  const entityClass = options.existingEntity?.className ?? schema.entityName;
  const entityImportPath = options.existingEntity?.importPath ?? `./entities/${schema.resourceName}.entity`;
  const child = schema.children?.[0];
  const existingChild = child ? options.existingChildren?.[child.tableName] : undefined;
  const childInfo = child
    ? {
        className: existingChild?.className ?? child.entityName,
        importPath: existingChild?.importPath ?? `./entities/${child.resourceName}.entity`
      }
    : undefined;

  const files: RenderedFile[] = [];

  if (!options.existingEntity) {
    files.push({
      path: `${baseDir}/entities/${schema.resourceName}.entity.ts`,
      parser: 'typescript',
      content: renderEntity(schema)
    });
  }
  if (child && !existingChild) {
    files.push({
      path: `${baseDir}/entities/${child.resourceName}.entity.ts`,
      parser: 'typescript',
      content: renderChildEntity(schema, child)
    });
  }
  files.push(
    {
      path: `${baseDir}/dto/${schema.resourceName}.dto.ts`,
      parser: 'typescript',
      content: renderDto(schema)
    },
    {
      path: `${baseDir}/${schema.resourceName}.service.ts`,
      parser: 'typescript',
      content: renderService(schema, entityClass, entityImportPath, childInfo)
    },
    {
      path: `${baseDir}/${schema.resourceName}.controller.ts`,
      parser: 'typescript',
      content: renderController(schema)
    },
    {
      path: `${baseDir}/${schema.resourceName}.module.ts`,
      parser: 'typescript',
      content: renderModule(schema, entityClass, entityImportPath, childInfo)
    }
  );
  if (schema.excel) {
    files.push({
      path: `${baseDir}/${schema.resourceName}.excel.ts`,
      parser: 'typescript',
      content: renderExcel(schema, entityClass, entityImportPath)
    });
  }
  return files;
}
