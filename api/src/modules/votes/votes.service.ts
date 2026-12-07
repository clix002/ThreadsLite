import { and, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { Database } from "@/db";
import { comments, threads, votes } from "@/db/schema";
import type { VoteValue } from "@/lib/constants";

const VOTE_TARGET = {
	THREAD: "thread",
	COMMENT: "comment",
} as const;

type VoteTarget = (typeof VOTE_TARGET)[keyof typeof VOTE_TARGET];

const TARGET_CONFIG = {
	[VOTE_TARGET.THREAD]: {
		table: threads,
		voteColumn: votes.threadId,
		notFoundMessage: "Thread not found",
		buildTargetValues: (targetId: string) => ({
			threadId: targetId,
			commentId: null,
		}),
	},
	[VOTE_TARGET.COMMENT]: {
		table: comments,
		voteColumn: votes.commentId,
		notFoundMessage: "Comment not found",
		buildTargetValues: (targetId: string) => ({
			threadId: null,
			commentId: targetId,
		}),
	},
} as const;

function resolveVoteTransition(
	existingValue: number | null,
	nextValue: VoteValue,
) {
	if (existingValue === null) {
		return { mode: "insert", delta: nextValue, userVote: nextValue } as const;
	}
	if (existingValue === nextValue) {
		return { mode: "delete", delta: -nextValue, userVote: null } as const;
	}
	return {
		mode: "update",
		delta: nextValue - existingValue,
		userVote: nextValue,
	} as const;
}

export function createVotesService(db: Database) {
	async function castVote({
		userId,
		targetType,
		targetId,
		value,
	}: {
		userId: string;
		targetType: VoteTarget;
		targetId: string;
		value: VoteValue;
	}) {
		const config = TARGET_CONFIG[targetType];

		return db.transaction(async (tx) => {
			const [target] = await tx
				.select({ id: config.table.id })
				.from(config.table)
				.where(eq(config.table.id, targetId))
				.limit(1);

			if (!target) {
				throw new HTTPException(404, { message: config.notFoundMessage });
			}

			const [existing] = await tx
				.select({ id: votes.id, value: votes.value })
				.from(votes)
				.where(and(eq(votes.userId, userId), eq(config.voteColumn, targetId)))
				.limit(1);

			const transition = resolveVoteTransition(existing?.value ?? null, value);

			const voteMutations = {
				insert: () =>
					tx.insert(votes).values({
						userId,
						...config.buildTargetValues(targetId),
						value,
					}),
				delete: () => tx.delete(votes).where(eq(votes.id, existing.id)),
				update: () =>
					tx.update(votes).set({ value }).where(eq(votes.id, existing.id)),
			} as const;

			await voteMutations[transition.mode]();

			const [updated] = await tx
				.update(config.table)
				.set({ points: sql`${config.table.points} + ${transition.delta}` })
				.where(eq(config.table.id, targetId))
				.returning({ points: config.table.points });

			return {
				points: updated.points,
				userVote: transition.userVote,
			};
		});
	}

	return {
		voteThread(params: { userId: string; threadId: string; value: VoteValue }) {
			return castVote({
				userId: params.userId,
				targetType: VOTE_TARGET.THREAD,
				targetId: params.threadId,
				value: params.value,
			});
		},

		voteComment(params: {
			userId: string;
			commentId: string;
			value: VoteValue;
		}) {
			return castVote({
				userId: params.userId,
				targetType: VOTE_TARGET.COMMENT,
				targetId: params.commentId,
				value: params.value,
			});
		},
	};
}

export type VotesService = ReturnType<typeof createVotesService>;
