import { and, eq, inArray, sql } from "drizzle-orm";
import { groupBy, keyBy } from "es-toolkit";
import { HTTPException } from "hono/http-exception";
import type { Database } from "@/db";
import { comments, threads, users, votes } from "@/db/schema";
import type { CreateCommentInput } from "@/modules/comments/comments.schema";

const ROOT_PARENT_KEY = "__root__";

interface RawCommentRow {
	id: string;
	content: string;
	thread_id: string;
	author_id: string;
	parent_id: string | null;
	points: number;
	created_at: Date | string;
	depth: number;
	author_username: string;
}

export interface CommentNode {
	id: string;
	content: string;
	threadId: string;
	parentId: string | null;
	points: number;
	depth: number;
	createdAt: string;
	author: {
		id: string;
		username: string;
	};
	userVote: number | null;
	replies: CommentNode[];
}

function toIsoString(value: Date | string): string {
	return value instanceof Date
		? value.toISOString()
		: new Date(value).toISOString();
}

async function getUserVotesByComment(
	db: Database,
	userId: string | null,
	commentIds: string[],
) {
	if (!userId || commentIds.length === 0) return [];

	return db
		.select({
			commentId: votes.commentId,
			value: votes.value,
		})
		.from(votes)
		.where(and(eq(votes.userId, userId), inArray(votes.commentId, commentIds)));
}

function buildCommentTree(
	rows: RawCommentRow[],
	voteByCommentId: Record<string, { value: number }>,
): CommentNode[] {
	const nodes: CommentNode[] = rows.map((row) => ({
		id: row.id,
		content: row.content,
		threadId: row.thread_id,
		parentId: row.parent_id,
		points: row.points,
		depth: Number(row.depth),
		createdAt: toIsoString(row.created_at),
		author: {
			id: row.author_id,
			username: row.author_username,
		},
		userVote: voteByCommentId[row.id]?.value ?? null,
		replies: [],
	}));

	const byParent = groupBy(nodes, (node) => node.parentId ?? ROOT_PARENT_KEY);
	for (const node of nodes) {
		node.replies = byParent[node.id] ?? [];
	}

	return byParent[ROOT_PARENT_KEY] ?? [];
}

export function createCommentsService(db: Database) {
	return {
		async create({
			threadId,
			authorId,
			input,
		}: {
			threadId: string;
			authorId: string;
			input: CreateCommentInput;
		}) {
			const [thread] = await db
				.select({ id: threads.id })
				.from(threads)
				.where(eq(threads.id, threadId))
				.limit(1);

			if (!thread) {
				throw new HTTPException(404, { message: "Thread not found" });
			}

			if (input.parentId) {
				const [parent] = await db
					.select({ id: comments.id, threadId: comments.threadId })
					.from(comments)
					.where(eq(comments.id, input.parentId))
					.limit(1);

				if (!parent) {
					throw new HTTPException(404, { message: "Parent comment not found" });
				}

				if (parent.threadId !== threadId) {
					throw new HTTPException(400, {
						message: "Parent comment does not belong to this thread",
					});
				}
			}

			const [created] = await db
				.insert(comments)
				.values({
					content: input.content,
					threadId,
					authorId,
					parentId: input.parentId ?? null,
				})
				.returning();

			const [author] = await db
				.select({ id: users.id, username: users.username })
				.from(users)
				.where(eq(users.id, authorId))
				.limit(1);

			return {
				id: created.id,
				content: created.content,
				threadId: created.threadId,
				parentId: created.parentId,
				points: created.points,
				createdAt: created.createdAt.toISOString(),
				author,
				userVote: null,
			};
		},

		async getTreeByThreadId({
			threadId,
			currentUserId,
		}: {
			threadId: string;
			currentUserId: string | null;
		}): Promise<CommentNode[]> {
			const rows = (await db.execute(sql`
				WITH RECURSIVE comment_tree AS (
					SELECT
						c.id,
						c.content,
						c.thread_id,
						c.author_id,
						c.parent_id,
						c.points,
						c.created_at,
						0 AS depth,
						ARRAY[c.id] AS path
					FROM comments c
					WHERE c.thread_id = ${threadId} AND c.parent_id IS NULL
					UNION ALL
					SELECT
						c.id,
						c.content,
						c.thread_id,
						c.author_id,
						c.parent_id,
						c.points,
						c.created_at,
						ct.depth + 1 AS depth,
						ct.path || c.id AS path
					FROM comments c
					INNER JOIN comment_tree ct ON c.parent_id = ct.id
				)
				SELECT
					ct.id,
					ct.content,
					ct.thread_id,
					ct.author_id,
					ct.parent_id,
					ct.points,
					ct.created_at,
					ct.depth,
					u.username AS author_username
				FROM comment_tree ct
				INNER JOIN users u ON u.id = ct.author_id
				ORDER BY ct.path
			`)) as unknown as RawCommentRow[];

			if (rows.length === 0) {
				return [];
			}

			const commentIds = rows.map((row) => row.id);
			const userVotes = await getUserVotesByComment(
				db,
				currentUserId,
				commentIds,
			);

			const voteByCommentId = keyBy(userVotes, (v) => v.commentId ?? "");
			return buildCommentTree(rows, voteByCommentId);
		},
	};
}

export type CommentsService = ReturnType<typeof createCommentsService>;
