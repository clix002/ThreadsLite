import { z } from "zod";

export const createCommentSchema = z.object({
	content: z
		.string()
		.trim()
		.min(1, "Comment cannot be empty")
		.max(10000, "Comment must be at most 10000 characters"),
	parentId: z.uuid("Invalid parent comment ID").optional(),
});

export const commentThreadParamsSchema = z.object({
	id: z.uuid("Invalid thread ID"),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
