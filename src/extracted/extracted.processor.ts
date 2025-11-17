import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ExtractedService } from './extracted.service';

@Processor('ocr')
export class ExtractedProcessor extends WorkerHost {
  private readonly logger = new Logger(ExtractedProcessor.name);

  constructor(private extractedService: ExtractedService) {
    super();
  }

  async process(job: Job): Promise<any> {
    this.logger.debug(job.data);
    const { key, filename } = job.data;
    this.extractedService.extractAndSave(key, filename);
  }
}
