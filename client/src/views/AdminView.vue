<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAdminStore } from '../stores/admin'
import { useAuthStore } from '../stores/auth'

const admin = useAdminStore()
const auth = useAuthStore()

const newName = ref('')
const newCategory = ref('')
const newPrice = ref('')
const newStock = ref('')
const newDescription = ref('')
const formError = ref('')
const stockEdits = ref<Record<string, string>>({})
const priceEdits = ref<Record<string, string>>({})

onMounted(() => {
  void admin.fetchAll()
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

async function addProduct() {
  formError.value = ''
  const priceCents = Math.round(Number(newPrice.value) * 100)
  const stock = Number(newStock.value)
  if (!newName.value.trim() || !newCategory.value.trim() || !Number.isFinite(priceCents) || priceCents < 0 || !Number.isInteger(stock) || stock < 0) {
    formError.value = 'Name, category, a price in SGD and a whole-number stock are required.'
    return
  }
  const err = await admin.createProduct({
    name: newName.value.trim(),
    description: newDescription.value.trim(),
    priceCents,
    category: newCategory.value.trim(),
    stock,
  })
  if (err) {
    formError.value = err
    return
  }
  newName.value = ''
  newCategory.value = ''
  newPrice.value = ''
  newStock.value = ''
  newDescription.value = ''
}

async function saveProduct(id: string) {
  const stock = Number(stockEdits.value[id])
  const priceCents = Math.round(Number(priceEdits.value[id]) * 100)
  const patch: { stock?: number; priceCents?: number } = {}
  if (Number.isInteger(stock) && stock >= 0) patch.stock = stock
  if (Number.isFinite(priceCents) && priceCents >= 0) patch.priceCents = priceCents
  if (Object.keys(patch).length === 0) return
  const err = await admin.updateProduct(id, patch)
  if (err) admin.error = err
}

async function removeProduct(id: string, name: string) {
  if (!confirm(`Remove ${name} from the shop?`)) return
  const err = await admin.deleteProduct(id)
  if (err) admin.error = err
}
</script>

<template>
  <div>
    <h1>Admin dashboard</h1>
    <div v-if="!auth.isLoggedIn()">
      <p>Log in with an admin account to manage products and orders.</p>
      <p><RouterLink to="/login">Log in →</RouterLink></p>
    </div>
    <div v-else-if="!auth.isAdmin">
      <p>This account is a customer account, not an admin. Admins are set in the database — run <code>UPDATE users SET role = 'admin' WHERE email = 'you@example.com';</code> then log in again.</p>
    </div>
    <div v-else>
      <p v-if="admin.error" class="error">{{ admin.error }}</p>
      <p v-if="admin.loading">Loading…</p>

      <h2>Add a product</h2>
      <form @submit.prevent="addProduct">
        <p v-if="formError" class="error">{{ formError }}</p>
        <label>Name <input v-model="newName" required /></label>
        <label>Category <input v-model="newCategory" required /></label>
        <label>Price (SGD) <input v-model="newPrice" inputmode="decimal" placeholder="19.90" required /></label>
        <label>Stock <input v-model="newStock" inputmode="numeric" placeholder="10" required /></label>
        <label>Description <input v-model="newDescription" /></label>
        <button type="submit">Add product</button>
      </form>

      <h2>Products ({{ admin.products.length }})</h2>
      <p v-if="admin.products.length === 0">No products yet.</p>
      <ul v-else>
        <li v-for="product in admin.products" :key="product.id">
          <strong>{{ product.name }}</strong> — {{ product.category }} —
          {{ formatTotal(product.priceCents) }} —
          <span v-if="product.isActive">active</span><span v-else>removed</span>
          <template v-if="product.isActive">
            <label>
              Stock
              <input
                :value="stockEdits[product.id] ?? product.stock"
                inputmode="numeric"
                @input="stockEdits[product.id] = ($event.target as HTMLInputElement).value"
              />
            </label>
            <label>
              Price (SGD)
              <input
                :value="priceEdits[product.id] ?? (product.priceCents / 100).toFixed(2)"
                inputmode="decimal"
                @input="priceEdits[product.id] = ($event.target as HTMLInputElement).value"
              />
            </label>
            <button @click="saveProduct(product.id)">Save</button>
            <button @click="removeProduct(product.id, product.name)">Remove</button>
          </template>
        </li>
      </ul>

      <h2>Orders ({{ admin.orders.length }})</h2>
      <p v-if="admin.orders.length === 0">No orders yet.</p>
      <ul v-else>
        <li v-for="order in admin.orders" :key="order.id">
          <strong>{{ order.id }}</strong> — {{ formatDate(order.createdAt) }} —
          {{ order.status }} — <strong>{{ formatTotal(order.totalCents) }}</strong>
          <ul>
            <li v-for="item in order.items" :key="item.productId">
              {{ item.productName }} × {{ item.quantity }} —
              {{ formatTotal(item.unitPriceCents * item.quantity) }}
            </li>
          </ul>
        </li>
      </ul>
    </div>
  </div>
</template>
