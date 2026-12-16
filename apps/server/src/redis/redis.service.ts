import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis 访问封装：只暴露业务需要的最小能力，避免业务层散布 ioredis 细节。
 * 说明：BullMQ 需要独立的连接配置，见 JobModule。
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    this.client = new Redis({
      host: this.configService.get<string>('redis.host'),
      port: this.configService.get<number>('redis.port'),
      password: this.configService.get<string>('redis.password'),
      db: this.configService.get<number>('redis.db'),
      lazyConnect: false
    });

    this.client.on('error', (error: Error) => {
      this.logger.error(`Redis 连接异常：${error.message}`);
    });
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /** ttlSeconds 缺省或 <= 0 时不设置过期时间（永久有效） */
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    await this.client.del(...keys);
  }

  /**
   * 仅当当前值与 expectedValue 完全一致时，原子替换并续期。
   * 刷新令牌借此轮换 jti：并发刷新仅一个成功，会话被 DEL 后也无法重建。
   */
  async compareAndSet(
    key: string,
    expectedValue: string,
    value: string,
    ttlSeconds: number
  ): Promise<boolean> {
    const result = await this.client.eval(
      `if redis.call('GET', KEYS[1]) == ARGV[1] then
         redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
         return 1
       else
         return 0
       end`,
      1,
      key,
      expectedValue,
      value,
      ttlSeconds
    );
    return result === 1;
  }

  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(key)) === 1;
  }

  /** 健康检查用 */
  async ping(): Promise<boolean> {
    const result = await this.client.ping();
    return result === 'PONG';
  }

  /** 原子自增，用于缓存版本号 */
  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  /** key 不存在或值非数字时返回 fallback（用于缓存版本号，初始视为 0） */
  async getNumber(key: string, fallback = 0): Promise<number> {
    const value = await this.client.get(key);
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  /** JSON 解析失败视为缓存未命中，由调用方回源重建 */
  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await this.set(key, JSON.stringify(value), ttlSeconds);
  }

  /** 按前缀扫描 key（SCAN 实现，不阻塞 Redis）；达到 limit 后提前结束，不保证返回全部匹配 */
  async scanKeys(pattern: string, limit = 1000): Promise<string[]> {
    const keys: string[] = [];
    let cursor = '0';
    do {
      const [nextCursor, batch] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = nextCursor;
      keys.push(...batch);
      if (keys.length >= limit) break;
    } while (cursor !== '0');
    return keys;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit().catch(() => undefined);
  }
}
