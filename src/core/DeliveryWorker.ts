import type {
  JobQueue,
  NotificationRepository,
  RetryPolicy,
} from "../domain/contracts.js";
import { transitionJobStatus } from "../domain/stateMachine.js";
import type { ChannelFactory } from "../channels/ChannelFactory.js";

export class DeliveryWorker {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  constructor(
    private readonly repo: NotificationRepository,
    private readonly queue: JobQueue,
    private readonly channelFactory: ChannelFactory,
    private readonly retryPolicy: RetryPolicy,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  start(pollIntervalMs: number = 300): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, pollIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async tick(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
      while (await this.processNext()) {
        // Drain all currently ready jobs
      }
    } finally {
      this.isProcessing = false;
    }
  }

  async processNext(): Promise<boolean> {
    const now = this.nowFn();
    const jobId = await this.queue.dequeueReady(now);
    if (!jobId) {
      return false;
    }

    const job = await this.repo.findById(jobId);
    if (!job) {
      return true;
    }

    transitionJobStatus(job, "PROCESSING");
    job.attempts += 1;
    await this.repo.update(job);

    const channel = this.channelFactory.get(job.channel);
    const result = await channel.send(job);

    if (result.success) {
      transitionJobStatus(job, "DELIVERED");
      delete job.lastError;
      await this.repo.update(job);
      return true;
    }

    job.lastError = result.errorMessage ?? "Unknown delivery error";
    const canRetry = this.retryPolicy.shouldRetry(
      job.attempts,
      job.maxAttempts,
      result.retryable
    );

    if (canRetry) {
      const delayMs = this.retryPolicy.getNextDelayMs(job.attempts);
      transitionJobStatus(job, "RETRYING");
      job.nextAttemptAt = this.nowFn() + delayMs;
      await this.repo.update(job);
      await this.queue.enqueue(job.id, job.nextAttemptAt);
    } else {
      transitionJobStatus(job, "DEAD_LETTER");
      await this.repo.update(job);
    }

    return true;
  }
}