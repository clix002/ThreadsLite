import { FlameIcon, LogOutIcon, PlusIcon } from "lucide-react";
import { Link } from "react-router";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/hooks/use-auth";
import { ROUTES } from "@/lib/constants";

function AuthenticatedActions({
	username,
	onLogout,
}: {
	username: string;
	onLogout: () => Promise<void>;
}) {
	return (
		<>
			<Button
				size="sm"
				nativeButton={false}
				render={<Link to={ROUTES.SUBMIT} />}
			>
				<PlusIcon data-icon="inline-start" />
				Submit
			</Button>
			<div className="flex items-center gap-2">
				<Avatar size="sm">
					<AvatarFallback>{username.slice(0, 2).toUpperCase()}</AvatarFallback>
				</Avatar>
				<span className="text-sm font-medium text-foreground">
					u/{username}
				</span>
			</div>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label="Logout"
				onClick={onLogout}
			>
				<LogOutIcon />
			</Button>
		</>
	);
}

function GuestActions() {
	return (
		<>
			<Button
				variant="ghost"
				size="sm"
				nativeButton={false}
				render={<Link to={ROUTES.LOGIN} />}
			>
				Login
			</Button>
			<Button
				size="sm"
				nativeButton={false}
				render={<Link to={ROUTES.REGISTER} />}
			>
				Register
			</Button>
		</>
	);
}

export function Navbar() {
	const { user, logout } = useAuthSession();

	return (
		<header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
			<div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
				<Link
					to={ROUTES.HOME}
					className="flex items-center gap-2 font-semibold tracking-tight"
				>
					<FlameIcon className="size-5 text-rose-500" />
					<span>ThreadsLite</span>
				</Link>

				<nav className="flex items-center gap-2">
					<ThemeToggle />
					{user ? (
						<AuthenticatedActions username={user.username} onLogout={logout} />
					) : (
						<GuestActions />
					)}
				</nav>
			</div>
		</header>
	);
}
