/** 后端模板：实体（按需）、DTO、Service、Controller、Module。 */
import type { CodegenFieldConfig, CodegenSchema } from '@admin/shared';
import { toCamelCase } from '../naming';
import type { RenderedFile } from '../types';
import { escapeSingleQuote, generatedHeader } from './common';

export interface BackendRenderOptions {
  /** 已存在的手写实体信息：存在时跳过实体生成，其他文件引用它 */
  existingEntity?: { className: string; importPath: string };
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
  } else if (base === 'decimal' || base === 'double' || base === 'float') {
    options.push(`type: '${base}'`);
    if (base === 'decimal' && sizeMatch) {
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
      options.push(`default: ${field.defaultValue}`);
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

/** ${schema.businessName} */
@Entity('${schema.tableName}')
export class ${schema.entityName} extends BaseEntity {
${body}
}
`;
}

/** DTO 模板 */
function renderDto(schema: CodegenSchema): string {
  const queryFields = schema.fields.filter((field) => field.query && !field.system);
  const formFields = schema.fields.filter((field) => field.form && !field.system);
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

  let hasOptionalCreate = false;
  let hasRequiredCreate = false;
  const createBlocks = formFields
    .map((field) => {
      if (field.tsType === 'number') {
        needTypeTransform = true;
        validatorImports.add('IsNumber');
        if (field.required) {
          hasRequiredCreate = true;
          return `  @ApiProperty({ description: '${escapeSingleQuote(field.label)}' })
  @Type(() => Number)
  @IsNumber()
  ${field.name}: number;`;
        }
        hasOptionalCreate = true;
        validatorImports.add('IsOptional');
        return `  @ApiPropertyOptional({ description: '${escapeSingleQuote(field.label)}' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  ${field.name}?: number;`;
      }

      const decorators: string[] = [];
      if (field.required) {
        hasRequiredCreate = true;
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
        hasOptionalCreate = true;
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

  const imports: string[] = [`import { PageQueryDto } from '@/common/dto/page.dto';`];
  const swaggerNames = new Set<string>(['PartialType']);
  if (queryFields.length > 0) swaggerNames.add('ApiPropertyOptional');
  if (formFields.length > 0) {
    if (hasRequiredCreate) swaggerNames.add('ApiProperty');
    if (hasOptionalCreate) swaggerNames.add('ApiPropertyOptional');
  }
  const uniqueSwagger = [...swaggerNames].sort();
  imports.push(`import { ${uniqueSwagger.join(', ')} } from '@nestjs/swagger';`);
  if (needTypeTransform) imports.push(`import { Type } from 'class-transformer';`);
  if (validatorImports.size > 0) {
    imports.push(`import { ${[...validatorImports].sort().join(', ')} } from 'class-validator';`);
  }

  return `${generatedHeader(`${schema.businessName} DTO：分页查询条件与新增/编辑校验规则`)}
${imports.join('\n')}

export class Query${schema.entityName}Dto extends PageQueryDto {${queryBlocks ? `\n${queryBlocks}\n` : ''}}

export class Create${schema.entityName}Dto {${createBlocks ? `\n${createBlocks}\n` : ''}}

export class Update${schema.entityName}Dto extends PartialType(Create${schema.entityName}Dto) {}
`;
}

/** Service 模板 */
function renderService(schema: CodegenSchema, entityClass: string, entityImportPath: string): string {
  const alias = toCamelCase(schema.entityName) || 'resource';
  const repository = `${alias}Repository`;
  const queryFields = schema.fields.filter(
    (field) => field.query && !field.system && field.tsType !== 'Date'
  );

  const conditions = queryFields
    .map((field) => {
      if (field.tsType === 'number') {
        return `    if (query.${field.name} !== undefined) {
      builder.andWhere('${alias}.${field.columnName} = :${field.name}', { ${field.name}: query.${field.name} });
    }`;
      }
      return `    if (query.${field.name}) {
      builder.andWhere('${alias}.${field.columnName} LIKE :${field.name}', {
        ${field.name}: \`%\${query.${field.name}}%\`
      });
    }`;
    })
    .join('\n');

  return `${generatedHeader(`${schema.businessName}服务：分页查询、详情与增删改`)}
import { toPageResult } from '@/common/dto/page.dto';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Create${schema.entityName}Dto,
  Query${schema.entityName}Dto,
  Update${schema.entityName}Dto
} from './dto/${schema.resourceName}.dto';
import { ${entityClass} } from '${entityImportPath}';

@Injectable()
export class ${schema.entityName}Service {
  constructor(
    @InjectRepository(${entityClass}) private readonly ${repository}: Repository<${entityClass}>
  ) {}

  async list(query: Query${schema.entityName}Dto) {
    const builder = this.${repository}
      .createQueryBuilder('${alias}')
      .orderBy('${alias}.id', 'DESC')
      .skip(query.skip)
      .take(query.take);

${conditions ? `${conditions}\n\n` : ''}    const [list, total] = await builder.getManyAndCount();
    return toPageResult(list, total, query);
  }

  async detail(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${schema.businessName}不存在');
    return entity;
  }

  async create(dto: Create${schema.entityName}Dto) {
    return this.${repository}.save(this.${repository}.create(dto));
  }

  async update(id: number, dto: Update${schema.entityName}Dto) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${schema.businessName}不存在');
    Object.assign(entity, dto);
    return this.${repository}.save(entity);
  }

  async remove(id: number) {
    const entity = await this.${repository}.findOne({ where: { id } });
    if (!entity) throw BusinessException.notFound('${schema.businessName}不存在');
    await this.${repository}.remove(entity);
    return { success: true };
  }
}
`;
}

/** Controller 模板 */
function renderController(schema: CodegenSchema): string {
  const permPrefix = `${schema.moduleName}:${schema.resourceName}`;
  const tag = schema.moduleName === 'system' ? `系统-${schema.businessName}` : schema.businessName;
  return `${generatedHeader(`${schema.businessName}接口：分页查询与增删改`)}
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  Create${schema.entityName}Dto,
  Query${schema.entityName}Dto,
  Update${schema.entityName}Dto
} from './dto/${schema.resourceName}.dto';
import { ${schema.entityName}Service } from './${schema.resourceName}.service';

@ApiTags('${tag}')
@ApiBearerAuth()
@Controller('${schema.apiPath}')
export class ${schema.entityName}Controller {
  constructor(private readonly ${toCamelCase(schema.entityName)}Service: ${schema.entityName}Service) {}

  @Get()
  @Perms('${permPrefix}:list')
  @ApiOperation({ summary: '分页查询${schema.businessName}' })
  list(@Query() query: Query${schema.entityName}Dto) {
    return this.${toCamelCase(schema.entityName)}Service.list(query);
  }

  @Get(':id')
  @Perms('${permPrefix}:list')
  @ApiOperation({ summary: '${schema.businessName}详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.${toCamelCase(schema.entityName)}Service.detail(id);
  }

  @Post()
  @Perms('${permPrefix}:create')
  @Log('${schema.businessName}', '新增${schema.businessName}')
  @ApiOperation({ summary: '新增${schema.businessName}' })
  create(@Body() dto: Create${schema.entityName}Dto) {
    return this.${toCamelCase(schema.entityName)}Service.create(dto);
  }

  @Put(':id')
  @Perms('${permPrefix}:update')
  @Log('${schema.businessName}', '修改${schema.businessName}')
  @ApiOperation({ summary: '修改${schema.businessName}' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: Update${schema.entityName}Dto) {
    return this.${toCamelCase(schema.entityName)}Service.update(id, dto);
  }

  @Delete(':id')
  @Perms('${permPrefix}:delete')
  @Log('${schema.businessName}', '删除${schema.businessName}')
  @ApiOperation({ summary: '删除${schema.businessName}' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.${toCamelCase(schema.entityName)}Service.remove(id);
  }
}
`;
}

/** Module 模板 */
function renderModule(schema: CodegenSchema, entityClass: string, entityImportPath: string): string {
  return `${generatedHeader(`${schema.businessName}模块：注册 ${entityClass} 仓储并导出 ${schema.entityName}Service`)}
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ${entityClass} } from '${entityImportPath}';
import { ${schema.entityName}Controller } from './${schema.resourceName}.controller';
import { ${schema.entityName}Service } from './${schema.resourceName}.service';

@Module({
  imports: [TypeOrmModule.forFeature([${entityClass}])],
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
  const files: RenderedFile[] = [];

  if (!options.existingEntity) {
    files.push({
      path: `${baseDir}/entities/${schema.resourceName}.entity.ts`,
      parser: 'typescript',
      content: renderEntity(schema)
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
      content: renderService(schema, entityClass, entityImportPath)
    },
    {
      path: `${baseDir}/${schema.resourceName}.controller.ts`,
      parser: 'typescript',
      content: renderController(schema)
    },
    {
      path: `${baseDir}/${schema.resourceName}.module.ts`,
      parser: 'typescript',
      content: renderModule(schema, entityClass, entityImportPath)
    }
  );
  return files;
}
