import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { authApi } from '../api/authApi';
import { ApiError } from '../api/http';

/**
 * The session is kept in sessionStorage so a page refresh doesn't log you out,
 * while closing the tab does. It is readable by any script on the page, so the
 * app must stay free of XSS (see README: Authentication).
 */
export const SESSION_KEY = 'production-orders.session';

interface Session {
  token: string;
  username: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

function isSession(value: unknown): value is Session {
  const v = value as Partial<Session> | null;
  return (
    typeof v?.token === 'string' &&
    typeof v.username === 'string' &&
    typeof v.expiresAt === 'number'
  );
}

/** The saved session, unless it is missing, unreadable or already expired. */
function restoreSession(): Session | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    return isSession(saved) && saved.expiresAt > Date.now() ? saved : null;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(restoreSession());
  const isLoggingIn = ref(false);
  const loginError = ref<string | null>(null);
  /** Why the user was sent back to the login page, if not by choice. */
  const sessionNotice = ref<string | null>(null);

  const token = computed(() => session.value?.token ?? null);
  const username = computed(() => session.value?.username ?? null);
  const isAuthenticated = computed(() => session.value !== null);

  async function login(name: string, password: string): Promise<boolean> {
    if (isLoggingIn.value) return false;
    isLoggingIn.value = true;
    loginError.value = null;
    try {
      const result = await authApi.login(name, password);
      session.value = {
        token: result.token,
        username: result.user.username,
        expiresAt: Date.now() + result.expiresIn * 1000,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session.value));
      sessionNotice.value = null;
      return true;
    } catch (error) {
      loginError.value =
        error instanceof ApiError ? error.message : 'Could not log in. Please try again.';
      return false;
    } finally {
      isLoggingIn.value = false;
    }
  }

  /** Ends the session. `expired` is for a token the server rejected (401). */
  function logout(reason: 'user' | 'expired' = 'user'): void {
    session.value = null;
    sessionStorage.removeItem(SESSION_KEY);
    loginError.value = null;
    sessionNotice.value =
      reason === 'expired' ? 'Your session has expired. Please log in again.' : null;
  }

  return {
    token,
    username,
    isAuthenticated,
    isLoggingIn,
    loginError,
    sessionNotice,
    login,
    logout,
  };
});
