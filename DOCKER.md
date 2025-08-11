# Docker / Container Deployment

This project is a Babylon.js + Vite static web app. The Docker image builds the optimized bundle and serves it via Nginx.

## Image Structure
- Stage 1 (build): Node 20 Alpine installs dependencies and runs `npm run build`.
- Stage 2 (runtime): Nginx Alpine serves the `dist/` output.

## Build the Image
```
docker build -t 3d-asset-preview:latest .
```

## Run the Container Locally
```
docker run --rm -p 8080:80 3d-asset-preview:latest
```
Then open: http://localhost:8080

## Environment Variables
The app is purely static. If you need runtime configuration (e.g., default model URL), you can:
1. Use query parameters like `?modelUrl=https://example.com/model.glb` (already supported).
2. Or bake values at build-time using Vite env variables (e.g., define `VITE_DEFAULT_MODEL_URL`).

Add a `.env` file (not committed) and rebuild:
```
VITE_DEFAULT_MODEL_URL=https://example.com/model.glb
```
Access via `import.meta.env.VITE_DEFAULT_MODEL_URL` in code.

## Production Deployment
Push the image to a registry (examples):
```
# Docker Hub
docker tag 3d-asset-preview:latest your-dockerhub-user/3d-asset-preview:latest
docker push your-dockerhub-user/3d-asset-preview:latest

# GitHub Container Registry
docker tag 3d-asset-preview:latest ghcr.io/your-gh-user/3d-asset-preview:latest
docker push ghcr.io/your-gh-user/3d-asset-preview:latest
```

## Cloud Run / Render / Fly.io Examples

### Google Cloud Run
```
gcloud builds submit --tag gcr.io/PROJECT_ID/3d-asset-preview:latest
gcloud run deploy 3d-asset-preview \
  --image gcr.io/PROJECT_ID/3d-asset-preview:latest \
  --platform managed \
  --allow-unauthenticated \
  --region YOUR_REGION
```
Cloud Run will give you a public HTTPS URL.

### Render (Docker)
1. Push image to registry or let Render build from repo root.
2. Select Docker environment; no build command needed (Dockerfile used).
3. Expose port 80.

### Fly.io
```
fly launch --no-deploy
# (Edit generated fly.toml if needed, ensure internal_port = 80)
fly deploy
```

## Adding a Loading Indicator for Remote Models (Optional)
Consider adding a lightweight overlay that appears while fetching remote GLB files; this can be done by listening for your modelManager load promises.

## Cache Busting
Vite already hashes static assets; remote GLBs loaded by URL query parameter rely on their external cache headers.

## Security Notes
- Nginx config sets basic security headers.
- For stricter CSP, add a Content-Security-Policy header (ensure Babylon / WASM / textures still load).

## Troubleshooting
| Issue | Cause | Fix |
|-------|-------|-----|
| Black screen | Model failed to load | Check browser console network errors |
| 404 for .glb | File path wrong | Confirm `public/` asset path or remote URL correctness |
| Stale content | Browser cached | Hard refresh (Ctrl+F5) or increment image tag |

## Next Steps
- Add CI pipeline to build & push image on git push (GitHub Actions / Azure DevOps).
- Parameterize default model via build args.
- Add health endpoint if needed (currently root `/`).
