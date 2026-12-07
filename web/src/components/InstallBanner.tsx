import { DownloadIcon, XIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { usePwaInstallPrompt } from "@/hooks/use-pwa";

export function InstallBanner() {
	const { canInstall, install, dismiss } = usePwaInstallPrompt();

	if (!canInstall) return null;

	return (
		<Alert className="flex items-center justify-between gap-4">
			<div className="flex flex-col gap-0.5">
				<AlertTitle>Install ThreadsLite</AlertTitle>
				<AlertDescription>
					Add the app to your device for offline reading and instant access.
				</AlertDescription>
			</div>
			<div className="flex items-center gap-2">
				<Button size="sm" onClick={install}>
					<DownloadIcon data-icon="inline-start" />
					Install
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label="Dismiss install banner"
					onClick={dismiss}
				>
					<XIcon />
				</Button>
			</div>
		</Alert>
	);
}
