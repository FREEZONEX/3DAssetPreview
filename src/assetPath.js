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

let _assetVersion; // lazily initialized

function detectVersion() {
  try {
    // 1) URL query takes highest precedence (?app=0.42)
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const q = new URLSearchParams(window.location.search);
      const qp = q.get('app') || q.get('v') || q.get('version');
      if (qp) {
        try { window.localStorage && window.localStorage.setItem('app_version', qp); } catch { }
        return qp;
      }
    }
    // 2) Persisted value from prior visits
    try {
      const stored = window.localStorage && window.localStorage.getItem('app_version');
      if (stored) return stored;
    } catch { }
    // 2) Build-time env from Vite
    const v = import.meta.env && import.meta.env.VITE_ASSET_VERSION;
    if (v) return v;
  } catch { }
  return '';
}

export function setAssetVersion(v) {
  _assetVersion = v || '';
  try { window.localStorage && window.localStorage.setItem('app_version', _assetVersion); } catch { }
}

export function getAssetVersion() {
  if (typeof _assetVersion === 'undefined') {
    _assetVersion = detectVersion();
  }
  return _assetVersion;
}

// Append version query to help bust caches for public assets that change without filename hash.
// Version is taken from VITE_ASSET_VERSION (set at build time), else no-op.
export function assetPathV(relative) {
  const url = assetPath(relative);
  try {
    const v = getAssetVersion();
    if (!v) return url;
    // If URL already has a query, append with &; otherwise, start with ?
    return url + (url.includes('?') ? `&v=${encodeURIComponent(v)}` : `?v=${encodeURIComponent(v)}`);
  } catch {
    return url;
  }
}
