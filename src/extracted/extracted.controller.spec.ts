import { File } from '@nest-lab/fastify-multer';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { ExtractedController } from './extracted.controller';
import { ExtractedService } from './extracted.service';

const mockDoc: any = {
  _id: new Types.ObjectId('690c31a5993c3f1303833344'),
  filename: 'test.png',
  text: 'Sample extracted text',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockDocId = '690c31a5993c3f1303833344';

const mockPaginatedDocs = {
  data: [mockDoc],
  total: 1,
  page: 1,
  limit: 10,
  totalPages: 1,
};

describe('ExtractedController', () => {
  let controller: ExtractedController;
  let service: jest.Mocked<ExtractedService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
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

    controller = module.get<ExtractedController>(ExtractedController);
    service = module.get<ExtractedService>(ExtractedService) as jest.Mocked<ExtractedService>;
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('upload()', () => {
    it('should process uploaded image', async () => {
      const mockResult = [{ key: 'uploaded/key.png' }];
      const mockFile = { buffer: Buffer.from('test-image') } as File;

      service.processImg.mockResolvedValue(mockResult);
      const result = await controller.upload(mockFile);

      expect(service.processImg).toHaveBeenCalledWith(mockFile);
      expect(result).toEqual(mockResult);
    });
  });

  describe('findPaginate()', () => {
    it('should retrieve paginated docs', async () => {
      service.findPaginate.mockResolvedValue(mockPaginatedDocs);
      const query = { page: 1, limit: 10 };

      const result = await controller.findPaginate(query);
      expect(service.findPaginate).toHaveBeenCalledWith(query);
      expect(result).toEqual(mockPaginatedDocs);
    });
  });

  describe('findById()', () => {
    it('should retrieve a single extracted doc', async () => {
      service.findById.mockResolvedValue(mockDoc);

      const result = await controller.findById(mockDocId);
      expect(service.findById).toHaveBeenCalledWith(mockDocId);
      expect(result).toEqual(mockDoc);
    });
  });
});
