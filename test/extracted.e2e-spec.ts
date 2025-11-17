import fastifyMultipart from '@fastify/multipart';
import {
  BadRequestException,
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test, TestingModule } from '@nestjs/testing';
import { PaginateDto } from '@pixtext/common/dtos';
import { formatErrors } from '@pixtext/common/utils';
import { CustomFileTypeValidator } from '@pixtext/common/validators';
import { ExtractedService } from '@pixtext/extracted';
import { ExtractedController } from '@pixtext/extracted/extracted.controller';
import * as request from 'supertest';

const mockDoc: any = {
  _id: '690c31a5993c3f1303833344',
  filename: 'test.png',
  text: 'Sample extracted text',
  createdAt: '2025-11-17T06:54:49.263Z',
  updatedAt: '2025-11-17T06:54:49.263Z',
};

const mockDocId = '690c31a5993c3f1303833344';

const mockPaginatedDocs: any = {
  data: [mockDoc],
  total: 1,
  page: 1,
  limit: 10,
  totalPages: 1,
};

describe('ExtractedController (e2e)', () => {
  let app: INestApplication;
  let extractedService: jest.Mocked<ExtractedService>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ExtractedController],
      providers: [
        {
          provide: ExtractedService,
          useValue: {
            processImg: jest.fn(),
            extractAndSave: jest.fn(),
            create: jest.fn(),
            findPaginate: jest.fn(),
            findById: jest.fn(),
          },
        },
      ],
    }).compile();

    const fastifyAdapter = new FastifyAdapter();
    app = moduleFixture.createNestApplication(fastifyAdapter);

    await fastifyAdapter.register(fastifyMultipart);

    app.useGlobalPipes(
      new ValidationPipe({
        forbidNonWhitelisted: true,
        transform: true,
        stopAtFirstError: true,
        exceptionFactory: (errors) => {
          const formattedErrors = formatErrors(errors);
          return new BadRequestException({ errors: formattedErrors });
        },
      }),
    );

    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    extractedService = moduleFixture.get(ExtractedService);
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  describe('POST /extracted-text/upload', () => {
    it('should throw 400 if no file is provided', async () => {
      const validatorSpy = jest
        .spyOn(CustomFileTypeValidator.prototype, 'isValid')
        .mockImplementation(() => false);

      await request(app.getHttpServer()).post('/extracted-text/upload');
      expect(extractedService.processImg).not.toHaveBeenCalled();
      validatorSpy.mockRestore();
    });

    it('should throw 400 if wrong file type is uploaded', async () => {
      const validatorSpy = jest
        .spyOn(CustomFileTypeValidator.prototype, 'isValid')
        .mockImplementation(() => false);

      await request(app.getHttpServer())
        .post('/extracted-text/upload')
        .attach('file', Buffer.from('not-an-image'), 'test.txt')
        .expect(400);

      expect(extractedService.processImg).not.toHaveBeenCalled();
      validatorSpy.mockRestore();
    });

    it('should process uploaded image and return keys', async () => {
      const validatorSpy = jest
        .spyOn(CustomFileTypeValidator.prototype, 'isValid')
        .mockImplementation(() => true);

      const minimalPng = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f,
        0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00,
        0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
        0x45, 0x4e, 0x44, 0xae,
      ]);
      const mockFileResult = [{ key: 'uploaded/key.png' }];

      extractedService.processImg.mockResolvedValue(mockFileResult);

      const response = await request(app.getHttpServer())
        .post('/extracted-text/upload')
        .attach('file', minimalPng, {
          filename: 'test.png',
          contentType: 'image/png',
        })
        .expect(201);

      expect(extractedService.processImg).toHaveBeenCalled();
      expect(response.body).toEqual(mockFileResult);
      validatorSpy.mockRestore();
    });
  });

  describe('GET /extracted-text', () => {
    const query: PaginateDto = {
      page: 1,
      limit: 10,
    };

    it('should return paginated docs', async () => {
      extractedService.findPaginate.mockResolvedValue(mockPaginatedDocs);

      const response = await request(app.getHttpServer())
        .get('/extracted-text')
        .query(query)
        .expect(200);

      expect(extractedService.findPaginate).toHaveBeenCalledWith(query);
      expect(response.body).toEqual(mockPaginatedDocs);
    });

    it('should return empty list when no docs exist', async () => {
      const emptyResponse = {
        data: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      };
      extractedService.findPaginate.mockResolvedValue(emptyResponse);

      const response = await request(app.getHttpServer())
        .get('/extracted-text')
        .query(query)
        .expect(200);
      expect(response.body).toEqual(emptyResponse);
    });
  });

  describe('GET /extracted-text/:id', () => {
    it('should return a single doc', async () => {
      extractedService.findById.mockResolvedValue(mockDoc);

      const response = await request(app.getHttpServer())
        .get(`/extracted-text/${mockDocId}`)
        .expect(200);

      expect(extractedService.findById).toHaveBeenCalledWith(mockDocId);
      expect(response.body).toEqual(mockDoc);
    });

    it('should throw 400 for invalid ObjectId', async () => {
      await request(app.getHttpServer()).get(`/extracted-text/invalid-id`).expect(400);

      expect(extractedService.findById).not.toHaveBeenCalled();
    });

    it('should throw 404 if doc not found', async () => {
      extractedService.findById.mockRejectedValue(new NotFoundException('Document not found'));

      await request(app.getHttpServer())
        .get(`/extracted-text/690c13c0f8109709d23a4c5b`)
        .expect(404);
    });
  });
});
