<script setup lang="ts">
import { computed } from 'vue'
import { useCartStore } from '../stores/cart'
import { useProductsStore } from '../stores/products'

const cart = useCartStore()
const products = useProductsStore()

const lines = computed(() =>
  Object.entries(cart.items).map(([id, qty]) => {
    const p = products.products.find((x) => x.id === id)
    return { id, qty, name: p?.name ?? id, priceCents: p?.priceCents ?? 0 }
  }),
)
const totalCents = computed(() => lines.value.reduce((sum, l) => sum + l.priceCents * l.qty, 0))
const total = computed(
  () => new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(totalCents.value / 100),
)
</script>

<template>
  <div>
    <h1>Cart</h1>
    <p class="notice">
      Day 1: the cart is stored locally in the browser. Server-side cart persistence lands on Day 3.
    </p>
    <div v-if="lines.length === 0">
      <p>Your cart is empty. <RouterLink to="/">Go shopping →</RouterLink></p>
    </div>
    <div v-else>
      <ul>
        <li v-for="line in lines" :key="line.id">
          {{ line.name }} × {{ line.qty }}
          <button class="btn btn-secondary" @click="cart.remove(line.id)">Remove</button>
        </li>
      </ul>
      <p><strong>Total: {{ total }}</strong></p>
      <button class="btn" disabled title="Checkout lands on Day 4–5">Checkout (coming soon)</button>
      <button class="btn btn-secondary" @click="cart.clear()">Clear cart</button>
    </div>
  </div>
</template>
