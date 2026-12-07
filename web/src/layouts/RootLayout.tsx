import { Outlet } from "react-router";
import { InstallBanner } from "@/components/InstallBanner";
import { Navbar } from "@/components/Navbar";
import { ToastProvider, ToastViewport } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSessionBootstrap } from "@/hooks/use-auth";
import { useOfflineVoteSync } from "@/hooks/use-pwa";

export function RootLayout() {
	useSessionBootstrap();
	useOfflineVoteSync();

	return (
		<TooltipProvider>
			<ToastProvider>
				<div className="flex min-h-svh flex-col bg-background text-foreground">
					<Navbar />
					<main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6">
						<InstallBanner />
						<Outlet />
					</main>
				</div>
				<ToastViewport />
			</ToastProvider>
		</TooltipProvider>
	);
}
