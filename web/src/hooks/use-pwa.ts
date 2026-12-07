import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/ui/toast";
import { QUERY_KEYS } from "@/lib/constants";
import { flushOfflineVotes } from "@/lib/offline-queue";

interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function useOfflineVoteSync() {
	const queryClient = useQueryClient();

	useEffect(() => {
		async function syncQueue() {
			if (!navigator.onLine) return;
			const synced = await flushOfflineVotes();
			if (synced === 0) return;

			await Promise.all([
				queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.THREADS] }),
				queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.THREAD] }),
			]);
			toast.add({
				title: "Votes synced",
				description: `${synced} offline vote(s) synced.`,
			});
		}

		void syncQueue();
		window.addEventListener("online", syncQueue);
		return () => window.removeEventListener("online", syncQueue);
	}, [queryClient]);
}

export function usePwaInstallPrompt() {
	const [deferredPrompt, setDeferredPrompt] =
		useState<BeforeInstallPromptEvent | null>(null);

	useEffect(() => {
		function onBeforeInstallPrompt(e: Event) {
			e.preventDefault();
			setDeferredPrompt(e as BeforeInstallPromptEvent);
		}

		window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
		return () =>
			window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
	}, []);

	const install = useCallback(async () => {
		if (!deferredPrompt) return;
		await deferredPrompt.prompt();
		await deferredPrompt.userChoice;
		setDeferredPrompt(null);
	}, [deferredPrompt]);

	const dismiss = useCallback(() => {
		setDeferredPrompt(null);
	}, []);

	return {
		canInstall: Boolean(deferredPrompt),
		install,
		dismiss,
	};
}
