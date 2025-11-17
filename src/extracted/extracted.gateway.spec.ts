import { Test, TestingModule } from '@nestjs/testing';
import { Server } from 'socket.io';
import { ExtractedGateway } from './extracted.gateway';
import { Extracted } from './schemas';

describe('ExtractedGateway', () => {
  let gateway: ExtractedGateway;
  let mockServer: Partial<Server>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ExtractedGateway],
    }).compile();

    gateway = module.get<ExtractedGateway>(ExtractedGateway);

    mockServer = {
      emit: jest.fn(),
    };

    (gateway as any).server = mockServer as Server;
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handle', () => {
    it('should emit "ocrCompleted" event when handle() is called', () => {
      const payload = {
        _id: 'abc123',
        text: 'Detected text',
        filename: 'sample.png',
      } as unknown as Extracted;

      gateway.handle(payload);

      expect(mockServer.emit).toHaveBeenCalledTimes(1);
      expect(mockServer.emit).toHaveBeenCalledWith('ocrCompleted', payload);
    });
  });
});
