import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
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

// Toggle HTTPS for dev with env var DEV_HTTPS=1
const useHttps = process.env.DEV_HTTPS === '1';

export default defineConfig({
  base: './',
  plugins: useHttps ? [basicSsl()] : [],
  server: {
    https: useHttps,
    host: true, // listen on all addresses
    port: 5173,
    strictPort: false,
  },
  define: {
    'import.meta.env.VITE_ASSET_VERSION': JSON.stringify(resolveAssetVersion()),
  },
});
