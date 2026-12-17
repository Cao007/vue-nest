/** 代码生成 DTO：表清单查询、JSON 导入 Schema 与预览外层的校验规则。 */
import type { CodegenFieldComponent, CodegenFieldType } from '@admin/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator';

const FIELD_TYPES: CodegenFieldType[] = ['string', 'number', 'boolean', 'Date'];
const FIELD_COMPONENTS: CodegenFieldComponent[] = ['input', 'textarea', 'number', 'switch', 'datetime'];

/** 字段外键关联配置校验 */
export class CodegenRelationDto {
  @ApiProperty({ description: '关联目标表名' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, { message: '关联表名仅支持小写字母、数字、下划线' })
  tableName: string;

  @ApiProperty({ description: '关联目标列表接口路径' })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)+$/, { message: '关联接口路径格式不正确' })
  apiPath: string;

  @ApiProperty({ description: '关联下拉展示字段（目标实体属性名）' })
  @IsString()
  @Matches(/^[a-z][A-Za-z0-9]*$/, { message: '关联展示字段需为小驼峰格式' })
  labelField: string;
}

/** 树形配置校验 */
export class CodegenTreeDto {
  @ApiProperty({ description: '父节点字段名（实体属性名）' })
  @IsString()
  @Matches(/^[a-z][A-Za-z0-9]*$/, { message: '树形父字段需为小驼峰格式' })
  parentField: string;

  @ApiProperty({ description: '节点显示字段名（实体属性名）' })
  @IsString()
  @Matches(/^[a-z][A-Za-z0-9]*$/, { message: '树形显示字段需为小驼峰格式' })
  labelField: string;
}

/** 表清单查询参数 */
export class QueryCodegenTablesDto {
  @ApiPropertyOptional({ description: '表名/注释模糊搜索' })
  @IsOptional()
  @IsString()
  keyword?: string;
}

/** 字段生成配置校验 */
export class CodegenFieldDto {
  @ApiProperty({ description: '数据库列名' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, { message: '列名仅支持小写字母、数字、下划线' })
  columnName: string;

  @ApiProperty({ description: 'MySQL 完整列类型，如 varchar(64)' })
  @IsString()
  @MaxLength(128)
  @Matches(/^[a-z]+(?:\([^)]*\))?(?:\s+unsigned)?$/i, { message: '列类型格式不正确' })
  columnType: string;

  @ApiProperty({ description: '实体属性名（小驼峰）' })
  @IsString()
  @Matches(/^[a-z][A-Za-z0-9]*$/, { message: '字段名需为小驼峰格式' })
  name: string;

  @ApiProperty({ description: '中文标签' })
  @IsString()
  @IsNotEmpty({ message: '字段标签不能为空' })
  @MaxLength(64)
  label: string;

  @ApiProperty({ description: '英文标签' })
  @IsString()
  @MaxLength(128)
  labelEn: string;

  @ApiProperty({ enum: FIELD_TYPES, description: 'TypeScript 类型' })
  @IsIn(FIELD_TYPES)
  tsType: CodegenFieldType;

  @ApiProperty({ enum: FIELD_COMPONENTS, description: '表单组件' })
  @IsIn(FIELD_COMPONENTS)
  component: CodegenFieldComponent;

  @ApiPropertyOptional({ description: '字符串最大长度' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxLength?: number;

  @ApiProperty({ description: '是否必填' })
  @IsBoolean()
  required: boolean;

  @ApiProperty({ description: '是否列表展示' })
  @IsBoolean()
  list: boolean;

  @ApiProperty({ description: '是否作为查询条件' })
  @IsBoolean()
  query: boolean;

  @ApiProperty({ description: '是否进入新增/编辑表单与 DTO' })
  @IsBoolean()
  form: boolean;

  @ApiProperty({ description: '是否系统字段（主键/时间列）' })
  @IsBoolean()
  system: boolean;

  @ApiProperty({ description: '数据库列是否可空' })
  @IsBoolean()
  nullable: boolean;

  @ApiPropertyOptional({ description: '数据库默认值' })
  @IsOptional()
  @IsString()
  defaultValue?: string | null;

  @ApiPropertyOptional({ description: '绑定的字典编码' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dictCode?: string | null;

  @ApiPropertyOptional({ type: CodegenRelationDto, description: '外键关联配置' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodegenRelationDto)
  relation?: CodegenRelationDto | null;
}

/** 主子表的子表配置校验 */
export class CodegenChildDto {
  @ApiProperty({ description: '子表表名' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, { message: '子表表名仅支持小写字母、数字、下划线' })
  tableName: string;

  @ApiProperty({ description: '子资源标识（短横线命名）' })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]*$/, { message: '子表资源标识需为小写字母、数字、中划线' })
  resourceName: string;

  @ApiProperty({ description: '子实体类名（大驼峰）' })
  @IsString()
  @Matches(/^[A-Z][A-Za-z0-9]*$/, { message: '子表实体类名需为大驼峰格式' })
  entityName: string;

  @ApiProperty({ description: '子表中文业务名' })
  @IsString()
  @IsNotEmpty({ message: '子表业务名不能为空' })
  @MaxLength(64)
  @Matches(/^[^\u0000-\u001f\u007f\u2028\u2029'"`\\]+$/, { message: '子表业务名包含非法字符' })
  businessName: string;

  @ApiProperty({ description: '子表英文业务名' })
  @IsString()
  @MaxLength(128)
  @Matches(/^[^\u0000-\u001f\u007f\u2028\u2029'"`\\]*$/, { message: '子表英文业务名包含非法字符' })
  businessNameEn: string;

  @ApiProperty({ description: '外键属性名（小驼峰）' })
  @IsString()
  @Matches(/^[a-z][A-Za-z0-9]*$/, { message: '子表外键字段需为小驼峰格式' })
  foreignKey: string;

  @ApiProperty({ description: '外键列名（下划线命名）' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, { message: '子表外键列名仅支持小写字母、数字、下划线' })
  foreignKeyColumn: string;

  @ApiPropertyOptional({ description: '外键列类型，默认 int' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  foreignKeyType?: string;

  @ApiProperty({ type: [CodegenFieldDto], description: '子表字段配置' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodegenFieldDto)
  fields: CodegenFieldDto[];
}

/** 资源生成配置校验 */
export class CodegenSchemaDto {
  @ApiProperty({ description: '数据库表名' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]*$/, { message: '表名仅支持小写字母、数字、下划线' })
  tableName: string;

  @ApiProperty({ description: '表注释' })
  @IsString()
  @MaxLength(255)
  tableComment: string;

  @ApiProperty({ description: '模块标识，如 system' })
  @IsString()
  @Matches(/^[a-z][a-z0-9]*$/, { message: '模块标识需以小写字母开头，仅包含小写字母与数字' })
  moduleName: string;

  @ApiProperty({ description: '资源标识（短横线命名），如 product-type' })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]*$/, { message: '资源标识需以小写字母开头，仅包含小写字母、数字、中划线' })
  resourceName: string;

  @ApiProperty({ description: '实体类名（大驼峰）' })
  @IsString()
  @Matches(/^[A-Z][A-Za-z0-9]*$/, { message: '实体类名需为大驼峰格式' })
  entityName: string;

  @ApiProperty({ description: '中文业务名' })
  @IsString()
  @IsNotEmpty({ message: '业务名不能为空' })
  @MaxLength(64)
  @Matches(/^[^\u0000-\u001f\u007f\u2028\u2029'"`\\]+$/, { message: '业务名包含非法字符' })
  businessName: string;

  @ApiProperty({ description: '英文业务名' })
  @IsString()
  @MaxLength(128)
  @Matches(/^[^\u0000-\u001f\u007f\u2028\u2029'"`\\]*$/, { message: '英文业务名包含非法字符' })
  businessNameEn: string;

  @ApiProperty({ description: '接口路径前缀，如 business/products' })
  @IsString()
  @Matches(/^[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)+$/, {
    message: '接口路径需为小写字母/数字/中划线组成的分段路径，如 system/products'
  })
  apiPath: string;

  @ApiProperty({ description: '前端路由地址，如 /business/product' })
  @IsString()
  @Matches(/^\/[a-z][a-z0-9/-]*$/, { message: '路由地址需以 / 开头，仅包含小写字母、数字、中划线' })
  routePath: string;

  @ApiProperty({ description: '上级菜单 path，空串表示顶级菜单' })
  @IsString()
  parentMenuPath: string;

  @ApiPropertyOptional({ description: '上级菜单名称：用于自动补建目录种子' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  parentMenuName?: string;

  @ApiProperty({ description: '菜单图标' })
  @IsString()
  @MaxLength(64)
  menuIcon: string;

  @ApiProperty({ description: '菜单排序' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  menuSort: number;

  @ApiProperty({ type: [CodegenFieldDto], description: '字段配置列表' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodegenFieldDto)
  fields: CodegenFieldDto[];

  @ApiPropertyOptional({ description: '是否生成 Excel 导入导出与模板' })
  @IsOptional()
  @IsBoolean()
  excel?: boolean;

  @ApiPropertyOptional({ type: CodegenTreeDto, description: '树形表配置' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CodegenTreeDto)
  tree?: CodegenTreeDto | null;

  @ApiPropertyOptional({ type: [CodegenChildDto], description: '主子表子表配置' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodegenChildDto)
  children?: CodegenChildDto[];
}

/** 预览 / 下载请求体 */
export class PreviewCodegenDto {
  @ApiProperty({ type: CodegenSchemaDto, description: '资源生成配置' })
  @ValidateNested()
  @Type(() => CodegenSchemaDto)
  schema: CodegenSchemaDto;
}

/** 写入项目请求体 */
export class ApplyCodegenDto extends PreviewCodegenDto {
  @ApiPropertyOptional({ description: '是否覆盖已存在且非生成产物的文件', default: false })
  @IsOptional()
  @IsBoolean()
  overwrite?: boolean;
}
