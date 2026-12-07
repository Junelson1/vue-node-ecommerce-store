import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('token'))
  const email = ref<string | null>(localStorage.getItem('email'))
  const role = ref<string | null>(localStorage.getItem('role'))

  const isLoggedIn = () => token.value !== null
  const isAdmin = computed(() => role.value === 'admin')

  function saveSession(data: { token: string; user: { email: string; role: string } }) {
    token.value = data.token
    email.value = data.user.email
    role.value = data.user.role
    localStorage.setItem('token', data.token)
    localStorage.setItem('email', data.user.email)
    localStorage.setItem('role', data.user.role)
  }

  async function login(emailInput: string, password: string): Promise<string | null> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput, password }),
    })
    const data = await res.json()
    if (!res.ok) return data.error ?? 'Login failed'
    saveSession(data)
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
    saveSession(data)
    const { useCartStore } = await import('./cart')
    await useCartStore().fetchCart()
    return null
  }

  function logout() {
    token.value = null
    email.value = null
    role.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('email')
    localStorage.removeItem('role')
    // Drop back to the local cart (fetchCart no-ops the server sync without a token).
    void import('./cart').then(({ useCartStore }) => useCartStore().fetchCart())
  }

  return { token, email, role, isLoggedIn, isAdmin, login, register, logout }
})
