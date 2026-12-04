import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'

export interface PaymentIntent {
  paymentIntentId: string
  clientSecret: string
  amount: number
  currency: 'SGD'
}

/**
 * Stripe payments from the server API (POST /api/orders/:id/pay).
 * Creates a PaymentIntent for a pending order and keeps its
 * client_secret so the checkout component can confirm the card
 * payment with Stripe.js. Without STRIPE_SECRET_KEY on the server
 * the endpoint answers 503, and that message is surfaced as-is.
 */
export const usePaymentsStore = defineStore('payments', () => {
  const intent = ref<PaymentIntent | null>(null)

  function authHeaders(): Record<string, string> {
    const auth = useAuthStore()
    return auth.token ? { Authorization: `Bearer ${auth.token}` } : {}
  }

  /** Create a PaymentIntent for a pending order. Returns an error message, or null on success. */
  async function createPaymentIntent(orderId: string): Promise<string | null> {
    intent.value = null
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: 'POST',
        headers: authHeaders(),
      })
      const data = await res.json()
      if (!res.ok) return data.error ?? 'Could not start payment'
      intent.value = data as PaymentIntent
      return null
    } catch (e) {
      console.warn('[payments] create PaymentIntent failed:', e)
      return 'Could not start payment — please try again'
    }
  }

  function clearIntent() {
    intent.value = null
  }

  return { intent, createPaymentIntent, clearIntent }
})
