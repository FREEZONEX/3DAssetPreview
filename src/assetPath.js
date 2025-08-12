// Helper to build asset URLs honoring Vite's base path when deployed under a sub-path.
// Ensures only one slash between base and relative.
export function assetPath(relative) {
  try {
    const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
    return base.replace(/\/+$/, '/') + String(relative).replace(/^\/+/, '');
  } catch {
    return '/' + String(relative).replace(/^\/+/, '');
  }
}
