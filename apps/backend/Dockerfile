FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache python3 make g++ openssl libc6-compat

# ─── Dependencies ───────────────────────────────────────────────────
FROM base AS deps
COPY package*.json ./
RUN npm install --only=production --legacy-peer-deps && cp -r node_modules /tmp/prod_modules
RUN npm install --legacy-peer-deps

# ─── Builder ────────────────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# ─── Development ────────────────────────────────────────────────────
FROM base AS development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
EXPOSE 3001
CMD ["npm", "run", "start:dev"]

# ─── Production ─────────────────────────────────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001

# Copy production deps first, then overwrite with builder artifacts (includes generated prisma client)
COPY --from=deps --chown=nestjs:nodejs /tmp/prod_modules ./node_modules
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder --chown=nestjs:nodejs /app/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/prisma ./prisma

RUN mkdir -p /app/uploads/audio && chown -R nestjs:nodejs /app/uploads /app/prisma

USER nestjs

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=5 \
  CMD wget -qO- http://localhost:3001/health || exit 1

CMD ["sh", "-c", "node dist/src/main"]
