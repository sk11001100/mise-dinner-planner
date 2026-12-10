<script setup lang="ts">
import { signUpSchema } from '@mise/shared'
import { LoaderCircle } from 'lucide-vue-next'

useHead({ title: 'Create an account — Mise' })

const route = useRoute()
const { signUp } = useAuth()
const form = reactive({ name: '', email: '', password: '' })
const errors = ref<Record<string, string>>({})
const message = ref('')
const busy = ref(false)

const next = computed(() => (typeof route.query.next === 'string' && route.query.next.startsWith('/') ? route.query.next : '/plan'))

async function submit() {
  message.value = ''
  const parsed = signUpSchema.safeParse(form)
  errors.value = {}
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.value[String(issue.path[0])] ??= issue.message
    return
  }
  busy.value = true
  try {
    await signUp(parsed.data)
    toast(`Welcome, ${parsed.data.name.split(' ')[0]}.`)
    await navigateTo(next.value)
  } catch (error) {
    const read = readError(error)
    message.value = read.fields.email ? '' : read.message
    errors.value = read.fields
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Create your account" subtitle="Save meals, add your own recipes and cook in sync on every device.">
    <form class="flex flex-col gap-5" novalidate @submit.prevent="submit">
      <label class="field">
        <span class="field-label">Your name</span>
        <input v-model="form.name" class="input" autocomplete="name" />
        <span v-if="errors.name" class="error-text">{{ errors.name }}</span>
      </label>
      <label class="field">
        <span class="field-label">Email</span>
        <input v-model="form.email" type="email" class="input" autocomplete="email" />
        <span v-if="errors.email" class="error-text">{{ errors.email }}</span>
      </label>
      <label class="field">
        <span class="field-label">Password</span>
        <input v-model="form.password" type="password" class="input" autocomplete="new-password" />
        <span v-if="errors.password" class="error-text">{{ errors.password }}</span>
        <span v-else class="text-[12.5px] text-muted">At least 8 characters.</span>
      </label>
      <p v-if="message" class="rounded-xl bg-accent-soft px-4 py-3 text-[14px] text-accent-dark" role="alert">{{ message }}</p>
      <button type="submit" class="btn btn-accent mt-2 w-full" :disabled="busy">
        <LoaderCircle v-if="busy" :size="17" class="animate-spin" /> Create account
      </button>
      <p class="text-center text-[14px] text-ink-soft">
        Already have an account? <NuxtLink :to="{ path: '/sign-in', query: route.query }" class="font-semibold text-ink underline underline-offset-4">Sign in</NuxtLink>
      </p>
    </form>
  </AuthShell>
</template>
