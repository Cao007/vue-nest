import { BusinessCode } from '@admin/shared';
import { CacheKey } from '@/common/utils/cache-key';
import { BusinessException } from '@/common/exceptions/business.exception';
import { RedisService } from '@/redis/redis.service';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import svgCaptcha from 'svg-captcha';
import { RateLimitService } from './rate-limit.service';

/** 验证码有效期（秒） */
const CAPTCHA_TTL_SECONDS = 120;
/** 单个验证码最多允许的校验次数，超过即作废 */
const CAPTCHA_MAX_TRIES = 3;
/** 获取验证码的限流窗口与上限（按 IP） */
const CAPTCHA_RATE_WINDOW_SECONDS = 60;
const CAPTCHA_RATE_LIMIT = 30;

export interface CaptchaResult {
  enabled: boolean;
  captchaId: string;
  /** base64 内联 SVG，前端直接放到 img.src */
  img: string;
}

/** 图形验证码：答案存 Redis，120 秒有效，校验一次即销毁 */
@Injectable()
export class CaptchaService {
  constructor(
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly rateLimitService: RateLimitService
  ) {}

  private get enabled(): boolean {
    return this.configService.get<boolean>('captcha.enabled') ?? true;
  }

  async create(ip: string): Promise<CaptchaResult> {
    if (!this.enabled) {
      return { enabled: false, captchaId: '', img: '' };
    }

    // 公开接口按 IP 限流，避免被高频调用耗尽 Redis 与 CPU
    await this.rateLimitService.assertWithin(
      CacheKey.captchaRate(ip),
      CAPTCHA_RATE_WINDOW_SECONDS,
      CAPTCHA_RATE_LIMIT,
      '获取验证码过于频繁，请稍后再试'
    );

    const captcha = svgCaptcha.create({
      size: 4,
      noise: 3,
      color: true,
      background: '#f0f2f5',
      width: 120,
      height: 40,
      fontSize: 46,
      ignoreChars: '0o1ilI'
    });

    // 答案统一转小写入库，校验时忽略大小写；TTL 固定 120 秒
    const captchaId = randomUUID();
    await this.redisService.set(CacheKey.captcha(captchaId), captcha.text.toLowerCase(), CAPTCHA_TTL_SECONDS);

    return {
      enabled: true,
      captchaId,
      img: `data:image/svg+xml;base64,${Buffer.from(captcha.data).toString('base64')}`
    };
  }

  /** 校验失败保留答案但累计次数，超过上限即作废；校验通过后删除 key 防止重复使用 */
  async verify(captchaId?: string, code?: string): Promise<void> {
    if (!this.enabled) return;

    if (!captchaId || !code) {
      throw new BusinessException(BusinessCode.CAPTCHA_INVALID, '请输入验证码');
    }

    const expected = await this.redisService.get(CacheKey.captcha(captchaId));
    if (!expected) {
      throw new BusinessException(BusinessCode.CAPTCHA_INVALID, '验证码已过期，请刷新后重试');
    }

    // 限制单个验证码的可猜次数，避免在同一 captchaId 上无限次尝试
    const tryKey = CacheKey.captchaTry(captchaId);
    const tries = await this.rateLimitService.hit(tryKey, CAPTCHA_TTL_SECONDS);
    if (tries > CAPTCHA_MAX_TRIES) {
      await this.redisService.del(CacheKey.captcha(captchaId), tryKey);
      throw new BusinessException(BusinessCode.CAPTCHA_INVALID, '验证码错误次数过多，请刷新后重试');
    }

    if (expected !== code.trim().toLowerCase()) {
      throw new BusinessException(BusinessCode.CAPTCHA_INVALID, '验证码错误');
    }

    await this.redisService.del(CacheKey.captcha(captchaId), tryKey);
  }
}
