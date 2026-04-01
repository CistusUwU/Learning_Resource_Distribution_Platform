import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async createOrder(userId: number, bookIds: number[]) {
    // Lấy thông tin sách
    const books = await this.prisma.book.findMany({
      where: {
        book_id: { in: bookIds },
        approval_status: 'APPROVED',
      },
    });

    if (books.length !== bookIds.length) {
      throw new BadRequestException('Some books are invalid or not approved');
    }

    // Kiểm tra xem user đã có sách nào chưa
    const existingBooks = await this.prisma.library.findMany({
      where: {
        student_id: userId,
        book_id: { in: bookIds },
      },
    });

    const existingBookIds = existingBooks.map(eb => eb.book_id);
    const newBookIds = bookIds.filter(id => !existingBookIds.includes(id));

    if (newBookIds.length === 0) {
      throw new BadRequestException('All books are already in your library');
    }

    // Tính tổng tiền
    const totalAmount = books
      .filter(b => newBookIds.includes(b.book_id))
      .reduce((sum, book) => sum + Number(book.price), 0);

    // Generate order code
    const orderCode = `ORD-${Date.now()}-${userId}`;

    // Tạo order
    const order = await this.prisma.order.create({
      data: {
        student_id: userId,
        order_code: orderCode,
        subtotal: totalAmount,
        total_amount: totalAmount,
        status: 'COMPLETED',
        order_item: {
          create: books
            .filter(b => newBookIds.includes(b.book_id))
            .map(book => ({
              book_id: book.book_id,
              unit_price: book.price,
              subtotal: book.price,
              quantity: 1,
            })),
        },
      },
      include: {
        order_item: {
          include: {
            book: true,
          },
        },
      },
    });

    // Thêm sách vào library
    await this.prisma.library.createMany({
      data: newBookIds.map(bookId => ({
        student_id: userId,
        book_id: bookId,
      })),
      skipDuplicates: true,
    });

    return order;
  }

  /**
   * Create order with PENDING status (for VNPay flow). Does not add books to library.
   * After payment success, IPN handler will set COMPLETED and add to library.
   */
  async createPendingOrder(userId: number, bookIds: number[]) {
    const books = await this.prisma.book.findMany({
      where: {
        book_id: { in: bookIds },
        approval_status: 'APPROVED',
      },
    });

    if (books.length !== bookIds.length) {
      throw new BadRequestException('Some books are invalid or not approved');
    }

    const existingBooks = await this.prisma.library.findMany({
      where: {
        student_id: userId,
        book_id: { in: bookIds },
      },
    });

    const existingBookIds = existingBooks.map((eb) => eb.book_id);
    const newBookIds = bookIds.filter((id) => !existingBookIds.includes(id));

    if (newBookIds.length === 0) {
      throw new BadRequestException('All books are already in your library');
    }

    const totalAmount = books
      .filter((b) => newBookIds.includes(b.book_id))
      .reduce((sum, book) => sum + Number(book.price), 0);

    const orderCode = `ORD-${Date.now()}-${userId}`;

    const order = await this.prisma.order.create({
      data: {
        student_id: userId,
        order_code: orderCode,
        subtotal: totalAmount,
        total_amount: totalAmount,
        status: 'PENDING',
        order_item: {
          create: books
            .filter((b) => newBookIds.includes(b.book_id))
            .map((book) => ({
              book_id: book.book_id,
              unit_price: book.price,
              subtotal: book.price,
              quantity: 1,
            })),
        },
      },
      include: {
        order_item: {
          include: { book: true },
        },
      },
    });

    return order;
  }

  async getUserOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { student_id: userId },
      include: {
        order_item: {
          include: {
            book: {
              select: {
                book_id: true,
                title: true,
                cover_image: true,
              },
            },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }
}


