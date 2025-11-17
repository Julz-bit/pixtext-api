import { File, FileInterceptor } from '@nest-lab/fastify-multer';
import {
  Controller,
  Get,
  Param,
  ParseFilePipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation } from '@nestjs/swagger';
import { PaginateDto } from '@pixtext/common/dtos';
import { ParseObjectIdPipe } from '@pixtext/common/pipes';
import { CustomFileTypeValidator } from '@pixtext/common/validators';
import { ExtractedService } from './extracted.service';

@Controller('extracted-text')
export class ExtractedController {
  constructor(private extractedService: ExtractedService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload image then extract text' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  @ApiBody({
    required: true,
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  async upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [new CustomFileTypeValidator({ fileType: ['jpeg', 'png', 'jpg'] })],
        fileIsRequired: true,
      }),
    )
    file: File,
  ) {
    return await this.extractedService.processImg(file);
  }

  @Get()
  @ApiOperation({ summary: 'Get paginated results' })
  async findPaginate(@Query() query: PaginateDto) {
    return await this.extractedService.findPaginate(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Find by ID' })
  async findById(@Param('id', new ParseObjectIdPipe()) id: string) {
    return await this.extractedService.findById(id);
  }
}
