import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { optionalAuth, requireAuth } from "@/middleware/auth";
import type { CommentsService } from "@/modules/comments/comments.service";
import {
	createThreadSchema,
	listThreadsQuerySchema,
	threadParamsSchema,
} from "@/modules/threads/threads.schema";
import type { ThreadsService } from "@/modules/threads/threads.service";

export function createThreadsRoutes(
	threadsService: ThreadsService,
	commentsService: CommentsService,
) {
	return new Hono()
		.get(
			"/",
			optionalAuth,
			zValidator("query", listThreadsQuerySchema),
			async (c) => {
				const query = c.req.valid("query");
				const user = c.get("user");
				const data = await threadsService.list({
					...query,
					currentUserId: user?.id ?? null,
				});
				return c.json(data);
			},
		)
		.post(
			"/",
			requireAuth,
			zValidator("json", createThreadSchema),
			async (c) => {
				const input = c.req.valid("json");
				const user = c.get("user");
				const thread = await threadsService.create({
					authorId: user.id,
					input,
				});
				return c.json({ thread }, 201);
			},
		)
		.get(
			"/:id",
			optionalAuth,
			zValidator("param", threadParamsSchema),
			async (c) => {
				const { id } = c.req.valid("param");
				const user = c.get("user");
				const currentUserId = user?.id ?? null;

				const [thread, commentTree] = await Promise.all([
					threadsService.getById({ id, currentUserId }),
					commentsService.getTreeByThreadId({ threadId: id, currentUserId }),
				]);

				return c.json({ thread, commentTree });
			},
		)
		.delete(
			"/:id",
			requireAuth,
			zValidator("param", threadParamsSchema),
			async (c) => {
				const { id } = c.req.valid("param");
				const user = c.get("user");
				const result = await threadsService.remove({
					id,
					authorId: user.id,
				});
				return c.json(result);
			},
		);
}
