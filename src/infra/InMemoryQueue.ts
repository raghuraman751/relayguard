import type { JobQueue } from "../domain/contracts.js";

interface QueueEntry {
  jobId: string;
  runAt: number;
}

export class InMemoryQueue implements JobQueue {
  private readonly items: QueueEntry[] = [];

  async enqueue(jobId: string, runAtTimestamp: number = Date.now()): Promise<void> {
    this.items.push({ jobId, runAt: runAtTimestamp });
  }

  async dequeueReady(nowTimestamp: number): Promise<string | null> {
    const index = this.items.findIndex((item) => item.runAt <= nowTimestamp);
    if (index === -1) {
      return null;
    }

    const removed = this.items.splice(index, 1)[0];
    return removed ? removed.jobId : null;
  }
}