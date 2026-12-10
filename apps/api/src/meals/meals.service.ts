import { randomUUID } from 'node:crypto'
import { Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { CookEvent, CookState, MealDetail, MealInput, MealListItem, MealSummary, Recipe } from '@mise/shared'
import { and, desc, eq } from 'drizzle-orm'
import { DATABASE, type Database } from '../db/database.js'
import { meals, type MealRow } from '../db/schema.js'
import { RecipesService } from '../recipes/recipes.service.js'

const toSummary = (row: MealRow): MealSummary => ({
  id: row.id,
  title: row.title,
  serveAt: row.serveAt.toISOString(),
  kitchen: row.kitchen,
  recipeIds: row.recipeIds,
  doneSteps: row.doneSteps,
  updatedAt: row.updatedAt.toISOString(),
})

@Injectable()
export class MealsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly recipes: RecipesService,
  ) {}

  async list(userId: string): Promise<MealListItem[]> {
    const rows = await this.db.select().from(meals).where(eq(meals.userId, userId)).orderBy(desc(meals.serveAt))
    const all = await this.recipes.list(userId)
    const byId = new Map(all.map((r) => [r.id, r]))
    return rows.map((row) => ({
      ...toSummary(row),
      recipes: row.recipeIds
        .map((id) => byId.get(id))
        .filter((r): r is Recipe => !!r)
        .map(({ id, title, image }) => ({ id, title, image })),
    }))
  }

  private async owned(id: string, userId: string): Promise<MealRow> {
    const [row] = await this.db.select().from(meals).where(and(eq(meals.id, id), eq(meals.userId, userId))).limit(1)
    if (!row) throw new NotFoundException('Meal not found.')
    return row
  }

  async detail(id: string, userId: string): Promise<MealDetail> {
    const row = await this.owned(id, userId)
    return { ...toSummary(row), recipes: await this.recipes.byIds(row.recipeIds, userId) }
  }

  async create(input: MealInput, userId: string): Promise<MealDetail> {
    const recipes = await this.recipes.byIds(input.recipeIds, userId)
    if (!recipes.length) throw new NotFoundException('None of those recipes were found.')
    const row: MealRow = {
      id: randomUUID(),
      userId,
      title: input.title,
      serveAt: new Date(input.serveAt),
      kitchen: input.kitchen,
      recipeIds: recipes.map((r) => r.id),
      doneSteps: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    await this.db.insert(meals).values(row)
    return { ...toSummary(row), recipes }
  }

  async update(id: string, input: MealInput, userId: string): Promise<MealDetail> {
    const current = await this.owned(id, userId)
    const recipes = await this.recipes.byIds(input.recipeIds, userId)
    const row: MealRow = {
      ...current,
      title: input.title,
      serveAt: new Date(input.serveAt),
      kitchen: input.kitchen,
      recipeIds: recipes.map((r) => r.id),
      // A different menu makes old ticks meaningless.
      doneSteps: input.recipeIds.join() === current.recipeIds.join() ? current.doneSteps : [],
      updatedAt: new Date(),
    }
    await this.db.update(meals).set(row).where(eq(meals.id, id))
    return { ...toSummary(row), recipes }
  }

  async remove(id: string, userId: string) {
    await this.owned(id, userId)
    await this.db.delete(meals).where(eq(meals.id, id))
  }

  async cookState(id: string, userId: string): Promise<CookState> {
    const row = await this.owned(id, userId)
    return { mealId: row.id, serveAt: row.serveAt.toISOString(), doneSteps: row.doneSteps }
  }

  /** Applies one change from a cook screen and returns the new shared state. */
  async applyCookEvent(id: string, userId: string, event: CookEvent): Promise<CookState> {
    const row = await this.owned(id, userId)
    let { serveAt, doneSteps } = row
    if (event.type === 'toggle') {
      const set = new Set(doneSteps)
      if (event.done) set.add(event.stepKey)
      else set.delete(event.stepKey)
      doneSteps = [...set]
    } else if (event.type === 'shift') {
      serveAt = new Date(event.serveAt)
    } else {
      doneSteps = []
    }
    await this.db.update(meals).set({ serveAt, doneSteps, updatedAt: new Date() }).where(eq(meals.id, id))
    return { mealId: id, serveAt: serveAt.toISOString(), doneSteps }
  }
}
