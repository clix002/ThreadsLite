import { ExternalLinkIcon, MessageSquareIcon } from "lucide-react";
import { Link } from "react-router";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { VoteButtons } from "@/components/VoteButtons";
import { ROUTES, type VoteValue } from "@/lib/constants";

export interface ThreadSummary {
	id: string;
	title: string;
	url: string | null;
	content: string | null;
	points: number;
	createdAt: string;
	author: {
		id: string;
		username: string;
	};
	commentCount: number;
	userVote: number | null;
}

interface ThreadCardProps {
	thread: ThreadSummary;
	onVote: (threadId: string, value: VoteValue) => void;
}

function getHostname(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

export function ThreadCard({ thread, onVote }: ThreadCardProps) {
	const initials = thread.author.username.slice(0, 2).toUpperCase();

	return (
		<Card className="transition-colors hover:border-foreground/20">
			<CardContent className="flex items-start gap-3 p-4">
				<VoteButtons
					points={thread.points}
					userVote={thread.userVote}
					onVote={(value) => onVote(thread.id, value)}
				/>
				<div className="flex min-w-0 flex-1 flex-col gap-2">
					<div className="flex flex-wrap items-center gap-2">
						<Link
							to={ROUTES.THREAD_DETAIL(thread.id)}
							className="text-base font-semibold leading-snug hover:text-rose-600 dark:hover:text-rose-400"
						>
							{thread.title}
						</Link>
						{thread.url && (
							<a
								href={thread.url}
								target="_blank"
								rel="noopener noreferrer"
								className="inline-flex items-center gap-1"
							>
								<Badge variant="secondary" className="gap-1">
									{getHostname(thread.url)}
									<ExternalLinkIcon />
								</Badge>
							</a>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
						<span className="inline-flex items-center gap-1.5">
							<Avatar size="sm">
								<AvatarFallback>{initials}</AvatarFallback>
							</Avatar>
							u/{thread.author.username}
						</span>
						<span>·</span>
						<span>{new Date(thread.createdAt).toLocaleDateString()}</span>
						<Link
							to={ROUTES.THREAD_DETAIL(thread.id)}
							className="inline-flex items-center gap-1 hover:text-foreground"
						>
							<MessageSquareIcon className="size-3.5" />
							{thread.commentCount} comments
						</Link>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
