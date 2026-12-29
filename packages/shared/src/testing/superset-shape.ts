import { blocksOf } from '../workout/superset';

// The exercises of a list as a text: in «[AB]C» A and B are a superset and C stands alone. A letter is an exercise.

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The number of a letter, which tests build the ids of its rows from. */
export const letterAt = (letter: string): number => LETTERS.indexOf(letter);

type ShapeRow = {
  readonly letter: string;
  readonly position: number;
  readonly isWithPrevious: boolean;
};

export const rowsOfShape = (shape: string): readonly ShapeRow[] =>
  Array.from(shape)
    .filter((letter) => letterAt(letter) >= 0)
    .map((letter, position) => {
      const before = shape.slice(0, shape.indexOf(letter));
      const isInside = before.lastIndexOf('[') > before.lastIndexOf(']');
      return { letter, position, isWithPrevious: isInside && !before.endsWith('[') };
    });

type Row = { readonly id: string; readonly isWithPrevious: boolean };

/** The text of `rows`, given in their order; `idOf` is the id of the row of a letter, «?» one it does not know. */
export const shapeOfRows = (rows: readonly Row[], idOf: (letter: string) => string): string =>
  blocksOf(rows)
    .map((block) =>
      block.map(({ id }) => Array.from(LETTERS).find((one) => idOf(one) === id) ?? '?').join(''),
    )
    .map((letters) => (letters.length > 1 ? `[${letters}]` : letters))
    .join('');
