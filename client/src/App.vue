<script setup lang="ts">
const title = 'Production Order Dashboard';
</script>

<template>
  <header class="app-header">
    <h1>{{ title }}</h1>
  </header>
  <main class="app-main">
    <p>Orders will appear here.</p>
  </main>
</template>

<style scoped>
.app-header {
  padding: 1rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
}

.app-header h1 {
  margin: 0;
  font-size: 1.5rem;
}

.app-main {
  padding: 1.5rem;
}
</style>
