import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ExternalLinkIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { type CommentNode, CommentTree } from "@/components/CommentTree";
import { MarkdownContent } from "@/components/MarkdownContent";
import type { ThreadSummary } from "@/components/ThreadCard";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { VoteButtons } from "@/components/VoteButtons";
import { api, parseApiError } from "@/lib/api";
import { QUERY_KEYS, ROUTES, type VoteValue } from "@/lib/constants";
import { castVoteWithOfflineSupport, QUEUE_TARGET } from "@/lib/offline-queue";
import { applyOptimisticVote, updateCommentTreeVote } from "@/lib/voting";
import { useAuthStore } from "@/stores/auth.store";

interface ThreadDetailData {
	thread: ThreadSummary;
	commentTree: CommentNode[];
}

export function ThreadDetailPage() {
	const { id = "" } = useParams<{ id: string }>();
	const user = useAuthStore((s) => s.user);
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [commentText, setCommentText] = useState("");
	const [isPosting, setIsPosting] = useState(false);

	const detailQuery = useQuery({
		queryKey: [QUERY_KEYS.THREAD, id],
		enabled: Boolean(id),
		queryFn: async () => {
			const res = await api.api.threads[":id"].$get({ param: { id } });
			if (!res.ok) {
				throw new Error(await parseApiError(res));
			}
			return (await res.json()) as ThreadDetailData;
		},
	});

	const threadVoteMutation = useMutation({
		mutationFn: (value: VoteValue) =>
			castVoteWithOfflineSupport({
				targetType: QUEUE_TARGET.THREAD,
				targetId: id,
				value,
			}),
		onMutate: async (value) => {
			await queryClient.cancelQueries({ queryKey: [QUERY_KEYS.THREAD, id] });
			const previous = queryClient.getQueryData<ThreadDetailData>([
				QUERY_KEYS.THREAD,
				id,
			]);
			queryClient.setQueryData<ThreadDetailData>(
				[QUERY_KEYS.THREAD, id],
				(old) => {
					if (!old) return old;
					const next = applyOptimisticVote(
						old.thread.points,
						old.thread.userVote,
						value,
					);
					return { ...old, thread: { ...old.thread, ...next } };
				},
			);
			return { previous };
		},
		onError: (err, _v, ctx) => {
			if (ctx?.previous) {
				queryClient.setQueryData([QUERY_KEYS.THREAD, id], ctx.previous);
			}
			toast.add({ title: "Vote failed", description: err.message });
		},
	});

	const commentVoteMutation = useMutation({
		mutationFn: ({
			commentId,
			value,
		}: {
			commentId: string;
			value: VoteValue;
		}) =>
			castVoteWithOfflineSupport({
				targetType: QUEUE_TARGET.COMMENT,
				targetId: commentId,
				value,
			}),
		onMutate: async ({ commentId, value }) => {
			await queryClient.cancelQueries({ queryKey: [QUERY_KEYS.THREAD, id] });
			const previous = queryClient.getQueryData<ThreadDetailData>([
				QUERY_KEYS.THREAD,
				id,
			]);
			queryClient.setQueryData<ThreadDetailData>(
				[QUERY_KEYS.THREAD, id],
				(old) => {
					if (!old) return old;
					return {
						...old,
						commentTree: updateCommentTreeVote(
							old.commentTree,
							commentId,
							value,
						),
					};
				},
			);
			return { previous };
		},
		onError: (err, _v, ctx) => {
			if (ctx?.previous) {
				queryClient.setQueryData([QUERY_KEYS.THREAD, id], ctx.previous);
			}
			toast.add({ title: "Vote failed", description: err.message });
		},
	});

	async function postComment(content: string, parentId?: string) {
		if (!user) {
			void navigate(ROUTES.LOGIN);
			return;
		}
		const res = await api.api.threads[":id"].comments.$post({
			param: { id },
			json: { content, ...(parentId ? { parentId } : {}) },
		});
		if (!res.ok) {
			toast.add({
				title: "Comment failed",
				description: await parseApiError(res),
			});
			return;
		}
		await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.THREAD, id] });
	}

	async function handleRootCommentSubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = commentText.trim();
		if (!trimmed) return;

		setIsPosting(true);
		try {
			await postComment(trimmed);
			setCommentText("");
		} finally {
			setIsPosting(false);
		}
	}

	async function handleDelete() {
		const res = await api.api.threads[":id"].$delete({ param: { id } });
		if (!res.ok) {
			toast.add({
				title: "Delete failed",
				description: await parseApiError(res),
			});
			return;
		}
		await queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.THREADS] });
		void navigate(ROUTES.HOME);
	}

	if (detailQuery.isLoading) {
		return <Skeleton className="h-48 w-full" />;
	}

	if (detailQuery.isError || !detailQuery.data) {
		return (
			<Alert variant="destructive">
				<AlertTitle>Thread unavailable</AlertTitle>
				<AlertDescription>
					{detailQuery.error?.message ?? "Thread not found"}
				</AlertDescription>
			</Alert>
		);
	}

	const { thread, commentTree } = detailQuery.data;

	return (
		<div className="flex flex-col gap-6">
			<div>
				<Button
					variant="ghost"
					size="sm"
					nativeButton={false}
					render={<Link to={ROUTES.HOME} />}
				>
					<ArrowLeftIcon data-icon="inline-start" />
					Back to feed
				</Button>
			</div>

			<Card>
				<CardHeader className="flex flex-row items-start gap-3">
					<VoteButtons
						points={thread.points}
						userVote={thread.userVote}
						onVote={(value) => {
							if (!user) {
								void navigate(ROUTES.LOGIN);
								return;
							}
							threadVoteMutation.mutate(value);
						}}
					/>
					<div className="flex min-w-0 flex-1 flex-col gap-2">
						<CardTitle className="text-xl">{thread.title}</CardTitle>
						<div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
							<span>by u/{thread.author.username}</span>
							<span>{new Date(thread.createdAt).toLocaleString()}</span>
							{thread.url && (
								<a
									href={thread.url}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex items-center gap-1"
								>
									<Badge variant="secondary" className="gap-1">
										Open link
										<ExternalLinkIcon className="size-3" />
									</Badge>
								</a>
							)}
							{user?.id === thread.author.id && (
								<Button
									type="button"
									variant="ghost"
									size="xs"
									onClick={handleDelete}
								>
									<Trash2Icon data-icon="inline-start" />
									Delete
								</Button>
							)}
						</div>
					</div>
				</CardHeader>
				{thread.content && (
					<CardContent>
						<MarkdownContent content={thread.content} />
					</CardContent>
				)}
			</Card>

			<Separator />

			{user ? (
				<form
					onSubmit={handleRootCommentSubmit}
					className="flex flex-col gap-3"
				>
					<Textarea
						value={commentText}
						onChange={(e) => setCommentText(e.target.value)}
						placeholder="Add a comment (Markdown supported)..."
						rows={4}
					/>
					<div>
						<Button type="submit" disabled={isPosting}>
							{isPosting ? "Posting..." : "Post comment"}
						</Button>
					</div>
				</form>
			) : (
				<Alert>
					<AlertTitle>Join the discussion</AlertTitle>
					<AlertDescription>
						<Link to={ROUTES.LOGIN} className="underline">
							Log in
						</Link>{" "}
						to post a comment or vote.
					</AlertDescription>
				</Alert>
			)}

			<CommentTree
				comments={commentTree}
				threadAuthorId={thread.author.id}
				canReply={Boolean(user)}
				onReply={(parentId, content) => postComment(content, parentId)}
				onVote={(commentId, value) => {
					if (!user) {
						void navigate(ROUTES.LOGIN);
						return;
					}
					commentVoteMutation.mutate({ commentId, value });
				}}
			/>
		</div>
	);
}
