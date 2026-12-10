import { Controller, Get, Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module.js'
import { DbModule } from './db/db.module.js'
import { MealsModule } from './meals/meals.module.js'
import { RecipesModule } from './recipes/recipes.module.js'

@Controller('health')
class HealthController {
  @Get()
  health() {
    return { ok: true, time: new Date().toISOString() }
  }
}

@Module({
  imports: [DbModule, AuthModule, RecipesModule, MealsModule],
  controllers: [HealthController],
})
export class AppModule {}
