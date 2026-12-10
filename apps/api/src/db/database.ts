// The database: a single SQLite file, opened with the SQLite engine built into Node.js
// (no native add-ons to download), and queried through Drizzle ORM.
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { STARTER_RECIPES } from '@mise/shared'
import { count, isNull } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/sqlite-proxy'
import { migrate } from 'drizzle-orm/sqlite-proxy/migrator'
import { config } from '../config.js'
import * as schema from './schema.js'

export type Database = Awaited<ReturnType<typeof openDatabase>>
export const DATABASE = Symbol('DATABASE')

const toSqlValue = (value: unknown): SQLInputValue => {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  return value as SQLInputValue
}

export async function openDatabase(file = config.databaseFile) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const sqlite = new DatabaseSync(file)
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')

  const db = drizzle(
    async (sql, params, method) => {
      const statement = sqlite.prepare(sql)
      const values = params.map(toSqlValue)
      if (method === 'run') {
        statement.run(...values)
        return { rows: [] }
      }
      // Drizzle expects rows as arrays of column values.
      statement.setReturnArrays(true)
      // No row must come back as undefined: Drizzle treats any array, even an empty one, as a row.
      if (method === 'get') return { rows: statement.get(...values) as unknown as unknown[] }
      return { rows: statement.all(...values) as unknown as unknown[][] }
    },
    { schema },
  )

  await migrate(
    db,
    async (queries) => {
      sqlite.exec('BEGIN')
      try {
        for (const query of queries) sqlite.exec(query)
        sqlite.exec('COMMIT')
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
    { migrationsFolder: config.migrationsFolder },
  )

  await seedLibrary(db)
  return Object.assign(db, { close: () => sqlite.close() })
}

/** Adds the built-in recipes the first time the database is opened. */
async function seedLibrary(db: ReturnType<typeof drizzle<typeof schema>>) {
  const [{ total }] = await db.select({ total: count() }).from(schema.recipes).where(isNull(schema.recipes.authorId))
  if (total > 0) return
  for (const recipe of STARTER_RECIPES) {
    await db.insert(schema.recipes).values({ ...recipe, id: randomUUID(), authorId: null })
  }
}
