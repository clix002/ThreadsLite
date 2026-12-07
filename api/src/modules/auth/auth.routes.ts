import { zValidator } from "@hono/zod-validator";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { AUTH_COOKIE, NODE_ENV } from "@/lib/constants";
import { env } from "@/lib/env";
import { requireAuth } from "@/middleware/auth";
import { loginSchema, registerSchema } from "@/modules/auth/auth.schema";
import type { AuthService } from "@/modules/auth/auth.service";

function setRefreshCookie(c: Context, token: string) {
	setCookie(c, AUTH_COOKIE.NAME, token, {
		httpOnly: true,
		secure: env.NODE_ENV === NODE_ENV.PRODUCTION,
		sameSite: AUTH_COOKIE.SAME_SITE,
		path: AUTH_COOKIE.PATH,
		maxAge: AUTH_COOKIE.MAX_AGE_SECONDS,
	});
}

export function createAuthRoutes(authService: AuthService) {
	return new Hono()
		.post("/register", zValidator("json", registerSchema), async (c) => {
			const input = c.req.valid("json");
			const { user, accessToken, refreshToken } =
				await authService.register(input);
			setRefreshCookie(c, refreshToken);
			return c.json({ user, accessToken }, 201);
		})
		.post("/login", zValidator("json", loginSchema), async (c) => {
			const input = c.req.valid("json");
			const { user, accessToken, refreshToken } =
				await authService.login(input);
			setRefreshCookie(c, refreshToken);
			return c.json({ user, accessToken });
		})
		.post("/refresh", async (c) => {
			const refreshToken = getCookie(c, AUTH_COOKIE.NAME);
			if (!refreshToken) {
				throw new HTTPException(401, { message: "Missing refresh token" });
			}

			const {
				user,
				accessToken,
				refreshToken: nextRefreshToken,
			} = await authService.refresh(refreshToken);
			setRefreshCookie(c, nextRefreshToken);
			return c.json({ user, accessToken });
		})
		.post("/logout", (c) => {
			deleteCookie(c, AUTH_COOKIE.NAME, { path: AUTH_COOKIE.PATH });
			return c.json({ ok: true });
		})
		.get("/me", requireAuth, async (c) => {
			const authUser = c.get("user");
			const user = await authService.getProfile(authUser.id);
			return c.json({ user });
		});
}
