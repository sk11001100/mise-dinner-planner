<script setup lang="ts">
import { signInSchema } from '@mise/shared'
import { LoaderCircle } from 'lucide-vue-next'

useHead({ title: 'Sign in — Mise' })

const route = useRoute()
const { signIn } = useAuth()
const form = reactive({ email: '', password: '' })
const errors = ref<Record<string, string>>({})
const message = ref('')
const busy = ref(false)

const next = computed(() => (typeof route.query.next === 'string' && route.query.next.startsWith('/') ? route.query.next : '/plan'))

async function submit() {
  message.value = ''
  const parsed = signInSchema.safeParse(form)
  errors.value = {}
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.value[String(issue.path[0])] ??= issue.message
    return
  }
  busy.value = true
  try {
    await signIn(parsed.data)
    await navigateTo(next.value)
  } catch (error) {
    const read = readError(error)
    message.value = read.message
    errors.value = read.fields
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Welcome back" subtitle="Sign in to open your saved meals and recipes.">
    <form class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <label class="field">
        <span class="field-label">Email</span>
        <input v-model="form.email" type="email" class="input" autocomplete="email" />
        <span v-if="errors.email" class="error-text">{{ errors.email }}</span>
      </label>
      <label class="field">
        <span class="field-label">Password</span>
        <input v-model="form.password" type="password" class="input" autocomplete="current-password" />
        <span v-if="errors.password" class="error-text">{{ errors.password }}</span>
      </label>
      <p v-if="message" class="rounded-xl bg-accent-soft px-4 py-3 text-[14px] text-accent-dark" role="alert">{{ message }}</p>
      <button type="submit" class="btn btn-primary mt-2 w-full" :disabled="busy">
        <LoaderCircle v-if="busy" :size="17" class="animate-spin" /> Sign in
      </button>
      <p class="text-center text-[14px] text-ink-soft">
        New here? <NuxtLink :to="{ path: '/sign-up', query: route.query }" class="font-semibold text-ink underline underline-offset-4">Create an account</NuxtLink>
      </p>
    </form>
  </AuthShell>
</template>
