import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('token'))
  const email = ref<string | null>(localStorage.getItem('email'))

  const isLoggedIn = () => token.value !== null

  async function login(emailInput: string, password: string): Promise<string | null> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput, password }),
    })
    const data = await res.json()
    if (!res.ok) return data.error ?? 'Login failed'
    token.value = data.token
    email.value = data.user.email
    localStorage.setItem('token', data.token)
    localStorage.setItem('email', data.user.email)
    // Load the user's persisted cart now that we have a token.
    const { useCartStore } = await import('./cart')
    await useCartStore().fetchCart()
    return null
  }

  async function register(name: string, emailInput: string, password: string): Promise<string | null> {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email: emailInput, password }),
    })
    const data = await res.json()
    if (!res.ok) return data.error ?? 'Registration failed'
    token.value = data.token
    email.value = data.user.email
    localStorage.setItem('token', data.token)
    localStorage.setItem('email', data.user.email)
    const { useCartStore } = await import('./cart')
    await useCartStore().fetchCart()
    return null
  }

  function logout() {
    token.value = null
    email.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('email')
    // Drop back to the local cart (fetchCart no-ops the server sync without a token).
    void import('./cart').then(({ useCartStore }) => useCartStore().fetchCart())
  }

  return { token, email, isLoggedIn, login, register, logout }
})
