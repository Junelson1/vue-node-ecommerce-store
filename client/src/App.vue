<script setup lang="ts">
import AppHeader from './components/AppHeader.vue'
</script>

<template>
  <div class="app">
    <AppHeader />
    <main class="container">
      <RouterView />
    </main>
    <footer class="footer">
      <p>Vue Node Store — prices in SGD. Built with Vue 3 + Node.js + PostgreSQL.</p>
    </footer>
  </div>
</template>
