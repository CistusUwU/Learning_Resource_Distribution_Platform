import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    const majors = await this.prisma.major.findMany({
      include: {
        book_major: {
          where: {
            book: {
              approval_status: 'APPROVED',
            },
          },
        },
      },
      orderBy: { major_name: 'asc' },
    });

    return majors.map(major => ({
      id: major.major_id,
      name: major.major_name,
      slug: major.major_code,
      bookCount: major.book_major.length,
    }));
  }
}
