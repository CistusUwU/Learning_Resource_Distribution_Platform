import { Module } from '@nestjs/common';
import { StudioController, StudioPublicController } from './studio.controller';
import { StudioService } from './studio.service';
import { AiService } from './ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { PdfOutlineService } from './pdf-outline.service';

@Module({
  controllers: [StudioController, StudioPublicController],
  providers: [StudioService, AiService, PrismaService, PdfOutlineService],
})
export class StudioModule {}
