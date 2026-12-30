import type { RetryPolicy } from "../domain/contracts.js";

export class ExponentialBackoff implements RetryPolicy {
  constructor(
    private readonly baseDelayMs: number = 1000,
    private readonly jitterRatio: number = 0.25
  ) {}

  shouldRetry(
    attemptNumber: number,
    maxAttempts: number,
    retryable: boolean
  ): boolean {
    return retryable && attemptNumber < maxAttempts;
  }

  getNextDelayMs(attemptNumber: number): number {
    const exponential = this.baseDelayMs * Math.pow(2, attemptNumber - 1);
    const jitter = Math.random() * (exponential * this.jitterRatio);
    return Math.floor(exponential + jitter);
  }
}