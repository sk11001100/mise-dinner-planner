export interface Toast {
  id: number
  text: string
  tone: 'info' | 'error'
}

let next = 1

export const useToasts = () => useState<Toast[]>('toasts', () => [])

export function toast(text: string, tone: Toast['tone'] = 'info') {
  const toasts = useToasts()
  const id = next++
  toasts.value.push({ id, text, tone })
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), tone === 'error' ? 6000 : 3200)
}
