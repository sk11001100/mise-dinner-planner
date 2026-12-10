import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common'
import { DATABASE, openDatabase, type Database } from './database.js'

@Global()
@Module({
  providers: [{ provide: DATABASE, useFactory: () => openDatabase() }],
  exports: [DATABASE],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  onApplicationShutdown() {
    this.db.close()
  }
}
