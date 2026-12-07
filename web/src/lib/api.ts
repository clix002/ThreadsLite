import type { AppType } from "api/rpc";
import { hc } from "hono/client";
import { env } from "@/lib/env";
import { type AuthUser, useAuthStore } from "@/stores/auth.store";

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
	if (refreshPromise) return refreshPromise;

	refreshPromise = (async () => {
		try {
			const res = await fetch(`${env.VITE_API_URL}/api/auth/refresh`, {
				method: "POST",
				credentials: "include",
			});
			if (!res.ok) {
				useAuthStore.getState().clearSession();
				return null;
			}
			const data = (await res.json()) as {
				user: AuthUser;
				accessToken: string;
			};
			useAuthStore.getState().setSession(data.user, data.accessToken);
			return data.accessToken;
		} catch {
			useAuthStore.getState().clearSession();
			return null;
		} finally {
			refreshPromise = null;
		}
	})();

	return refreshPromise;
}

async function authFetch(
	input: RequestInfo | URL,
	init?: RequestInit,
): Promise<Response> {
	const headers = new Headers(init?.headers);
	const token = useAuthStore.getState().accessToken;
	if (token) {
		headers.set("Authorization", `Bearer ${token}`);
	}

	const response = await fetch(input, {
		...init,
		headers,
		credentials: "include",
	});

	const url = typeof input === "string" ? input : input.toString();
	const isAuthRefresh = url.includes("/api/auth/refresh");

	if (response.status !== 401 || isAuthRefresh || !token) {
		return response;
	}

	const nextToken = await refreshAccessToken();
	if (!nextToken) {
		return response;
	}

	headers.set("Authorization", `Bearer ${nextToken}`);
	return fetch(input, {
		...init,
		headers,
		credentials: "include",
	});
}

export const api = hc<AppType>(env.VITE_API_URL, {
	fetch: authFetch,
});

export async function parseApiError(res: Response): Promise<string> {
	try {
		const data = (await res.json()) as { error?: string; message?: string };
		return data.error ?? data.message ?? `Request failed (${res.status})`;
	} catch {
		return `Request failed (${res.status})`;
	}
}
