import { getQueueToken } from '@nestjs/bullmq';
import { NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { S3Service } from '@pixtext/common/aws/s3';
import { AppEvent } from '@pixtext/common/const';
import { streamToBuffer } from '@pixtext/common/utils';
import { Types } from 'mongoose';
import { Readable } from 'stream';
import * as Tesseract from 'tesseract.js';
import { ExtractedService } from './extracted.service';
import { Extracted } from './schemas';

jest.mock('tesseract.js');
jest.mock('@pixtext/common/utils', () => ({
  streamToBuffer: jest.fn(),
}));

describe('ExtractedService', () => {
  let service: ExtractedService;
  let extractedModel: any;
  let s3Service: any;
  let queue: any;
  let eventEmitter: any;

  const mockDoc = {
    _id: new Types.ObjectId('690c31a5993c3f1303833344'),
    filename: 'test.png',
    text: 'Sample extracted text',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExtractedService,
        {
          provide: getQueueToken('ocr'),
          useValue: { add: jest.fn() },
        },
        {
          provide: getModelToken(Extracted.name),
          useValue: {
            create: jest.fn(),
            find: jest.fn(),
            countDocuments: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: EventEmitter2,
          useValue: {
            emit: jest.fn(),
          },
        },
        {
          provide: S3Service,
          useValue: {
            uploadFiles: jest.fn(),
            getFile: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ExtractedService>(ExtractedService);
    queue = module.get(getQueueToken('ocr'));
    extractedModel = module.get(getModelToken(Extracted.name));
    s3Service = module.get<S3Service>(S3Service);
    eventEmitter = module.get(EventEmitter2);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processImg', () => {
    it('should upload file and add to OCR queue', async () => {
      const file: any = { originalname: 'test.png' };
      const uploadResult = [{ key: 'uploaded/key.png' }];
      (s3Service.uploadFiles as jest.Mock).mockResolvedValue(uploadResult);

      const result = await service.processImg(file);

      expect(s3Service.uploadFiles).toHaveBeenCalledWith([file]);
      expect(queue.add).toHaveBeenCalledWith('extractAndSave', {
        key: 'uploaded/key.png',
        filename: 'test.png',
      });
      expect(result).toEqual(uploadResult);
    });
  });

  describe('extractAndSave', () => {
    it('should skip if file not found in S3', async () => {
      (s3Service.getFile as jest.Mock).mockResolvedValue(null);
      const loggerSpy = jest.spyOn(service['logger'], 'debug').mockImplementation();

      await service.extractAndSave('missing-key', 'file.png');

      expect(loggerSpy).toHaveBeenCalledWith('missing-key doesnt exists');
      expect(extractedModel.create).not.toHaveBeenCalled();
    });

    it('should extract text, save, and emit event', async () => {
      const mockStream = { Body: new Readable() };
      (s3Service.getFile as jest.Mock).mockResolvedValue(mockStream);
      (streamToBuffer as jest.Mock).mockResolvedValue(Buffer.from('image data'));
      (Tesseract.recognize as jest.Mock).mockResolvedValue({ data: { text: 'Hello world' } });
      extractedModel.create.mockResolvedValue(mockDoc);

      const result = await service.extractAndSave('valid-key', 'file.png');

      expect(s3Service.getFile).toHaveBeenCalledWith('valid-key');
      expect(streamToBuffer).toHaveBeenCalled();
      expect(Tesseract.recognize).toHaveBeenCalled();
      expect(extractedModel.create).toHaveBeenCalledWith({
        filename: 'file.png',
        text: 'Hello world',
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(AppEvent.OCR_COMPLETED, mockDoc);
      expect(result).toEqual(mockDoc);
    });
  });

  describe('create', () => {
    it('should create new document', async () => {
      extractedModel.create.mockResolvedValue(mockDoc);

      const result = await service.create('file.png', 'Extracted text');

      expect(extractedModel.create).toHaveBeenCalledWith({
        filename: 'file.png',
        text: 'Extracted text',
      });
      expect(result).toEqual(mockDoc);
    });
  });

  describe('findPaginate', () => {
    it('should return paginated results', async () => {
      const query = { page: 1, limit: 10 };
      const mockResults = [mockDoc];
      const mockExecChain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(mockResults),
      };

      extractedModel.find.mockReturnValue(mockExecChain);
      extractedModel.countDocuments.mockResolvedValue(1);

      const result = await service.findPaginate(query);

      expect(extractedModel.find).toHaveBeenCalled();
      expect(result).toEqual({
        data: mockResults,
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
    });
  });

  describe('findById', () => {
    it('should throw NotFoundException if document not found', async () => {
      extractedModel.findOne.mockResolvedValue(null);
      await expect(service.findById(mockDoc._id.toString())).rejects.toThrow(NotFoundException);
    });

    it('should return document if found', async () => {
      extractedModel.findOne.mockResolvedValue(mockDoc);
      const result = await service.findById(mockDoc._id.toString());

      expect(extractedModel.findOne).toHaveBeenCalledWith({ _id: mockDoc._id.toString() });
      expect(result).toEqual(mockDoc);
    });
  });
});
