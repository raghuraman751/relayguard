import type {
  NotificationJob,
  NotificationRepository,
} from "../domain/contracts.js";

export class InMemoryRepository implements NotificationRepository {
  private readonly jobs = new Map<string, NotificationJob>();
  private readonly idempotencyIndex = new Map<string, string>();

  async save(job: NotificationJob): Promise<void> {
    this.jobs.set(job.id, { ...job });
    this.idempotencyIndex.set(job.idempotencyKey, job.id);
  }

  async findById(id: string): Promise<NotificationJob | null> {
    const job = this.jobs.get(id);
    return job ? { ...job } : null;
  }

  async findByIdempotencyKey(key: string): Promise<NotificationJob | null> {
    const jobId = this.idempotencyIndex.get(key);
    if (!jobId) {
      return null;
    }
    return this.findById(jobId);
  }

  async update(job: NotificationJob): Promise<void> {
    if (!this.jobs.has(job.id)) {
      throw new Error(`Job not found: ${job.id}`);
    }
    this.jobs.set(job.id, { ...job });
  }

  async listDeadLetters(): Promise<NotificationJob[]> {
    const result: NotificationJob[] = [];
    for (const job of this.jobs.values()) {
      if (job.status === "DEAD_LETTER") {
        result.push({ ...job });
      }
    }
    return result;
  }
}