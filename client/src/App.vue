<script setup lang="ts">
import { onMounted } from 'vue';
import OrderForm from './components/OrderForm.vue';
import OrderTable from './components/OrderTable.vue';
import { useOrdersStore } from './stores/orders';

const store = useOrdersStore();

onMounted(() => {
  void store.fetchOrders();
});
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="app-header">
    <div class="container">
      <h1>Production Order Dashboard</h1>
      <p class="app-header__subtitle">Track production orders from pending to completed.</p>
    </div>
  </header>

  <main id="main" class="container" tabindex="-1">
    <!-- Always in the DOM so screen readers pick up every new message. -->
    <p class="notice notice--success" :class="{ 'notice--hidden': !store.notice }" role="status">
      {{ store.notice }}
    </p>

    <div class="layout">
      <OrderForm class="layout__form" />
      <OrderTable class="layout__table" />
    </div>
  </main>
</template>

<style scoped>
.app-header {
  padding: 1.25rem 0;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.app-header h1 {
  margin: 0;
  font-size: 1.5rem;
}

.app-header__subtitle {
  margin: 0.25rem 0 0;
  color: var(--color-muted);
}

main {
  padding-block: 1.5rem 3rem;
}

main:focus {
  outline: none;
}

.layout {
  display: grid;
  gap: 1.5rem;
  align-items: start;
}

@media (min-width: 960px) {
  .layout {
    grid-template-columns: minmax(280px, 340px) 1fr;
  }

  .layout__form {
    position: sticky;
    top: 1.5rem;
  }
}
</style>
