import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { BooksModule } from './books/books.module';
import { CategoriesModule } from './categories/categories.module';
import { UserLibraryModule } from './user-library/user-library.module';
import { OrdersModule } from './orders/orders.module';
import { StaffModule } from './staff/staff.module';
import { AdminModule } from './admin/admin.module';
import { PaymentModule } from './payment/payment.module';
import { TransactionModule } from './transaction/transaction.module';
import { RevenueModule } from './revenue/revenue.module';
import { StudioModule } from './studio/studio.module';
import { PublicUploadsController } from './public-uploads.controller';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    CloudinaryModule,
    StorageModule,
    AuthModule,
    UsersModule,
    DashboardModule,
    BooksModule,
    CategoriesModule,
    UserLibraryModule,
    OrdersModule,
    StaffModule,
    AdminModule,
    PaymentModule,
    TransactionModule,
    RevenueModule,
    StudioModule,
  ],
  controllers: [AppController, PublicUploadsController],
  providers: [AppService, PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
