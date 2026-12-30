import type { DeliveryStatus, NotificationJob } from "./contracts.js";

const ALLOWED_TRANSITIONS: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  QUEUED: ["PROCESSING"],
  PROCESSING: ["DELIVERED", "RETRYING", "DEAD_LETTER"],
  RETRYING: ["PROCESSING"],
  DEAD_LETTER: ["QUEUED"],
  DELIVERED: [],
};

export function transitionJobStatus(
  job: NotificationJob,
  nextStatus: DeliveryStatus
): void {
  const allowed = ALLOWED_TRANSITIONS[job.status];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid state transition: ${job.status} -> ${nextStatus}`);
  }
  job.status = nextStatus;
}