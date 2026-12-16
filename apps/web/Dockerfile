# Aplicação web do simulador (Next.js, saída standalone).
# Usada pelo docker-compose.yml da raiz; o contexto do build é esta pasta (apps/web).

ARG NODE_IMAGE=node:22-alpine

# ---------- Dependências ----------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund

# ---------- Build ----------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- Execução ----------
FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Só o servidor mínimo gerado pelo build (sem node_modules completo) e os arquivos estáticos.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

# Usuário sem privilégios que já vem nas imagens oficiais do Node.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
