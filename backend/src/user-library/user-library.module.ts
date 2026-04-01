import { Module } from '@nestjs/common';
import { UserLibraryController } from './user-library.controller';
import { UserLibraryService } from './user-library.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [UserLibraryController],
  providers: [UserLibraryService, PrismaService],
  exports: [UserLibraryService],
})
export class UserLibraryModule {}
