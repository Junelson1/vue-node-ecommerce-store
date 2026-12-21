<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const orderId = computed(() => {
  const value = route.query.order_id
  return typeof value === 'string' && value.length > 0 ? value : null
})
</script>

<template>
  <div class="result">
    <span class="result-icon result-icon-cancelled" aria-hidden="true">
      <svg
        width="44"
        height="44"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </span>
    <h1>Payment cancelled</h1>
    <p>No worries — your payment was cancelled and you have not been charged.</p>
    <p v-if="orderId" class="notice">
      Order {{ orderId }} is still pending — you can try paying for it again from your
      orders page.
    </p>
    <p v-else>Your order is still pending — you can try paying for it again.</p>
    <div class="result-actions">
      <RouterLink class="btn" to="/orders">Back to orders</RouterLink>
      <RouterLink class="btn btn-secondary" to="/cart">Back to cart</RouterLink>
      <RouterLink class="btn btn-secondary" to="/">Continue shopping</RouterLink>
    </div>
  </div>
</template>
