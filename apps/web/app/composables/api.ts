import type { ApiError, PublicUser, Recipe } from '@mise/shared'

/** Fetch that also forwards the session cookie when the page is rendered on the server. */
export const useApi = () => useRequestFetch()

/** A readable message and per-field messages from a failed request. */
export function readError(error: unknown, fallback = 'Something went wrong. Please try again.'): { message: string; fields: Record<string, string> } {
  const data = (error as { data?: ApiError })?.data
  const status = (error as { statusCode?: number })?.statusCode
  if (!data && !status) return { message: 'Could not reach the server. Is the API running?', fields: {} }
  const message = Array.isArray(data?.message) ? data.message[0] : data?.message
  return { message: message || fallback, fields: data?.fields ?? {} }
}

// ---- Signed-in user ---------------------------------------------------------------

export const useUser = () => useState<PublicUser | null>('user', () => null)

export function useAuth() {
  const user = useUser()
  const api = useApi()

  async function refresh() {
    try {
      user.value = (await api<{ user: PublicUser | null }>('/api/auth/me')).user
    } catch {
      user.value = null
    }
  }

  async function signIn(body: { email: string; password: string }) {
    user.value = (await api<{ user: PublicUser }>('/api/auth/sign-in', { method: 'POST', body })).user
    await refreshNuxtData('recipes')
  }

  async function signUp(body: { name: string; email: string; password: string }) {
    user.value = (await api<{ user: PublicUser }>('/api/auth/sign-up', { method: 'POST', body })).user
  }

  async function signOut() {
    await api('/api/auth/sign-out', { method: 'POST' }).catch(() => undefined)
    user.value = null
    await refreshNuxtData('recipes')
    await navigateTo('/')
  }

  return { user, refresh, signIn, signUp, signOut }
}

// ---- Recipes --------------------------------------------------------------------

/** The recipe library: built-in recipes plus the signed-in cook's own. Shared by every page. */
export function useRecipes() {
  const api = useApi()
  return useAsyncData('recipes', () => api<Recipe[]>('/api/recipes'), { default: () => [] as Recipe[] })
}
