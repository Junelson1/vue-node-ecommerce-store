<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const sessionId = computed(() => {
  const value = route.query.session_id
  return typeof value === 'string' && value.length > 0 ? value : null
})
</script>

<template>
  <div>
    <h1>Payment successful</h1>
    <p>Thanks — your payment went through and your order is being processed.</p>
    <p v-if="sessionId" class="notice">
      Checkout session: {{ sessionId }}
    </p>
    <p>
      You can check your order status anytime on the
      <RouterLink to="/orders">orders page</RouterLink>.
    </p>
    <p><RouterLink to="/">Continue shopping →</RouterLink></p>
  </div>
</template>
