/**
 * 共享文件 AST 合并：对 app.module.ts / seed.ts / locales / menu.ts / api/types.ts 做锚点级插入，
 * 重复生成不会重复追加，用户手工维护的其余代码不受影响。
 */
import type { CodegenSchema } from '@admin/shared';
import { Node, ObjectLiteralExpression, Project, PropertyAssignment, SourceFile } from 'ts-morph';
import {
  buildResourceLocale,
  escapeSingleQuote,
  getMenuLocaleKey,
  getMenuLocaleProp,
  toTsLiteral
} from './templates/common';
import { buildItemInterfaceProperties } from './templates/frontend';

/** 创建内存中的 ts-morph 工程（不读写磁盘） */
function createSource(content: string, fileName = 'file.ts'): SourceFile {
  const project = new Project({ useInMemoryFileSystem: true });
  return project.createSourceFile(fileName, content);
}

/** 按属性名读取对象字面量上的属性赋值节点（兼容字符串字面量属性名，如 '/system/product'） */
function getPropertyAssignment(
  object: ObjectLiteralExpression,
  name: string
): PropertyAssignment | undefined {
  for (const property of object.getProperties()) {
    if (!Node.isPropertyAssignment(property)) continue;
    const nameNode = property.getNameNode();
    const propertyName = Node.isStringLiteral(nameNode) ? nameNode.getLiteralValue() : property.getName();
    if (propertyName === name) return property;
  }
  return undefined;
}

/** 读取对象属性的字符串字面量值 */
function readStringProperty(object: ObjectLiteralExpression, name: string): string | undefined {
  const property = getPropertyAssignment(object, name);
  const initializer = property?.getInitializer();
  return initializer && Node.isStringLiteral(initializer) ? initializer.getLiteralValue() : undefined;
}

/** 对象属性名：合法标识符直接输出，其余（如带中划线的资源标识）加引号 */
function propertyName(name: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : `'${escapeSingleQuote(name)}'`;
}

/** 在 app.module.ts 中注册新模块（import + imports 数组） */
export function mergeAppModule(content: string, schema: CodegenSchema): string {
  const source = createSource(content, 'app.module.ts');
  const moduleClassName = `${schema.entityName}Module`;
  const moduleSpecifier = `@/modules/${schema.resourceName}/${schema.resourceName}.module`;

  const hasImport = source
    .getImportDeclarations()
    .some((declaration) => declaration.getModuleSpecifierValue() === moduleSpecifier);
  if (!hasImport) {
    source.addImportDeclaration({ moduleSpecifier, namedImports: [moduleClassName] });
  }

  const appModule = source.getClass('AppModule');
  if (!appModule) throw new Error('app.module.ts 中未找到 AppModule 类');
  const decorator = appModule.getDecorators().find((item) => item.getName() === 'Module');
  const callExpression = decorator?.getCallExpression();
  const configArg = callExpression?.getArguments()[0];
  if (!configArg || !Node.isObjectLiteralExpression(configArg)) {
    throw new Error('app.module.ts 中 @Module 配置不是对象字面量');
  }
  const importsProperty = getPropertyAssignment(configArg, 'imports');
  const importsInitializer = importsProperty?.getInitializer();
  if (!importsInitializer || !Node.isArrayLiteralExpression(importsInitializer)) {
    throw new Error('app.module.ts 中 @Module 缺少 imports 数组');
  }
  const exists = importsInitializer.getElements().some((element) => element.getText() === moduleClassName);
  if (!exists) importsInitializer.addElement(moduleClassName);

  return source.getFullText();
}

/** 菜单/按钮种子结构（字段与 seed.ts 的 MenuSeed 对齐） */
interface MenuSeedSnippet {
  key: string;
  parentKey?: string;
  name: string;
  type: 'menu' | 'button';
  path?: string;
  component?: string;
  icon?: string;
  permission?: string;
  sort?: number;
}

/** 构建需要插入 seed.ts 的菜单/按钮种子（不含已存在的项由合并函数过滤） */
function buildMenuSeeds(schema: CodegenSchema, parentKey?: string): MenuSeedSnippet[] {
  const key = `${schema.moduleName}-${schema.resourceName}`;
  const permPrefix = `${schema.moduleName}:${schema.resourceName}`;
  const menu: MenuSeedSnippet = {
    key,
    ...(parentKey ? { parentKey } : {}),
    name: schema.businessName,
    type: 'menu',
    path: schema.routePath,
    component: `${schema.moduleName}/${schema.resourceName}/index`,
    icon: schema.menuIcon || 'Document',
    permission: `${permPrefix}:list`,
    sort: schema.menuSort
  };
  const buttonDefs = [
    { suffix: 'create', label: '新增', sort: 1 },
    { suffix: 'update', label: '编辑', sort: 2 },
    { suffix: 'delete', label: '删除', sort: 3 },
    ...(schema.excel
      ? [
          { suffix: 'export', label: '导出', sort: 4 },
          { suffix: 'import', label: '导入', sort: 5 }
        ]
      : [])
  ];
  const buttons: MenuSeedSnippet[] = buttonDefs.map((item) => ({
    key: `${key}-${item.suffix}`,
    parentKey: key,
    name: `${item.label}${schema.businessName}`,
    type: 'button',
    permission: `${permPrefix}:${item.suffix}`,
    sort: item.sort
  }));
  return [menu, ...buttons];
}

/** 在 seed.ts 的 MENU_SEEDS 中追加缺失的菜单与按钮权限 */
export function mergeSeed(content: string, schema: CodegenSchema): { content: string; warnings: string[] } {
  const warnings: string[] = [];
  const source = createSource(content, 'seed.ts');
  const declaration = source.getVariableDeclaration('MENU_SEEDS');
  const initializer = declaration?.getInitializer();
  if (!initializer || !Node.isArrayLiteralExpression(initializer)) {
    throw new Error('seed.ts 中未找到 MENU_SEEDS 数组');
  }
  const entries = initializer
    .getElements()
    .filter((element): element is ObjectLiteralExpression => Node.isObjectLiteralExpression(element));

  const existingPaths = new Set(entries.map((entry) => readStringProperty(entry, 'path')).filter(Boolean));
  const existingPermissions = new Set(
    entries.map((entry) => readStringProperty(entry, 'permission')).filter(Boolean)
  );
  const existingKeys = new Set(entries.map((entry) => readStringProperty(entry, 'key')).filter(Boolean));

  let parentKey: string | undefined;
  if (schema.parentMenuPath) {
    const parentEntry = entries.find((entry) => readStringProperty(entry, 'path') === schema.parentMenuPath);
    parentKey = parentEntry ? readStringProperty(parentEntry, 'key') : undefined;
    if (!parentKey) {
      // 上级菜单来自数据库且不在 seed.ts 中时，若前端提供了目录名则自动补建目录种子，避免退化为顶级菜单
      const dirKey = schema.parentMenuPath.replace(/^\//, '').replace(/\//g, '-');
      if (schema.parentMenuName && dirKey && !existingKeys.has(dirKey)) {
        initializer.addElement(
          toTsLiteral({
            key: dirKey,
            name: schema.parentMenuName,
            type: 'dir',
            path: schema.parentMenuPath,
            icon: 'Folder',
            sort: 10
          })
        );
        existingKeys.add(dirKey);
        existingPaths.add(schema.parentMenuPath);
        parentKey = dirKey;
      } else if (schema.parentMenuName && dirKey) {
        parentKey = dirKey;
      } else {
        warnings.push(
          `未在 seed.ts 的 MENU_SEEDS 中找到路径 ${schema.parentMenuPath} 的上级菜单，新菜单将作为顶级菜单插入，请生成后手工调整 parentKey`
        );
      }
    }
  }

  for (const seed of buildMenuSeeds(schema, parentKey)) {
    if (seed.type === 'menu') {
      if (existingPaths.has(seed.path ?? '') || existingKeys.has(seed.key)) continue;
      existingPaths.add(seed.path ?? '');
      existingKeys.add(seed.key);
    } else {
      if (existingPermissions.has(seed.permission ?? '')) continue;
      existingPermissions.add(seed.permission ?? '');
    }
    initializer.addElement(toTsLiteral(seed));
  }

  return { content: source.getFullText(), warnings };
}

/** 定位语言包文件的根对象（兼容 export default {...} 与 const locale = {...}; export default locale） */
function getLocaleRootObject(source: SourceFile): ObjectLiteralExpression {
  const exportAssignment = source.getExportAssignments()[0];
  if (exportAssignment) {
    const expression = exportAssignment.getExpression();
    if (Node.isObjectLiteralExpression(expression)) return expression;
    if (Node.isIdentifier(expression)) {
      const declaration = source.getVariableDeclaration(expression.getText());
      const initializer = declaration?.getInitializer();
      if (initializer && Node.isObjectLiteralExpression(initializer)) return initializer;
    }
  }
  for (const statement of source.getVariableStatements()) {
    for (const declaration of statement.getDeclarations()) {
      const initializer = declaration.getInitializer();
      if (initializer && Node.isObjectLiteralExpression(initializer)) return initializer;
    }
  }
  throw new Error('语言包文件中未找到根对象字面量');
}

/** 在语言包中写入资源文案子树与菜单标题 */
export function mergeLocale(content: string, schema: CodegenSchema, locale: 'zh' | 'en'): string {
  const source = createSource(content, `${locale}.ts`);
  const root = getLocaleRootObject(source);
  const resourceLocale = buildResourceLocale(schema);
  const valueText = toTsLiteral(locale === 'zh' ? resourceLocale.zh : resourceLocale.en);

  const moduleProperty = getPropertyAssignment(root, schema.moduleName);
  if (!moduleProperty) {
    root.addPropertyAssignment({
      name: schema.moduleName,
      initializer: `{\n  ${propertyName(schema.resourceName)}: ${valueText}\n}`
    });
  } else {
    const moduleObject = moduleProperty.getInitializer();
    if (!moduleObject || !Node.isObjectLiteralExpression(moduleObject)) {
      throw new Error(`语言包中的 ${schema.moduleName} 节点不是对象字面量`);
    }
    const resourceProperty = getPropertyAssignment(moduleObject, schema.resourceName);
    if (resourceProperty) {
      resourceProperty.setInitializer(valueText);
    } else {
      moduleObject.addPropertyAssignment({
        name: propertyName(schema.resourceName),
        initializer: valueText
      });
    }
  }

  const menuProperty = getPropertyAssignment(root, 'menu');
  const menuObject = menuProperty?.getInitializer();
  if (!menuObject || !Node.isObjectLiteralExpression(menuObject)) {
    throw new Error('语言包中未找到 menu 对象');
  }
  const menuPropKey = getMenuLocaleProp(schema);
  const menuTitle = locale === 'zh' ? schema.businessName : schema.businessNameEn || schema.businessName;
  const menuExisting = getPropertyAssignment(menuObject, menuPropKey);
  if (menuExisting) {
    menuExisting.setInitializer(`'${escapeSingleQuote(menuTitle)}'`);
  } else {
    menuObject.addPropertyAssignment({
      name: menuPropKey,
      initializer: `'${escapeSingleQuote(menuTitle)}'`
    });
  }

  return source.getFullText();
}

/** 在 menu.ts 的 MENU_TITLE_KEYS 中追加 路由 → i18n key 映射 */
export function mergeMenuMap(content: string, schema: CodegenSchema): string {
  const source = createSource(content, 'menu.ts');
  const declaration = source.getVariableDeclaration('MENU_TITLE_KEYS');
  const initializer = declaration?.getInitializer();
  if (!initializer || !Node.isObjectLiteralExpression(initializer)) {
    throw new Error('menu.ts 中未找到 MENU_TITLE_KEYS 对象');
  }
  const localeKey = getMenuLocaleKey(schema);
  const existing = getPropertyAssignment(initializer, schema.routePath);
  if (existing) {
    existing.setInitializer(`'${localeKey}'`);
  } else {
    // 路由包含 / 等非标识符字符，属性名以字面量形式写入
    initializer.addPropertyAssignment({
      name: `'${escapeSingleQuote(schema.routePath)}'`,
      initializer: `'${localeKey}'`
    });
  }
  return source.getFullText();
}

/** 子表实体在 api/types.ts 中对应的属性列表 */
function buildChildInterfaceProperties(child: NonNullable<CodegenSchema['children']>[number]) {
  const properties: Array<{ name: string; type: string }> = [{ name: 'id', type: 'number' }];
  for (const field of child.fields.filter((item) => !item.system)) {
    properties.push({ name: field.name, type: field.tsType === 'Date' ? 'string' : field.tsType });
  }
  properties.push({ name: 'createdAt', type: 'string' }, { name: 'updatedAt', type: 'string' });
  return properties;
}

/** 在 api/types.ts 中新增（或更新）实体接口 */
export function mergeApiTypes(content: string, schema: CodegenSchema): string {
  const source = createSource(content, 'types.ts');

  const children = schema.children ?? [];
  for (const child of children) {
    const childInterface = `${child.entityName}Item`;
    const existingChild = source.getInterface(childInterface);
    if (existingChild) existingChild.remove();
    source.addInterface({
      name: childInterface,
      isExported: true,
      properties: buildChildInterfaceProperties(child)
    });
  }

  const interfaceName = `${schema.entityName}Item`;
  const existing = source.getInterface(interfaceName);
  if (existing) existing.remove();
  const properties = buildItemInterfaceProperties(schema);
  if (schema.tree && !children.length) {
    properties.push({ name: 'children', type: `${interfaceName}[]` });
  } else if (children.length) {
    properties.push({ name: 'children', type: `${children[0].entityName}Item[]` });
  }
  source.addInterface({
    name: interfaceName,
    isExported: true,
    properties: properties.map((property) => ({
      name: property.name,
      type: property.type,
      ...(property.name === 'children' ? { hasQuestionToken: true } : {})
    }))
  });
  return source.getFullText();
}
