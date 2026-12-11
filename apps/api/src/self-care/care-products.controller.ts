import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import { WriteCareProduct } from './care-products.dto.js'
import type { CareProduct } from './care-products.dto.js'
import { CareProductsService } from './care-products.service.js'

@Controller('self-care/products')
@UseGuards(SessionGuard)
export class CareProductsController {
  constructor(private readonly products: CareProductsService) {}

  @Get()
  list(@CurrentUser() user: Identity): Promise<CareProduct[]> {
    return this.products.list(user.id)
  }

  @Post()
  @HttpCode(204)
  add(@CurrentUser() user: Identity, @Body() input: WriteCareProduct): Promise<void> {
    return this.products.save(user.id, input)
  }

  @Put(':id')
  @HttpCode(204)
  update(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteCareProduct,
  ): Promise<void> {
    return this.products.save(user.id, input, id)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.products.remove(user.id, id)
  }
}
