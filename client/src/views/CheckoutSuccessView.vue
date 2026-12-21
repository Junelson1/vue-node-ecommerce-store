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
  <div class="result">
    <span class="result-icon result-icon-success" aria-hidden="true">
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
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
    <h1>Payment successful</h1>
    <p>Thanks — your payment went through and your order is being processed.</p>
    <p v-if="sessionId" class="notice">Checkout session: {{ sessionId }}</p>
    <div class="result-actions">
      <RouterLink class="btn btn-primary" to="/orders">View your orders</RouterLink>
      <RouterLink class="btn btn-secondary" to="/">Continue shopping</RouterLink>
    </div>
  </div>
</template>
