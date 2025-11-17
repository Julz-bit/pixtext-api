import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { S3Module } from '../common/aws/s3';
import { ExtractedController } from './extracted.controller';
import { ExtractedGateway } from './extracted.gateway';
import { ExtractedProcessor } from './extracted.processor';
import { ExtractedService } from './extracted.service';
import { Extracted, ExtractedSchema } from './schemas';

@Module({
  imports: [
    S3Module,
    MongooseModule.forFeature([
      {
        name: Extracted.name,
        schema: ExtractedSchema,
      },
    ]),
    BullModule.registerQueue({
      name: 'ocr',
      defaultJobOptions: {
        removeOnComplete: {
          age: 3600,
          count: 1000,
        },
        attempts: 2,
      },
    }),
  ],
  providers: [ExtractedService, ExtractedProcessor, ExtractedGateway],
  controllers: [ExtractedController],
})
export class ExtractedModule {}
