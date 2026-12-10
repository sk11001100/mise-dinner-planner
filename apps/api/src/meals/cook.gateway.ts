// Live cooking sessions: every screen open on the same meal (phone, tablet, laptop) sees the
// same ticked-off steps and the same serving time, the moment anything changes.
import { Logger } from '@nestjs/common'
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer, type OnGatewayConnection } from '@nestjs/websockets'
import { cookEventSchema } from '@mise/shared'
import type { Server, Socket } from 'socket.io'
import { AuthService, type PublicUser } from '../auth/auth.service.js'
import { config } from '../config.js'
import { MealsService } from './meals.service.js'

type CookSocket = Socket & { data: { user?: PublicUser } }

function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return undefined
}

const room = (mealId: string) => `meal:${mealId}`

@WebSocketGateway({ namespace: '/cook', cors: { origin: config.webOrigins, credentials: true } })
export class CookGateway implements OnGatewayConnection {
  private readonly log = new Logger('CookGateway')
  @WebSocketServer() server: Server

  constructor(
    private readonly auth: AuthService,
    private readonly meals: MealsService,
  ) {}

  async handleConnection(socket: CookSocket) {
    const user = await this.auth.userForToken(readCookie(socket.handshake.headers.cookie, config.session.cookie))
    if (!user) {
      socket.emit('cook:error', { message: 'Sign in to sync your cooking across devices.' })
      socket.disconnect(true)
      return
    }
    socket.data.user = user
  }

  @SubscribeMessage('cook:join')
  async join(@ConnectedSocket() socket: CookSocket, @MessageBody() body: { mealId?: unknown }) {
    const user = socket.data.user
    if (!user || typeof body?.mealId !== 'string') return { ok: false }
    try {
      const state = await this.meals.cookState(body.mealId, user.id)
      await socket.join(room(body.mealId))
      return { ok: true, state }
    } catch {
      return { ok: false }
    }
  }

  @SubscribeMessage('cook:event')
  async event(@ConnectedSocket() socket: CookSocket, @MessageBody() body: { mealId?: unknown; event?: unknown }) {
    const user = socket.data.user
    const parsed = cookEventSchema.safeParse(body?.event)
    if (!user || typeof body?.mealId !== 'string' || !parsed.success) return { ok: false }
    if (!socket.rooms.has(room(body.mealId))) return { ok: false }
    try {
      const state = await this.meals.applyCookEvent(body.mealId, user.id, parsed.data)
      // Everyone else in the room gets the new state; the sender gets it as the reply.
      socket.to(room(body.mealId)).emit('cook:state', state)
      return { ok: true, state }
    } catch (error) {
      this.log.warn(`Cook event failed: ${(error as Error).message}`)
      return { ok: false }
    }
  }
}
