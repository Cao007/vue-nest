/** 代码生成引擎自测：规则推断、模板产物、AST 幂等合并、写入与撤销、ZIP 打包。 */
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TableColumnMeta } from '../types';
import {
  applyGeneration,
  buildZip,
  createUnifiedDiff,
  inferSchema,
  listGenerationRecords,
  previewGeneration,
  rollbackGeneration
} from '../index';

function writeFixture(root: string, relativePath: string, content: string): void {
  const fullPath = join(root, relativePath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content, 'utf8');
}

function createWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'admin-codegen-test-'));
  writeFixture(
    root,
    'apps/server/src/app.module.ts',
    `import { Module } from '@nestjs/common';

@Module({
  imports: []
})
export class AppModule {}
`
  );
  writeFixture(
    root,
    'apps/server/src/database/seed.ts',
    `interface MenuSeed {
  key: string;
  parentKey?: string;
  name: string;
  type: 'dir' | 'menu' | 'button';
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
}

const MENU_SEEDS: MenuSeed[] = [
  {
    key: 'system',
    name: '系统管理',
    type: 'dir',
    path: '/system'
  }
];

export const seeds = MENU_SEEDS;
`
  );
  writeFixture(
    root,
    'apps/web/src/locales/zh-CN.ts',
    `export default {
  menu: {
    system: '系统管理'
  },
  system: {}
};
`
  );
  writeFixture(
    root,
    'apps/web/src/locales/en-US.ts',
    `import type { MessageSchema } from './schema';

const enUS: MessageSchema = {
  menu: {
    system: 'System'
  },
  system: {}
};

export default enUS;
`
  );
  writeFixture(
    root,
    'apps/web/src/locales/menu.ts',
    `const MENU_TITLE_KEYS: Record<string, string> = {
  '/system': 'menu.system'
};

export function getMenuTitleKey(path?: string): string | undefined {
  if (!path) return undefined;
  return MENU_TITLE_KEYS[path];
}
`
  );
  writeFixture(
    root,
    'apps/web/src/api/types.ts',
    `export interface PageParams {
  page?: number;
  pageSize?: number;
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}
`
  );
  return root;
}

const columns: TableColumnMeta[] = [
  {
    name: 'id',
    dataType: 'int',
    columnType: 'int unsigned',
    nullable: false,
    key: 'PRI',
    extra: 'auto_increment',
    defaultValue: null,
    comment: '',
    maxLength: null
  },
  {
    name: 'name',
    dataType: 'varchar',
    columnType: 'varchar(64)',
    nullable: false,
    key: '',
    extra: '',
    defaultValue: null,
    comment: '商品名称',
    maxLength: 64
  },
  {
    name: 'price',
    dataType: 'decimal',
    columnType: 'decimal(10,2)',
    nullable: false,
    key: '',
    extra: '',
    defaultValue: '0.00',
    comment: '价格',
    maxLength: null
  },
  {
    name: 'status',
    dataType: 'tinyint',
    columnType: 'tinyint',
    nullable: false,
    key: '',
    extra: '',
    defaultValue: '1',
    comment: '状态',
    maxLength: null
  },
  {
    name: 'remark',
    dataType: 'text',
    columnType: 'text',
    nullable: true,
    key: '',
    extra: '',
    defaultValue: null,
    comment: '备注',
    maxLength: 65535
  },
  {
    name: 'created_at',
    dataType: 'datetime',
    columnType: 'datetime',
    nullable: false,
    key: '',
    extra: '',
    defaultValue: null,
    comment: '创建时间',
    maxLength: null
  },
  {
    name: 'updated_at',
    dataType: 'datetime',
    columnType: 'datetime',
    nullable: false,
    key: '',
    extra: '',
    defaultValue: null,
    comment: '更新时间',
    maxLength: null
  }
];

async function run(): Promise<void> {
  // 1. 规则推断
  const schema = inferSchema({ name: 'biz_product', comment: '商品' }, columns);
  assert.equal(schema.moduleName, 'business');
  assert.equal(schema.resourceName, 'product');
  assert.equal(schema.entityName, 'Product');
  assert.equal(schema.apiPath, 'business/products');
  assert.equal(schema.parentMenuPath, '');
  const statusField = schema.fields.find((field) => field.name === 'status');
  assert.ok(statusField?.required === false && statusField.component === 'switch');
  const nameField = schema.fields.find((field) => field.name === 'name');
  assert.ok(nameField?.required && nameField.query && nameField.list);
  const remarkField = schema.fields.find((field) => field.name === 'remark');
  assert.ok(remarkField?.component === 'textarea' && remarkField.list === false);
  assert.equal(schema.fields.find((field) => field.name === 'createdAt')?.system, true);

  // 2. 预览：文件清单与合并内容
  const workspace = createWorkspace();
  try {
    const preview = await previewGeneration(schema, workspace);
    assert.equal(preview.warnings.length, 0);
    const paths = preview.files.map((file) => file.path);
    const expectedPaths = [
      'apps/server/src/modules/product/entities/product.entity.ts',
      'apps/server/src/modules/product/dto/product.dto.ts',
      'apps/server/src/modules/product/product.service.ts',
      'apps/server/src/modules/product/product.controller.ts',
      'apps/server/src/modules/product/product.module.ts',
      'apps/web/src/api/product.ts',
      'apps/web/src/views/business/product/index.vue',
      'apps/server/src/app.module.ts',
      'apps/server/src/database/seed.ts',
      'apps/web/src/locales/zh-CN.ts',
      'apps/web/src/locales/en-US.ts',
      'apps/web/src/locales/menu.ts',
      'apps/web/src/api/types.ts'
    ];
    for (const path of expectedPaths) assert.ok(paths.includes(path), `缺少生成文件：${path}`);
    assert.equal(preview.files.filter((file) => file.status === 'create').length, 7);
    assert.equal(preview.files.filter((file) => file.status === 'update').length, 6);

    const entity = preview.files.find((file) => file.path.endsWith('product.entity.ts'));
    assert.ok(entity?.content.includes("@Entity('biz_product')"));
    assert.ok(entity?.content.includes('@generated by admin-codegen'));
    const dto = preview.files.find((file) => file.path.endsWith('product.dto.ts'));
    assert.ok(dto?.content.includes('export class QueryProductDto extends PageQueryDto'));
    assert.ok(dto?.content.includes('export class CreateProductDto'));
    assert.ok(dto?.content.includes('export class UpdateProductDto extends PartialType(CreateProductDto)'));
    const controller = preview.files.find((file) => file.path.endsWith('product.controller.ts'));
    assert.ok(controller?.content.includes("@Controller('business/products')"));
    assert.ok(controller?.content.includes("@Perms('business:product:list')"));
    const appModule = preview.files.find((file) => file.path === 'apps/server/src/app.module.ts');
    assert.ok(
      appModule?.content.includes("import { ProductModule } from '@/modules/product/product.module';")
    );
    assert.ok(appModule?.content.includes('ProductModule'));
    const seed = preview.files.find((file) => file.path === 'apps/server/src/database/seed.ts');
    assert.ok(seed?.content.includes("key: 'business-product'"));
    assert.ok(seed?.content.includes("path: '/business/product'"));
    assert.ok(seed?.content.includes("permission: 'business:product:create'"));
    const zh = preview.files.find((file) => file.path === 'apps/web/src/locales/zh-CN.ts');
    assert.ok(zh?.content.includes('business:'));
    assert.ok(zh?.content.includes('product:'));
    assert.ok(zh?.content.includes("businessProduct: '商品'"));
    const menu = preview.files.find((file) => file.path === 'apps/web/src/locales/menu.ts');
    assert.ok(menu?.content.includes("'/business/product': 'menu.businessProduct'"));
    const types = preview.files.find((file) => file.path === 'apps/web/src/api/types.ts');
    assert.ok(types?.content.includes('export interface ProductItem'));
    assert.ok(types?.content.includes('createdAt: string'));

    // 3. 写入后再次预览应全部无变化（幂等）
    const applied = await applyGeneration(schema, workspace);
    assert.ok(applied.record.files.length > 0);
    assert.ok(existsSync(join(workspace, 'apps/server/src/modules/product/entities/product.entity.ts')));
    const secondPreview = await previewGeneration(schema, workspace);
    for (const file of secondPreview.files) {
      assert.equal(file.status, 'unchanged', `重复生成不幂等：${file.path}`);
    }

    // 4. 手工修改生成文件后识别为冲突；覆盖写入后可撤销恢复
    const entityPath = join(workspace, 'apps/server/src/modules/product/entities/product.entity.ts');
    writeFileSync(entityPath, '// 手工维护的实体\nexport class Product {}\n', 'utf8');
    const conflictPreview = await previewGeneration(schema, workspace);
    const conflictFile = conflictPreview.files.find((file) => file.path.endsWith('product.entity.ts'));
    assert.equal(conflictFile?.status, 'conflict');
    await assert.rejects(() => applyGeneration(schema, workspace), /不是生成产物/);
    const overwritten = await applyGeneration(schema, workspace, { overwrite: true });
    assert.ok(readFileSync(entityPath, 'utf8').includes('@generated by admin-codegen'));
    await rollbackGeneration(overwritten.record.id, workspace);
    assert.ok(readFileSync(entityPath, 'utf8').includes('手工维护的实体'));

    // 5. 安全撤销：生成后文件被其他任务修改时拒绝撤销，避免覆盖他人改动
    const records = await listGenerationRecords(workspace);
    const first = records.find((record) => record.id === applied.record.id);
    assert.ok(first && !first.rolledBackAt);
    await assert.rejects(() => rollbackGeneration(applied.record.id, workspace), /已被修改/);

    // 6. 正常撤销首次生成：恢复共享文件并删除新建文件
    const rollbackWorkspace = createWorkspace();
    try {
      const fresh = await applyGeneration(schema, rollbackWorkspace);
      const freshEntityPath = join(
        rollbackWorkspace,
        'apps/server/src/modules/product/entities/product.entity.ts'
      );
      await rollbackGeneration(fresh.record.id, rollbackWorkspace);
      assert.equal(existsSync(freshEntityPath), false);
      const seedAfterRollback = readFileSync(
        join(rollbackWorkspace, 'apps/server/src/database/seed.ts'),
        'utf8'
      );
      assert.ok(!seedAfterRollback.includes('business-product'));
      const zhAfterRollback = readFileSync(join(rollbackWorkspace, 'apps/web/src/locales/zh-CN.ts'), 'utf8');
      assert.ok(!zhAfterRollback.includes('businessProduct'));
    } finally {
      rmSync(rollbackWorkspace, { recursive: true, force: true });
    }

    // 7. ZIP 打包
    const zip = await buildZip(schema, workspace);
    assert.ok(zip.length > 0);
    assert.equal(zip[0], 0x50);
    assert.equal(zip[1], 0x4b);

    // 8. 差异工具
    const diff = createUnifiedDiff('demo.ts', 'a\nb\n', 'a\nc\n');
    assert.ok(diff.includes('-b'));
    assert.ok(diff.includes('+c'));
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }

  // 9. M2：字典 + 关联字段 + Excel 导入导出 + 上级目录自动建 seed + 模板版本
  {
    const m2Workspace = createWorkspace();
    try {
      const m2Schema = inferSchema({ name: 'biz_product', comment: '商品' }, columns, {
        dictCodes: ['status']
      });
      m2Schema.excel = true;
      m2Schema.parentMenuPath = '/business';
      m2Schema.parentMenuName = '业务管理';
      const status = m2Schema.fields.find((field) => field.name === 'status');
      assert.equal(status?.dictCode, 'status');
      const nameField = m2Schema.fields.find((field) => field.name === 'name');
      if (nameField) {
        nameField.relation = {
          tableName: 'biz_category',
          apiPath: 'business/categorys',
          labelField: 'name'
        };
      }

      const preview = await previewGeneration(m2Schema, m2Workspace);
      assert.equal(preview.warnings.length, 0);
      const paths = preview.files.map((file) => file.path);
      assert.ok(paths.includes('apps/server/src/modules/product/product.excel.ts'));
      const entity = preview.files.find((file) => file.path.endsWith('product.entity.ts'));
      assert.ok(entity?.content.includes('codegen: v2.0.0 schema:'));
      const controller = preview.files.find((file) => file.path.endsWith('product.controller.ts'));
      assert.ok(controller?.content.includes("@Post('export')"));
      assert.ok(controller?.content.includes("@Perms('business:product:export')"));
      assert.ok(controller?.content.includes("@Perms('business:product:import')"));
      const service = preview.files.find((file) => file.path.endsWith('product.service.ts'));
      assert.ok(service?.content.includes('exportExcel'));
      assert.ok(service?.content.includes('importExcel'));
      const moduleFile = preview.files.find((file) => file.path.endsWith('product.module.ts'));
      assert.ok(moduleFile?.content.includes('ExcelModule'));
      const seed = preview.files.find((file) => file.path === 'apps/server/src/database/seed.ts');
      assert.ok(seed?.content.includes("key: 'business'"));
      assert.ok(seed?.content.includes('业务管理'));
      assert.ok(seed?.content.includes("permission: 'business:product:export'"));
      assert.ok(seed?.content.includes("permission: 'business:product:import'"));
      const api = preview.files.find((file) => file.path === 'apps/web/src/api/product.ts');
      assert.ok(api?.content.includes('importProducts'));
      assert.ok(api?.content.includes('listProductNameOptions'));
      const view = preview.files.find((file) => file.path.endsWith('index.vue'));
      assert.ok(view?.content.includes('DictTag'));
      assert.ok(view?.content.includes('relationLabel'));
      assert.ok(view?.content.includes('handleImportSubmit'));

      const applied = await applyGeneration(m2Schema, m2Workspace);
      assert.equal(applied.record.generatorVersion, '2.0.0');
      assert.ok(applied.record.schemaHash && applied.record.files.every((file) => file.hash));
      await rollbackGeneration(applied.record.id, m2Workspace);
    } finally {
      rmSync(m2Workspace, { recursive: true, force: true });
    }
  }

  // 10. M2：树形表推断与模板
  {
    const treeWorkspace = createWorkspace();
    try {
      const treeColumns: TableColumnMeta[] = [
        columns[0],
        { ...columns[1], name: 'name', columnType: 'varchar(64)' },
        {
          ...columns[0],
          name: 'parent_id',
          columnType: 'int',
          defaultValue: '0',
          comment: '上级ID'
        },
        columns[5]
      ];
      const treeSchema = inferSchema({ name: 'biz_category', comment: '分类' }, treeColumns);
      assert.deepEqual(treeSchema.tree, { parentField: 'parentId', labelField: 'name' });
      const preview = await previewGeneration(treeSchema, treeWorkspace);
      const service = preview.files.find((file) => file.path.endsWith('category.service.ts'));
      assert.ok(service?.content.includes('buildTree'));
      assert.ok(service?.content.includes('assertParentAvailable'));
      const view = preview.files.find((file) => file.path.endsWith('index.vue'));
      assert.ok(view?.content.includes('row-key="id"'));
      assert.ok(view?.content.includes(':tree-props="{ children: \'children\' }"'));
      assert.ok(view?.content.includes('el-tree-select'));
      const types = preview.files.find((file) => file.path === 'apps/web/src/api/types.ts');
      assert.ok(types?.content.includes('children?: CategoryItem[];'));
    } finally {
      rmSync(treeWorkspace, { recursive: true, force: true });
    }
  }

  // 11. M2：主子表模板
  {
    const childWorkspace = createWorkspace();
    try {
      const orderSchema = inferSchema({ name: 'biz_order', comment: '订单' }, [
        columns[0],
        columns[1],
        columns[5]
      ]);
      orderSchema.children = [
        {
          tableName: 'biz_order_item',
          resourceName: 'order-item',
          entityName: 'OrderItem',
          businessName: '订单明细',
          businessNameEn: 'Order Item',
          foreignKey: 'orderId',
          foreignKeyColumn: 'order_id',
          foreignKeyType: 'int',
          fields: inferSchema({ name: 'biz_order_item', comment: '订单明细' }, [
            columns[0],
            columns[1],
            columns[2],
            columns[5]
          ]).fields.filter((field) => !field.system)
        }
      ];
      const preview = await previewGeneration(orderSchema, childWorkspace);
      const paths = preview.files.map((file) => file.path);
      assert.ok(paths.includes('apps/server/src/modules/order/entities/order-item.entity.ts'));
      const dto = preview.files.find((file) => file.path.endsWith('order.dto.ts'));
      assert.ok(dto?.content.includes('export class CreateOrderItemDto'));
      assert.ok(dto?.content.includes('children?: CreateOrderItemDto[]'));
      const service = preview.files.find((file) => file.path.endsWith('order.service.ts'));
      assert.ok(service?.content.includes('saveChildren'));
      assert.ok(service?.content.includes('this.dataSource.transaction'));
      const types = preview.files.find((file) => file.path === 'apps/web/src/api/types.ts');
      assert.ok(types?.content.includes('export interface OrderItemItem'));
      assert.ok(types?.content.includes('children?: OrderItemItem[];'));
      const view = preview.files.find((file) => file.path.endsWith('index.vue'));
      assert.ok(view?.content.includes('addChild'));
      assert.ok(view?.content.includes('childrenTitle'));

      const applied = await applyGeneration(orderSchema, childWorkspace);
      await rollbackGeneration(applied.record.id, childWorkspace);
    } finally {
      rmSync(childWorkspace, { recursive: true, force: true });
    }
  }

  // 12. 已有手写实体时跳过实体生成
  {
    const legacyWorkspace = createWorkspace();
    try {
      writeFixture(
        legacyWorkspace,
        'apps/server/src/modules/legacy/entities/legacy-product.entity.ts',
        `import { BaseEntity } from '@/common/entities/base.entity';
import { Column, Entity } from 'typeorm';

@Entity('biz_product')
export class LegacyProduct extends BaseEntity {
  @Column({ length: 64, comment: '商品名称' })
  name: string;
}
`
      );
      const preview = await previewGeneration(schema, legacyWorkspace);
      assert.ok(!preview.files.some((file) => file.path.endsWith('product.entity.ts')));
      assert.ok(preview.warnings.some((warning) => warning.includes('LegacyProduct')));
      const service = preview.files.find((file) => file.path.endsWith('product.service.ts'));
      assert.ok(
        service?.content.includes(
          "import { LegacyProduct } from '@/modules/legacy/entities/legacy-product.entity';"
        )
      );
      assert.ok(service?.content.includes('Repository<LegacyProduct>'));
    } finally {
      rmSync(legacyWorkspace, { recursive: true, force: true });
    }
  }

  // 13. 模板注入防护：非法业务名/列类型/数字默认值被拒绝，字段标签中的引号与换行被安全转义
  {
    const securityWorkspace = createWorkspace();
    try {
      const baseSchema = inferSchema({ name: 'biz_product', comment: '商品' }, columns);
      await assert.rejects(
        () =>
          previewGeneration({ ...baseSchema, businessName: "商品'); process.exit(1);//" }, securityWorkspace),
        /业务名不合法/
      );
      await assert.rejects(
        () =>
          previewGeneration(
            {
              ...baseSchema,
              fields: baseSchema.fields.map((field) =>
                field.name === 'name' ? { ...field, columnType: 'int); process.exit(1);//' } : field
              )
            },
            securityWorkspace
          ),
        /列类型不合法/
      );
      await assert.rejects(
        () =>
          previewGeneration(
            {
              ...baseSchema,
              fields: baseSchema.fields.map((field) =>
                field.name === 'status' ? { ...field, defaultValue: '0); process.exit(1);//' } : field
              )
            },
            securityWorkspace
          ),
        /数字字段默认值不合法/
      );
      const safeSchema = {
        ...baseSchema,
        fields: baseSchema.fields.map((field) =>
          field.name === 'name' ? { ...field, label: "名称'); process.exit(1);//\n*/" } : field
        )
      };
      const preview = await previewGeneration(safeSchema, securityWorkspace);
      const entity = preview.files.find((file) => file.path.endsWith('product.entity.ts'));
      const dto = preview.files.find((file) => file.path.endsWith('product.dto.ts'));
      const escapedLabel = `"名称'); process.exit(1);//\\n*/"`;
      assert.ok(entity?.content.includes(escapedLabel));
      assert.ok(dto?.content.includes(escapedLabel));
    } finally {
      rmSync(securityWorkspace, { recursive: true, force: true });
    }
  }

  // 14. 写入中途失败：已处理的文件必须全部还原（新建的删除、被覆盖的恢复），且不留下生成记录
  {
    const failWorkspace = createWorkspace();
    try {
      const viewPath = join(failWorkspace, 'apps/web/src/views/business/product/index.vue');
      // 把视图文件换成指向不存在目录的符号链接：写入该路径必然失败，且它位于写入顺序靠后的位置
      const blockView = (): void => {
        rmSync(dirname(viewPath), { recursive: true, force: true });
        mkdirSync(dirname(viewPath), { recursive: true });
        symlinkSync(join(dirname(viewPath), 'missing/index.vue'), viewPath);
      };

      // 新建文件：失败后必须删除，且共享文件与记录不受影响
      blockView();
      await assert.rejects(() => applyGeneration(schema, failWorkspace));
      const entityPath = join(failWorkspace, 'apps/server/src/modules/product/entities/product.entity.ts');
      assert.equal(existsSync(entityPath), false);
      assert.equal(existsSync(join(failWorkspace, 'apps/web/src/api/product.ts')), false);
      assert.equal((await listGenerationRecords(failWorkspace)).length, 0);
      const seed = readFileSync(join(failWorkspace, 'apps/server/src/database/seed.ts'), 'utf8');
      assert.ok(!seed.includes('business-product'));

      // 被覆盖文件：失败后必须恢复原内容
      rmSync(dirname(viewPath), { recursive: true, force: true });
      await applyGeneration(schema, failWorkspace);
      const entityBefore = readFileSync(entityPath, 'utf8');
      blockView();
      await assert.rejects(() => applyGeneration({ ...schema, businessName: '商品二' }, failWorkspace));
      assert.equal(readFileSync(entityPath, 'utf8'), entityBefore);
    } finally {
      rmSync(failWorkspace, { recursive: true, force: true });
    }
  }

  // 15. 跨表同名资源：已生成 biz_product 后再生成 sys_product 必须报错，而不是静默覆盖
  {
    const conflictWorkspace = createWorkspace();
    try {
      const bizSchema = inferSchema({ name: 'biz_product', comment: '商品' }, columns);
      await applyGeneration(bizSchema, conflictWorkspace);
      const sysSchema = inferSchema({ name: 'sys_product', comment: '系统商品' }, columns);
      await assert.rejects(() => previewGeneration(sysSchema, conflictWorkspace), /数据表 biz_product/);
      await assert.rejects(() => applyGeneration(sysSchema, conflictWorkspace), /数据表 biz_product/);
      const entity = readFileSync(
        join(conflictWorkspace, 'apps/server/src/modules/product/entities/product.entity.ts'),
        'utf8'
      );
      assert.ok(entity.includes("@Entity('biz_product')"));

      // 模块目录没有生成实体时，按接口路径识别其他模块的同名接口文件
      rmSync(join(conflictWorkspace, 'apps/server/src/modules/product'), { recursive: true, force: true });
      await assert.rejects(() => previewGeneration(sysSchema, conflictWorkspace), /接口 business\/products/);
    } finally {
      rmSync(conflictWorkspace, { recursive: true, force: true });
    }
  }

  // 16. 生成的 Excel 导入接口必须带体积与文件数限制
  {
    const excelWorkspace = createWorkspace();
    try {
      const excelSchema = inferSchema({ name: 'biz_product', comment: '商品' }, columns);
      excelSchema.excel = true;
      const preview = await previewGeneration(excelSchema, excelWorkspace);
      const controller = preview.files.find((file) => file.path.endsWith('product.controller.ts'));
      assert.ok(
        controller?.content.includes(
          "FileInterceptor('file', { limits: { fileSize: EXCEL_MAX_IMPORT_FILE_SIZE, files: 1 } })"
        )
      );
      assert.ok(
        controller?.content.includes(
          "import { EXCEL_MAX_IMPORT_FILE_SIZE } from '@/common/excel/excel.types';"
        )
      );
    } finally {
      rmSync(excelWorkspace, { recursive: true, force: true });
    }
  }

  console.log('codegen tests passed');
}

run().catch((error: Error) => {
  console.error(error);
  process.exitCode = 1;
});
