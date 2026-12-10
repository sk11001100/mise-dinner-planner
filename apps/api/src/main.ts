import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '@mise/shared'
import cookieParser from 'cookie-parser'
import { AppModule } from './app.module.js'
import { config } from './config.js'
import { UPLOADS_URL } from './recipes/photos.js'

const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] })
app.setGlobalPrefix('api')
app.use(cookieParser())
app.set('trust proxy', 'loopback')
app.disable('x-powered-by')
app.useBodyParser('json', { limit: '200kb' })
// Photo uploads arrive as the raw image bytes; a little headroom over the limit lets the API
// answer "too large" itself instead of the parser cutting the request off.
app.useBodyParser('raw', { type: [...PHOTO_TYPES], limit: PHOTO_MAX_BYTES + 64 * 1024 })
// Uploaded photos have random, never-reused names, so they can be cached for good.
app.useStaticAssets(config.uploadsDir, {
  prefix: UPLOADS_URL,
  index: false,
  maxAge: '365d',
  immutable: true,
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
})
app.enableShutdownHooks()

await app.listen(config.port, config.host)
Logger.log(`API ready on http://${config.host}:${config.port}/api`, 'Mise')
