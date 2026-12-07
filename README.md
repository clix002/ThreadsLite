# ThreadsLite

Clon full-stack de Reddit / Hacker News con hilos, ranking algorítmico (`Hot`, `New`, `Top`), votos optimistas, comentarios anidados y soporte PWA offline.

## Capturas

| Feed | Detalle + CodeBlock + Comentarios |
| :---: | :---: |
| ![ThreadsLite Feed](./docs/feed.png) | ![ThreadsLite Thread](./docs/thread.png) |

## Stack

- **Monorepo:** Bun + Turborepo + Biome + Lefthook
- **Backend (`api/`):** Hono (RPC `AppType`) + Drizzle ORM + PostgreSQL + Zod + `hono/jwt`
- **Frontend (`web/`):** React 19 + Vite + React Router v7 + TanStack Query + Zustand + Tailwind CSS v4 + shadcn/ui (Base UI) + `typeset` + `vite-plugin-pwa`
- **Base de datos (`db/`):** PostgreSQL (`docker-compose.yml`)

## Características principales

- **Auth JWT** (`register`, `login`, `refresh` con cookie `HttpOnly`, `Bun.password`)
- **Ranking y paginación:** Hot Ranking estilo Reddit + *keyset cursor pagination* (sin `OFFSET`)
- **Comentarios anidados:** cargados en una sola query con `WITH RECURSIVE` CTE en PostgreSQL
- **Votos atómicos y optimistas:** transacciones SQL en backend + rollback y cola offline en frontend
- **Markdown + Código:** tipografía con `shadcn/typeset` y bloques resaltados con `CodeBlock` + Shiki

## Estructura

```text
ThreadsLite/
├── api/    # Hono REST/RPC API + Drizzle ORM
├── web/    # React 19 + Vite + shadcn/ui + PWA
└── db/     # PostgreSQL docker-compose
```

## Inicio rápido

1. **Instalar dependencias:**
   ```bash
   bun install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` en `db/`, `api/` y `web/`.

3. **Levantar PostgreSQL y sincronizar esquema:**
   ```bash
   cd db && podman-compose up -d   # o docker compose up -d
   cd ../api && bun run db:push
   bun run db:seed                 # opcional: datos de prueba
   ```

4. **Iniciar en desarrollo:**
   ```bash
   bun run dev
   ```

## Scripts

- `bun run dev` — inicia `api` y `web` en paralelo con Turborepo
- `bun run build` — compila tipos RPC y build de producción
- `bun run check` — ejecuta Biome en todo el monorepo
