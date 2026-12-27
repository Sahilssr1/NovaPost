# Kalavix production image (same pattern as the BHC deployment on the VPS).
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# Dates are shown in India time (the VPS clock is UTC); src/lib/india-time.ts does the same in the code
ENV TZ=Asia/Kolkata

FROM base AS builder
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
RUN groupadd --gid 1001 kalavix && useradd --uid 1001 --gid kalavix kalavix
COPY --from=builder --chown=kalavix:kalavix /app/.next/standalone ./
COPY --from=builder --chown=kalavix:kalavix /app/.next/static ./.next/static
COPY --from=builder --chown=kalavix:kalavix /app/public ./public
# Prisma's query engine, in case the standalone trace missed it
COPY --from=builder --chown=kalavix:kalavix /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=kalavix:kalavix /app/node_modules/@prisma ./node_modules/@prisma
RUN mkdir -p /app/data /app/public/uploads /app/storage /app/.next/cache && chown -R kalavix:kalavix /app/data /app/public/uploads /app/storage /app/.next/cache
USER kalavix
EXPOSE 3000
CMD ["node", "server.js"]

# One-off jobs: create tables, seed templates (docker compose run --rm tools ...)
FROM builder AS tools
CMD ["npx", "prisma", "db", "push", "--skip-generate"]
