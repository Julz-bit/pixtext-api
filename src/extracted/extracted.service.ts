import { File } from '@nest-lab/fastify-multer';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { S3Service } from '@pixtext/common/aws/s3';
import { AppEvent } from '@pixtext/common/const';
import { PaginateDto } from '@pixtext/common/dtos';
import { PaginatedResult } from '@pixtext/common/types';
import { streamToBuffer } from '@pixtext/common/utils';
import { Queue } from 'bullmq';
import { Model, Types } from 'mongoose';
import { Readable } from 'stream';
import * as Tesseract from 'tesseract.js';
import { Extracted } from './schemas';

@Injectable()
export class ExtractedService {
  private readonly logger: Logger = new Logger(ExtractedService.name);

  constructor(
    @InjectQueue('ocr') private ocrQueue: Queue,
    @InjectModel(Extracted.name)
    private extractedModel: Model<Extracted>,
    private eventEmitter: EventEmitter2,
    private s3: S3Service,
  ) {}

  async processImg(file: File) {
    const uploadFile = await this.s3.uploadFiles([file]);
    await this.ocrQueue.add('extractAndSave', {
      key: uploadFile[0].key,
      filename: file.originalname,
    });
    return uploadFile;
  }

  async extractAndSave(key: string, filename: string) {
    const fileStream = await this.s3.getFile(key);
    if (!fileStream) {
      this.logger.debug(`${key} doesnt exists`);
      return;
    }

    const buffer = await streamToBuffer(fileStream.Body as Readable);
    const { data } = await Tesseract.recognize(buffer, 'eng');
    const text = data.text.trim() ?? '';
    const result = await this.create(filename, text);

    this.eventEmitter.emit(AppEvent.OCR_COMPLETED, result);
    return result;
  }

  async create(filename: string, text: string): Promise<Extracted> {
    return await this.extractedModel.create({
      filename,
      text,
    });
  }

  async findPaginate(paginateDto: PaginateDto): Promise<PaginatedResult<Extracted>> {
    const { page, limit } = paginateDto;

    const results = await this.extractedModel
      .find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();
    const total = await this.extractedModel.countDocuments();

    return {
      data: results,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findById(id: string) {
    const doc = await this.extractedModel.findOne({ _id: id });
    if (!doc) throw new NotFoundException(`Document not found`);
    return doc;
  }
}
