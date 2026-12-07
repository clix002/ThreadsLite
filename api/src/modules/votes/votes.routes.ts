import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { requireAuth } from "@/middleware/auth";
import { voteBodySchema, voteParamsSchema } from "@/modules/votes/votes.schema";
import type { VotesService } from "@/modules/votes/votes.service";

export function createVotesRoutes(votesService: VotesService) {
	return new Hono()
		.post(
			"/threads/:id/vote",
			requireAuth,
			zValidator("param", voteParamsSchema),
			zValidator("json", voteBodySchema),
			async (c) => {
				const { id: threadId } = c.req.valid("param");
				const { value } = c.req.valid("json");
				const user = c.get("user");

				const result = await votesService.voteThread({
					userId: user.id,
					threadId,
					value,
				});

				return c.json(result);
			},
		)
		.post(
			"/comments/:id/vote",
			requireAuth,
			zValidator("param", voteParamsSchema),
			zValidator("json", voteBodySchema),
			async (c) => {
				const { id: commentId } = c.req.valid("param");
				const { value } = c.req.valid("json");
				const user = c.get("user");

				const result = await votesService.voteComment({
					userId: user.id,
					commentId,
					value,
				});

				return c.json(result);
			},
		);
}
