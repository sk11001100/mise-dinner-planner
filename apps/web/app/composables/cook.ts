// Live sync for cook mode: every screen open on the same saved meal shares ticked steps and the
// serving time, through a WebSocket connection to the API.
import type { CookEvent, CookState } from '@mise/shared'
import { io, type Socket } from 'socket.io-client'

export type SyncStatus = 'local' | 'connecting' | 'live' | 'offline'

export function useCookSync(mealId: string | null, onState: (state: CookState) => void) {
  const status = ref<SyncStatus>(mealId ? 'connecting' : 'local')
  let socket: Socket | null = null

  onMounted(() => {
    if (!mealId) return
    const { apiPort } = useRuntimeConfig().public
    socket = io(`${location.protocol}//${location.hostname}:${apiPort}/cook`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    })
    socket.on('connect', async () => {
      const reply = (await socket!.emitWithAck('cook:join', { mealId })) as { ok: boolean; state?: CookState }
      if (reply.ok && reply.state) {
        status.value = 'live'
        onState(reply.state)
      } else status.value = 'offline'
    })
    socket.on('disconnect', () => (status.value = 'offline'))
    socket.on('connect_error', () => (status.value = 'offline'))
    socket.on('cook:state', onState)
    socket.on('cook:error', (e: { message: string }) => toast(e.message, 'error'))
  })

  onBeforeUnmount(() => socket?.disconnect())

  /** Sends a change. While offline socket.io keeps it and sends it on reconnect. */
  async function send(event: CookEvent) {
    if (!socket || !mealId) return
    const reply = (await socket.emitWithAck('cook:event', { mealId, event })) as { ok: boolean; state?: CookState }
    if (reply.ok && reply.state) onState(reply.state)
  }

  return { status, send }
}

/** A soft two-note chime made with the Web Audio API, so no sound files are needed. */
export function useChime() {
  let context: AudioContext | null = null
  const enabled = ref(false)

  function enable() {
    context ??= new AudioContext()
    void context.resume()
    enabled.value = true
    play()
  }

  function play() {
    if (!enabled.value || !context) return
    const t = context.currentTime
    for (const [i, freq] of [660, 880].entries()) {
      const osc = context.createOscillator()
      const gain = context.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, t + i * 0.18)
      gain.gain.linearRampToValueAtTime(0.18, t + i * 0.18 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.9)
      osc.connect(gain).connect(context.destination)
      osc.start(t + i * 0.18)
      osc.stop(t + i * 0.18 + 1)
    }
  }

  return { enabled, enable, disable: () => (enabled.value = false), play }
}
