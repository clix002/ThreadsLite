import { create } from "zustand";

export interface AuthUser {
	id: string;
	username: string;
	createdAt: string;
}

interface AuthState {
	user: AuthUser | null;
	accessToken: string | null;
	isHydrated: boolean;
	setSession: (user: AuthUser, accessToken: string) => void;
	clearSession: () => void;
	markHydrated: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
	user: null,
	accessToken: null,
	isHydrated: false,
	setSession: (user, accessToken) =>
		set({ user, accessToken, isHydrated: true }),
	clearSession: () => set({ user: null, accessToken: null, isHydrated: true }),
	markHydrated: () => set({ isHydrated: true }),
}));
