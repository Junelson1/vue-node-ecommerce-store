import Stripe from 'stripe';

/**
 * Stripe client for test mode payments.
 *
 * Returns null when STRIPE_SECRET_KEY is not set, so the server still
 * starts and the rest of the store works — payment endpoints answer 503
 * with a clear message instead of crashing. Set the key (a test-mode
 * sk_test_... key) in .env to enable payments; never commit a live key.
 */

let client: Stripe | null | undefined;

export function getStripeClient(): Stripe | null {
  if (client !== undefined) return client;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    client = null;
    return client;
  }
  client = new Stripe(secretKey);
  return client;
}

/** True when a Stripe secret key is configured. */
export function isStripeConfigured(): boolean {
  return getStripeClient() !== null;
}

/** Webhook signing secret, or undefined when webhooks are not verified. */
export function getWebhookSecret(): string | undefined {
  return process.env.STRIPE_WEBHOOK_SECRET || undefined;
}

/** Reset the cached client (used by tests that change env vars). */
export function resetStripeClient(): void {
  client = undefined;
}
