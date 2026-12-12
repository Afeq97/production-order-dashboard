<script setup lang="ts">
import { computed } from 'vue';
import { useOrdersStore } from '../stores/orders';

const store = useOrdersStore();
const numberFormat = new Intl.NumberFormat();

interface Card {
  key: string;
  label: string;
  value: number | undefined;
  detail: string;
  danger?: boolean;
}

const cards = computed<Card[]>(() => {
  const s = store.summary;
  const completed = s ? s.total - s.pending - s.inProgress : undefined;
  return [
    {
      key: 'total',
      label: 'Total orders',
      value: s?.total,
      detail: completed === undefined ? '' : `${numberFormat.format(completed)} completed`,
    },
    { key: 'pending', label: 'Pending', value: s?.pending, detail: 'Not started yet' },
    { key: 'in-progress', label: 'In progress', value: s?.inProgress, detail: 'On the shop floor' },
    {
      key: 'overdue',
      label: 'Overdue',
      value: s?.overdue,
      detail: 'Past due date, not completed',
      danger: (s?.overdue ?? 0) > 0,
    },
  ];
});
</script>

<template>
  <section class="summary" aria-labelledby="summary-heading">
    <h2 id="summary-heading" class="visually-hidden">Summary</h2>
    <ul class="summary__cards">
      <li
        v-for="card in cards"
        :key="card.key"
        class="card summary__card"
        :class="{ 'summary__card--danger': card.danger }"
      >
        <span class="summary__label">{{ card.label }}</span>
        <span class="summary__value">
          <template v-if="card.value !== undefined">{{ numberFormat.format(card.value) }}</template>
          <template v-else>
            <span aria-hidden="true">–</span>
            <span class="visually-hidden">{{
              store.summaryError ? 'not available' : 'loading'
            }}</span>
          </template>
        </span>
        <span class="summary__detail">{{ card.detail }}</span>
      </li>
    </ul>
    <p v-if="store.summaryError" class="summary__error">Couldn’t load the summary numbers.</p>
  </section>
</template>

<style scoped>
.summary__cards {
  display: grid;
  /* Four across on wide screens, two across on phones. */
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr));
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.summary__card {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.summary__label {
  font-size: 0.875rem;
  color: var(--color-muted);
}

.summary__value {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.summary__detail {
  min-height: 1.3em;
  font-size: 0.8125rem;
  color: var(--color-muted);
}

.summary__card--danger {
  border-color: #fecaca;
}

.summary__card--danger .summary__value,
.summary__card--danger .summary__label {
  color: var(--color-danger);
}

.summary__error {
  margin: 0.5rem 0 0;
  font-size: 0.875rem;
  color: var(--color-muted);
}
</style>
