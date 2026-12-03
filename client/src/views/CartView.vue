<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCartStore } from '../stores/cart'
import { useOrdersStore } from '../stores/orders'
import { useProductsStore } from '../stores/products'

const cart = useCartStore()
const orders = useOrdersStore()
const products = useProductsStore()
const router = useRouter()
const checkoutError = ref<string | null>(null)
const checkingOut = ref(false)

async function checkout() {
  checkoutError.value = null
  checkingOut.value = true
  const error = await orders.checkout()
  checkingOut.value = false
  if (error) {
    checkoutError.value = error
    return
  }
  await router.push('/orders')
}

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
      <p v-if="checkoutError" class="notice">{{ checkoutError }}</p>
      <button class="btn" :disabled="checkingOut" @click="checkout">
        {{ checkingOut ? 'Placing order…' : 'Checkout' }}
      </button>
      <button class="btn btn-secondary" @click="cart.clear()">Clear cart</button>
    </div>
  </div>
</template>
