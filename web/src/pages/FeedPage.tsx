import {
	type InfiniteData,
	useInfiniteQuery,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ThreadCard, type ThreadSummary } from "@/components/ThreadCard";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { api, parseApiError } from "@/lib/api";
import {
	QUERY_KEYS,
	ROUTES,
	THREAD_SORT,
	type ThreadSort,
	type VoteValue,
} from "@/lib/constants";
import { castVoteWithOfflineSupport, QUEUE_TARGET } from "@/lib/offline-queue";
import { applyOptimisticVote } from "@/lib/voting";
import { useAuthStore } from "@/stores/auth.store";

interface FeedPageData {
	items: ThreadSummary[];
	nextCursor: string | null;
	hasMore: boolean;
}

export function FeedPage() {
	const [sort, setSort] = useState<ThreadSort>(THREAD_SORT.HOT);
	const user = useAuthStore((s) => s.user);
	const navigate = useNavigate();
	const queryClient = useQueryClient();

	const feedQuery = useInfiniteQuery({
		queryKey: [QUERY_KEYS.THREADS, sort],
		initialPageParam: undefined as string | undefined,
		queryFn: async ({ pageParam }) => {
			const res = await api.api.threads.$get({
				query: {
					sort,
					limit: "20",
					...(pageParam ? { cursor: pageParam } : {}),
				},
			});
			if (!res.ok) {
				throw new Error(await parseApiError(res));
			}
			return (await res.json()) as FeedPageData;
		},
		getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
	});

	const voteMutation = useMutation({
		mutationFn: ({ threadId, value }: { threadId: string; value: VoteValue }) =>
			castVoteWithOfflineSupport({
				targetType: QUEUE_TARGET.THREAD,
				targetId: threadId,
				value,
			}),
		onMutate: async ({ threadId, value }) => {
			await queryClient.cancelQueries({
				queryKey: [QUERY_KEYS.THREADS, sort],
			});
			const previous = queryClient.getQueryData<InfiniteData<FeedPageData>>([
				QUERY_KEYS.THREADS,
				sort,
			]);

			queryClient.setQueryData<InfiniteData<FeedPageData>>(
				[QUERY_KEYS.THREADS, sort],
				(old) => {
					if (!old) return old;
					return {
						...old,
						pages: old.pages.map((page) => ({
							...page,
							items: page.items.map((item) => {
								if (item.id !== threadId) return item;
								const next = applyOptimisticVote(
									item.points,
									item.userVote,
									value,
								);
								return { ...item, ...next };
							}),
						})),
					};
				},
			);

			return { previous };
		},
		onError: (err, _vars, context) => {
			if (context?.previous) {
				queryClient.setQueryData([QUERY_KEYS.THREADS, sort], context.previous);
			}
			toast.add({
				title: "Vote failed",
				description: err.message,
			});
		},
	});

	function handleVote(threadId: string, value: VoteValue) {
		if (!user) {
			void navigate(ROUTES.LOGIN);
			return;
		}
		voteMutation.mutate({ threadId, value });
	}

	const threads = feedQuery.data?.pages.flatMap((page) => page.items) ?? [];

	return (
		<div className="flex flex-col gap-4">
			<div className="flex items-center justify-between gap-4">
				<Tabs
					value={sort}
					onValueChange={(value) => setSort(value as ThreadSort)}
				>
					<TabsList>
						<TabsTrigger value={THREAD_SORT.HOT}>Hot</TabsTrigger>
						<TabsTrigger value={THREAD_SORT.NEW}>New</TabsTrigger>
						<TabsTrigger value={THREAD_SORT.TOP}>Top</TabsTrigger>
					</TabsList>
				</Tabs>
			</div>

			{feedQuery.isLoading && (
				<div className="flex flex-col gap-3">
					<Skeleton className="h-20 w-full" />
					<Skeleton className="h-20 w-full" />
					<Skeleton className="h-20 w-full" />
				</div>
			)}

			{feedQuery.isError && (
				<Alert variant="destructive">
					<AlertTitle>Could not load threads</AlertTitle>
					<AlertDescription>{feedQuery.error.message}</AlertDescription>
				</Alert>
			)}

			{!feedQuery.isLoading && !feedQuery.isError && threads.length === 0 && (
				<Empty>
					<EmptyTitle>No threads yet</EmptyTitle>
					<EmptyDescription>
						Be the first to share a link or start a discussion.
					</EmptyDescription>
				</Empty>
			)}

			<div className="flex flex-col gap-3">
				{threads.map((thread) => (
					<ThreadCard key={thread.id} thread={thread} onVote={handleVote} />
				))}
			</div>

			{feedQuery.hasNextPage && (
				<div className="flex justify-center pt-2">
					<Button
						type="button"
						variant="outline"
						disabled={feedQuery.isFetchingNextPage}
						onClick={() => void feedQuery.fetchNextPage()}
					>
						{feedQuery.isFetchingNextPage ? "Loading..." : "Load more"}
					</Button>
				</div>
			)}
		</div>
	);
}
