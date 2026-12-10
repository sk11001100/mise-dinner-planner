import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common'
import { signInSchema, signUpSchema } from '@mise/shared'
import type { Request, Response } from 'express'
import type { z } from 'zod'
import { ZodPipe } from '../common/zod.pipe.js'
import { config } from '../config.js'
import { CurrentUser, OptionalAuthGuard } from './auth.guard.js'
import { AuthService, type PublicUser } from './auth.service.js'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private setCookie(res: Response, token: string) {
    res.cookie(config.session.cookie, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.session.secure,
      path: '/',
      maxAge: config.session.days * 86_400_000,
    })
  }

  @Post('sign-up')
  async signUp(@Body(new ZodPipe(signUpSchema)) body: z.infer<typeof signUpSchema>, @Res({ passthrough: true }) res: Response) {
    const { user, token } = await this.auth.signUp(body)
    this.setCookie(res, token)
    return { user }
  }

  @Post('sign-in')
  @HttpCode(200)
  async signIn(
    @Body(new ZodPipe(signInSchema)) body: z.infer<typeof signInSchema>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.auth.signIn(body, req.ip ?? 'unknown')
    this.setCookie(res, token)
    return { user }
  }

  @Post('sign-out')
  @HttpCode(200)
  async signOut(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.signOut(req.cookies?.[config.session.cookie])
    res.clearCookie(config.session.cookie, { path: '/' })
    return { ok: true }
  }

  @Get('me')
  @UseGuards(OptionalAuthGuard)
  me(@CurrentUser() user: PublicUser | null) {
    return { user }
  }
}
