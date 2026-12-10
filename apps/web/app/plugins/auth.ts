// Find out who is signed in once, while the page is rendered on the server.
export default defineNuxtPlugin(async () => {
  const { refresh } = useAuth()
  await callOnce('auth', refresh)
})
