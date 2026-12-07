import { useCallback, useEffect } from "react";
import { api, refreshAccessToken } from "@/lib/api";
import { useAuthStore } from "@/stores/auth.store";

export function useSessionBootstrap() {
	useEffect(() => {
		void refreshAccessToken();
	}, []);
}

export function useAuthSession() {
	const user = useAuthStore((s) => s.user);
	const clearSession = useAuthStore((s) => s.clearSession);

	const logout = useCallback(async () => {
		await api.api.auth.logout.$post();
		clearSession();
	}, [clearSession]);

	return { user, logout };
}
