import { createParamDecorator, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'
import { config } from '../config.js'
import { AuthService, type PublicUser } from './auth.service.js'

type AuthedRequest = Request & { user?: PublicUser | null }

/** Reads the session cookie and attaches the signed-in user (or null) to the request. */
async function resolveUser(context: ExecutionContext, auth: AuthService): Promise<PublicUser | null> {
  const request = context.switchToHttp().getRequest<AuthedRequest>()
  if (request.user === undefined) request.user = await auth.userForToken(request.cookies?.[config.session.cookie])
  return request.user
}

/** Only signed-in users get through. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    if (!(await resolveUser(context, this.auth))) throw new UnauthorizedException('Sign in to continue.')
    return true
  }
}

/** Everyone gets through; the user is attached when there is one. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    await resolveUser(context, this.auth)
    return true
  }
}

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthedRequest>().user ?? null
})
