import { sql } from "drizzle-orm";
import { db } from "@/db";
import { comments, threads, users, votes } from "@/db/schema";
import { VOTE_VALUE } from "@/lib/constants";

const DEMO_PASSWORD = "password123";

async function seed() {
	console.log("Cleaning database...");
	await db.execute(
		sql`TRUNCATE TABLE votes, comments, threads, users RESTART IDENTITY CASCADE`,
	);

	console.log("Creating users...");
	const passwordHash = await Bun.password.hash(DEMO_PASSWORD);
	const [clinton, juan, ana, sofia] = await db
		.insert(users)
		.values([
			{ username: "clinton", password: passwordHash },
			{ username: "juan", password: passwordHash },
			{ username: "ana", password: passwordHash },
			{ username: "sofia", password: passwordHash },
		])
		.returning();

	const now = Date.now();
	const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

	console.log("Creating threads...");
	const [t1, t2, t3, t4, t5] = await db
		.insert(threads)
		.values([
			{
				title: "Welcome to ThreadsLite — Bun + Hono RPC + Drizzle + React 19",
				content: `## Why this stack feels so fast

ThreadsLite is built end-to-end with **Bun**, **Hono RPC**, **PostgreSQL**, and **shadcn/ui (Base UI)**.

### Key highlights
- **Recursive CTE** loads full comment trees in a single query
- **Keyset cursor pagination** across \`Hot\`, \`New\`, and \`Top\`
- **Optimistic heart voting** with offline queue support

\`\`\`ts
const res = await api.api.threads.$get({ query: { sort: "hot" } });
\`\`\`

> Tip: Click **Hide** on any comment to collapse a whole branch!`,
				authorId: clinton.id,
				points: 42,
				createdAt: hoursAgo(2),
			},
			{
				title: "Bun 1.4 Native Speed & Single-File Monorepo Experience",
				url: "https://bun.sh",
				content:
					"Running both the Hono API (`bun --hot`) and Vite frontend with a single `bun.lock` makes local DX effortless.",
				authorId: ana.id,
				points: 28,
				createdAt: hoursAgo(5),
			},
			{
				title: "How Reddit's Hot Ranking Algorithm Actually Works",
				content: `The classic Reddit hot formula balances **net score** (log scale) with **time decay**:

1. \`order = log10(max(1, abs(score)))\`
2. \`seconds = created_at - epoch\`
3. \`hot = sign(score) * order + seconds / 45000\`

| Factor | Effect |
| --- | --- |
| First 10 upvotes | Same weight as next 90 |
| 12.5 hours | Roughly 1 order of magnitude |`,
				authorId: juan.id,
				points: 19,
				createdAt: hoursAgo(8),
			},
			{
				title: "Drizzle ORM vs Prisma: SQL-First TypeScript",
				url: "https://orm.drizzle.team",
				authorId: sofia.id,
				points: 15,
				createdAt: hoursAgo(12),
			},
			{
				title: "Offline-First PWAs with Vite and Workbox",
				content:
					"Even if you lose Wi-Fi on the train, cached threads stay readable and queued heart votes sync automatically when you reconnect.",
				authorId: clinton.id,
				points: 7,
				createdAt: hoursAgo(1),
			},
		])
		.returning();

	console.log("Creating nested comments...");
	const [c1, c2] = await db
		.insert(comments)
		.values([
			{
				content:
					"The **Recursive CTE** + `es-toolkit` `groupBy` combo is super clean. Zero N+1 queries!",
				threadId: t1.id,
				authorId: juan.id,
				points: 12,
				createdAt: hoursAgo(1.8),
			},
			{
				content:
					"Also loving the `typeset` typography for Markdown posts and comments.",
				threadId: t1.id,
				authorId: sofia.id,
				points: 6,
				createdAt: hoursAgo(1.5),
			},
		])
		.returning();

	const [c1Reply1] = await db
		.insert(comments)
		.values([
			{
				content:
					"Agreed! And because we use `ARRAY[id]` as `path`, Postgres returns the tree already sorted.",
				threadId: t1.id,
				authorId: clinton.id,
				parentId: c1.id,
				points: 8,
				createdAt: hoursAgo(1.4),
			},
		])
		.returning();

	const [c1Reply2] = await db
		.insert(comments)
		.values([
			{
				content:
					"Wait until you test collapsing this branch with the **Hide** button!",
				threadId: t1.id,
				authorId: ana.id,
				parentId: c1Reply1.id,
				points: 4,
				createdAt: hoursAgo(1.1),
			},
		])
		.returning();

	await db.insert(comments).values([
		{
			content: "Depth 3 reply checking in — colors per level look crisp.",
			threadId: t1.id,
			authorId: juan.id,
			parentId: c1Reply2.id,
			points: 3,
			createdAt: hoursAgo(0.8),
		},
		{
			content: "Does `Hot` decay smoothly over 12 hours?",
			threadId: t3.id,
			authorId: ana.id,
			points: 5,
			createdAt: hoursAgo(4),
		},
		{
			content:
				"Yep, every 45,000 seconds (~12.5h) equals +1 on the log10 scale.",
			threadId: t3.id,
			authorId: juan.id,
			points: 4,
			createdAt: hoursAgo(3),
		},
	]);

	console.log("Creating sample votes...");
	await db.insert(votes).values([
		{ userId: clinton.id, threadId: t1.id, value: VOTE_VALUE.UP },
		{ userId: juan.id, threadId: t1.id, value: VOTE_VALUE.UP },
		{ userId: ana.id, threadId: t2.id, value: VOTE_VALUE.UP },
		{ userId: clinton.id, threadId: t4.id, value: VOTE_VALUE.DOWN },
		{ userId: clinton.id, commentId: c1.id, value: VOTE_VALUE.UP },
		{ userId: ana.id, commentId: c2.id, value: VOTE_VALUE.UP },
	]);

	console.log(`
Seed complete!
  Users (password: ${DEMO_PASSWORD}): clinton, juan, ana, sofia
  Threads: ${[t1, t2, t3, t4, t5].length}
`);
	process.exit(0);
}

seed().catch((err) => {
	console.error("Seed failed:", err);
	process.exit(1);
});
