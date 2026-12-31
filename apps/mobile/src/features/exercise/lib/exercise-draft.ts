import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import {
  catalogEditsOf,
  chosenSides,
  type Group,
  groupOf,
  hasCatalogEdits,
  isGroupArchived,
  openedAsEdited,
  newExerciseSets,
  openedSets,
  recordedForm,
  savedSets,
  setsOrNew,
  sidesOf,
  type SettingDefaults,
  takesExercises,
} from '@setvik/shared/exercise';
import {
  type CatalogEdits,
  exerciseSchema,
  EMPTY_EXERCISE_SETTINGS,
  type Exercise,
  type ExerciseEdits,
  type ExerciseEditSet,
  type ExerciseFields,
  type ExerciseSet,
  plannedSetOf,
  EXERCISE_NAME_MAX_LENGTH,
  EXERCISE_TYPE,
  type GroupFields,
  NO_GROUP,
  type PlannedSet,
  startOfText,
} from '@setvik/shared/model';
import { type OwnInProgram, programDifferencesOf } from '@setvik/shared/program';

/** What the form edits: the whole of an exercise with its sets, as the command takes it. */
export type ExerciseDraft = PayloadOf<typeof COMMAND_KIND.CreateExercise>;

/**
 * Where a new exercise is put besides the library: all that a form opened from there does otherwise
 * (requirements 4.6). Both gestures say themselves what they did, or why they did not (false).
 */
export type ExercisePlace = {
  /** The screen the form was opened from; it is open again when the exercise is there. */
  readonly path: string;
  /** Creates the exercise in the library and puts it there. */
  readonly create: (exercise: ExerciseDraft) => boolean;
  /** Puts an exercise of the library there. */
  readonly put: (id: string, name: string) => boolean;
};

/** Of an exercise of the library. */
type Done = {
  /** In how many finished workouts it stands; null: that could not be read. */
  readonly workouts: number | null;
};

/** An exercise of the library with its sets, one empty one when it has none. */
type WithSets = ExerciseFields & { readonly sets: readonly PlannedSet[] };

/** Whose exercise the form is of, and so what may be changed in it. */
type Origin =
  /** Null: it is put into the library only. */
  | { readonly kind: 'new'; readonly place: ExercisePlace | null }
  | (Done & { readonly kind: 'own' })
  | (Done & {
      readonly kind: 'catalog';
      readonly slug: string;
      /** What the catalog said when the form was opened. */
      readonly catalog: ExerciseFields;
      readonly edits: CatalogEdits | undefined;
    })
  /** What a workout of a program has of its own (requirements 6.3): only the settings and the sets are changed. */
  | {
      readonly kind: 'program';
      readonly workoutName: string;
      /** As the library had it when the form was opened. */
      readonly library: WithSets;
      /** What differed there by then. */
      readonly own: OwnInProgram<PlannedSet>;
    };
export type OriginOf<K extends Origin['kind']> = Extract<Origin, { readonly kind: K }>;

/** What a form is opened with; it stays as it is until the form is closed. */
export type OpenedForm = {
  readonly origin: Origin;
  readonly draft: ExerciseDraft;
  /** The stored sets in their order; none of a new exercise and of a catalog one whose sets are not edited. */
  readonly stored: readonly PlannedSet[];
  readonly defaults: SettingDefaults;
  /**
   * The screen it was opened from on the way: a save opens that one again, and what takes the exercise out of
   * the library is not offered there (requirements 5.5). Null: the library.
   */
  readonly returnTo: string | null;
};

export type NewId = () => string;
type Fresh = {
  readonly name: string;
  readonly group: GroupFields;
  readonly defaults: SettingDefaults;
  readonly newId: NewId;
  readonly place?: ExercisePlace | null;
};

/** «Новое упражнение без настроек» (requirements 2.3) with a name and a group to begin with. */
export const openNew = ({ name, group, defaults, newId, place = null }: Fresh): OpenedForm => ({
  origin: { kind: 'new', place },
  draft: {
    ...EMPTY_EXERCISE_SETTINGS,
    id: newId(),
    name: startOfText(name, EXERCISE_NAME_MAX_LENGTH),
    type: EXERCISE_TYPE.WeightReps,
    ...group,
    sets: [...newExerciseSets(newId)],
  },
  stored: [],
  defaults,
  returnTo: place?.path ?? null,
});

/** The groups an exercise may be put into. */
export const offeredGroups = (groups: readonly Group[]): readonly Group[] =>
  groups.filter(takesExercises);

/**
 * The draft of a form that can be saved: in one of the groups it offers, or in none. Its group may have
 * gone to the archive while the form was open, be there under a type without groups, or have no row
 * (groupOf).
 */
export const withOfferedGroup = <D extends GroupFields>(draft: D, groups: readonly Group[]): D =>
  groupOf(offeredGroups(groups), draft) === null ? { ...draft, ...NO_GROUP } : draft;

/** Its `setRows` are all the exercise has, and never none: a save deletes the ones the form has not. */
export const openStored = (
  row: Exercise,
  setRows: readonly ExerciseSet[],
  defaults: SettingDefaults,
  workouts: number | null,
  returnTo: string | null = null,
): OpenedForm => {
  const exercise = exerciseSchema.parse(row);
  const stored = setRows.map(plannedSetOf);
  return {
    returnTo,
    origin: { kind: 'own', workouts },
    draft: { ...exercise, sets: [...openedSets(exercise, stored, defaults)] },
    stored,
    defaults,
  };
};

type FromCatalog = Done & {
  readonly slug: string;
  readonly catalog: ExerciseFields;
  /** The user's row of the exercise and the sets they gave it. */
  readonly row: ExerciseEdits | undefined;
  readonly setRows: readonly ExerciseEditSet[];
  readonly returnTo?: string | null;
  readonly defaults: SettingDefaults;
  readonly newId: NewId;
};

/** A catalog exercise as the user has it; without sets of the user's, with those of a new one. */
export const openCatalog = ({
  slug,
  catalog,
  row,
  setRows,
  workouts,
  defaults,
  newId,
  returnTo = null,
}: FromCatalog): OpenedForm => {
  const exercise = openedAsEdited(catalog, row);
  const stored = setRows.map(plannedSetOf);
  const sets = openedSets(exercise, setsOrNew(stored, newId), defaults);
  return {
    returnTo,
    origin: { kind: 'catalog', slug, catalog, edits: row, workouts },
    draft: { ...exercise, id: row?.id ?? newId(), sets: [...sets] },
    stored,
    defaults,
  };
};

/** Where the exercise of a form is put besides the library; one that is there already is only saved. */
export const placeOf = ({ origin }: OpenedForm): ExercisePlace | null =>
  origin.kind === 'new' ? origin.place : null;

/** What the library lists the exercise of a form under: the id of an own one, the slug of a catalog one. */
export const listedId = ({ origin, draft }: OpenedForm): string =>
  origin.kind === 'catalog' ? origin.slug : draft.id;

/** Whether it is a catalog exercise the user edited, so that there is something to reset; by the groups as they are now. */
export const isEditedCatalog = (
  { origin, stored }: OpenedForm,
  groups: readonly Group[],
): boolean =>
  origin.kind === 'catalog' &&
  origin.edits !== undefined &&
  hasCatalogEdits(origin.edits, stored, isGroupArchived(groups, origin.catalog));

/**
 * What a save leaves of the form: only the fields the exercise records, the texts without the spaces
 * around them, the untouched numbers as they were stored.
 */
export const savedDraft = (
  { draft: opened, stored, defaults }: OpenedForm,
  draft: ExerciseDraft,
): ExerciseDraft => {
  const note = draft.note?.trim() ?? '';
  return recordedForm({
    ...draft,
    name: draft.name.trim(),
    note: note === '' ? null : note,
    sets: [...savedSets(opened, stored, defaults, draft)],
  });
};

type SaveKind =
  | typeof COMMAND_KIND.CreateExercise
  | typeof COMMAND_KIND.SaveExercise
  | typeof COMMAND_KIND.SaveCatalogExercise
  | typeof COMMAND_KIND.SaveProgramExercise;
type Save = { [K in SaveKind]: { readonly kind: K; readonly payload: PayloadOf<K> } }[SaveKind];

/**
 * The command that saves `saved` (savedDraft): of a catalog exercise it says only what is edited, of one of a program
 * what differs there.
 */
export const saveOf = ({ origin, defaults }: OpenedForm, saved: ExerciseDraft): Save => {
  if (origin.kind === 'new' || origin.kind === 'own') {
    const kind = origin.kind === 'new' ? COMMAND_KIND.CreateExercise : COMMAND_KIND.SaveExercise;
    return { kind, payload: { ...saved, sides: chosenSides(null, sidesOf(saved)) } };
  }
  if (origin.kind === 'program') {
    const { sets, ...differences } = programDifferencesOf(
      origin.library,
      origin.own,
      saved,
      defaults,
    );
    return {
      kind: COMMAND_KIND.SaveProgramExercise,
      payload: { id: saved.id, ...differences, sets: [...sets] },
    };
  }
  const { sets, ...edits } = catalogEditsOf(origin.catalog, origin.edits, saved);
  return {
    kind: COMMAND_KIND.SaveCatalogExercise,
    payload: { id: saved.id, exerciseSlug: origin.slug, ...edits, sets: [...sets] },
  };
};
