import type {
  DeliveryResult,
  NotificationChannel,
  NotificationJob,
} from "../domain/contracts.js";

export type MockMode = "SUCCESS" | "TRANSIENT_500" | "PERMANENT_400";

export class MockChannel implements NotificationChannel {
  public readonly type = "MOCK" as const;
  private mode: MockMode = "SUCCESS";

  setMode(mode: MockMode): void {
    this.mode = mode;
  }

  getMode(): MockMode {
    return this.mode;
  }

  async send(_job: NotificationJob): Promise<DeliveryResult> {
    if (this.mode === "SUCCESS") {
      return { success: true, providerResponseCode: 200, retryable: false };
    }

    if (this.mode === "TRANSIENT_500") {
      return {
        success: false,
        providerResponseCode: 503,
        errorMessage: "Simulated downstream 503 outage",
        retryable: true,
      };
    }

    return {
      success: false,
      providerResponseCode: 400,
      errorMessage: "Simulated 400 malformed payload",
      retryable: false,
    };
  }
}