import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common'
import { mealInputSchema, type MealInput } from '@mise/shared'
import { AuthGuard, CurrentUser } from '../auth/auth.guard.js'
import type { PublicUser } from '../auth/auth.service.js'
import { ZodPipe } from '../common/zod.pipe.js'
import { MealsService } from './meals.service.js'

@Controller('meals')
@UseGuards(AuthGuard)
export class MealsController {
  constructor(private readonly meals: MealsService) {}

  @Get()
  list(@CurrentUser() user: PublicUser) {
    return this.meals.list(user.id)
  }

  @Get(':id')
  detail(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    return this.meals.detail(id, user.id)
  }

  @Post()
  create(@Body(new ZodPipe(mealInputSchema)) body: MealInput, @CurrentUser() user: PublicUser) {
    return this.meals.create(body, user.id)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body(new ZodPipe(mealInputSchema)) body: MealInput, @CurrentUser() user: PublicUser) {
    return this.meals.update(id, body, user.id)
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    await this.meals.remove(id, user.id)
  }
}
