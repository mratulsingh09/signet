import { z } from 'zod';

import {
  IsoDateTimeSchema,
  TimeAwareIdSchema,
  TimeAwarePointerTimelineSchema,
  TimeAwareTemporalQueryShape,
} from './time-aware-schemas.js';

export const RegistryGetPointerTimelineInputSchema = z.object({
  pointer_kind: z.enum(['ref', 'workspace']).optional(),
  pointer_name: TimeAwareIdSchema.optional(),
  author: z.string().min(1).max(200).optional(),
  since: IsoDateTimeSchema.optional(),
  until: IsoDateTimeSchema.optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().min(0).optional(),
  ...TimeAwareTemporalQueryShape,
});

export const RegistryGetPointerTimelineOutputSchema = TimeAwarePointerTimelineSchema;

export type RegistryGetPointerTimelineInput = z.infer<typeof RegistryGetPointerTimelineInputSchema>;
export type RegistryGetPointerTimelineOutput = z.infer<typeof RegistryGetPointerTimelineOutputSchema>;
