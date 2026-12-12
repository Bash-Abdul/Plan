import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { FindPages, NotebookTitle, UpdatePage, UpdateReview } from './notebook.dto.js'
import { NotebookService } from './notebook.service.js'

@Controller('notebooks')
@UseGuards(SessionGuard)
export class NotebookController {
  constructor(private readonly notebooks: NotebookService) {}
  @Get() list(@CurrentUser() user: Identity): ReturnType<NotebookService['list']> {
    return this.notebooks.list(user.id)
  }
  @Post() add(
    @CurrentUser() user: Identity,
    @Body() input: NotebookTitle,
  ): ReturnType<NotebookService['add']> {
    return this.notebooks.add(user.id, input.title)
  }
  @Put(':book') @HttpCode(204) rename(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Body() input: NotebookTitle,
  ): Promise<void> {
    return this.notebooks.rename(user.id, book, input.title)
  }
  @Delete(':book') @HttpCode(204) remove(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
  ): Promise<void> {
    return this.notebooks.remove(user.id, book)
  }
  @Get(':book/pages') pages(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Query() query: FindPages,
  ): ReturnType<NotebookService['pages']> {
    return this.notebooks.pages(user.id, book, query.q)
  }
  @Post(':book/pages') addPage(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Body() input: NotebookTitle,
  ): ReturnType<NotebookService['createPage']> {
    return this.notebooks.createPage(user.id, book, input.title)
  }
  @Get(':book/pages/:id') page(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): ReturnType<NotebookService['page']> {
    return this.notebooks.page(user.id, book, id)
  }
  @Put(':book/pages/:id') save(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdatePage,
  ): ReturnType<NotebookService['savePage']> {
    return this.notebooks.savePage(user.id, book, id, input)
  }
  @Patch(':book/pages/:id/review') @HttpCode(204) review(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateReview,
  ): Promise<void> {
    return this.notebooks.updateReview(user.id, book, id, input)
  }
  @Delete(':book/pages/:id') @HttpCode(204) delete(
    @CurrentUser() user: Identity,
    @Param('book', ParseUUIDPipe) book: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.notebooks.removePage(user.id, book, id)
  }
}
