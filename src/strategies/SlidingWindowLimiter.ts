import type { RateLimiter, RateLimitResult } from "../domain/contracts.js";

export class SlidingWindowLimiter implements RateLimiter {
  private readonly logs = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  async consume(userId: string): Promise<RateLimitResult> {
    const now = this.nowFn();
    const cutoff = now - this.windowMs;
    const timestamps = (this.logs.get(userId) ?? []).filter((t) => t > cutoff);

    if (timestamps.length < this.maxRequests) {
      timestamps.push(now);
      this.logs.set(userId, timestamps);
      return {
        allowed: true,
        remaining: this.maxRequests - timestamps.length,
        retryAfterMs: 0,
      };
    }

    const oldest = timestamps[0] ?? now;
    const retryAfterMs = Math.max(1, oldest + this.windowMs - now);
    this.logs.set(userId, timestamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs,
    };
  }
}