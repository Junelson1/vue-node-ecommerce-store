<script setup lang="ts">
import { onMounted, ref } from 'vue'
import ProductCard from '../components/ProductCard.vue'
import { useProductsStore } from '../stores/products'

const store = useProductsStore()
const category = ref('')

onMounted(() => store.fetchProducts())

function applyFilter() {
  store.fetchProducts(category.value || undefined)
}
</script>

<template>
  <div>
    <h1>Shop</h1>
    <p>Full-stack e-commerce demo — Vue 3, Node.js, PostgreSQL. Prices in SGD.</p>
    <p>
      <label>
        Category:
        <select v-model="category" @change="applyFilter">
          <option value="">All</option>
          <option>Audio</option>
          <option>Accessories</option>
          <option>Monitors</option>
          <option>Wearables</option>
          <option>Home Office</option>
          <option>Bags</option>
        </select>
      </label>
    </p>
    <p v-if="store.loading">Loading products…</p>
    <p v-if="store.error" class="error">{{ store.error }}</p>
    <div v-else class="grid">
      <ProductCard v-for="p in store.products" :key="p.id" :product="p" />
    </div>
  </div>
</template>
