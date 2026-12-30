import { describe, expect, it } from "vitest";
import { ChannelFactory } from "../src/channels/ChannelFactory.js";
import { MockChannel } from "../src/channels/MockChannel.js";
import { DeliveryWorker } from "../src/core/DeliveryWorker.js";
import { NotificationService } from "../src/core/NotificationService.js";
import { InMemoryQueue } from "../src/infra/InMemoryQueue.js";
import { InMemoryRepository } from "../src/infra/InMemoryRepository.js";
import { ExponentialBackoff } from "../src/strategies/ExponentialBackoff.js";
import { SlidingWindowLimiter } from "../src/strategies/SlidingWindowLimiter.js";
import { TokenBucketLimiter } from "../src/strategies/TokenBucketLimiter.js";

describe("Rate Limiter Strategies", () => {
  it("TokenBucketLimiter enforces capacity and refills over time", async () => {
    let now = 1000;
    const limiter = new TokenBucketLimiter(2, 10_000, () => now);

    expect((await limiter.consume("u1")).allowed).toBe(true);
    expect((await limiter.consume("u1")).allowed).toBe(true);

    const blocked = await limiter.consume("u1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);

    now += 5000;
    expect((await limiter.consume("u1")).allowed).toBe(true);
  });

  it("SlidingWindowLimiter blocks bursts and recovers after window expires", async () => {
    let now = 1000;
    const limiter = new SlidingWindowLimiter(2, 10_000, () => now);

    expect((await limiter.consume("u1")).allowed).toBe(true);
    expect((await limiter.consume("u1")).allowed).toBe(true);
    expect((await limiter.consume("u1")).allowed).toBe(false);

    now += 10_001;
    expect((await limiter.consume("u1")).allowed).toBe(true);
  });
});

describe("RelayGuard Core Pipeline", () => {
  function setup(clock: { now: number }) {
    const repo = new InMemoryRepository();
    const queue = new InMemoryQueue();
    const limiter = new TokenBucketLimiter(5, 60_000, () => clock.now);
    const retryPolicy = new ExponentialBackoff(1000, 0);
    const mockChannel = new MockChannel();
    const factory = new ChannelFactory([mockChannel]);

    const service = new NotificationService(repo, queue, limiter, () => clock.now);
    const worker = new DeliveryWorker(repo, queue, factory, retryPolicy, () => clock.now);

    return { service, worker, mockChannel };
  }

  it("prevents duplicate jobs for the same Idempotency-Key", async () => {
    const clock = { now: 1000 };
    const { service } = setup(clock);

    const first = await service.submit(
      { userId: "u1", channel: "MOCK", recipient: "x", payload: { a: 1 } },
      "idem-1"
    );
    const second = await service.submit(
      { userId: "u1", channel: "MOCK", recipient: "x", payload: { a: 1 } },
      "idem-1"
    );

    expect(first.outcome).toBe("ACCEPTED");
    expect(second.outcome).toBe("DUPLICATE");
    if (first.outcome === "ACCEPTED" && second.outcome === "DUPLICATE") {
      expect(second.job.id).toBe(first.job.id);
    }
  });

  it("retries transient 503 failures, moves to DLQ, and delivers on replay", async () => {
    const clock = { now: 1000 };
    const { service, worker, mockChannel } = setup(clock);
    mockChannel.setMode("TRANSIENT_500");

    const submitted = await service.submit(
      { userId: "u1", channel: "MOCK", recipient: "x", payload: {}, maxAttempts: 3 },
      "idem-retry"
    );
    if (submitted.outcome !== "ACCEPTED") throw new Error("Expected ACCEPTED");

    await worker.processNext();
    let job = await service.getById(submitted.job.id);
    expect(job?.status).toBe("RETRYING");
    expect(job?.attempts).toBe(1);

    clock.now += 1000;
    await worker.processNext();
    job = await service.getById(submitted.job.id);
    expect(job?.status).toBe("RETRYING");
    expect(job?.attempts).toBe(2);

    clock.now += 2000;
    await worker.processNext();
    job = await service.getById(submitted.job.id);
    expect(job?.status).toBe("DEAD_LETTER");
    expect((await service.listDeadLetters()).length).toBe(1);

    mockChannel.setMode("SUCCESS");
    await service.replayDeadLetter(submitted.job.id);
    await worker.processNext();

    job = await service.getById(submitted.job.id);
    expect(job?.status).toBe("DELIVERED");
    expect(job?.attempts).toBe(1);
    expect((await service.listDeadLetters()).length).toBe(0);
  });

  it("sends permanent 400 errors straight to DLQ without wasting retries", async () => {
    const clock = { now: 1000 };
    const { service, worker, mockChannel } = setup(clock);
    mockChannel.setMode("PERMANENT_400");

    const submitted = await service.submit(
      { userId: "u1", channel: "MOCK", recipient: "x", payload: {}, maxAttempts: 3 },
      "idem-400"
    );
    if (submitted.outcome !== "ACCEPTED") throw new Error("Expected ACCEPTED");

    await worker.processNext();
    const job = await service.getById(submitted.job.id);
    expect(job?.status).toBe("DEAD_LETTER");
    expect(job?.attempts).toBe(1);
  });
});