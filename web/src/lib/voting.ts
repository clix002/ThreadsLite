import type { CommentNode } from "@/components/CommentTree";
import type { VoteValue } from "@/lib/constants";

export function applyOptimisticVote(
	points: number,
	currentVote: number | null,
	nextVote: VoteValue,
): { points: number; userVote: VoteValue | null } {
	if (currentVote === nextVote) {
		return { points: points - nextVote, userVote: null };
	}
	const delta = currentVote === null ? nextVote : nextVote - currentVote;
	return { points: points + delta, userVote: nextVote };
}

export function updateCommentTreeVote(
	nodes: CommentNode[],
	commentId: string,
	nextVote: VoteValue,
): CommentNode[] {
	return nodes.map((node) => {
		const updatedReplies =
			node.replies.length > 0
				? updateCommentTreeVote(node.replies, commentId, nextVote)
				: node.replies;

		if (node.id !== commentId) {
			return updatedReplies === node.replies
				? node
				: { ...node, replies: updatedReplies };
		}

		const next = applyOptimisticVote(node.points, node.userVote, nextVote);
		return {
			...node,
			points: next.points,
			userVote: next.userVote,
			replies: updatedReplies,
		};
	});
}
