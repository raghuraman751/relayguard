import type { RateLimiter, RateLimitResult } from "../domain/contracts.js";

interface BucketState {
  tokens: number;
  lastRefillMs: number;
}

export class TokenBucketLimiter implements RateLimiter {
  private readonly buckets = new Map<string, BucketState>();

  constructor(
    private readonly capacity: number,
    private readonly windowMs: number,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  async consume(userId: string): Promise<RateLimitResult> {
    const now = this.nowFn();
    const bucket = this.buckets.get(userId) ?? {
      tokens: this.capacity,
      lastRefillMs: now,
    };

    const elapsedMs = Math.max(0, now - bucket.lastRefillMs);
    const tokensToAdd = (elapsedMs / this.windowMs) * this.capacity;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + tokensToAdd);
    bucket.lastRefillMs = now;

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      this.buckets.set(userId, bucket);
      return {
        allowed: true,
        remaining: Math.floor(bucket.tokens),
        retryAfterMs: 0,
      };
    }

    const missingTokens = 1 - bucket.tokens;
    const msPerToken = this.windowMs / this.capacity;
    const retryAfterMs = Math.ceil(missingTokens * msPerToken);

    this.buckets.set(userId, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs,
    };
  }
}