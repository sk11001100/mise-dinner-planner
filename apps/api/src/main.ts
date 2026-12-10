import 'reflect-metadata'
import { Logger } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import { AppModule } from './app.module.js'
import { config } from './config.js'

const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] })
app.setGlobalPrefix('api')
app.use(cookieParser())
app.set('trust proxy', 'loopback')
app.disable('x-powered-by')
app.useBodyParser('json', { limit: '200kb' })
app.enableShutdownHooks()

await app.listen(config.port, config.host)
Logger.log(`API ready on http://${config.host}:${config.port}/api`, 'Mise')
