import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { PublicUser } from '@mise/shared'
import { ConflictException, HttpException, HttpStatus, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { and, eq, gt, lt } from 'drizzle-orm'
import { config } from '../config.js'
import { DATABASE, type Database } from '../db/database.js'
import { sessions, users, type UserRow } from '../db/schema.js'
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js'

export type { PublicUser }

const toPublic = (u: UserRow): PublicUser => ({ id: u.id, name: u.name, email: u.email })
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

/** At most 8 failed sign-ins per email and address every 15 minutes. */
const WINDOW_MS = 15 * 60_000
const MAX_FAILURES = 8

@Injectable()
export class AuthService {
  private failures = new Map<string, { count: number; resetAt: number }>()

  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async signUp(input: { name: string; email: string; password: string }) {
    const existing = await this.db.query.users.findFirst({ where: eq(users.email, input.email) })
    if (existing) throw new ConflictException({ message: 'An account with this email already exists.', fields: { email: 'Already registered. Sign in instead.' } })
    const user: UserRow = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      createdAt: new Date(),
    }
    await this.db.insert(users).values(user)
    return { user: toPublic(user), token: await this.createSession(user.id) }
  }

  async signIn(input: { email: string; password: string }, address: string) {
    const key = `${address}|${input.email}`
    const now = Date.now()
    const record = this.failures.get(key)
    if (record && record.resetAt > now && record.count >= MAX_FAILURES) {
      throw new HttpException('Too many attempts. Try again in a few minutes.', HttpStatus.TOO_MANY_REQUESTS)
    }
    const user = await this.db.query.users.findFirst({ where: eq(users.email, input.email) })
    const ok = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH)
    if (!user || !ok) {
      const next = record && record.resetAt > now ? record : { count: 0, resetAt: now + WINDOW_MS }
      next.count++
      this.failures.set(key, next)
      throw new UnauthorizedException('That email and password do not match.')
    }
    this.failures.delete(key)
    return { user: toPublic(user), token: await this.createSession(user.id) }
  }

  private async createSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url')
    await this.db.insert(sessions).values({
      id: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + config.session.days * 86_400_000),
      createdAt: new Date(),
    })
    // Tidy up: remove this user's expired sessions.
    await this.db.delete(sessions).where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, new Date())))
    return token
  }

  async userForToken(token: string | undefined): Promise<PublicUser | null> {
    if (!token) return null
    const rows = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
      .limit(1)
    return rows[0] ? toPublic(rows[0].user) : null
  }

  async signOut(token: string | undefined) {
    if (token) await this.db.delete(sessions).where(eq(sessions.id, hashToken(token)))
  }
}
