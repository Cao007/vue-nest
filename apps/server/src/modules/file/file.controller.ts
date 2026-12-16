/** 文件上传接口层：接收 multipart 单文件并交由 StorageService 做校验与存储。 */
import { Log, Perms } from '@/common/decorators/auth.decorators';
import { BusinessException } from '@/common/exceptions/business.exception';
import { Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StorageService } from './storage/storage.service';

@ApiTags('系统-文件上传')
@ApiBearerAuth()
@Controller('system/files')
export class FileController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload')
  @Perms('system:file:upload')
  @Log('文件管理', '上传文件')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } }
    }
  })
  @ApiOperation({ summary: '上传文件（本地存储或对象存储）' })
  upload(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw BusinessException.badRequest('请选择要上传的文件');
    return this.storageService.upload(file);
  }
}
