import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { verify } from "hono/jwt";
import { JWT_ALGORITHM, TOKEN_TYPE } from "@/lib/constants";
import { env } from "@/lib/env";

export interface AuthUser {
	id: string;
	username: string;
}

export interface AuthVariables {
	user: AuthUser;
}

export interface OptionalAuthVariables {
	user: AuthUser | null;
}

async function parseAccessToken(
	authHeader: string | undefined,
): Promise<AuthUser> {
	if (!authHeader?.startsWith("Bearer ")) {
		throw new HTTPException(401, {
			message: "Missing or invalid authorization header",
		});
	}

	const token = authHeader.slice(7);
	const payload = await verify(token, env.JWT_SECRET, JWT_ALGORITHM);

	if (
		payload.type !== TOKEN_TYPE.ACCESS ||
		typeof payload.sub !== "string" ||
		typeof payload.username !== "string"
	) {
		throw new HTTPException(401, { message: "Invalid token payload" });
	}

	return {
		id: payload.sub,
		username: payload.username,
	};
}

export const requireAuth = createMiddleware<{ Variables: AuthVariables }>(
	async (c, next) => {
		try {
			const user = await parseAccessToken(c.req.header("Authorization"));
			c.set("user", user);
			await next();
		} catch (error) {
			if (error instanceof HTTPException) throw error;
			throw new HTTPException(401, { message: "Invalid or expired token" });
		}
	},
);

export const optionalAuth = createMiddleware<{
	Variables: OptionalAuthVariables;
}>(async (c, next) => {
	const authHeader = c.req.header("Authorization");
	if (!authHeader?.startsWith("Bearer ")) {
		c.set("user", null);
		await next();
		return;
	}

	try {
		const user = await parseAccessToken(authHeader);
		c.set("user", user);
	} catch {
		c.set("user", null);
	}
	await next();
});
