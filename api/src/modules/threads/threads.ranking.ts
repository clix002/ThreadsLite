import { desc, type SQL, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { threads } from "@/db/schema";
import { RANKING, THREAD_SORT, type ThreadSort } from "@/lib/constants";

const cursorPayloadSchema = z.object({
	sort: z.enum([THREAD_SORT.HOT, THREAD_SORT.NEW, THREAD_SORT.TOP]),
	id: z.uuid(),
	createdAt: z.iso.datetime(),
	score: z.number().finite().optional(),
});

export type ThreadCursor = z.infer<typeof cursorPayloadSchema>;

export function encodeCursor(payload: ThreadCursor): string {
	return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeCursor(
	raw: string,
	expectedSort: ThreadSort,
): ThreadCursor {
	try {
		const json = Buffer.from(raw, "base64url").toString("utf8");
		const parsed = cursorPayloadSchema.parse(JSON.parse(json));
		if (parsed.sort !== expectedSort) {
			throw new HTTPException(400, {
				message: "Cursor does not match sort mode",
			});
		}
		return parsed;
	} catch (error) {
		if (error instanceof HTTPException) throw error;
		throw new HTTPException(400, { message: "Invalid pagination cursor" });
	}
}

export function hotScoreSql() {
	return sql<number>`(
		SIGN(${threads.points})::double precision * LOG(10, GREATEST(1, ABS(${threads.points})))::double precision
		+ (EXTRACT(EPOCH FROM ${threads.createdAt}) - ${RANKING.EPOCH_SECONDS}) / ${RANKING.DECAY_SECONDS}
	)`;
}

export function getThreadSortStrategy(sort: ThreadSort) {
	const hotScore = hotScoreSql();

	const strategies: Record<
		ThreadSort,
		{
			orderBy: SQL[];
			buildCursorCondition: (cursor: ThreadCursor) => SQL;
			getScore: (row: {
				points: number;
				hotScore: number;
			}) => number | undefined;
		}
	> = {
		[THREAD_SORT.NEW]: {
			orderBy: [desc(threads.createdAt), desc(threads.id)],
			buildCursorCondition: (c) =>
				sql`(${threads.createdAt}, ${threads.id}) < (${new Date(c.createdAt)}, ${c.id})`,
			getScore: () => undefined,
		},
		[THREAD_SORT.TOP]: {
			orderBy: [
				desc(threads.points),
				desc(threads.createdAt),
				desc(threads.id),
			],
			buildCursorCondition: (c) =>
				sql`(${threads.points}, ${threads.createdAt}, ${threads.id}) < (${c.score ?? 0}, ${new Date(c.createdAt)}, ${c.id})`,
			getScore: (row) => row.points,
		},
		[THREAD_SORT.HOT]: {
			orderBy: [desc(hotScore), desc(threads.id)],
			buildCursorCondition: (c) =>
				sql`(${hotScore}, ${threads.id}) < (${c.score ?? 0}, ${c.id})`,
			getScore: (row) => Number(row.hotScore),
		},
	};

	return {
		hotScore,
		...strategies[sort],
	};
}
