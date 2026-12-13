import { SESSION_KEY } from '../src/stores/auth';

/** Opens the app on a view, as a link to `#orders` would. */
export function openView(view: 'dashboard' | 'orders'): void {
  window.location.hash = view;
}

/** Clears the URL hash so the next test starts on the default view. */
export function clearView(): void {
  history.replaceState(null, '', window.location.pathname);
}

/** Saves a logged-in session, as a previous login would have. Call before mounting. */
export function signIn(username = 'tester', token = 'test-token'): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ token, username, expiresAt: Date.now() + 60 * 60 * 1000 }),
  );
}
