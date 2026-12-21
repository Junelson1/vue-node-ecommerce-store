<script setup lang="ts">
import { onMounted } from 'vue'
import CheckoutPayment from '../components/CheckoutPayment.vue'
import { useOrdersStore } from '../stores/orders'

const orders = useOrdersStore()

onMounted(() => {
  void orders.fetchOrders()
})

function formatTotal(cents: number) {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-SG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusClass(status: string) {
  if (status === 'pending') return 'status status-pending'
  if (status === 'paid') return 'status status-paid'
  return 'status'
}
</script>

<template>
  <div>
    <div class="page-head">
      <h1>Your orders</h1>
      <p>Pending orders can be paid here with a Stripe test card.</p>
    </div>

    <p v-if="orders.lastOrder" class="notice">
      Order {{ orders.lastOrder.id }} placed — {{ formatTotal(orders.lastOrder.totalCents) }}.
      Status: {{ orders.lastOrder.status }}.
      <span v-if="orders.lastOrder.status === 'pending'">
        Pay for it below with a test card.
      </span>
    </p>

    <div v-if="orders.orders.length === 0" class="state">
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
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
      </svg>
      <h2>No orders yet</h2>
      <p>When you check out, your orders will appear here.</p>
      <RouterLink class="btn" to="/">Go shopping</RouterLink>
    </div>

    <ul v-else class="order-list">
      <li v-for="order in orders.orders" :key="order.id" class="order-card">
        <div class="order-head">
          <span class="order-id">{{ order.id }}</span>
          <span :class="statusClass(order.status)">{{ order.status }}</span>
          <span class="order-date">{{ formatDate(order.createdAt) }}</span>
          <span class="price order-total">{{ formatTotal(order.totalCents) }}</span>
        </div>
        <ul class="order-items">
          <li v-for="item in order.items" :key="item.productId">
            <span>{{ item.productName }} × {{ item.quantity }}</span>
            <span>{{ formatTotal(item.unitPriceCents * item.quantity) }}</span>
          </li>
        </ul>
        <CheckoutPayment
          v-if="order.status === 'pending'"
          :order-id="order.id"
          :total-cents="order.totalCents"
        />
      </li>
    </ul>
  </div>
</template>
