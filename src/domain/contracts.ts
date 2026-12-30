export type ChannelType = "WEBHOOK" | "EMAIL" | "MOCK";

export type DeliveryStatus =
  | "QUEUED"
  | "PROCESSING"
  | "DELIVERED"
  | "RETRYING"
  | "DEAD_LETTER";

export interface NotificationJob {
  id: string;
  idempotencyKey: string;
  userId: string;
  channel: ChannelType;
  recipient: string;
  payload: Record<string, unknown>;
  status: DeliveryStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: number;
  lastError?: string;
  createdAt: number;
}

export interface DeliveryResult {
  success: boolean;
  providerResponseCode?: number;
  errorMessage?: string;
  retryable: boolean;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface NotificationChannel {
  readonly type: ChannelType;
  send(job: NotificationJob): Promise<DeliveryResult>;
}

export interface RateLimiter {
  consume(userId: string): Promise<RateLimitResult>;
}

export interface RetryPolicy {
  getNextDelayMs(attemptNumber: number): number;
  shouldRetry(attemptNumber: number, maxAttempts: number, retryable: boolean): boolean;
}

export interface NotificationRepository {
  save(job: NotificationJob): Promise<void>;
  findById(id: string): Promise<NotificationJob | null>;
  findByIdempotencyKey(key: string): Promise<NotificationJob | null>;
  update(job: NotificationJob): Promise<void>;
  listDeadLetters(): Promise<NotificationJob[]>;
}

export interface JobQueue {
  enqueue(jobId: string, runAtTimestamp?: number): Promise<void>;
  dequeueReady(nowTimestamp: number): Promise<string | null>;
}