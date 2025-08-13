import { defineConfig } from 'vite';
import fs from 'fs';

// Default config (no base path override) to serve at root
// Read version from package.json; allow override via env ASSET_VERSION
function resolveAssetVersion() {
  try {
    if (process.env.ASSET_VERSION) return process.env.ASSET_VERSION;
    const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
    return pkg.version || '';
  } catch {
    return '';
  }
}

export default defineConfig({
  base: './',
  define: {
    'import.meta.env.VITE_ASSET_VERSION': JSON.stringify(resolveAssetVersion()),
  },
});
