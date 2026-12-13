/**
 * The app's two views. The current one is kept in the URL hash (#dashboard,
 * #orders), so the back button and a refresh keep you where you were, without
 * a router.
 */
export const VIEWS = ['dashboard', 'orders'] as const;
export type View = (typeof VIEWS)[number];

/**
 * The view a URL hash names. No hash is the dashboard (the address the app
 * opens on, and where Back returns to). Any other hash, such as #main from the
 * skip link, gives null: it doesn't change the view.
 */
export function viewFromHash(hash: string): View | null {
  const name = hash.replace(/^#/, '');
  if (name === '') return 'dashboard';
  return (VIEWS as readonly string[]).includes(name) ? (name as View) : null;
}
