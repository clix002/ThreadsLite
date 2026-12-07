import { z } from "zod";
import { PAGINATION, THREAD_SORT } from "@/lib/constants";

export const createThreadSchema = z
	.object({
		title: z
			.string()
			.trim()
			.min(3, "Title must be at least 3 characters")
			.max(300, "Title must be at most 300 characters"),
		url: z.url("Must be a valid URL").trim().optional(),
		content: z
			.string()
			.trim()
			.max(10000, "Content must be at most 10000 characters")
			.optional(),
	})
	.refine((data) => Boolean(data.url) || Boolean(data.content), {
		message: "Either url or content is required",
	});

export const listThreadsQuerySchema = z.object({
	sort: z
		.enum([THREAD_SORT.HOT, THREAD_SORT.NEW, THREAD_SORT.TOP])
		.default(THREAD_SORT.HOT),
	cursor: z.string().optional(),
	limit: z.coerce
		.number()
		.int()
		.min(1)
		.max(PAGINATION.MAX_LIMIT)
		.default(PAGINATION.DEFAULT_LIMIT),
});

export const threadParamsSchema = z.object({
	id: z.uuid("Invalid thread ID"),
});

export type CreateThreadInput = z.infer<typeof createThreadSchema>;
export type ListThreadsQuery = z.infer<typeof listThreadsQuerySchema>;
