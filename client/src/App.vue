<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue';
import LoginForm from './components/LoginForm.vue';
import OrderForm from './components/OrderForm.vue';
import OrderTable from './components/OrderTable.vue';
import { useAuthStore } from './stores/auth';
import { useOrdersStore } from './stores/orders';

const auth = useAuthStore();
const store = useOrdersStore();
const main = useTemplateRef<HTMLElement>('main');

// Logged in: load the orders. Logged out (by choice or a 401): forget them.
watch(
  () => auth.isAuthenticated,
  async (loggedIn, wasLoggedIn) => {
    if (!loggedIn) {
      store.reset();
      return;
    }
    void store.fetchOrders(1);
    // Right after logging in, the form that had focus is gone: start at the content.
    if (wasLoggedIn === false) {
      await nextTick();
      main.value?.focus();
    }
  },
  { immediate: true },
);
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>

  <header class="app-header">
    <div class="container">
      <h1>Production Order Dashboard</h1>
      <p class="app-header__subtitle">Track production orders from pending to completed.</p>
      <div v-if="auth.isAuthenticated" class="app-header__user">
        <span
          >Signed in as <strong>{{ auth.username }}</strong></span
        >
        <button type="button" class="button button--secondary button--small" @click="auth.logout()">
          Log out
        </button>
      </div>
    </div>
  </header>

  <main v-if="!auth.isAuthenticated" id="main" ref="main" class="container" tabindex="-1">
    <LoginForm />
  </main>

  <main v-else id="main" ref="main" class="container" tabindex="-1">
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

.app-header__user {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.75rem;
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
