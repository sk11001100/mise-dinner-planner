import { fileURLToPath } from 'node:url'

const number = (value: string | undefined, fallback: number) => (value && Number.isFinite(Number(value)) ? Number(value) : fallback)

export const config = {
  port: number(process.env.PORT, 3101),
  // IPv4 on purpose: on this machine connections to the IPv6 loopback are blocked.
  host: process.env.HOST ?? '127.0.0.1',
  /** Origins allowed to open a live cooking connection */
  webOrigins: (process.env.WEB_ORIGINS ?? 'http://localhost:3100,http://127.0.0.1:3100').split(',').map((s) => s.trim()),
  databaseFile: process.env.DATABASE_FILE ?? fileURLToPath(new URL('../data/mise.db', import.meta.url)),
  migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)),
  /** Photos uploaded for recipes */
  uploadsDir: process.env.UPLOADS_DIR ?? fileURLToPath(new URL('../data/uploads', import.meta.url)),
  session: {
    cookie: 'mise_session',
    days: 30,
    /** Set to true behind HTTPS */
    secure: process.env.COOKIE_SECURE === 'true',
  },
}
