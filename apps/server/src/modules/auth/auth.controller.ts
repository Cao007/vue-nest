import { Log, Public } from '@/common/decorators/auth.decorators';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { getClientIp } from '@/common/utils/request.util';
import { Body, Controller, Get, Post, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { CaptchaService } from './captcha.service';
import { ChangePasswordDto, LoginDto, RefreshTokenDto, UpdateProfileDto } from './dto/auth.dto';

/** 认证接口：验证码、登录、刷新令牌为公开接口，其余需携带 accessToken */
@ApiTags('认证中心')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly captchaService: CaptchaService
  ) {}

  @Public()
  @Get('captcha')
  @ApiOperation({ summary: '获取图形验证码' })
  getCaptcha(@Req() request: Request) {
    return this.captchaService.create(getClientIp(request));
  }

  @Public()
  @Post('login')
  @ApiOperation({ summary: '账号密码登录' })
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.authService.login(dto, request);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: '刷新访问令牌' })
  refresh(@Body() dto: RefreshTokenDto, @Req() request: Request) {
    return this.authService.refresh(dto, request);
  }

  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({ summary: '退出登录' })
  logout(@CurrentUser('userId') userId: number) {
    return this.authService.logout(userId);
  }

  @ApiBearerAuth()
  @Get('profile')
  @ApiOperation({ summary: '获取当前登录用户信息、权限与菜单' })
  profile(@CurrentUser('userId') userId: number) {
    return this.authService.getProfile(userId);
  }

  @ApiBearerAuth()
  @Put('profile')
  @Log('个人中心', '更新头像')
  @ApiOperation({ summary: '更新当前用户头像' })
  updateProfile(@CurrentUser('userId') userId: number, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(userId, dto);
  }

  @ApiBearerAuth()
  @Put('password')
  @ApiOperation({ summary: '修改当前用户密码' })
  changePassword(@CurrentUser('userId') userId: number, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(userId, dto);
  }
}
