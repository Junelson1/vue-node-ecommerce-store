<script setup lang="ts">
import { loadStripe } from '@stripe/stripe-js'
import type { Stripe, StripeCardElement } from '@stripe/stripe-js'
import { onBeforeUnmount, ref } from 'vue'
import { useOrdersStore } from '../stores/orders'
import { usePaymentsStore } from '../stores/payments'

const props = defineProps<{ orderId: string; totalCents: number }>()

const payments = usePaymentsStore()
const orders = useOrdersStore()

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined
const cardEl = ref<HTMLDivElement | null>(null)
const stage = ref<'idle' | 'card' | 'confirming' | 'done'>('idle')
const message = ref<string | null>(null)
const starting = ref(false)

let stripe: Stripe | null = null
let card: StripeCardElement | null = null

function formatTotal(cents: number) {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

/** Start payment: create a PaymentIntent, then show the card form (test mode). */
async function startPayment() {
  message.value = null
  starting.value = true
  const error = await payments.createPaymentIntent(props.orderId)
  starting.value = false
  if (error || !payments.intent) {
    message.value = error ?? 'Could not start payment'
    return
  }
  if (!publishableKey) {
    // The PaymentIntent exists on the server, but without a publishable
    // key the card form cannot be mounted — say so plainly.
    message.value =
      `PaymentIntent ${payments.intent.paymentIntentId} created for ` +
      `${formatTotal(props.totalCents)}, but no publishable key is set ` +
      `(VITE_STRIPE_PUBLISHABLE_KEY) so the card form cannot load yet.`
    return
  }
  stripe = await loadStripe(publishableKey)
  if (!stripe) {
    message.value = 'Could not load Stripe.js — please try again'
    return
  }
  stage.value = 'card'
  const elements = stripe.elements()
  card = elements.create('card')
  // Mount after the card container renders.
  requestAnimationFrame(() => {
    if (cardEl.value && card) card.mount(cardEl.value)
  })
}

async function confirmPayment() {
  if (!stripe || !card || !payments.intent) return
  stage.value = 'confirming'
  message.value = null
  const result = await stripe.confirmCardPayment(payments.intent.clientSecret, {
    payment_method: { card },
  })
  if (result.error) {
    message.value = result.error.message ?? 'Payment failed'
    stage.value = 'card'
    return
  }
  if (result.paymentIntent?.status === 'succeeded') {
    stage.value = 'done'
    message.value =
      'Payment confirmed. The order status flips to paid once Stripe confirms it via webhook.'
    await orders.fetchOrders()
  } else {
    message.value = `Payment status: ${result.paymentIntent?.status ?? 'unknown'} — the order stays pending.`
    stage.value = 'card'
  }
}

onBeforeUnmount(() => {
  card?.unmount()
  card = null
})
</script>

<template>
  <div class="payment-box">
    <div v-if="stage === 'idle'">
      <button class="btn" :disabled="starting" @click="startPayment">
        {{ starting ? 'Starting payment…' : `Pay ${formatTotal(totalCents)}` }}
      </button>
    </div>
    <template v-else-if="stage === 'card' || stage === 'confirming'">
      <div ref="cardEl" class="card-element"></div>
      <p class="notice">Test card: 4242 4242 4242 4242, any future expiry, any CVC.</p>
      <button class="btn" :disabled="stage === 'confirming'" @click="confirmPayment">
        {{ stage === 'confirming' ? 'Confirming…' : `Confirm payment ${formatTotal(totalCents)}` }}
      </button>
    </template>
    <p v-if="stage === 'done'" class="notice" role="status">Paid ✓ — {{ message }}</p>
    <p v-else-if="message" class="notice" role="alert">{{ message }}</p>
  </div>
</template>
