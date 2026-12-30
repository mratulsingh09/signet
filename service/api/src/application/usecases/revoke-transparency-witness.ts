import type { RegistryService } from '../../../../registry/application/ports/registry-service.js';
import type { RegistryTransparencyLogDetails } from '../../../../registry/application/ports/registry-service.js';

export class RevokeTransparencyWitnessUseCase {
  constructor(private readonly registry: RegistryService) {}

  async execute(input: {
    log_id: string;
    witness_id: string;
    author: string;
    reason?: string;
  }): Promise<RegistryTransparencyLogDetails> {
    return await this.registry.revokeTransparencyWitness(input);
  }
}
