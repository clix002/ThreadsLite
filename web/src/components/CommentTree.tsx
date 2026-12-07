import { ChevronDownIcon, ChevronRightIcon, ReplyIcon } from "lucide-react";
import { useState } from "react";
import { MarkdownContent } from "@/components/MarkdownContent";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { VoteButtons } from "@/components/VoteButtons";
import type { VoteValue } from "@/lib/constants";
import { cn } from "@/lib/utils";

export interface CommentNode {
	id: string;
	content: string;
	threadId: string;
	parentId: string | null;
	points: number;
	depth: number;
	createdAt: string;
	author: {
		id: string;
		username: string;
	};
	userVote: number | null;
	replies: CommentNode[];
}

interface CommentTreeProps {
	comments: CommentNode[];
	threadAuthorId?: string;
	onVote: (commentId: string, value: VoteValue) => void;
	onReply: (parentId: string, content: string) => Promise<void>;
	canReply: boolean;
}

const DEPTH_BORDER_COLORS = [
	"border-rose-500/40",
	"border-amber-500/40",
	"border-emerald-500/40",
	"border-sky-500/40",
	"border-violet-500/40",
] as const;

function CommentItem({
	comment,
	threadAuthorId,
	onVote,
	onReply,
	canReply,
}: {
	comment: CommentNode;
	threadAuthorId?: string;
	onVote: (commentId: string, value: VoteValue) => void;
	onReply: (parentId: string, content: string) => Promise<void>;
	canReply: boolean;
}) {
	const [isOpen, setIsOpen] = useState(true);
	const [isReplying, setIsReplying] = useState(false);
	const [replyText, setReplyText] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	const borderColor =
		DEPTH_BORDER_COLORS[comment.depth % DEPTH_BORDER_COLORS.length];
	const isOp = threadAuthorId === comment.author.id;
	const initials = comment.author.username.slice(0, 2).toUpperCase();

	async function handleReplySubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = replyText.trim();
		if (!trimmed) return;

		setIsSubmitting(true);
		try {
			await onReply(comment.id, trimmed);
			setReplyText("");
			setIsReplying(false);
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<Collapsible
			open={isOpen}
			onOpenChange={setIsOpen}
			className={cn(
				"flex flex-col gap-2 border-l-2 pl-4 transition-colors",
				borderColor,
			)}
		>
			<div className="flex items-center justify-between gap-2">
				<div className="flex items-center gap-2 text-xs text-muted-foreground">
					<Avatar size="sm">
						<AvatarFallback>{initials}</AvatarFallback>
					</Avatar>
					<span className="font-semibold text-foreground">
						u/{comment.author.username}
					</span>
					{isOp && <Badge variant="secondary">OP</Badge>}
					<span>·</span>
					<span>{new Date(comment.createdAt).toLocaleString()}</span>
				</div>

				<CollapsibleTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="xs"
							className="text-muted-foreground"
						/>
					}
				>
					{isOpen ? (
						<ChevronDownIcon data-icon="inline-start" />
					) : (
						<ChevronRightIcon data-icon="inline-start" />
					)}
					{isOpen ? "Hide" : `${comment.replies.length + 1} hidden`}
				</CollapsibleTrigger>
			</div>

			<CollapsibleContent className="flex flex-col gap-2">
				<MarkdownContent
					content={comment.content}
					className="max-w-none text-sm"
				/>

				<div className="flex items-center gap-2">
					<VoteButtons
						points={comment.points}
						userVote={comment.userVote}
						onVote={(value) => onVote(comment.id, value)}
						orientation="horizontal"
					/>
					{canReply && (
						<Button
							type="button"
							variant="ghost"
							size="xs"
							onClick={() => setIsReplying((prev) => !prev)}
						>
							<ReplyIcon data-icon="inline-start" />
							Reply
						</Button>
					)}
				</div>

				{isReplying && (
					<form
						onSubmit={handleReplySubmit}
						className="flex flex-col gap-2 pt-1"
					>
						<Textarea
							value={replyText}
							onChange={(e) => setReplyText(e.target.value)}
							placeholder="Write a reply (Markdown supported)..."
							rows={3}
						/>
						<div className="flex items-center gap-2">
							<Button type="submit" size="sm" disabled={isSubmitting}>
								{isSubmitting && <Spinner data-icon="inline-start" />}
								{isSubmitting ? "Posting..." : "Post reply"}
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => setIsReplying(false)}
							>
								Cancel
							</Button>
						</div>
					</form>
				)}

				{comment.replies.length > 0 && (
					<div className="flex flex-col gap-3 pt-2">
						{comment.replies.map((reply) => (
							<CommentItem
								key={reply.id}
								comment={reply}
								threadAuthorId={threadAuthorId}
								onVote={onVote}
								onReply={onReply}
								canReply={canReply}
							/>
						))}
					</div>
				)}
			</CollapsibleContent>
		</Collapsible>
	);
}

export function CommentTree({
	comments,
	threadAuthorId,
	onVote,
	onReply,
	canReply,
}: CommentTreeProps) {
	return (
		<div className="flex flex-col gap-4">
			{comments.map((comment) => (
				<CommentItem
					key={comment.id}
					comment={comment}
					threadAuthorId={threadAuthorId}
					onVote={onVote}
					onReply={onReply}
					canReply={canReply}
				/>
			))}
		</div>
	);
}
