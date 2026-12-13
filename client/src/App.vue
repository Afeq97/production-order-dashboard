<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import AppBrand from './components/AppBrand.vue';
import AppIcon from './components/AppIcon.vue';
import AppSidebar from './components/AppSidebar.vue';
import LoginForm from './components/LoginForm.vue';
import NeedsAttention from './components/NeedsAttention.vue';
import OrderForm from './components/OrderForm.vue';
import OrderTable from './components/OrderTable.vue';
import SummaryCards from './components/SummaryCards.vue';
import { useMediaQuery } from './composables/useMediaQuery';
import { useAuthStore } from './stores/auth';
import { useOrdersStore } from './stores/orders';
import { viewFromHash, type View } from './views';

const auth = useAuthStore();
const store = useOrdersStore();
const main = useTemplateRef<HTMLElement>('main');
const title = useTemplateRef<HTMLHeadingElement>('title');
const orderForm = useTemplateRef<InstanceType<typeof OrderForm>>('orderForm');

/**
 * Phones show the order list first and the (collapsed) form after it. The DOM
 * order changes too, not just the look, so keyboard and screen reader order
 * match what's on screen. Same breakpoint as the card layout.
 */
const isPhone = useMediaQuery('(max-width: 640px)');

const VIEW_TITLES: Record<View, { eyebrow: string; title: string }> = {
  dashboard: { eyebrow: 'Dashboard', title: 'Overview' },
  orders: { eyebrow: 'Orders', title: 'Production orders' },
};

const view = ref<View>(viewFromHash(window.location.hash) ?? 'dashboard');
const heading = computed(() => VIEW_TITLES[view.value]);

/**
 * Shows a view and records it in the URL hash (so Back returns to the previous
 * one). Focus moves to the new title, so keyboard and screen reader users
 * start at the top of what just appeared.
 */
async function showView(next: View): Promise<void> {
  if (window.location.hash !== `#${next}`) window.location.hash = next;
  view.value = next;
  await nextTick();
  title.value?.focus();
}

/** Back/forward between #dashboard and #orders. Other hashes (#main) don't change the view. */
function onHashChange(): void {
  const next = viewFromHash(window.location.hash);
  if (next && next !== view.value) void showView(next);
}

onMounted(() => window.addEventListener('hashchange', onHashChange));
onBeforeUnmount(() => window.removeEventListener('hashchange', onHashChange));

/** "+ New order": open the Orders view with the cursor in the form. */
async function startNewOrder(): Promise<void> {
  await showView('orders');
  await orderForm.value?.focus();
}

/** "demo" → "DE", "Ada Lovelace" → "AL". */
const initials = computed(() => {
  const words = (auth.username ?? '')
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words[0]![0]! + words[words.length - 1]![0]! : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase();
});

// Logged in: load the orders. Logged out (by choice or a 401): forget them.
watch(
  () => auth.isAuthenticated,
  async (loggedIn, wasLoggedIn) => {
    if (!loggedIn) {
      store.reset();
      return;
    }
    void store.fetchOrders(1);
    void store.fetchSummary();
    // Right after logging in, the form that had focus is gone: start at the content.
    if (wasLoggedIn === false) {
      await nextTick();
      focusTop();
    }
  },
  { immediate: true },
);

/** Focuses the content without scrolling the small-screen menu bar out of view. */
function focusTop(): void {
  main.value?.focus({ preventScroll: true });
  document.documentElement.scrollTop = 0;
}
</script>

<template>
  <a class="skip-link" href="#main">Skip to content</a>

  <div v-if="!auth.isAuthenticated" class="login-page">
    <header class="login-page__brand">
      <AppBrand />
      <p class="login-page__tagline">Plan, track and complete production orders.</p>
    </header>
    <main id="main" ref="main" class="login-page__main" tabindex="-1">
      <LoginForm />
    </main>
  </div>

  <div v-else class="shell">
    <AppSidebar class="shell__sidebar" :current="view" @select="showView" />

    <main id="main" ref="main" class="shell__content" tabindex="-1">
      <header class="topbar">
        <div>
          <p class="topbar__eyebrow">{{ heading.eyebrow }}</p>
          <h1 ref="title" class="topbar__title" tabindex="-1">{{ heading.title }}</h1>
        </div>
        <div class="topbar__actions">
          <button type="button" class="button" @click="startNewOrder">
            <AppIcon name="plus" />
            New order
          </button>
          <div class="user">
            <span class="user__avatar" aria-hidden="true">{{ initials }}</span>
            <div class="user__text">
              <span class="user__name">
                <span class="visually-hidden">Signed in as </span>{{ auth.username }}
              </span>
              <button type="button" class="user__logout" @click="auth.logout()">
                <AppIcon name="logout" />
                Log out
              </button>
            </div>
          </div>
        </div>
      </header>

      <div class="content">
        <!-- Always in the DOM so screen readers pick up every new message. -->
        <p
          class="notice notice--success"
          :class="{ 'notice--hidden': !store.notice }"
          role="status"
        >
          {{ store.notice }}
        </p>

        <template v-if="view === 'dashboard'">
          <SummaryCards />
          <NeedsAttention @view-all="showView('orders')" />
        </template>
        <template v-else>
          <OrderTable v-if="isPhone" />
          <OrderForm ref="orderForm" />
          <OrderTable v-if="!isPhone" />
        </template>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* ---- Logged in: sidebar + content ---- */
.shell {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  min-height: 100vh;
  /* Paints the sidebar column to the bottom of long pages; the sidebar itself is sticky. */
  background: linear-gradient(to right, var(--color-sidebar) 15rem, transparent 15rem);
}

.shell__content {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.5rem;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.topbar__eyebrow {
  margin: 0 0 0.25rem;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-muted);
}

.topbar__title {
  margin: 0;
  border-radius: 4px;
  font-size: 1.5rem;
  font-weight: 800;
}

.topbar__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.topbar__actions .button {
  gap: 0.375rem;
}

.user {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.user__avatar {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-accent-dark);
  background: var(--color-accent-light);
}

.user__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.3;
}

.user__name {
  font-weight: 700;
}

.user__logout {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 1.5rem;
  padding: 0;
  border: none;
  font: inherit;
  font-size: 0.8125rem;
  color: var(--color-primary);
  background: none;
  cursor: pointer;
}

.user__logout:hover {
  text-decoration: underline;
}

.user__logout .icon {
  width: 0.875rem;
  height: 0.875rem;
}

.content {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 1.5rem;
}

.shell__content:focus,
.login-page__main:focus {
  outline: none;
}

/* The live region shouldn't take a gap when it has nothing to say. */
.content > .notice {
  margin: 0;
}

@media (max-width: 900px) {
  .shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    background: none;
  }
}

@media (max-width: 640px) {
  .topbar,
  .content {
    padding-inline: 1rem;
  }
}

/* ---- Logged out: brand panel + login card ---- */
.login-page {
  display: grid;
  grid-template-columns: minmax(18rem, 2fr) 3fr;
  min-height: 100vh;
}

.login-page__brand {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1rem;
  padding: 2.5rem;
  color: var(--color-sidebar-text);
  background: linear-gradient(160deg, var(--color-sidebar), var(--color-sidebar-active));
}

.login-page__tagline {
  max-width: 22rem;
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.4;
}

.login-page__main {
  display: grid;
  place-items: center;
  padding: 2rem 1rem;
}

@media (max-width: 760px) {
  .login-page {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  .login-page__brand {
    padding: 1rem;
  }

  .login-page__tagline {
    display: none;
  }

  .login-page__main {
    align-items: start;
  }
}
</style>
