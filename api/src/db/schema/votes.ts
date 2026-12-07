import { isNotNull, relations, sql } from "drizzle-orm";
import {
	check,
	integer,
	pgTable,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { comments } from "@/db/schema/comments";
import { threads } from "@/db/schema/threads";
import { users } from "@/db/schema/users";

export const votes = pgTable(
	"votes",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		threadId: uuid("thread_id").references(() => threads.id, {
			onDelete: "cascade",
		}),
		commentId: uuid("comment_id").references(() => comments.id, {
			onDelete: "cascade",
		}),
		value: integer("value").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("votes_user_thread_uidx")
			.on(table.userId, table.threadId)
			.where(isNotNull(table.threadId)),
		uniqueIndex("votes_user_comment_uidx")
			.on(table.userId, table.commentId)
			.where(isNotNull(table.commentId)),
		check(
			"votes_target_xor_check",
			sql`(${table.threadId} IS NOT NULL) <> (${table.commentId} IS NOT NULL)`,
		),
		check("votes_value_check", sql`${table.value} IN (1, -1)`),
	],
);

export const votesRelations = relations(votes, ({ one }) => ({
	user: one(users, {
		fields: [votes.userId],
		references: [users.id],
	}),
	thread: one(threads, {
		fields: [votes.threadId],
		references: [threads.id],
	}),
	comment: one(comments, {
		fields: [votes.commentId],
		references: [comments.id],
	}),
}));

export type Vote = typeof votes.$inferSelect;
export type NewVote = typeof votes.$inferInsert;
