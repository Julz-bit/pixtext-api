import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { File } from '@nest-lab/fastify-multer';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { S3_CLIENT } from './s3-client.provider';

@Injectable()
export class S3Service {
  constructor(
    @Inject(S3_CLIENT) private readonly s3: S3Client,
    private readonly config: ConfigService,
  ) {}

  async uploadFiles(files: File[]) {
    const bucket = this.config.get<string>('AWS_S3_BUCKET_NAME', 'pixtext-bucket');
    await this.ensureBucketExists();

    const uploadPromises = files.map((file) => {
      const fileName = this.generateFileName(file);
      const key = `${bucket}/${fileName}`;
      return this.s3
        .send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          }),
        )
        .then(() => ({
          key,
        }));
    });
    return Promise.all(uploadPromises);
  }

  async getFile(key: string) {
    const bucket = this.config.get<string>('AWS_S3_BUCKET_NAME', 'pixtext-bucket');
    try {
      const result = await this.s3.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      return result;
    } catch (err: any) {
      if (err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404) {
        return null;
      }

      throw err;
    }
  }
  private async ensureBucketExists(): Promise<void> {
    const bucket = this.config.get<string>('AWS_S3_BUCKET_NAME', 'pixtext-bucket');
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: bucket }));
    } catch (err: any) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      if (err.$metadata?.httpStatusCode === 404) {
        await this.s3.send(new CreateBucketCommand({ Bucket: bucket }));
      } else {
        throw err;
      }
    }
  }

  private generateFileName(file: File): string {
    const uniqueName = randomUUID();
    const ext = extname(file.originalname);
    return `${uniqueName}${ext}`;
  }
}
