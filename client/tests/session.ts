import { SESSION_KEY } from '../src/stores/auth';

/** Saves a logged-in session, as a previous login would have. Call before mounting. */
export function signIn(username = 'tester', token = 'test-token'): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ token, username, expiresAt: Date.now() + 60 * 60 * 1000 }),
  );
}
