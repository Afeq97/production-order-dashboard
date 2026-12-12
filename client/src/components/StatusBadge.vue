<script setup lang="ts">
import { computed } from 'vue';
import type { OrderStatus } from '../domain/order';

const props = defineProps<{ status: OrderStatus }>();

// Text carries the meaning; colour only reinforces it.
const variant = computed(() => props.status.toLowerCase().replace(' ', '-'));
</script>

<template>
  <span class="status-badge" :class="`status-badge--${variant}`">{{ status }}</span>
</template>

<style scoped>
.status-badge {
  display: inline-block;
  padding: 0.125rem 0.625rem;
  /* Transparent, but drawn in Windows high-contrast mode, which drops backgrounds. */
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

/* Amber, ocean blue and green. Each pair has at least 6:1 contrast. */
.status-badge--pending {
  color: #92400e;
  background: #fef3c7;
}

.status-badge--in-progress {
  color: var(--color-accent-dark);
  background: var(--color-accent-light);
}

.status-badge--completed {
  color: #166534;
  background: #dcfce7;
}
</style>
