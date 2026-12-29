import type { ExerciseFields } from '../model/exercise';
import { keysOf } from './exercise-parts';

// An exercise is said in layers: what the catalog says, the user's edits of it, and what a program has in its own way
// (requirements 2.3, 3.2). How one lies over another is said only here.

/** Fields that are one difference together: all of them are the layer's, or none. */
export type OwnPart<L> = {
  /** Whether the layer says them, if only that there is nothing. */
  readonly isOwn: (layer: L) => boolean;
  readonly fields: readonly (keyof ExerciseFields)[];
};

type Layer = { readonly [F in keyof ExerciseFields]?: ExerciseFields[F] | null };

/** `base` under a layer: a field that is in no part is the layer's once it holds something. */
export const laidOver = <L extends Layer>(
  base: ExerciseFields,
  layer: L,
  parts: readonly OwnPart<L>[],
): ExerciseFields => {
  const valueOf = (field: keyof ExerciseFields) => {
    const own = layer[field];
    const part = parts.find(({ fields }) => fields.includes(field));
    if (part === undefined) return own ?? base[field];
    return part.isOwn(layer) ? own : base[field];
  };
  return Object.fromEntries(keysOf(base).map((field) => [field, valueOf(field)])) as ExerciseFields;
};
