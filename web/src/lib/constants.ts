export const THREAD_SORT = {
	HOT: "hot",
	NEW: "new",
	TOP: "top",
} as const;

export type ThreadSort = (typeof THREAD_SORT)[keyof typeof THREAD_SORT];

export const VOTE_VALUE = {
	UP: 1,
	DOWN: -1,
} as const;

export type VoteValue = (typeof VOTE_VALUE)[keyof typeof VOTE_VALUE];

export const ROUTES = {
	HOME: "/",
	SUBMIT: "/submit",
	LOGIN: "/login",
	REGISTER: "/register",
	THREAD_DETAIL: (id: string) => `/threads/${id}`,
} as const;

export const QUERY_KEYS = {
	THREADS: "threads",
	THREAD: "thread",
	ME: "me",
} as const;
