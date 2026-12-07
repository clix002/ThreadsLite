import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { sign, verify } from "hono/jwt";
import type { Database } from "@/db";
import { users } from "@/db/schema";
import { JWT_ALGORITHM, TOKEN_TTL_SECONDS, TOKEN_TYPE } from "@/lib/constants";
import { env } from "@/lib/env";
import type { LoginInput, RegisterInput } from "@/modules/auth/auth.schema";

interface TokenPair {
	accessToken: string;
	refreshToken: string;
}

async function issueTokens(user: {
	id: string;
	username: string;
}): Promise<TokenPair> {
	const now = Math.floor(Date.now() / 1000);

	const [accessToken, refreshToken] = await Promise.all([
		sign(
			{
				sub: user.id,
				username: user.username,
				type: TOKEN_TYPE.ACCESS,
				exp: now + TOKEN_TTL_SECONDS.ACCESS,
			},
			env.JWT_SECRET,
			JWT_ALGORITHM,
		),
		sign(
			{
				sub: user.id,
				username: user.username,
				type: TOKEN_TYPE.REFRESH,
				exp: now + TOKEN_TTL_SECONDS.REFRESH,
			},
			env.JWT_REFRESH_SECRET,
			JWT_ALGORITHM,
		),
	]);

	return { accessToken, refreshToken };
}

export function createAuthService(db: Database) {
	return {
		async register(input: RegisterInput) {
			const existing = await db
				.select({ id: users.id })
				.from(users)
				.where(eq(users.username, input.username))
				.limit(1);

			if (existing.length > 0) {
				throw new HTTPException(409, { message: "Username already taken" });
			}

			const passwordHash = await Bun.password.hash(input.password);

			const [createdUser] = await db
				.insert(users)
				.values({
					username: input.username,
					password: passwordHash,
				})
				.returning({
					id: users.id,
					username: users.username,
					createdAt: users.createdAt,
				});

			const tokens = await issueTokens(createdUser);
			return { user: createdUser, ...tokens };
		},

		async login(input: LoginInput) {
			const [user] = await db
				.select()
				.from(users)
				.where(eq(users.username, input.username))
				.limit(1);

			if (!user) {
				throw new HTTPException(401, { message: "Invalid credentials" });
			}

			const isValid = await Bun.password.verify(input.password, user.password);
			if (!isValid) {
				throw new HTTPException(401, { message: "Invalid credentials" });
			}

			const publicUser = {
				id: user.id,
				username: user.username,
				createdAt: user.createdAt,
			};
			const tokens = await issueTokens(publicUser);
			return { user: publicUser, ...tokens };
		},

		async refresh(refreshToken: string) {
			try {
				const payload = await verify(
					refreshToken,
					env.JWT_REFRESH_SECRET,
					JWT_ALGORITHM,
				);
				if (
					payload.type !== TOKEN_TYPE.REFRESH ||
					typeof payload.sub !== "string"
				) {
					throw new HTTPException(401, { message: "Invalid refresh token" });
				}

				const [user] = await db
					.select({
						id: users.id,
						username: users.username,
						createdAt: users.createdAt,
					})
					.from(users)
					.where(eq(users.id, payload.sub))
					.limit(1);

				if (!user) {
					throw new HTTPException(401, { message: "User not found" });
				}

				const tokens = await issueTokens(user);
				return { user, ...tokens };
			} catch (error) {
				if (error instanceof HTTPException) throw error;
				throw new HTTPException(401, {
					message: "Invalid or expired refresh token",
				});
			}
		},

		async getProfile(userId: string) {
			const [user] = await db
				.select({
					id: users.id,
					username: users.username,
					createdAt: users.createdAt,
				})
				.from(users)
				.where(eq(users.id, userId))
				.limit(1);

			if (!user) {
				throw new HTTPException(404, { message: "User not found" });
			}

			return user;
		},
	};
}

export type AuthService = ReturnType<typeof createAuthService>;
