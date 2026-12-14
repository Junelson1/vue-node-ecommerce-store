import { createRouter, createWebHistory } from 'vue-router'
import AdminView from '../views/AdminView.vue'
import CartView from '../views/CartView.vue'
import CheckoutCancelledView from '../views/CheckoutCancelledView.vue'
import CheckoutSuccessView from '../views/CheckoutSuccessView.vue'
import HomeView from '../views/HomeView.vue'
import LoginView from '../views/LoginView.vue'
import OrdersView from '../views/OrdersView.vue'
import ProductDetailView from '../views/ProductDetailView.vue'
import RegisterView from '../views/RegisterView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/products/:slug', name: 'product', component: ProductDetailView },
    { path: '/cart', name: 'cart', component: CartView },
    { path: '/orders', name: 'orders', component: OrdersView },
    { path: '/checkout/success', name: 'checkout-success', component: CheckoutSuccessView },
    { path: '/checkout/cancelled', name: 'checkout-cancelled', component: CheckoutCancelledView },
    { path: '/admin', name: 'admin', component: AdminView },
    { path: '/login', name: 'login', component: LoginView },
    { path: '/register', name: 'register', component: RegisterView },
  ],
})
