---

name: clean-code
description: Project-specific clean TypeScript, Hono, Drizzle, and Bun rules for ThreadsLite. Always apply when writing or refactoring backend or frontend code in this repository.
---

# Clean Code & Architecture Rules (ThreadsLite)

## 1. Control Flow & Readability

- **Zero nested ternaries**: Never chain or nest `? :` operators.
- **Zero multi-line ternaries inside expressions**: Extract a small helper function with an early return (`if (ids.length === 0) return [];`) instead of putting `cond ? query() : Promise.resolve([])` inside `Promise.all` or JSX.
- **Avoid `if / else if / else` chains for variants**: Replace variant branching (e.g. sort modes, vote targets, state transitions) with a `Record<Key, Strategy>` lookup map or a pure transition function with early returns.
- **Keep `db.transaction(...)` flat and short**: Resolve decisions/transitions in pure helpers before or outside the mutation step; never bury branching trees inside transactions.

## 2. Utility Reuse (`es-toolkit`)

- Use `es-toolkit` (`groupBy`, `keyBy`, `uniq`, `clamp`, `omit`, `pick`, etc.) instead of manual loops with nested `if/else` to build maps, trees, or grouped structures.

## 3. Constants, Imports, and Env

- **No loose/magic strings**: Define typed constants with `as const` in `@/lib/constants` (or feature-local `*.constants.ts`).
- **Always use `@/` path aliases**: Never use relative `../` or `../../` imports across modules.
- **Zero env fallbacks**: Never write `process.env.X ?? "fallback"` or `.default(...)` for required config. Validate `Bun.env` with Zod at startup (`@/lib/env`) so missing `.env` values fail fast.
- **Zod v4**: Always use top-level `z.url()`, `z.uuid()`, `z.iso.datetime()`, `z.email()` instead of deprecated `z.string().url()` / `.uuid()` / `.datetime()`.

## 4. Backend Architecture (`api/`)

- **Modular by feature**: `src/modules/<feature>/` containing `*.schema.ts`, `*.service.ts` (factory functions), and `*.routes.ts`.
- **Modular Drizzle schemas**: One file per table in `src/db/schema/<table_name>.ts`, re-exported from `src/db/schema/index.ts`.
- **Hono RPC**: Chain route handlers (`new Hono().get(...).post(...)`) and export `AppType` from `src/index.ts`.

## 5. Frontend Architecture (`web/`)
- **Separate logic from JSX**: Keep layouts and pages thin. Extract side effects, API/TanStack Query logic, and stateful handlers into custom hooks (`src/hooks/`) and small focused components (`src/components/`).

## 6. Tooling & Verification

- **Bun + Turborepo** only (`bun.lock` at root, `bunx --bun`).
- Run `bunx --bun biome check --write` and `bunx turbo run build` after changes.
