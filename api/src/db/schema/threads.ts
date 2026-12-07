import { relations } from "drizzle-orm";
import {
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { comments } from "@/db/schema/comments";
import { users } from "@/db/schema/users";
import { votes } from "@/db/schema/votes";

export const threads = pgTable(
	"threads",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		title: text("title").notNull(),
		url: text("url"),
		content: text("content"),
		authorId: uuid("author_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		points: integer("points").default(0).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("threads_created_at_id_idx").on(table.createdAt, table.id),
		index("threads_points_id_idx").on(table.points, table.id),
		index("threads_author_id_idx").on(table.authorId),
	],
);

export const threadsRelations = relations(threads, ({ one, many }) => ({
	author: one(users, {
		fields: [threads.authorId],
		references: [users.id],
	}),
	comments: many(comments),
	votes: many(votes),
}));

export type Thread = typeof threads.$inferSelect;
export type NewThread = typeof threads.$inferInsert;
