import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Req, UseGuards } from '@nestjs/common'
import { parseRecipeText, recipeInputSchema, type RecipeInput } from '@mise/shared'
import type { Request } from 'express'
import { z } from 'zod'
import { AuthGuard, CurrentUser, OptionalAuthGuard } from '../auth/auth.guard.js'
import type { PublicUser } from '../auth/auth.service.js'
import { ZodPipe } from '../common/zod.pipe.js'
import { RecipesService } from './recipes.service.js'

const importSchema = z.object({ text: z.string().min(10, 'Paste a recipe first').max(20_000) })

@Controller('recipes')
export class RecipesController {
  constructor(private readonly recipes: RecipesService) {}

  @Get()
  @UseGuards(OptionalAuthGuard)
  list(@CurrentUser() user: PublicUser | null) {
    return this.recipes.list(user?.id ?? null)
  }

  /** Reads a recipe pasted as text into timed steps. Nothing is saved. */
  @Post('parse')
  @HttpCode(200)
  parse(@Body(new ZodPipe(importSchema)) body: z.infer<typeof importSchema>) {
    return parseRecipeText(body.text)
  }

  @Get(':slug')
  @UseGuards(OptionalAuthGuard)
  bySlug(@Param('slug') slug: string, @CurrentUser() user: PublicUser | null) {
    return this.recipes.bySlug(slug, user?.id ?? null)
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@Body(new ZodPipe(recipeInputSchema)) body: RecipeInput, @CurrentUser() user: PublicUser) {
    return this.recipes.create(body, user.id)
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  update(@Param('id') id: string, @Body(new ZodPipe(recipeInputSchema)) body: RecipeInput, @CurrentUser() user: PublicUser) {
    return this.recipes.update(id, body, user.id)
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    await this.recipes.remove(id, user.id)
  }

  /** The request body is the image itself (Content-Type image/jpeg, image/png or image/webp). */
  @Put(':id/photo')
  @UseGuards(AuthGuard)
  setPhoto(@Param('id') id: string, @Req() req: Request, @CurrentUser() user: PublicUser) {
    return this.recipes.setPhoto(id, req.body, user.id)
  }

  @Delete(':id/photo')
  @UseGuards(AuthGuard)
  removePhoto(@Param('id') id: string, @CurrentUser() user: PublicUser) {
    return this.recipes.removePhoto(id, user.id)
  }
}
