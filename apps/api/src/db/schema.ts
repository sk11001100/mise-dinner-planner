import type { Ingredient, Kitchen, RecipeStep } from '@mise/shared'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(() => new Date()),
}

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  ...timestamps,
})

export const sessions = sqliteTable(
  'sessions',
  {
    /** SHA-256 of the token in the cookie, so a leaked database cannot be used to sign in */
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    ...timestamps,
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
)

export const recipes = sqliteTable(
  'recipes',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    image: text('image'),
    servings: integer('servings').notNull(),
    holdMinutes: integer('hold_minutes').notNull(),
    tags: text('tags', { mode: 'json' }).$type<string[]>().notNull(),
    ingredients: text('ingredients', { mode: 'json' }).$type<Ingredient[]>().notNull(),
    steps: text('steps', { mode: 'json' }).$type<RecipeStep[]>().notNull(),
    /** null for the built-in library */
    authorId: text('author_id').references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps,
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index('recipes_author_idx').on(t.authorId)],
)

export const meals = sqliteTable(
  'meals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    serveAt: integer('serve_at', { mode: 'timestamp_ms' }).notNull(),
    kitchen: text('kitchen', { mode: 'json' }).$type<Kitchen>().notNull(),
    recipeIds: text('recipe_ids', { mode: 'json' }).$type<string[]>().notNull(),
    /** Step keys ("dishId:stepId") ticked off in cook mode */
    doneSteps: text('done_steps', { mode: 'json' }).$type<string[]>().notNull().default([]),
    ...timestamps,
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().$defaultFn(() => new Date()),
  },
  (t) => [index('meals_user_idx').on(t.userId)],
)

export type UserRow = typeof users.$inferSelect
export type RecipeRow = typeof recipes.$inferSelect
export type MealRow = typeof meals.$inferSelect
