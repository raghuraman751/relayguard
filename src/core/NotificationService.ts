import { randomUUID } from "node:crypto";
import type {
  ChannelType,
  JobQueue,
  NotificationJob,
  NotificationRepository,
  RateLimiter,
} from "../domain/contracts.js";
import { transitionJobStatus } from "../domain/stateMachine.js";

export interface SubmitNotificationInput {
  userId: string;
  channel: ChannelType;
  recipient: string;
  payload: Record<string, unknown>;
  maxAttempts?: number | undefined;
}

export type SubmitResult =
  | { outcome: "ACCEPTED"; job: NotificationJob; remainingQuota: number }
  | { outcome: "DUPLICATE"; job: NotificationJob }
  | { outcome: "RATE_LIMITED"; retryAfterMs: number };

export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly queue: JobQueue,
    private readonly rateLimiter: RateLimiter,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  async submit(
    input: SubmitNotificationInput,
    idempotencyKey: string
  ): Promise<SubmitResult> {
    const existing = await this.repo.findByIdempotencyKey(idempotencyKey);
    if (existing) {
      return { outcome: "DUPLICATE", job: existing };
    }

    const limit = await this.rateLimiter.consume(input.userId);
    if (!limit.allowed) {
      return { outcome: "RATE_LIMITED", retryAfterMs: limit.retryAfterMs };
    }

    const now = this.nowFn();
    const job: NotificationJob = {
      id: randomUUID(),
      idempotencyKey,
      userId: input.userId,
      channel: input.channel,
      recipient: input.recipient,
      payload: input.payload,
      status: "QUEUED",
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      nextAttemptAt: now,
      createdAt: now,
    };

    await this.repo.save(job);
    await this.queue.enqueue(job.id, job.nextAttemptAt);

    return {
      outcome: "ACCEPTED",
      job,
      remainingQuota: limit.remaining,
    };
  }

  async getById(id: string): Promise<NotificationJob | null> {
    return this.repo.findById(id);
  }

  async listDeadLetters(): Promise<NotificationJob[]> {
    return this.repo.listDeadLetters();
  }

  async replayDeadLetter(id: string): Promise<NotificationJob | null> {
    const job = await this.repo.findById(id);
    if (!job || job.status !== "DEAD_LETTER") {
      return null;
    }

    const now = this.nowFn();
    transitionJobStatus(job, "QUEUED");
    job.attempts = 0;
    job.nextAttemptAt = now;
    delete job.lastError;

    await this.repo.update(job);
    await this.queue.enqueue(job.id, now);
    return job;
  }
}