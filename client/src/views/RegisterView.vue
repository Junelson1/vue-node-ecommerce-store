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
  <div class="auth-wrap">
    <div class="auth-card">
      <h1>Create account</h1>
      <p>Save your cart, place orders and check out with a test card.</p>
      <form class="form" @submit.prevent="submit">
        <label>
          Name
          <input v-model="name" type="text" autocomplete="name" required />
        </label>
        <label>
          Email
          <input v-model="email" type="email" autocomplete="email" required />
        </label>
        <label>
          Password (min 8 characters)
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
            minlength="8"
          />
        </label>
        <p v-if="error" class="error-box" role="alert">{{ error }}</p>
        <button class="btn btn-primary btn-block" type="submit">Create account</button>
      </form>
      <p class="auth-alt">Already have an account? <RouterLink to="/login">Login</RouterLink></p>
    </div>
  </div>
</template>
