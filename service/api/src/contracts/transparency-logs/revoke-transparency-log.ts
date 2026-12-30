import { z } from 'zod';

import { TransparencyLogDetailsSchema } from './common.js';

export const RevokeTransparencyLogInputSchema = z.object({
  author: z.string().min(1).max(200),
  reason: z.string().min(1).max(2_000).optional(),
});

export const RevokeTransparencyLogOutputSchema = TransparencyLogDetailsSchema;

export type RevokeTransparencyLogInput = z.infer<typeof RevokeTransparencyLogInputSchema>;
export type RevokeTransparencyLogOutput = z.infer<typeof RevokeTransparencyLogOutputSchema>;
