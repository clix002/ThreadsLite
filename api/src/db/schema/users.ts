import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { comments } from "@/db/schema/comments";
import { threads } from "@/db/schema/threads";
import { votes } from "@/db/schema/votes";

export const users = pgTable("users", {
	id: uuid("id").defaultRandom().primaryKey(),
	username: text("username").notNull().unique(),
	password: text("password").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
	threads: many(threads),
	comments: many(comments),
	votes: many(votes),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
