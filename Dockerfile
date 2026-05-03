FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json* ./
# package-lock.json is intentionally gitignored in this repo, so CI builds may not have it.
# Use npm install (not npm ci) to support lockfile-less builds.
RUN npm install --legacy-peer-deps --ignore-scripts --no-audit --no-fund --include=optional && \
    ARCH="$(uname -m)" && \
    if [ "$ARCH" = "x86_64" ]; then \
      EXTRA_PKGS="lightningcss-linux-x64-musl @tailwindcss/oxide-linux-x64-musl react-is"; \
    elif [ "$ARCH" = "aarch64" ]; then \
      EXTRA_PKGS="lightningcss-linux-arm64-musl @tailwindcss/oxide-linux-arm64-musl react-is"; \
    else \
      EXTRA_PKGS="react-is"; \
    fi && \
    npm install --legacy-peer-deps --no-save --ignore-scripts --no-audit --no-fund ${EXTRA_PKGS}

FROM node:22-alpine AS builder

WORKDIR /app
ARG NEXT_BUILD_NODE_OPTIONS=--max-old-space-size=6144
ENV NODE_OPTIONS=${NEXT_BUILD_NODE_OPTIONS}
ENV NEXT_TELEMETRY_DISABLED=1
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_TRADING_API_URL
ARG NEXT_PUBLIC_N8N_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_TRADING_API_URL=${NEXT_PUBLIC_TRADING_API_URL}
ENV NEXT_PUBLIC_N8N_URL=${NEXT_PUBLIC_N8N_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_TRADING_API_URL
ARG NEXT_PUBLIC_N8N_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_TRADING_API_URL=${NEXT_PUBLIC_TRADING_API_URL}
ENV NEXT_PUBLIC_N8N_URL=${NEXT_PUBLIC_N8N_URL}

# slim runtime for faster push
RUN apk add --no-cache libc6-compat

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000

CMD ["node", "server.js"]
