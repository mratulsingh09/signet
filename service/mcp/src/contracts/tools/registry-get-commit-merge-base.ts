import { z } from 'zod';

import {
  TimeAwareCommitMergeBaseSchema,
  TimeAwareIdSchema,
  TimeAwareTemporalQueryShape,
} from './time-aware-schemas.js';

export const RegistryGetCommitMergeBaseInputSchema = z.object({
  commit_id: TimeAwareIdSchema,
  other_commit_id: TimeAwareIdSchema,
  max_depth: z.number().int().min(1).max(25).optional(),
  max_nodes: z.number().int().min(1).max(500).optional(),
  ...TimeAwareTemporalQueryShape,
});

export const RegistryGetCommitMergeBaseOutputSchema = TimeAwareCommitMergeBaseSchema;

export type RegistryGetCommitMergeBaseInput = z.infer<
  typeof RegistryGetCommitMergeBaseInputSchema
>;
export type RegistryGetCommitMergeBaseOutput = z.infer<
  typeof RegistryGetCommitMergeBaseOutputSchema
>;
