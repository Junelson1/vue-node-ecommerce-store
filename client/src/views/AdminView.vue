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

function statusClass(status: string) {
  if (status === 'pending') return 'status status-pending'
  if (status === 'paid') return 'status status-paid'
  return 'status'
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
    <div class="page-head">
      <h1>Admin dashboard</h1>
      <p>Manage products, stock and orders.</p>
    </div>

    <div v-if="!auth.isLoggedIn()" class="state">
      <h2>Admin login required</h2>
      <p>Log in with an admin account to manage products and orders.</p>
      <RouterLink class="btn btn-primary" to="/login">Log in</RouterLink>
    </div>
    <div v-else-if="!auth.isAdmin" class="state">
      <h2>Not an admin account</h2>
      <p>
        This account is a customer account, not an admin. Admins are set in the database —
        run <code>UPDATE users SET role = 'admin' WHERE email = 'you@example.com';</code>
        then log in again.
      </p>
    </div>
    <div v-else>
      <p v-if="admin.error" class="error-box" role="alert">{{ admin.error }}</p>
      <div v-if="admin.loading" class="state" role="status">
        <div class="spinner" aria-hidden="true"></div>
        <p>Loading dashboard…</p>
      </div>

      <section class="admin-section" aria-label="Add a product">
        <h2>Add a product</h2>
        <form class="admin-form" @submit.prevent="addProduct">
          <p v-if="formError" class="error-box field-wide" role="alert">{{ formError }}</p>
          <label class="field">
            Name
            <input v-model="newName" class="input" required />
          </label>
          <label class="field">
            Category
            <input v-model="newCategory" class="input" required />
          </label>
          <label class="field">
            Price (SGD)
            <input
              v-model="newPrice"
              class="input"
              inputmode="decimal"
              placeholder="19.90"
              required
            />
          </label>
          <label class="field">
            Stock
            <input
              v-model="newStock"
              class="input"
              inputmode="numeric"
              placeholder="10"
              required
            />
          </label>
          <label class="field field-wide">
            Description
            <input v-model="newDescription" class="input" />
          </label>
          <button class="btn btn-primary" type="submit">Add product</button>
        </form>
      </section>

      <section class="admin-section" aria-label="Products">
        <h2>Products ({{ admin.products.length }})</h2>
        <div v-if="admin.products.length === 0" class="state">
          <h3>No products yet</h3>
          <p>Add your first product with the form above.</p>
        </div>
        <ul v-else class="admin-list">
          <li v-for="product in admin.products" :key="product.id" class="admin-row">
            <span class="admin-row-main">
              <strong>{{ product.name }}</strong>
              <span class="badge">{{ product.category }}</span>
              <span class="order-date">
                {{ formatTotal(product.priceCents) }} ·
                {{ product.isActive ? 'active' : 'removed' }}
              </span>
            </span>
            <template v-if="product.isActive">
              <label class="field">
                Stock
                <input
                  class="input"
                  :value="stockEdits[product.id] ?? product.stock"
                  inputmode="numeric"
                  :aria-label="`Stock for ${product.name}`"
                  @input="stockEdits[product.id] = ($event.target as HTMLInputElement).value"
                />
              </label>
              <label class="field">
                Price (SGD)
                <input
                  class="input"
                  :value="priceEdits[product.id] ?? (product.priceCents / 100).toFixed(2)"
                  inputmode="decimal"
                  :aria-label="`Price in SGD for ${product.name}`"
                  @input="priceEdits[product.id] = ($event.target as HTMLInputElement).value"
                />
              </label>
              <button class="btn btn-primary" type="button" @click="saveProduct(product.id)">
                Save
              </button>
              <button
                class="btn btn-danger"
                type="button"
                @click="removeProduct(product.id, product.name)"
              >
                Remove
              </button>
            </template>
          </li>
        </ul>
      </section>

      <section class="admin-section" aria-label="Orders">
        <h2>Orders ({{ admin.orders.length }})</h2>
        <div v-if="admin.orders.length === 0" class="state">
          <h3>No orders yet</h3>
          <p>Customer orders will appear here.</p>
        </div>
        <ul v-else class="order-list">
          <li v-for="order in admin.orders" :key="order.id" class="order-card">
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
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
