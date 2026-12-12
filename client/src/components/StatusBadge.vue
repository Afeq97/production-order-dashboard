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
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}

/* Each pair has at least 7:1 contrast. */
.status-badge--pending {
  color: #7c2d12;
  background: #ffedd5;
}

.status-badge--in-progress {
  color: #1e3a8a;
  background: #dbeafe;
}

.status-badge--completed {
  color: #14532d;
  background: #dcfce7;
}
</style>
