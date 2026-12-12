<template>
  <!-- Not a heading: the page's headings describe the page, not the product. -->
  <div class="brand">
    <span class="brand__mark"><AppIcon name="factory" /></span>
    <span class="brand__text">
      <span class="brand__name">SuDu ERP</span>
      <span class="brand__subtitle">Production orders</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import AppIcon from './AppIcon.vue';
</script>

<style scoped>
.brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #fff;
}

.brand__mark {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--radius-small);
  color: var(--color-sidebar);
  background: #fff;
}

.brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand__name {
  font-size: 1.125rem;
  font-weight: 800;
}

.brand__subtitle {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #7dd3fc;
}
</style>
