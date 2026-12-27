import type { Command } from '../command';
import type { ImplementedKind } from '../payloads';
import { APPLIERS } from './appliers';
import type { Applier, ApplyResult } from './apply-result';
import { withLastAction } from './last-action';
import type { ReadModel } from './read-model';

/**
 * The one entry point for a parsed command (parseCommand), made at `at`: the kind's pure applier runs, and what
 * it changes of the running workout is the last action of that (withLastAction). Never mutates the model.
 */
export const applyCommand = (model: ReadModel, command: Command, at: string): ApplyResult => {
  // The registry pairs each kind with its applier; TypeScript cannot follow the pair through a key.
  const apply = APPLIERS[command.kind] as Applier<ImplementedKind>;
  return withLastAction(model, command.kind, (of) => apply(of, command, at), at);
};
