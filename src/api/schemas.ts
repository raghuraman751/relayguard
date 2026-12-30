import { z } from "zod";

export const createNotificationSchema = z.object({
  userId: z.string().min(1),
  channel: z.enum(["WEBHOOK", "MOCK"]),
  recipient: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  maxAttempts: z.number().int().min(1).max(5).optional(),
});

export const mockModeSchema = z.object({
  mode: z.enum(["SUCCESS", "TRANSIENT_500", "PERMANENT_400"]),
});