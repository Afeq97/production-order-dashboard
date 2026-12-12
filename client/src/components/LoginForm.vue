<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef } from 'vue';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore();

const values = reactive({ username: '', password: '' });
/** Set when the user submits with an empty field. */
const missing = ref<string | null>(null);
const usernameInput = useTemplateRef<HTMLInputElement>('usernameInput');
const passwordInput = useTemplateRef<HTMLInputElement>('passwordInput');

// Read out with the first field, which gets focus, so the reason isn't missed.
const usernameDescribedBy = computed(
  () =>
    [
      auth.sessionNotice ? 'session-notice' : undefined,
      missing.value || auth.loginError ? 'login-error' : undefined,
    ]
      .filter(Boolean)
      .join(' ') || undefined,
);

// The page just changed under the user (first visit, logout or an expired
// session), so start them at the first field.
onMounted(() => usernameInput.value?.focus());

async function submit(): Promise<void> {
  if (auth.isLoggingIn) return;
  if (!values.username.trim() || !values.password) {
    missing.value = 'Enter your username and password.';
    (values.username.trim() ? passwordInput : usernameInput).value?.focus();
    return;
  }
  missing.value = null;

  const ok = await auth.login(values.username.trim(), values.password);
  if (!ok) {
    values.password = '';
    passwordInput.value?.focus();
  }
}
</script>

<template>
  <section class="card login" aria-labelledby="login-heading">
    <h1 id="login-heading">Log in</h1>
    <p class="login__intro">Sign in to manage production orders.</p>

    <p v-if="auth.sessionNotice" id="session-notice" class="notice notice--error" role="status">
      {{ auth.sessionNotice }}
    </p>

    <form novalidate @submit.prevent="submit">
      <div class="field">
        <label for="username">Username</label>
        <input
          id="username"
          ref="usernameInput"
          v-model="values.username"
          type="text"
          name="username"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          :aria-describedby="usernameDescribedBy"
        />
      </div>

      <div class="field">
        <label for="password">Password</label>
        <input
          id="password"
          ref="passwordInput"
          v-model="values.password"
          type="password"
          name="password"
          autocomplete="current-password"
          required
          :aria-describedby="missing || auth.loginError ? 'login-error' : undefined"
        />
      </div>

      <p v-if="missing || auth.loginError" id="login-error" class="field__error" role="alert">
        {{ missing ?? auth.loginError }}
      </p>

      <button
        type="submit"
        class="button"
        :aria-disabled="auth.isLoggingIn"
        :aria-label="auth.isLoggingIn ? 'Logging in' : undefined"
      >
        {{ auth.isLoggingIn ? 'Logging in…' : 'Log in' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.login {
  width: min(100%, 25rem);
  padding: 2rem;
}

.login h1 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
}

.login__intro {
  margin: 0.25rem 0 1.5rem;
  color: var(--color-muted);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

label {
  font-weight: 600;
}

input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-small);
  font: inherit;
  color: inherit;
  background: var(--color-surface);
}

.field__error {
  margin: 0 0 1rem;
  color: var(--color-danger);
  font-size: 0.875rem;
  font-weight: 500;
}

.login .button {
  width: 100%;
}
</style>
