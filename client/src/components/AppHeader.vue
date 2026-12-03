<script setup lang="ts">
import { useCartStore } from '../stores/cart'
const cart = useCartStore()
</script>

<template>
  <header class="header">
    <div class="header-inner">
      <RouterLink to="/" class="logo">Vue Node Store</RouterLink>
      <nav class="nav">
        <RouterLink to="/">Shop</RouterLink>
        <RouterLink to="/cart">Cart ({{ cart.count }})</RouterLink>
        <RouterLink to="/orders">Orders</RouterLink>
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/register">Register</RouterLink>
      </nav>
    </div>
  </header>
</template>
