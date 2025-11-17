import { File } from '@nest-lab/fastify-multer';
import { FileValidator } from '@nestjs/common';
import { IFile } from '@nestjs/common/pipes/file/interfaces';

interface CustomFileTypeValidatorOptions {
  fileType: string[]; // allowed extensions, e.g., ['png', 'jpg']
}

export class CustomFileTypeValidator extends FileValidator {
  private allowedExtensions: string[];

  constructor(protected readonly validationOptions: CustomFileTypeValidatorOptions) {
    super(validationOptions);
    this.allowedExtensions = validationOptions.fileType.map((ext) => ext.toLowerCase());
  }

  public isValid(file?: IFile): boolean {
    let uploadedFile: any = file as unknown as File;

    if (!uploadedFile) return false;

    const filename = uploadedFile.originalname || uploadedFile.filename;
    if (!filename) return false;

    const ext = filename.split('.').pop()?.toLowerCase();
    if (!ext) return false;

    return this.allowedExtensions.includes(ext);
  }

  buildErrorMessage(): string {
    return `Upload not allowed. Allowed file types: ${this.allowedExtensions.join(', ')}`;
  }
}
