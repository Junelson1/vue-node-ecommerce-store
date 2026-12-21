<script setup lang="ts">
import { useAuthStore } from '../stores/auth'
import { useCartStore } from '../stores/cart'
const auth = useAuthStore()
const cart = useCartStore()
</script>

<template>
  <header class="header">
    <div class="header-inner">
      <RouterLink to="/" class="logo" aria-label="Vue Node Store — home">
        <span class="logo-mark" aria-hidden="true">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
            <path d="M3 6h18" />
            <path d="M16 10a4 4 0 0 1-8 0" />
          </svg>
        </span>
        Vue Node Store
      </RouterLink>
      <nav class="nav" aria-label="Main">
        <RouterLink to="/">Shop</RouterLink>
        <RouterLink to="/cart" :aria-label="`Cart, ${cart.count} items`">
          Cart
          <span class="cart-count" aria-hidden="true">{{ cart.count }}</span>
        </RouterLink>
        <RouterLink to="/orders">Orders</RouterLink>
        <RouterLink v-if="auth.isAdmin" to="/admin">Admin</RouterLink>
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/register">Register</RouterLink>
      </nav>
    </div>
  </header>
</template>
