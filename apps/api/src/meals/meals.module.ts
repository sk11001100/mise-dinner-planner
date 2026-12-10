import { Module } from '@nestjs/common'
import { RecipesModule } from '../recipes/recipes.module.js'
import { CookGateway } from './cook.gateway.js'
import { MealsController } from './meals.controller.js'
import { MealsService } from './meals.service.js'

@Module({
  imports: [RecipesModule],
  controllers: [MealsController],
  providers: [MealsService, CookGateway],
})
export class MealsModule {}
