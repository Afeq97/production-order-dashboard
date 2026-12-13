<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { initialsOf } from '../domain/user';
import { useAuthStore } from '../stores/auth';
import AppBrand from './AppBrand.vue';
import type { View } from '../views';
import AppIcon, { type IconName } from './AppIcon.vue';

defineProps<{ current: View }>();
const emit = defineEmits<{ select: [view: View] }>();

const auth = useAuthStore();
const initials = computed(() => initialsOf(auth.username ?? ''));

interface NavItem {
  label: string;
  icon: IconName;
  view: View;
}

const items: NavItem[] = [
  { label: 'Dashboard', icon: 'dashboard', view: 'dashboard' },
  { label: 'Orders', icon: 'orders', view: 'orders' },
];

/** Small screens only: whether the collapsed menu is showing. */
const menuOpen = ref(false);
const menuButton = useTemplateRef<HTMLButtonElement>('menuButton');

function go(item: NavItem): void {
  menuOpen.value = false;
  emit('select', item.view);
}

function logOut(): void {
  menuOpen.value = false;
  auth.logout();
}

function closeMenu(): void {
  if (!menuOpen.value) return;
  menuOpen.value = false;
  menuButton.value?.focus();
}
</script>

<template>
  <!-- The page's banner: the product name and the main menu. -->
  <header class="sidebar" @keydown.esc="closeMenu">
    <div class="sidebar__top">
      <AppBrand />
      <button
        ref="menuButton"
        type="button"
        class="sidebar__menu-button"
        aria-controls="sidebar-nav"
        :aria-expanded="menuOpen"
        @click="menuOpen = !menuOpen"
      >
        <AppIcon :name="menuOpen ? 'close' : 'menu'" />
        <span class="visually-hidden">Menu</span>
      </button>
    </div>

    <nav id="sidebar-nav" class="sidebar__nav" :class="{ 'is-open': menuOpen }" aria-label="Main">
      <ul>
        <li v-for="item in items" :key="item.view">
          <a
            :href="`#${item.view}`"
            class="sidebar__link"
            :aria-current="item.view === current ? 'page' : undefined"
            @click.prevent="go(item)"
          >
            <AppIcon :name="item.icon" />
            {{ item.label }}
          </a>
        </li>
      </ul>

      <!-- Small screens only: the header has no room for the user, so it lives here. -->
      <div class="sidebar__user">
        <span class="sidebar__avatar" aria-hidden="true">{{ initials }}</span>
        <span class="sidebar__name">
          <span class="visually-hidden">Signed in as </span>{{ auth.username }}
        </span>
        <button type="button" class="sidebar__logout" @click="logOut">
          <AppIcon name="logout" />
          Log out
        </button>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1.25rem 0.875rem;
  color: var(--color-sidebar-text);
  background: var(--color-sidebar);
}

/* On the dark background the default blue focus ring would be too faint. */
.sidebar :focus-visible {
  outline-color: #fff;
}

.sidebar__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-inline: 0.375rem;
}

.sidebar__menu-button {
  display: none;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid rgb(255 255 255 / 0.35);
  border-radius: var(--radius-small);
  color: #fff;
  background: transparent;
  cursor: pointer;
}

.sidebar__nav ul {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.sidebar__link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-small);
  font-weight: 600;
  color: var(--color-sidebar-text);
  text-decoration: none;
}

.sidebar__link:hover {
  color: #fff;
  background: rgb(255 255 255 / 0.08);
}

.sidebar__user {
  display: none;
}

.sidebar__link[aria-current='page'] {
  color: #fff;
  background: var(--color-sidebar-active);
}

@media (min-width: 901px) {
  .sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
  }
}

/* Small screens: a top bar, with the menu behind a button. */
@media (max-width: 900px) {
  .sidebar {
    gap: 0;
    padding: 0.75rem 1rem;
  }

  .sidebar__top {
    padding: 0;
  }

  .sidebar__menu-button {
    display: grid;
  }

  .sidebar__nav:not(.is-open) {
    display: none;
  }

  .sidebar__nav {
    padding-top: 0.75rem;
  }
}

@media (max-width: 640px) {
  .sidebar__user {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.75rem;
    padding: 0.75rem 0.75rem 0;
    border-top: 1px solid rgb(255 255 255 / 0.2);
  }

  .sidebar__avatar {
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

  .sidebar__name {
    flex: 1;
    min-width: 0;
    font-weight: 700;
    color: #fff;
    overflow-wrap: anywhere;
  }

  .sidebar__logout {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid rgb(255 255 255 / 0.35);
    border-radius: var(--radius-small);
    font: inherit;
    font-weight: 600;
    color: #fff;
    background: transparent;
    cursor: pointer;
  }

  .sidebar__logout:hover {
    background: rgb(255 255 255 / 0.08);
  }
}
</style>
