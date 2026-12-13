<script setup lang="ts">
import { isOverdue } from '../domain/order';
import { todayUtcIsoDate } from '../domain/orderValidation';
import { useOrdersStore } from '../stores/orders';
import OverdueBadge from './OverdueBadge.vue';
import PriorityBadge from './PriorityBadge.vue';
import StatusBadge from './StatusBadge.vue';

const store = useOrdersStore();
const emit = defineEmits<{ 'view-all': [] }>();

// Due dates are calendar dates; format in UTC so no timezone shifts the day.
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (isoDate: string) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

/** Opens the Orders view sorted by priority, so the list continues where this one stops. */
async function viewAll(): Promise<void> {
  emit('view-all');
  if (store.sortBy !== 'priority') await store.setSort('priority');
}
</script>

<template>
  <section class="card attention" aria-labelledby="attention-heading">
    <div class="attention__header">
      <div>
        <h2 id="attention-heading">Needs attention</h2>
        <p class="attention__intro">Open orders with the highest AI priority score.</p>
      </div>
      <button type="button" class="button button--secondary button--small" @click="viewAll">
        View all by priority
      </button>
    </div>

    <p v-if="store.topPriority === null" class="attention__state">
      {{ store.summaryError ? 'Couldn’t load these orders.' : 'Loading…' }}
    </p>
    <p v-else-if="store.topPriority.length === 0" class="attention__state">
      Nothing open: every order is completed.
    </p>
    <ol v-else class="attention__list">
      <li v-for="order in store.topPriority" :key="order.id" class="attention__item">
        <span class="attention__name">
          <span class="attention__id">#{{ order.id }}</span>
          {{ order.productName }}
        </span>
        <span class="attention__badges">
          <StatusBadge :status="order.status" />
          <OverdueBadge v-if="isOverdue(order, todayUtcIsoDate())" />
          <PriorityBadge :label="order.priorityLabel" :score="order.priorityScore" />
        </span>
        <span class="attention__due">
          Due <time :datetime="order.dueDate">{{ formatDate(order.dueDate) }}</time>
        </span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.attention {
  padding: 0;
  overflow: hidden;
}

.attention__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.25rem;
}

.attention h2 {
  margin: 0;
}

.attention__intro {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.attention__state {
  margin: 0;
  padding: 0 1.25rem 1.25rem;
  color: var(--color-muted);
}

.attention__list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--color-border);
}

.attention__item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 9rem;
  align-items: center;
  gap: 0.5rem 1rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
}

.attention__item:last-child {
  border-bottom: none;
}

.attention__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.attention__id {
  margin-right: 0.375rem;
  font-weight: 400;
  color: var(--color-muted);
}

.attention__badges {
  display: flex;
  gap: 0.5rem;
}

/* Small screens only: the desktop list is unchanged. */
.attention__badges :deep(.overdue-badge) {
  display: none;
}

.attention__due {
  font-size: 0.875rem;
  color: var(--color-muted);
  text-align: right;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .attention__item {
    grid-template-columns: 1fr;
  }

  .attention__due {
    text-align: left;
  }

  .attention__badges {
    flex-wrap: wrap;
  }

  .attention__badges :deep(.overdue-badge) {
    display: inline-block;
  }

  .attention .button {
    min-height: 2.75rem;
  }
}
</style>
