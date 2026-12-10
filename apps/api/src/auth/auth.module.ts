import { Global, Module } from '@nestjs/common'
import { AuthController } from './auth.controller.js'
import { AuthGuard, OptionalAuthGuard } from './auth.guard.js'
import { AuthService } from './auth.service.js'

@Global()
@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, OptionalAuthGuard],
  exports: [AuthService, AuthGuard, OptionalAuthGuard],
})
export class AuthModule {}
