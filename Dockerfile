# Stage 1: Bundle frontend TypeScript with Bun
FROM oven/bun:1.2-alpine AS web-builder
WORKDIR /app
COPY apps/web/src ./apps/web/src
COPY apps/web/public ./apps/web/public
RUN bun build apps/web/src/app/main.ts --outdir apps/web/public/dist/app --target browser --minify && \
    bun build apps/web/src/admin/main.ts --outdir apps/web/public/dist/admin --target browser --minify

# Stage 2: Zero-dependency Node.js 22 runtime (native TypeScript + node:sqlite)
FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/dongstream.db
ENV UPLOAD_DIR=/app/data/uploads

COPY package.json ./
COPY apps/server ./apps/server
COPY --from=web-builder /app/apps/web/public ./apps/web/public

RUN mkdir -p /app/data/uploads

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--experimental-strip-types", "apps/server/src/index.ts"]
