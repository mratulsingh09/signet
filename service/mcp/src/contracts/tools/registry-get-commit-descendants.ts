import { z } from 'zod';

import {
  TimeAwareCommitDescendantsSchema,
  TimeAwareIdSchema,
  TimeAwareTemporalQueryShape,
} from './time-aware-schemas.js';

export const RegistryGetCommitDescendantsInputSchema = z.object({
  commit_id: TimeAwareIdSchema,
  max_depth: z.number().int().min(1).max(25).optional(),
  max_nodes: z.number().int().min(1).max(500).optional(),
  ...TimeAwareTemporalQueryShape,
});

export const RegistryGetCommitDescendantsOutputSchema = TimeAwareCommitDescendantsSchema;

export type RegistryGetCommitDescendantsInput = z.infer<
  typeof RegistryGetCommitDescendantsInputSchema
>;
export type RegistryGetCommitDescendantsOutput = z.infer<
  typeof RegistryGetCommitDescendantsOutputSchema
>;
