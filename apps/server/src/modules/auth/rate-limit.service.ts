/** 认证接口限流服务：基于 Redis 固定窗口计数，防止登录、刷新、验证码接口被高频调用。 */
import { BusinessCode } from '@admin/shared';
import { BusinessException } from '@/common/exceptions/business.exception';
import { RedisService } from '@/redis/redis.service';
import { HttpStatus, Injectable } from '@nestjs/common';

@Injectable()
export class RateLimitService {
  constructor(private readonly redisService: RedisService) {}

  /** 记录一次命中并返回当前窗口内的累计次数；窗口从首次命中开始计时 */
  async hit(key: string, windowSeconds: number): Promise<number> {
    const count = await this.redisService.incr(key);
    // 首次命中时补上过期时间，保证窗口结束后计数自动归零
    if (count === 1) await this.redisService.set(key, String(count), windowSeconds);
    return count;
  }

  /** 命中即计数，超过上限时抛出限流异常 */
  async assertWithin(key: string, windowSeconds: number, limit: number, message: string): Promise<void> {
    if ((await this.hit(key, windowSeconds)) > limit) {
      throw new BusinessException(BusinessCode.TOO_MANY_REQUESTS, message, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  /** 清空计数（登录成功、验证码校验通过后调用） */
  async reset(key: string): Promise<void> {
    await this.redisService.del(key);
  }
}
