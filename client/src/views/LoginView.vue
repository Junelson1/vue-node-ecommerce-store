<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const router = useRouter()
const email = ref('')
const password = ref('')
const error = ref('')

async function submit() {
  error.value = (await auth.login(email.value, password.value)) ?? ''
  if (!error.value) router.push('/')
}
</script>

<template>
  <div class="auth-wrap">
    <div class="auth-card">
      <h1>Welcome back</h1>
      <p>Log in to keep your cart and orders saved on your account.</p>
      <form class="form" @submit.prevent="submit">
        <label>
          Email
          <input v-model="email" type="email" autocomplete="email" required />
        </label>
        <label>
          Password
          <input v-model="password" type="password" autocomplete="current-password" required />
        </label>
        <p v-if="error" class="error-box" role="alert">{{ error }}</p>
        <button class="btn btn-primary btn-block" type="submit">Login</button>
      </form>
      <p class="auth-alt">No account? <RouterLink to="/register">Register</RouterLink></p>
    </div>
  </div>
</template>
