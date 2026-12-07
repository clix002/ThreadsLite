import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { timing } from "hono/timing";
import { db } from "@/db";
import { env } from "@/lib/env";
import { createAuthRoutes } from "@/modules/auth/auth.routes";
import { createAuthService } from "@/modules/auth/auth.service";
import { createCommentsRoutes } from "@/modules/comments/comments.routes";
import { createCommentsService } from "@/modules/comments/comments.service";
import { createThreadsRoutes } from "@/modules/threads/threads.routes";
import { createThreadsService } from "@/modules/threads/threads.service";
import { createVotesRoutes } from "@/modules/votes/votes.routes";
import { createVotesService } from "@/modules/votes/votes.service";

const authService = createAuthService(db);
const commentsService = createCommentsService(db);
const threadsService = createThreadsService(db);
const votesService = createVotesService(db);

const app = new Hono();

app.use("*", timing());
app.use(
	"/api/*",
	cors({
		origin: env.CORS_ORIGIN,
		credentials: true,
	}),
);

app.onError((err, c) => {
	if (err instanceof HTTPException) {
		return c.json({ error: err.message }, err.status);
	}
	console.error(err);
	return c.json({ error: "Internal server error" }, 500);
});

const routes = app
	.get("/", (c) => c.json({ name: "ThreadsLite API", status: "ok" }))
	.route("/api/auth", createAuthRoutes(authService))
	.route("/api/threads", createThreadsRoutes(threadsService, commentsService))
	.route("/api", createCommentsRoutes(commentsService))
	.route("/api", createVotesRoutes(votesService));

export type AppType = typeof routes;

export default {
	port: env.PORT,
	fetch: app.fetch,
};
