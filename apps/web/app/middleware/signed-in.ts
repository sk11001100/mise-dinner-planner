// Pages that need an account send visitors to sign in, then bring them back.
export default defineNuxtRouteMiddleware((to) => {
  if (!useUser().value) return navigateTo({ path: '/sign-in', query: { next: to.fullPath } })
})
