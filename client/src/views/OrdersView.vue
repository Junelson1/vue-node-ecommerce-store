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
</script>

<template>
  <div>
    <h1>Orders</h1>
    <p v-if="orders.lastOrder" class="notice">
      Order {{ orders.lastOrder.id }} placed — {{ formatTotal(orders.lastOrder.totalCents) }}.
      Status: {{ orders.lastOrder.status }}.
      <span v-if="orders.lastOrder.status === 'pending'">
        Pay for it below with a test card.
      </span>
    </p>
    <div v-if="orders.orders.length === 0">
      <p>No orders yet. <RouterLink to="/">Go shopping →</RouterLink></p>
    </div>
    <ul v-else>
      <li v-for="order in orders.orders" :key="order.id">
        <strong>{{ order.id }}</strong> — {{ formatDate(order.createdAt) }} —
        {{ order.status }} — <strong>{{ formatTotal(order.totalCents) }}</strong>
        <ul>
          <li v-for="item in order.items" :key="item.productId">
            {{ item.productName }} × {{ item.quantity }} —
            {{ formatTotal(item.unitPriceCents * item.quantity) }}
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
