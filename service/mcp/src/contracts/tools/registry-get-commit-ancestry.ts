import { z } from 'zod';

import {
  TimeAwareCommitAncestrySchema,
  TimeAwareIdSchema,
  TimeAwareTemporalQueryShape,
} from './time-aware-schemas.js';

export const RegistryGetCommitAncestryInputSchema = z.object({
  commit_id: TimeAwareIdSchema,
  max_depth: z.number().int().min(1).max(25).optional(),
  max_nodes: z.number().int().min(1).max(500).optional(),
  ...TimeAwareTemporalQueryShape,
});

export const RegistryGetCommitAncestryOutputSchema = TimeAwareCommitAncestrySchema;

export type RegistryGetCommitAncestryInput = z.infer<typeof RegistryGetCommitAncestryInputSchema>;
export type RegistryGetCommitAncestryOutput = z.infer<typeof RegistryGetCommitAncestryOutputSchema>;
