import { randomUUID } from 'node:crypto'
import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, PayloadTooLargeException } from '@nestjs/common'
import { PHOTO_MAX_BYTES, type Recipe, type RecipeInput } from '@mise/shared'
import { and, asc, eq, inArray, isNull, or } from 'drizzle-orm'
import { DATABASE, type Database } from '../db/database.js'
import { recipes, type RecipeRow } from '../db/schema.js'
import { deletePhoto, detectImageType, savePhoto } from './photos.js'

export const toRecipe = (row: RecipeRow): Recipe => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  description: row.description,
  image: row.image,
  servings: row.servings,
  holdMinutes: row.holdMinutes,
  tags: row.tags,
  ingredients: row.ingredients,
  steps: row.steps,
  authorId: row.authorId,
})

function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'recipe'
  )
}

/** Recipes a user may see: the built-in library plus their own. */
const visibleTo = (userId: string | null) => (userId ? or(isNull(recipes.authorId), eq(recipes.authorId, userId)) : isNull(recipes.authorId))

@Injectable()
export class RecipesService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async list(userId: string | null): Promise<Recipe[]> {
    const rows = await this.db.select().from(recipes).where(visibleTo(userId)).orderBy(asc(recipes.title))
    return rows.map(toRecipe)
  }

  async bySlug(slug: string, userId: string | null): Promise<Recipe> {
    const [row] = await this.db.select().from(recipes).where(and(eq(recipes.slug, slug), visibleTo(userId))).limit(1)
    if (!row) throw new NotFoundException('Recipe not found.')
    return toRecipe(row)
  }

  async byIds(ids: string[], userId: string | null): Promise<Recipe[]> {
    if (!ids.length) return []
    const rows = await this.db.select().from(recipes).where(and(inArray(recipes.id, ids), visibleTo(userId)))
    const byId = new Map(rows.map((r) => [r.id, toRecipe(r)]))
    return ids.map((id) => byId.get(id)).filter((r): r is Recipe => !!r)
  }

  async create(input: RecipeInput, userId: string): Promise<Recipe> {
    const id = randomUUID()
    const row: RecipeRow = {
      ...input,
      id,
      slug: `${slugify(input.title)}-${id.slice(0, 6)}`,
      image: null,
      authorId: userId,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    await this.db.insert(recipes).values(row)
    return toRecipe(row)
  }

  private async owned(id: string, userId: string): Promise<RecipeRow> {
    const [row] = await this.db.select().from(recipes).where(eq(recipes.id, id)).limit(1)
    if (!row) throw new NotFoundException('Recipe not found.')
    if (row.authorId !== userId) throw new ForbiddenException('Only your own recipes can be changed.')
    return row
  }

  async update(id: string, input: RecipeInput, userId: string): Promise<Recipe> {
    const current = await this.owned(id, userId)
    const row: RecipeRow = { ...current, ...input, updatedAt: new Date() }
    await this.db.update(recipes).set(row).where(eq(recipes.id, id))
    return toRecipe(row)
  }

  async remove(id: string, userId: string) {
    const row = await this.owned(id, userId)
    await this.db.delete(recipes).where(eq(recipes.id, id))
    await deletePhoto(row.image)
  }

  /** Stores a new photo for one of the user's recipes, replacing any previous one. */
  async setPhoto(id: string, data: unknown, userId: string): Promise<Recipe> {
    const row = await this.owned(id, userId)
    if (!Buffer.isBuffer(data) || !data.length) throw new BadRequestException('Send the photo as a JPEG, PNG or WebP image.')
    if (data.length > PHOTO_MAX_BYTES) throw new PayloadTooLargeException('That photo is too large. The limit is 5 MB.')
    const ext = detectImageType(data)
    if (!ext) throw new BadRequestException('That file is not a JPEG, PNG or WebP image.')
    const image = await savePhoto(data, ext)
    await this.db.update(recipes).set({ image, updatedAt: new Date() }).where(eq(recipes.id, id))
    await deletePhoto(row.image)
    return toRecipe({ ...row, image })
  }

  async removePhoto(id: string, userId: string): Promise<Recipe> {
    const row = await this.owned(id, userId)
    await this.db.update(recipes).set({ image: null, updatedAt: new Date() }).where(eq(recipes.id, id))
    await deletePhoto(row.image)
    return toRecipe({ ...row, image: null })
  }
}
