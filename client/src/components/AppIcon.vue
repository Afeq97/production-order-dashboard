<script lang="ts">
export type IconName =
  'dashboard' | 'orders' | 'new-order' | 'plus' | 'menu' | 'close' | 'logout' | 'factory';
</script>

<script setup lang="ts">
defineProps<{ name: IconName }>();
</script>

<template>
  <!-- Decorative: the text next to each icon names the action. -->
  <svg
    class="icon"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <template v-if="name === 'dashboard'">
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </template>
    <template v-else-if="name === 'orders'">
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4M12 16h4M8 11h.01M8 16h.01" />
    </template>
    <template v-else-if="name === 'new-order'">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M12 8v8M8 12h8" />
    </template>
    <path v-else-if="name === 'plus'" d="M12 5v14M5 12h14" />
    <path v-else-if="name === 'menu'" d="M4 6h16M4 12h16M4 18h16" />
    <path v-else-if="name === 'close'" d="M18 6 6 18M6 6l12 12" />
    <template v-else-if="name === 'logout'">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </template>
    <template v-else-if="name === 'factory'">
      <path d="M2 20V9l6 4V9l6 4V5l8 4v11Z" />
      <path d="M6 17h2M11 17h2M16 17h2" />
    </template>
  </svg>
</template>

<style scoped>
.icon {
  flex-shrink: 0;
}
</style>
