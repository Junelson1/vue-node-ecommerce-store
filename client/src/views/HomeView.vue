<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ProductCard from '../components/ProductCard.vue'
import { useProductsStore } from '../stores/products'

const store = useProductsStore()
const category = ref('')

const categories = ['', 'Audio', 'Accessories', 'Monitors', 'Wearables', 'Home Office', 'Bags']

onMounted(() => store.fetchProducts())

function applyFilter(next: string) {
  category.value = next
  store.fetchProducts(next || undefined)
}

function scrollToProducts() {
  document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<template>
  <div>
    <section class="hero">
      <h1>Gear for your desk, priced in SGD.</h1>
      <p>
        A full-stack e-commerce demo — Vue 3, Node.js and PostgreSQL — with a real cart,
        real orders and Stripe test-mode checkout. Browse the catalogue and try it end to
        end.
      </p>
      <button class="btn" type="button" @click="scrollToProducts">Shop the catalogue</button>
    </section>

    <section id="products" aria-label="Products">
      <div class="section-head">
        <h2>{{ category || 'All products' }}</h2>
        <div class="chips" role="group" aria-label="Filter by category">
          <button
            v-for="c in categories"
            :key="c || 'all'"
            class="chip"
            type="button"
            :aria-pressed="category === c"
            @click="applyFilter(c)"
          >
            {{ c || 'All' }}
          </button>
        </div>
      </div>

      <div v-if="store.loading" class="state" role="status">
        <div class="spinner" aria-hidden="true"></div>
        <p>Loading products…</p>
      </div>
      <div v-else-if="store.error" class="state" role="alert">
        <h3>Products could not be loaded</h3>
        <p>{{ store.error }}</p>
        <button class="btn btn-primary" type="button" @click="applyFilter(category)">
          Try again
        </button>
      </div>
      <div v-else-if="store.products.length === 0" class="state">
        <h3>Nothing here yet</h3>
        <p>No products in this category right now.</p>
        <button class="btn btn-primary" type="button" @click="applyFilter('')">
          View all products
        </button>
      </div>
      <div v-else class="grid">
        <ProductCard v-for="p in store.products" :key="p.id" :product="p" />
      </div>
    </section>

    <section class="benefits" aria-label="Why shop here">
      <div class="benefit">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M5 18H3c-.6 0-1-.4-1-1V7c0-.6.4-1 1-1h10c.6 0 1 .4 1 1v11" />
          <path d="M14 9h4l4 4v4c0 .6-.4 1-1 1h-2" />
          <circle cx="7" cy="18" r="2" />
          <circle cx="17" cy="18" r="2" />
        </svg>
        <h3>Saved cart</h3>
        <p>Log in and your cart is stored on your account, not just this browser.</p>
      </div>
      <div class="benefit">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <path d="M2 10h20" />
        </svg>
        <h3>Stripe checkout</h3>
        <p>Pay for pending orders with a Stripe test card — no real money moves.</p>
      </div>
      <div class="benefit">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
        <h3>Real backend</h3>
        <p>Auth, orders and stock run on Node.js + PostgreSQL, not a mock.</p>
      </div>
    </section>
  </div>
</template>
