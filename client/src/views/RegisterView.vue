<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const name = ref('')
const email = ref('')
const password = ref('')
const error = ref('')

async function submit() {
  error.value = (await auth.register(name.value, email.value, password.value)) ?? ''
  if (!error.value) router.push('/')
}
</script>

<template>
  <div>
    <h1>Register</h1>
    <form class="form" @submit.prevent="submit">
      <label>Name <input v-model="name" type="text" required /></label>
      <label>Email <input v-model="email" type="email" required /></label>
      <label>Password (min 8 characters) <input v-model="password" type="password" required minlength="8" /></label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn" type="submit">Create account</button>
    </form>
    <p>Already have an account? <RouterLink to="/login">Login</RouterLink></p>
  </div>
</template>
