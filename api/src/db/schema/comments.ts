import { relations } from "drizzle-orm";
import {
	type AnyPgColumn,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { threads } from "@/db/schema/threads";
import { users } from "@/db/schema/users";
import { votes } from "@/db/schema/votes";

export const comments = pgTable(
	"comments",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		content: text("content").notNull(),
		threadId: uuid("thread_id")
			.notNull()
			.references(() => threads.id, { onDelete: "cascade" }),
		authorId: uuid("author_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		parentId: uuid("parent_id").references((): AnyPgColumn => comments.id, {
			onDelete: "cascade",
		}),
		points: integer("points").default(0).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("comments_thread_parent_idx").on(table.threadId, table.parentId),
		index("comments_author_id_idx").on(table.authorId),
	],
);

export const commentsRelations = relations(comments, ({ one, many }) => ({
	thread: one(threads, {
		fields: [comments.threadId],
		references: [threads.id],
	}),
	author: one(users, {
		fields: [comments.authorId],
		references: [users.id],
	}),
	parent: one(comments, {
		fields: [comments.parentId],
		references: [comments.id],
		relationName: "comment_replies",
	}),
	replies: many(comments, {
		relationName: "comment_replies",
	}),
	votes: many(votes),
}));

export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
