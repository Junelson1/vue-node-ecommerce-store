<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useCartStore } from '../stores/cart'
import { useProductsStore } from '../stores/products'

const cart = useCartStore()
const products = useProductsStore()

onMounted(() => {
  // Make sure the catalogue is loaded so local (logged-out) lines
  // can resolve product names and prices.
  if (products.products.length === 0) void products.fetchProducts()
  void cart.fetchCart()
})

const total = computed(
  () =>
    new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(
      cart.totalCents / 100,
    ),
)
</script>

<template>
  <div>
    <h1>Cart</h1>
    <p v-if="!cart.synced" class="notice">
      The cart is stored locally in this browser. Log in to have it saved on your account.
    </p>
    <div v-if="cart.lines.length === 0">
      <p>Your cart is empty. <RouterLink to="/">Go shopping →</RouterLink></p>
    </div>
    <div v-else>
      <ul>
        <li v-for="line in cart.lines" :key="line.productId">
          {{ line.name }} × {{ line.quantity }}
          <button class="btn btn-secondary" @click="cart.updateQuantity(line.productId, line.quantity - 1)">−</button>
          <button class="btn btn-secondary" @click="cart.updateQuantity(line.productId, line.quantity + 1)">+</button>
          <button class="btn btn-secondary" @click="cart.remove(line.productId)">Remove</button>
        </li>
      </ul>
      <p><strong>Total: {{ total }}</strong></p>
      <button class="btn" disabled title="Checkout lands on checkout">Checkout (coming soon)</button>
      <button class="btn btn-secondary" @click="cart.clear()">Clear cart</button>
    </div>
  </div>
</template>
