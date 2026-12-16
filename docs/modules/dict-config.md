# 字典与参数模块（dict / config）

提供两类通用的键值配置能力：数据字典（按编码管理多组标签值，用于状态、类型等枚举展示）与系统参数（按键读取单个配置值，支持在线修改）。

## 关键文件

| 文件                                                                    | 说明                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------- |
| `apps/server/src/modules/dict/dict.service.ts`                          | 字典类型 / 字典项 CRUD，按编码读取带版本缓存                |
| `apps/server/src/modules/dict/entities/{dict-type,dict-item}.entity.ts` | `sys_dict_type`、`sys_dict_item` 两张表                     |
| `apps/server/src/modules/config/config.service.ts`                      | 系统参数 CRUD，按 key 读取带缓存，内置参数保护              |
| `apps/server/src/modules/config/entities/config.entity.ts`              | `sys_config` 表                                             |
| `apps/web/src/store/dict.ts`                                            | 前端字典会话级缓存与并发去重                                |
| `apps/web/src/components/DictTag.vue`                                   | 按字典编码与值渲染标签                                      |
| `apps/server/src/common/utils/cache-key.ts`                             | `dict:version`、`dict:data:*`、`config:value:*` 等 Key 定义 |

## 数据字典

### 数据结构

- `sys_dict_type`：字典类型，字段包含 `code`（唯一编码）、`name`、`status`；编码重复时返回冲突错误。
- `sys_dict_item`：字典项，挂在 `typeId` 下，包含 `label`、`value`、`tagType`、`sort`、`status`。
- 删除字典类型会同时删除其下所有字典项；修改类型编码、删除类型、增删改字典项都会使缓存失效。

### 按编码读取与缓存

```mermaid
sequenceDiagram
    autonumber
    participant C as 前端 / DictTag
    participant DC as DictController
    participant DS as DictService
    participant R as Redis
    participant DB as MySQL
    C->>DC: GET /system/dict/data/:code
    DC->>DS: dataByCode(code)
    DS->>R: GET dict:version
    DS->>R: GET dict:data:{code}:v{version}
    alt 缓存命中
        R-->>DS: 返回 DictDataItem[]
    else 未命中
        DS->>DB: 查启用字典类型 + 启用字典项（按 sort, id 排序）
        alt 类型不存在
            DS-->>C: []（业务成功，空数组）
        else 类型存在
            DS->>R: SETEX dict:data:{code}:v{version} 600s
            DS-->>C: [{ label, value, tagType, sort }]
        end
    end
```

- 缓存采用「版本号 + 数据 Key」组合：`dict:data:{code}:v{dict:version}`，TTL 10 分钟；任意字典变更调用 `bumpVersion()` 自增 `dict:version`，旧数据 Key 不再被读取，自然过期。
- 接口只返回启用（`status=1`）的字典项；前端 `dictStore` 再按 `code` 做会话级缓存并对并发请求去重，避免同一页面多个 `DictTag` 重复请求。

### 前端使用

```vue
<DictTag code="user_status" :value="row.status" />
```

`DictTag` 调用 `dictStore.load(code)` 后取 `label` 与 `tagType` 渲染；未匹配时回退显示原始值。

## 系统参数

- `sys_config` 字段：`configKey`（唯一键）、`configValue`、`name`、`builtin`、备注等；`builtin=1` 的内置参数不可删除。
- 创建校验 `configKey` 唯一；更新时若修改了 key，会先删除旧 key 的缓存，再删除新 key 的缓存。

```mermaid
flowchart LR
    Get["ConfigService.getValue(key)"] --> Cache{"config:value:{key} 命中？"}
    Cache -->|"是"| Return["返回缓存值"]
    Cache -->|"否"| DB["按 configKey 查询 sys_config"]
    DB -->|"不存在"| Empty["返回空字符串（不缓存）"]
    DB -->|"存在"| Save["写入 Redis TTL 300 秒"]
    Save --> Return
    Update["更新 / 删除参数"] --> Del["删除对应 config:value:{key} 缓存"]
```

- 读取缓存 TTL 300 秒；更新、删除参数时主动删除对应缓存 Key，保证修改立即生效。
- 接口 `GET /system/configs/value/:key` 可供业务代码按 key 读取参数值；前端页面通常通过接口获取，而非硬编码。

## 扩展方式

- **新增业务枚举**：优先在「字典管理」中新增类型与字典项（同时补充 `seed.ts` 便于新环境初始化），页面用 `DictTag` 展示，无需改后端代码。
- **新增系统开关**：在「参数管理」维护新 key，业务通过 `ConfigService.getValue(key)` 读取，自动复用缓存与失效机制；生产环境请避免把敏感密钥放入系统参数表。
