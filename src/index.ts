import { createServer } from "./api/server.js";
import { ChannelFactory } from "./channels/ChannelFactory.js";
import { MockChannel } from "./channels/MockChannel.js";
import { WebhookChannel } from "./channels/WebhookChannel.js";
import { DeliveryWorker } from "./core/DeliveryWorker.js";
import { NotificationService } from "./core/NotificationService.js";
import { InMemoryQueue } from "./infra/InMemoryQueue.js";
import { InMemoryRepository } from "./infra/InMemoryRepository.js";
import { ExponentialBackoff } from "./strategies/ExponentialBackoff.js";
import { TokenBucketLimiter } from "./strategies/TokenBucketLimiter.js";

const PORT = Number(process.env.PORT ?? 3000);

const repo = new InMemoryRepository();
const queue = new InMemoryQueue();
const rateLimiter = new TokenBucketLimiter(5, 60_000);
const retryPolicy = new ExponentialBackoff(1000, 0.25);

const mockChannel = new MockChannel();
const webhookChannel = new WebhookChannel(3000);
const channelFactory = new ChannelFactory([mockChannel, webhookChannel]);

const service = new NotificationService(repo, queue, rateLimiter);
const worker = new DeliveryWorker(repo, queue, channelFactory, retryPolicy);

const app = createServer(service, mockChannel);
worker.start(300);

const server = app.listen(PORT, () => {
  console.log(`RelayGuard running on http://localhost:${PORT}`);
});

function shutdown(): void {
  worker.stop();
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);