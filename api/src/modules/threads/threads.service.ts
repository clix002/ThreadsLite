import { and, count, eq, inArray } from "drizzle-orm";
import { keyBy } from "es-toolkit";
import { HTTPException } from "hono/http-exception";
import type { Database } from "@/db";
import { comments, threads, users, votes } from "@/db/schema";
import type { ThreadSort } from "@/lib/constants";
import {
	decodeCursor,
	encodeCursor,
	getThreadSortStrategy,
} from "@/modules/threads/threads.ranking";
import type { CreateThreadInput } from "@/modules/threads/threads.schema";

interface ListThreadsParams {
	sort: ThreadSort;
	cursor?: string;
	limit: number;
	currentUserId: string | null;
}

async function getCommentCountsByThread(db: Database, threadIds: string[]) {
	if (threadIds.length === 0) return [];

	return db
		.select({
			threadId: comments.threadId,
			total: count(),
		})
		.from(comments)
		.where(inArray(comments.threadId, threadIds))
		.groupBy(comments.threadId);
}

async function getUserVotesByThread(
	db: Database,
	userId: string | null,
	threadIds: string[],
) {
	if (!userId || threadIds.length === 0) return [];

	return db
		.select({
			threadId: votes.threadId,
			value: votes.value,
		})
		.from(votes)
		.where(and(eq(votes.userId, userId), inArray(votes.threadId, threadIds)));
}

export function createThreadsService(db: Database) {
	return {
		async list({ sort, cursor, limit, currentUserId }: ListThreadsParams) {
			const strategy = getThreadSortStrategy(sort);
			const cursorCondition = cursor
				? strategy.buildCursorCondition(decodeCursor(cursor, sort))
				: undefined;

			const rows = await db
				.select({
					id: threads.id,
					title: threads.title,
					url: threads.url,
					content: threads.content,
					points: threads.points,
					createdAt: threads.createdAt,
					hotScore: strategy.hotScore,
					author: {
						id: users.id,
						username: users.username,
					},
				})
				.from(threads)
				.innerJoin(users, eq(threads.authorId, users.id))
				.where(cursorCondition)
				.orderBy(...strategy.orderBy)
				.limit(limit + 1);

			const hasMore = rows.length > limit;
			const items = hasMore ? rows.slice(0, limit) : rows;
			const threadIds = items.map((item) => item.id);

			const [commentCounts, userVotes] = await Promise.all([
				getCommentCountsByThread(db, threadIds),
				getUserVotesByThread(db, currentUserId, threadIds),
			]);

			const countByThreadId = keyBy(commentCounts, (c) => c.threadId);
			const voteByThreadId = keyBy(userVotes, (v) => v.threadId ?? "");

			const enriched = items.map(({ hotScore: _hotScore, ...thread }) => ({
				...thread,
				commentCount: Number(countByThreadId[thread.id]?.total ?? 0),
				userVote: voteByThreadId[thread.id]?.value ?? null,
			}));

			const lastItem = items.at(-1);
			const nextCursor =
				hasMore && lastItem
					? encodeCursor({
							sort,
							id: lastItem.id,
							createdAt: lastItem.createdAt.toISOString(),
							score: strategy.getScore(lastItem),
						})
					: null;

			return {
				items: enriched,
				nextCursor,
				hasMore,
			};
		},

		async getById({
			id,
			currentUserId,
		}: {
			id: string;
			currentUserId: string | null;
		}) {
			const [thread] = await db
				.select({
					id: threads.id,
					title: threads.title,
					url: threads.url,
					content: threads.content,
					points: threads.points,
					createdAt: threads.createdAt,
					author: {
						id: users.id,
						username: users.username,
					},
				})
				.from(threads)
				.innerJoin(users, eq(threads.authorId, users.id))
				.where(eq(threads.id, id))
				.limit(1);

			if (!thread) {
				throw new HTTPException(404, { message: "Thread not found" });
			}

			const [[commentCountRow], userVotes] = await Promise.all([
				db
					.select({ total: count() })
					.from(comments)
					.where(eq(comments.threadId, id)),
				getUserVotesByThread(db, currentUserId, [id]),
			]);

			return {
				...thread,
				commentCount: Number(commentCountRow?.total ?? 0),
				userVote: userVotes[0]?.value ?? null,
			};
		},

		async create({
			authorId,
			input,
		}: {
			authorId: string;
			input: CreateThreadInput;
		}) {
			const [created] = await db
				.insert(threads)
				.values({
					title: input.title,
					url: input.url ?? null,
					content: input.content ?? null,
					authorId,
				})
				.returning();

			const [author] = await db
				.select({ id: users.id, username: users.username })
				.from(users)
				.where(eq(users.id, authorId))
				.limit(1);

			return {
				id: created.id,
				title: created.title,
				url: created.url,
				content: created.content,
				points: created.points,
				createdAt: created.createdAt,
				author,
				commentCount: 0,
				userVote: null,
			};
		},

		async remove({ id, authorId }: { id: string; authorId: string }) {
			const [existing] = await db
				.select({ id: threads.id, authorId: threads.authorId })
				.from(threads)
				.where(eq(threads.id, id))
				.limit(1);

			if (!existing) {
				throw new HTTPException(404, { message: "Thread not found" });
			}

			if (existing.authorId !== authorId) {
				throw new HTTPException(403, {
					message: "You can only delete your own threads",
				});
			}

			await db.delete(threads).where(eq(threads.id, id));
			return { deleted: true, id };
		},
	};
}

export type ThreadsService = ReturnType<typeof createThreadsService>;
