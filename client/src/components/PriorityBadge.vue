<script setup lang="ts">
import type { PriorityLabel } from '../domain/order';

defineProps<{ label: PriorityLabel; score: number }>();
</script>

<template>
  <!-- Reads as "High priority, score 86": the label and score are text, colour only reinforces. -->
  <span class="priority-badge" :class="`priority-badge--${label.toLowerCase()}`">
    <!-- The spaces sit inside the hidden text: Vue drops whitespace between tags across lines. -->
    {{ label }}<span class="visually-hidden"> priority, score </span
    ><span class="priority-badge__score">{{ score }}</span>
  </span>
</template>

<style scoped>
.priority-badge {
  display: inline-flex;
  align-items: baseline;
  gap: 0.375rem;
  padding: 0.125rem 0.625rem;
  /* Transparent, but drawn in Windows high-contrast mode, which drops backgrounds. */
  border: 1px solid transparent;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
}

.priority-badge__score {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

/* Red, yellow and grey. Each pair has at least 6:1 contrast. */
.priority-badge--high {
  color: #991b1b;
  background: #fee2e2;
}

.priority-badge--medium {
  color: #854d0e;
  background: #fef9c3;
}

.priority-badge--low {
  color: #334155;
  background: #e2e8f0;
}
</style>
