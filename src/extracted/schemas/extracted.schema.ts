import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Extracted extends Document {
  @Prop({ type: String, required: true })
  filename: string;

  @Prop({ type: String, default: '' })
  text: string;
}

export const ExtractedSchema = SchemaFactory.createForClass(Extracted);
