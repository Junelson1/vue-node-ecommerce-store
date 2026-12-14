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
  <div>
    <h1>Payment cancelled</h1>
    <p>No worries — your payment was cancelled and you have not been charged.</p>
    <p v-if="orderId" class="notice">
      Order {{ orderId }} is still pending — you can try paying for it again.
    </p>
    <p v-else>Your order is still pending — you can try paying for it again.</p>
    <p>
      <RouterLink to="/cart">Back to cart →</RouterLink>
      or <RouterLink to="/">continue shopping →</RouterLink>
    </p>
  </div>
</template>
