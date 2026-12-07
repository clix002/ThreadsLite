import { HeartCrackIcon, HeartIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { VOTE_VALUE, type VoteValue } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface VoteButtonsProps {
	points: number;
	userVote: number | null;
	onVote: (value: VoteValue) => void;
	orientation?: "vertical" | "horizontal";
	disabled?: boolean;
}

export function VoteButtons({
	points,
	userVote,
	onVote,
	orientation = "vertical",
	disabled = false,
}: VoteButtonsProps) {
	const isUpvoted = userVote === VOTE_VALUE.UP;
	const isDownvoted = userVote === VOTE_VALUE.DOWN;

	return (
		<div
			className={cn(
				"flex items-center gap-1 rounded-lg bg-muted/50 p-1",
				orientation === "vertical" ? "flex-col" : "flex-row",
			)}
		>
			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							disabled={disabled}
							aria-label="Like"
							onClick={() => onVote(VOTE_VALUE.UP)}
							className={cn(
								"transition-colors",
								isUpvoted
									? "bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 hover:text-rose-600 dark:text-rose-400"
									: "text-muted-foreground hover:text-rose-500",
							)}
						/>
					}
				>
					<HeartIcon className={cn(isUpvoted && "fill-current")} />
				</TooltipTrigger>
				<TooltipContent>Like (+1)</TooltipContent>
			</Tooltip>

			<span
				className={cn(
					"min-w-6 text-center text-xs font-semibold tabular-nums",
					isUpvoted && "text-rose-600 dark:text-rose-400",
					isDownvoted && "text-indigo-600 dark:text-indigo-400",
				)}
			>
				{points}
			</span>

			<Tooltip>
				<TooltipTrigger
					render={
						<Button
							type="button"
							variant="ghost"
							size="icon-xs"
							disabled={disabled}
							aria-label="Dislike"
							onClick={() => onVote(VOTE_VALUE.DOWN)}
							className={cn(
								"transition-colors",
								isDownvoted
									? "bg-indigo-500/15 text-indigo-600 hover:bg-indigo-500/25 hover:text-indigo-600 dark:text-indigo-400"
									: "text-muted-foreground hover:text-indigo-500",
							)}
						/>
					}
				>
					<HeartCrackIcon />
				</TooltipTrigger>
				<TooltipContent>Dislike (-1)</TooltipContent>
			</Tooltip>
		</div>
	);
}
