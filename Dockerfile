# Multi-stage build for Babylon.js Vite project
# ---- Build Stage ----
FROM node:20-alpine AS build
WORKDIR /app

# Install dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci

# Copy the rest of the source
COPY . .

# Build the production bundle
RUN npm run build

# ---- Runtime Stage ----
FROM nginx:1.27-alpine AS runtime

# Copy custom nginx config (adds correct mime types for .glb/.hdr and basic caching)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Install curl for reliable healthcheck (busybox wget sometimes gives false negatives)
RUN apk add --no-cache curl

# Copy built assets
COPY --from=build /app/dist /usr/share/nginx/html

# Expose port (can be mapped to any host port)
EXPOSE 80

# Healthcheck: allow more warmup time and use curl (fail fast on non-2xx/3xx)
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 CMD curl -fsS http://127.0.0.1/ > /dev/null || exit 1

# Nginx default CMD
CMD ["nginx", "-g", "daemon off;"]
