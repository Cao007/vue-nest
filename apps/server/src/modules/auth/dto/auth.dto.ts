/** 认证接口入参 DTO：登录（验证码字段在开启验证码时必填）、刷新令牌、改密、更新头像 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ description: '登录账号', example: 'admin' })
  @IsString()
  @IsNotEmpty({ message: '请输入登录账号' })
  @MaxLength(32)
  username: string;

  @ApiProperty({ description: '登录密码', example: 'Admin@123456' })
  @IsString()
  @IsNotEmpty({ message: '请输入登录密码' })
  @MaxLength(64)
  password: string;

  @ApiPropertyOptional({ description: '验证码 ID（开启验证码时必填）' })
  @IsOptional()
  @IsString()
  captchaId?: string;

  @ApiPropertyOptional({ description: '验证码内容（开启验证码时必填）' })
  @IsOptional()
  @IsString()
  captchaCode?: string;
}

export class RefreshTokenDto {
  @ApiProperty({ description: '刷新令牌' })
  @IsString()
  @IsNotEmpty({ message: 'refreshToken 不能为空' })
  refreshToken: string;
}

export class ChangePasswordDto {
  @ApiProperty({ description: '原密码' })
  @IsString()
  @IsNotEmpty({ message: '请输入原密码' })
  oldPassword: string;

  @ApiProperty({ description: '新密码，至少 6 位' })
  @IsString()
  @MinLength(6, { message: '新密码至少 6 位' })
  @MaxLength(64, { message: '新密码最多 64 位' })
  newPassword: string;
}

export class UpdateProfileDto {
  @ApiProperty({ description: '头像地址，来自文件上传接口返回的 url' })
  @IsString()
  @IsNotEmpty({ message: '头像地址不能为空' })
  @MaxLength(500, { message: '头像地址过长' })
  @Matches(/^(?:\/uploads\/|https?:\/\/)\S+$/, { message: '头像地址格式不正确' })
  avatar: string;
}
