export const JWT_ALGORITHM = "HS256" as const;

export const TOKEN_TYPE = {
	ACCESS: "access",
	REFRESH: "refresh",
} as const;

export type TokenType = (typeof TOKEN_TYPE)[keyof typeof TOKEN_TYPE];

export const AUTH_COOKIE = {
	NAME: "refresh_token",
	PATH: "/api/auth",
	SAME_SITE: "Lax",
	MAX_AGE_SECONDS: 60 * 60 * 24 * 7,
} as const;

export const TOKEN_TTL_SECONDS = {
	ACCESS: 60 * 15,
	REFRESH: AUTH_COOKIE.MAX_AGE_SECONDS,
} as const;

export const NODE_ENV = {
	DEVELOPMENT: "development",
	PRODUCTION: "production",
	TEST: "test",
} as const;

export const THREAD_SORT = {
	HOT: "hot",
	NEW: "new",
	TOP: "top",
} as const;

export type ThreadSort = (typeof THREAD_SORT)[keyof typeof THREAD_SORT];

export const PAGINATION = {
	DEFAULT_LIMIT: 20,
	MAX_LIMIT: 50,
} as const;

export const RANKING = {
	EPOCH_SECONDS: 1134028003,
	DECAY_SECONDS: 45000,
} as const;

export const VOTE_VALUE = {
	UP: 1,
	DOWN: -1,
} as const;

export type VoteValue = (typeof VOTE_VALUE)[keyof typeof VOTE_VALUE];
