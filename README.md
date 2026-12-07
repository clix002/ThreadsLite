# Proyecto 02 — ThreadsLite

**Producto:** Clon de Reddit/Hacker News con hilos, votos y comentarios anidados
**Duración estimada:** 1-2 semanas
**Stack:** Bun + Hono.js REST + PostgreSQL + Drizzle + React 19 + Tailwind v4 + shadcn/ui + TanStack Query

---

## Capturas

| Feed (Hot / New / Top) | Detalle + CodeBlock + Comentarios Recursivos |
| :---: | :---: |
| ![ThreadsLite Feed](./docs/feed.png) | ![ThreadsLite Thread](./docs/thread.png) |

---

## Reglas de Arquitectura y Convenciones (Obligatorias)

1. **Runtime y Monorepo**: Todo corre con **Bun** (`bun.lock` único en raíz, `bunx --bun`) y **Turborepo** (`turbo.json`). No usar `npm`/`npx` ni `package-lock.json`.
2. **Calidad y Git Hooks**: **Biome** (`biome.json`) para formato/lint y **Lefthook** (`lefthook.yml`) en `pre-commit`.
3. **Variables de Entorno**: Cada paquete (`db/`, `api/`, `web/`) debe tener su `.env.example` (rastreado) y `.env` (ignorado en `.gitignore`). En `api/`, las env se leen de `Bun.env` y se validan con Zod en `@/lib/env` **sin ningún fallback hardcoded** (`?? "..."` o `.default(...)`); si falta una variable en `.env`, debe fallar al arrancar.
4. **Sin strings sueltos**: Prohibidos los strings mágicos o literales sueltos repetidos; definir constantes/enums tipados con `as const` (p. ej. `@/lib/constants`).
5. **Imports siempre con `@/`**: Prohibidos los imports relativos entre carpetas tipo `../../`; usar siempre el alias `@/*`.
6. **Arquitectura Backend (`api/`)**:
   - Modular por feature en `src/modules/<feature>/` (`*.schema.ts`, `*.service.ts` con factory functions, `*.routes.ts`).
   - Esquemas Drizzle separados por tabla en `src/db/schema/<tabla>.ts` y reexportados en `src/db/schema/index.ts`.
7. **Comunicación API ↔ Web (Hono RPC)**:
   - Usar **Hono RPC (`hc<AppType>`)** manteniendo el encadenamiento de rutas (`new Hono().get(...).post(...)`) y `export type AppType = typeof routes`.
8. **Utilidades y Flujos**:
   - **`es-toolkit`** para utilidades generales (arrays, objetos, debounce, etc.).
   - **`effect`** para pipelines complejos, concurrencia, reintentos y manejo tipado de errores cuando aporte valor.
9. **Frontend (`web/`)**: Vite + React 19 + Tailwind CSS v4 + shadcn/ui (Base UI `base-nova`) + `shadcn/typeset` para renderizado de Markdown.

---

## Historia de Usuario

> "Quiero una plataforma donde la gente pueda publicar enlaces o textos, votarlos y comentar. Los mejores threads deben subir al top automáticamente. Los comentarios deben anidarse como en Reddit. Quiero poder ordenar por Hot, New y Top. Tiene que ser rápido — páginas con 200 threads y 500 comentarios no pueden tardar más de 200ms."

---

## Lo que se necesita construir

1. **Threads con links o texto**: un thread puede ser un link externo o un post de texto.
2. **Voting system**: upvote/downvote. Un usuario = un voto por thread/comentario. Cambiar voto posible.
3. **Ranking algorítmico**: Hot Ranking (Reddit-style) y Wilson Score. No `ORDER BY created_at`.
4. **Comentarios anidados**: árbol recursivo cargado con recursive CTE en PostgreSQL.
5. **Cursor-based pagination**: `?cursor=xxx&limit=20`. Nada de offset.
6. **Optimistic voting**: voto instantáneo en UI, rollback si falla.
7. **PWA**: app instalable, offline-ready con service workers. Feed cacheado, votos en cola offline.

---

## Arquitectura del Sistema

```mermaid
graph TB
    subgraph "Frontend"
        RP["React 19 SPA"]
        TQ["TanStack Query"]
        ZS["Zustand - UI State"]
        RT["TanStack Router"]
    end

    subgraph "Backend"
        HN["Hono.js REST"]
        RK["Ranking Engine: Hot + Wilson"]
        DZ["Drizzle ORM - SQL-first"]
    end

    subgraph "Data"
        PG[("PostgreSQL")]
        CTE["Recursive CTE for comments"]
        PV["pgvector - opcional"]
    end

    RP --> TQ --> HN
    RP --> ZS
    RP --> RT
    HN --> RK
    HN --> DZ --> PG
    DZ --> CTE
```

---

## Flujo Principal: Ver Feed y Votar

```mermaid
sequenceDiagram
    actor U as Usuario
    participant W as Web App
    participant C as Query Cache (TQ)
    participant A as API
    participant D as PostgreSQL

    Note over U,D: === Cargar Feed ===
    U->>W: Abre la app (Home)
    W->>C: ¿Cache? No
    W->>A: GET /api/threads?sort=hot&limit=20
    A->>D: SELECT threads con ranking calculado
    A->>D: Batch count votes (DataLoader)
    A-->>W: Threads[] con points, userVote

    Note over U,D: === Votar ===
    U->>W: Clickea upvote en thread #42
    W->>W: Optimistic: +1 inmediato
    W->>C: Actualizar cache local
    W->>A: POST /api/threads/42/vote { value: 1 }
    A->>A: Validar: user no votó ya con +1?
    A->>D: UPSERT vote (unique: userId + threadId)
    A->>D: UPDATE thread.points
    alt Éxito
        A-->>W: 200 { newPoints }
        W->>C: Refetch thread para sincronizar
    else Ya votó con +1
        A-->>W: 409 "Already voted"
        W->>W: Rollback: -1 en UI
        W->>C: Revert cache
    end
```

---

## Árbol de Comentarios (Recursive CTE)

```mermaid
sequenceDiagram
    actor U as Usuario
    participant W as Web App
    participant A as API
    participant D as PostgreSQL

    U->>W: Abre thread #42
    W->>A: GET /api/threads/42

    A->>D: -- Cargar todos los comentarios en UNA query
    A->>D: WITH RECURSIVE comment_tree AS (
    A->>D:   SELECT *, 0 as depth, ARRAY["id"] as path
    A->>D:   FROM comments WHERE thread_id = '42' AND parent_id IS NULL
    A->>D:   UNION ALL
    A->>D:   SELECT c.*, ct.depth + 1, ct.path || c.id
    A->>D:   FROM comments c
    A->>D:   JOIN comment_tree ct ON c.parent_id = ct.id
    A->>D: )
    A->>D: SELECT * FROM comment_tree ORDER BY path
    D-->>A: Árbol completo ordenado (200 comments en ~2ms)

    A->>A: Transformar flat list → árbol anidado
    A-->>W: Thread + commentTree (anidado)
    W->>W: Renderizar con indentación por depth
```

---

## Modelo de Datos

```mermaid
erDiagram
    User {
        uuid id PK
        text username UK
        text password
        timestamp created_at
    }

    Thread {
        uuid id PK
        text title
        text url "opcional"
        text content "opcional"
        uuid author_id FK
        int points "default 0"
        timestamp created_at
    }

    Comment {
        uuid id PK
        text content
        uuid thread_id FK
        uuid author_id FK
        uuid parent_id FK "self-ref, null = top-level"
        int points "default 0"
        timestamp created_at
    }

    Vote {
        uuid id PK
        uuid user_id FK
        uuid thread_id FK "nullable"
        uuid comment_id FK "nullable"
        int value "1 o -1"
        timestamp created_at
    }

    User ||--o{ Thread : "creates"
    User ||--o{ Comment : "writes"
    User ||--o{ Vote : "casts"
    Thread ||--o{ Comment : "has"
    Thread ||--o{ Vote : "receives"
    Comment ||--o{ Comment : "replies to (parent)"
    Comment ||--o{ Vote : "receives"
```

---

## Algoritmos de Ranking

```mermaid
flowchart LR
    subgraph "Hot Ranking (Reddit)"
        H1["score = upvotes - downvotes"]
        H2["sign = sign of score"]
        H3["order = log10(max(1, abs(score)))"]
        H4["seconds = created_at - epoch"]
        H5["result = sign * order + seconds / 45000"]
        H1 --> H2 --> H3
        H3 --> H5
        H4 --> H5
    end

    subgraph "Wilson Score"
        W1["p = upvotes / total votes"]
        W2["n = total votes"]
        W3["z = 1.96 for 95 percent confidence"]
        W4["score = (p + z²/(2n) - z*sqrt((p*(1-p) + z²/(4n))/n)) / (1+z²/n)"]
    end
```

---

## Estados del Frontend

```mermaid
stateDiagram-v2
    state "TanStack Query" as TQ {
        FeedQuery: threads list + cursor
        ThreadQuery: thread detail + comments
        VoteMutation: optimistic vote
    }

    state "Zustand (UI)" as ZS {
        SortMode: hot | new | top
        VoteSnapshots: pre-vote state
        ExpandedComments: comment IDs abiertos
    }

    state "React Hook Form" as RHF {
        ThreadForm: title, url/content
        CommentForm: content, parentId
    }

    ZS --> TQ: sort change → refetch
    TQ --> ZS: vote snapshot
```

---

## Pasos de implementación

```mermaid
flowchart TD
    P1["1. Inicializar repo monorepo Turborepo + Drizzle config"] --> P2
    P2["2. PostgreSQL + Drizzle schema: users, threads, comments, votes"] --> P3
    P3["3. Auth JWT (re-implementado, más rápido)"] --> P4
    P4["4. Thread CRUD + ranking sort"] --> P5
    P5["5. Comment CRUD con recursive CTE"] --> P6
    P6["6. Vote system con optimistic concurrency"] --> P7
    P7["7. React app: feed layout, thread card, vote buttons"] --> P8
    P8["8. Recursive comment tree UI con n niveles de anidado"] --> P9
    P9["9. Optimistic voting con rollback"] --> P10
    P10["10. Dockerizado + deploy"]
```

---

## API Endpoints

```text
GET    /api/threads?sort=hot|new|top&cursor=xxx&limit=20
POST   /api/threads
GET    /api/threads/:id           ← incluye commentTree anidado
DELETE /api/threads/:id           ← solo author

POST   /api/threads/:id/comments  { content, parentId? }
POST   /api/comments/:id/vote     { value: 1 | -1 }
POST   /api/threads/:id/vote      { value: 1 | -1 }

POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
```

---

## Lo que aprendés

| Skill                           | ¿Dónde?                                                    |
| ------------------------------- | ---------------------------------------------------------- |
| Drizzle vs Prisma               | Misma app que proyecto 1, diferente ORM                    |
| Recursive CTE                   | Carga de árbol de comentarios                              |
| Cursor pagination               | `?cursor=xxx` sin offset                                   |
| Algoritmos de ranking           | Hot Ranking, Wilson Score                                  |
| Optimistic voting               | UI instantáneo + rollback                                  |
| Drizzle SQL-first               | Queries tipadas sin perder control SQL                     |
| **PWA — Offline + Installable** | Service Worker, Cache API, manifest, cola de votos offline |

---

## PWA — Progressive Web App

```mermaid
flowchart TB
    subgraph "Service Worker Lifecycle"
        SW["Service Worker"]
        INSTALL["Install: cachear HTML, CSS, JS, fuentes"]
        ACTIVATE["Activate: limpiar caches viejos"]
        FETCH["Fetch: Cache-First strategy"]

        INSTALL --> ACTIVATE --> FETCH
    end

    subgraph "Offline Queue"
        OFFLINE["Usuario vota sin conexión"]
        QUEUE["Voto se encola en IndexedDB"]
        ONLINE["Vuelve la conexión"]
        SYNC["Background Sync: enviar votos en cola"]
        UPDATE["Actualizar UI con resultado real"]

        OFFLINE --> QUEUE --> ONLINE --> SYNC --> UPDATE
    end

    subgraph "Install Prompt"
        BEFORE["beforeinstallprompt event"]
        SHOW["Mostrar banner: 'Instalar ThreadsLite'"]
        CLICK["Usuario acepta"]
        INSTALLED["App en home screen, standalone mode"]
    end
```

Implementación:

```typescript
// public/sw.js
const CACHE_NAME = "threadslite-v1";
const urlsToCache = [
	"/",
	"/index.html",
	"/assets/index.js",
	"/assets/index.css",
];

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache)),
	);
});

self.addEventListener("fetch", (event) => {
	event.respondWith(
		caches.match(event.request).then((cached) => {
			// Cache-First: try cache, fallback to network
			return (
				cached ||
				fetch(event.request).then((response) => {
					return caches.open(CACHE_NAME).then((cache) => {
						cache.put(event.request, response.clone());
						return response;
					});
				})
			);
		}),
	);
});
```

```typescript
// src/offline-queue.ts
const voteQueue = new Queue<{ threadId: string; value: number }>("vote-queue");

async function voteWithOfflineSupport(threadId: string, value: number) {
	if (navigator.onLine) {
		await api.vote(threadId, value);
	} else {
		await voteQueue.enqueue({ threadId, value });
		showToast("Voto encolado. Se enviará cuando tengas conexión.");
	}
}

// Background Sync
navigator.serviceWorker.ready.then((reg) => {
	reg.sync.register("sync-votes");
});

self.addEventListener("sync", (event) => {
	if (event.tag === "sync-votes") {
		event.waitUntil(processVoteQueue());
	}
});
```

Para qué sirve:

- El feed de Threads se puede leer offline (cache-first)
- Los votos se encolan y sincronizan cuando vuelve la conexión
- La app es instalable en el home screen del celular/desktop
- Service Workers son la base del ecosistema web moderno (notificaciones push, background sync, caching)
