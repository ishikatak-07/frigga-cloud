const { z } = require('zod');

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(1000),
});

const aiChatBodySchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(500),
  history: z.array(historyItemSchema).max(10).optional().default([]),
  timezone: z.string().trim().max(80).optional(),
  tzOffsetMinutes: z.number().int().min(-840).max(840).optional(),
  localNow: z.string().trim().max(40).optional(),
});

module.exports = {
  aiChatBodySchema,
};
