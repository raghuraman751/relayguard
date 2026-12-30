import type { ChannelType, NotificationChannel } from "../domain/contracts.js";

export class ChannelFactory {
  private readonly registry = new Map<ChannelType, NotificationChannel>();

  constructor(channels: NotificationChannel[]) {
    for (const channel of channels) {
      this.registry.set(channel.type, channel);
    }
  }

  get(type: ChannelType): NotificationChannel {
    const channel = this.registry.get(type);
    if (!channel) {
      throw new Error(`Unsupported notification channel: ${type}`);
    }
    return channel;
  }
}