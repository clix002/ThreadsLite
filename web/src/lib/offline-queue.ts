import { toast } from "@/components/ui/toast";
import { api, parseApiError } from "@/lib/api";
import type { VoteValue } from "@/lib/constants";

const VOTE_QUEUE_KEY = "threadslite:offline-vote-queue";

export const QUEUE_TARGET = {
	THREAD: "thread",
	COMMENT: "comment",
} as const;

export type QueueTarget = (typeof QUEUE_TARGET)[keyof typeof QUEUE_TARGET];

export interface QueuedVote {
	targetType: QueueTarget;
	targetId: string;
	value: VoteValue;
}

function readQueue(): QueuedVote[] {
	try {
		const raw = localStorage.getItem(VOTE_QUEUE_KEY);
		if (!raw) return [];
		return JSON.parse(raw) as QueuedVote[];
	} catch {
		return [];
	}
}

function writeQueue(items: QueuedVote[]): void {
	localStorage.setItem(VOTE_QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineVote(item: QueuedVote): void {
	const queue = readQueue();
	queue.push(item);
	writeQueue(queue);
}

async function sendVoteRequest(item: QueuedVote): Promise<Response> {
	return item.targetType === QUEUE_TARGET.THREAD
		? api.api.threads[":id"].vote.$post({
				param: { id: item.targetId },
				json: { value: item.value },
			})
		: api.api.comments[":id"].vote.$post({
				param: { id: item.targetId },
				json: { value: item.value },
			});
}

export async function castVoteWithOfflineSupport(item: QueuedVote) {
	if (!navigator.onLine) {
		enqueueOfflineVote(item);
		toast.add({
			title: "Vote queued",
			description: "You are offline. Vote will sync automatically.",
		});
		return { queued: true };
	}

	const res = await sendVoteRequest(item);
	if (!res.ok) {
		throw new Error(await parseApiError(res));
	}
	return res.json();
}

export async function flushOfflineVotes(): Promise<number> {
	const queue = readQueue();
	if (queue.length === 0) return 0;

	const failed: QueuedVote[] = [];
	let syncedCount = 0;

	for (const item of queue) {
		try {
			const res =
				item.targetType === QUEUE_TARGET.THREAD
					? await api.api.threads[":id"].vote.$post({
							param: { id: item.targetId },
							json: { value: item.value },
						})
					: await api.api.comments[":id"].vote.$post({
							param: { id: item.targetId },
							json: { value: item.value },
						});

			if (res.ok) {
				syncedCount += 1;
			} else {
				failed.push(item);
			}
		} catch {
			failed.push(item);
		}
	}

	writeQueue(failed);
	return syncedCount;
}
