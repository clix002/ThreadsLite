import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth } from "@/middleware/auth";
import {
	commentThreadParamsSchema,
	createCommentSchema,
} from "@/modules/comments/comments.schema";
import type { CommentsService } from "@/modules/comments/comments.service";

export function createCommentsRoutes(commentsService: CommentsService) {
	return new Hono().post(
		"/threads/:id/comments",
		requireAuth,
		zValidator("param", commentThreadParamsSchema),
		zValidator("json", createCommentSchema),
		async (c) => {
			const { id: threadId } = c.req.valid("param");
			const input = c.req.valid("json");
			const user = c.get("user");

			const comment = await commentsService.create({
				threadId,
				authorId: user.id,
				input,
			});

			return c.json({ comment }, 201);
		},
	);
}
