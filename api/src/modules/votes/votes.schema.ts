import { z } from "zod";
import { VOTE_VALUE } from "@/lib/constants";

export const voteBodySchema = z.object({
	value: z.union([z.literal(VOTE_VALUE.UP), z.literal(VOTE_VALUE.DOWN)]),
});

export const voteParamsSchema = z.object({
	id: z.uuid("Invalid target ID"),
});

export type VoteBody = z.infer<typeof voteBodySchema>;
