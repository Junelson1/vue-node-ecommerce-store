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

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

const total = computed(() => formatPrice(cart.totalCents))
</script>

<template>
  <div>
    <div class="page-head">
      <h1>Your cart</h1>
      <p v-if="cart.lines.length > 0">
        {{ cart.count }} {{ cart.count === 1 ? 'item' : 'items' }} — review, then check out.
      </p>
    </div>

    <p v-if="!cart.synced && cart.lines.length > 0" class="notice">
      This cart is stored locally in your browser.
      <RouterLink to="/login">Log in</RouterLink> to have it saved on your account.
    </p>

    <div v-if="cart.lines.length === 0" class="state">
      <svg
        width="64"
        height="64"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="8" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
      </svg>
      <h2>Your cart is empty</h2>
      <p>Add something from the catalogue and it will show up here.</p>
      <RouterLink class="btn" to="/">Go shopping</RouterLink>
    </div>

    <div v-else class="cart-layout">
      <ul class="line-list">
        <li v-for="line in cart.lines" :key="line.productId" class="line-item">
          <span class="line-name">
            {{ line.name }}
            <span class="order-date"> — {{ formatPrice(line.priceCents) }} each</span>
          </span>
          <span class="qty">
            <button
              class="qty-btn"
              type="button"
              :aria-label="`Decrease quantity of ${line.name}`"
              @click="cart.updateQuantity(line.productId, line.quantity - 1)"
            >
              −
            </button>
            <span class="qty-value" :aria-label="`Quantity: ${line.quantity}`">
              {{ line.quantity }}
            </span>
            <button
              class="qty-btn"
              type="button"
              :aria-label="`Increase quantity of ${line.name}`"
              @click="cart.updateQuantity(line.productId, line.quantity + 1)"
            >
              +
            </button>
          </span>
          <span class="price">{{ formatPrice(line.priceCents * line.quantity) }}</span>
          <button
            class="btn btn-danger"
            type="button"
            :aria-label="`Remove ${line.name} from cart`"
            @click="cart.remove(line.productId)"
          >
            Remove
          </button>
        </li>
      </ul>

      <aside class="summary" aria-label="Order summary">
        <h2>Order summary</h2>
        <div class="summary-total">
          <span>Total</span>
          <span class="price">{{ total }}</span>
        </div>
        <p v-if="checkoutError" class="error-box" role="alert">{{ checkoutError }}</p>
        <button class="btn btn-block" type="button" :disabled="checkingOut" @click="checkout">
          {{ checkingOut ? 'Placing order…' : 'Checkout' }}
        </button>
        <button class="btn btn-secondary btn-block" type="button" @click="cart.clear()">
          Clear cart
        </button>
        <RouterLink class="btn btn-secondary btn-block" to="/">Continue shopping</RouterLink>
      </aside>
    </div>
  </div>
</template>
