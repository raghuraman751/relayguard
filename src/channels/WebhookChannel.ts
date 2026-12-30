import type {
  DeliveryResult,
  NotificationChannel,
  NotificationJob,
} from "../domain/contracts.js";

export class WebhookChannel implements NotificationChannel {
  public readonly type = "WEBHOOK" as const;

  constructor(private readonly timeoutMs: number = 3000) {}

  async send(job: NotificationJob): Promise<DeliveryResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(job.recipient, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-RelayGuard-Job-Id": job.id,
        },
        body: JSON.stringify(job.payload),
        signal: controller.signal,
      });

      if (response.ok) {
        return {
          success: true,
          providerResponseCode: response.status,
          retryable: false,
        };
      }

      const retryable = response.status === 429 || response.status >= 500;
      return {
        success: false,
        providerResponseCode: response.status,
        errorMessage: `Webhook returned HTTP ${response.status}`,
        retryable,
      };
    } catch (err) {
      return {
        success: false,
        errorMessage: err instanceof Error ? err.message : "Network error",
        retryable: true,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}