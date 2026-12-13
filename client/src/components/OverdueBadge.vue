<template>
  <!-- Shown on small screens only (see the page's styles); the word carries the meaning. -->
  <!-- The hidden comma makes screen readers say "Pending, Overdue", not one run-together word. -->
  <span class="overdue-badge"><span class="visually-hidden">, </span>Overdue</span>
</template>

<style scoped>
.overdue-badge {
  display: inline-block;
  padding: 0.125rem 0.625rem;
  /* Transparent, but drawn in Windows high-contrast mode, which drops backgrounds. */
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
  /* White on red: 6.5:1. Solid, so it doesn't look like the pale "High" priority badge. */
  color: #fff;
  background: var(--color-danger);
}
</style>
