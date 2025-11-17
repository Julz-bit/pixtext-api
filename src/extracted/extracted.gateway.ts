import { OnEvent } from '@nestjs/event-emitter';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { AppEvent } from '@pixtext/common/const';
import { Server } from 'socket.io';
import { Extracted } from './schemas';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class ExtractedGateway {
  @WebSocketServer()
  server: Server;

  @OnEvent(AppEvent.OCR_COMPLETED)
  handle(payload: Extracted) {
    this.server.emit('ocrCompleted', payload);
  }
}
