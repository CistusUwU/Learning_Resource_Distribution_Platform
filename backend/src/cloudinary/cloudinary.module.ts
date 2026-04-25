import { Global, Module } from '@nestjs/common';
import { CloudinaryService } from './cloudinary.service';
import { PdfCompressService } from './pdf-compress.service';

@Global()
@Module({
  providers: [PdfCompressService, CloudinaryService],
  exports: [CloudinaryService, PdfCompressService],
})
export class CloudinaryModule {}
