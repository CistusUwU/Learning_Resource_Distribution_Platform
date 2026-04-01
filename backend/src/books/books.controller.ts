import { Controller, Get, Param, Query, ParseIntPipe } from '@nestjs/common';
import { BooksService } from './books.service';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Get()
  findAll(@Query() query: any) {
    return this.booksService.findAll({
      categoryId: query.categoryId ? parseInt(query.categoryId) : undefined,
      search: query.search,
      status: query.status || 'APPROVED',
      page: query.page ? parseInt(query.page) : 1,
      limit: query.limit ? parseInt(query.limit) : 50,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.booksService.findOne(id);
  }
}
