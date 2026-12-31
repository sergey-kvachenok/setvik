import {
  addSet,
  editSet,
  type Group,
  placeAfterRemoved,
  removeSet,
  switchDistanceUnit,
  switchType,
  switchWeightUnit,
  withToggledCardioField,
  type InArchive,
} from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  type CardioField,
  type DistanceUnit,
  type ExerciseType,
  type SetValues,
  type WeightUnit,
} from '@setvik/shared/model';
import { useCallback, useRef, useState } from 'react';

import { groupsOf, useGroups } from '@/features/library';
import { newUuid } from '@/lib/store/new-uuid';
import { showRefused } from '@/lib/store/show-message';
import { readAppState } from '@/lib/store/use-app-store';

import { type ExerciseDraft, type OpenedForm, withOfferedGroup } from '../lib/exercise-draft';
import { asInLibrary } from '../lib/program-draft';
import { useFormEnd } from './use-form-end';
import { useTakeLibrary } from './use-take-library';

type FormState = {
  /** What it was opened with, or with nothing of the program's own since «Взять настройки из библиотеки». */
  readonly opened: OpenedForm;
  readonly draft: ExerciseDraft;
  /** Which set is open. */
  readonly openSet: number;
  /** The user decided how many sets there are: another type keeps them (requirements 4.6). */
  readonly keepsSetCount: boolean;
  /** The rest was emptied here: it is shown so, and stored as none of its own. */
  readonly isRestEmpty: boolean;
};
type Change = (state: FormState) => FormState;

const withDraft =
  (make: (draft: ExerciseDraft) => ExerciseDraft): Change =>
  (state) => ({ ...state, draft: make(state.draft) });

/** The form of one exercise: what it holds and its changes; how it ends is `useFormEnd`. */
export const useExerciseForm = (given: OpenedForm, inArchive: InArchive | null) => {
  // What it was opened with: a change behind it changes nothing here.
  const [state, setState] = useState<FormState>(() => ({
    opened: given,
    draft: given.draft,
    openSet: 0,
    keepsSetCount: given.stored.length > 0,
    isRestEmpty: false,
  }));
  const { opened } = state;
  // A save reads what the field it has just taken has changed, before the next render.
  const latest = useRef(state);
  const change = useCallback((make: Change) => {
    latest.current = make(latest.current);
    setState(latest.current);
  }, []);
  const edit = useCallback(
    (make: (draft: ExerciseDraft) => ExerciseDraft) => {
      change(withDraft(make));
    },
    [change],
  );

  const chooseType = (type: ExerciseType) => {
    change((now) =>
      now.draft.type === type
        ? now
        : {
            ...now,
            openSet: 0,
            draft: switchType(now.draft, type, now.keepsSetCount),
          },
    );
  };
  const chooseWeightUnit = (unit: WeightUnit) => {
    edit((draft) => switchWeightUnit(draft, unit, opened.defaults));
  };
  const chooseDistanceUnit = (unit: DistanceUnit) => {
    edit((draft) => switchDistanceUnit(draft, unit, opened.defaults));
  };
  /** What a set records; its numbers stay in the form, so a field taken back finds them. */
  const toggleField = (field: CardioField) => {
    const toggled = withToggledCardioField(latest.current.draft, field);
    if (toggled === null) showRefused({ key: MESSAGE_KEY.ToastLastField });
    else edit(() => toggled);
  };
  const changeRest = (restSec: number | null) => {
    change((now) => ({
      ...now,
      isRestEmpty: restSec === null,
      draft: { ...now.draft, restSec },
    }));
  };

  const openSet = useCallback(
    (index: number) => {
      change((now) => ({ ...now, openSet: index }));
    },
    [change],
  );
  const changeSet = useCallback(
    (index: number, values: Partial<SetValues>) => {
      edit((draft) => ({ ...draft, sets: [...editSet(draft.sets, index, values)] }));
    },
    [edit],
  );
  const addOneSet = useCallback(() => {
    change(({ draft, ...now }) => {
      const sets = [...addSet(draft.sets, newUuid())];
      return { ...now, keepsSetCount: true, openSet: sets.length - 1, draft: { ...draft, sets } };
    });
  }, [change]);
  const removeOneSet = useCallback(
    (index: number) => {
      change(({ draft, ...now }) => {
        const sets = [...removeSet(draft.sets, index)];
        return {
          ...now,
          keepsSetCount: true,
          openSet: placeAfterRemoved(index, sets),
          draft: { ...draft, sets },
        };
      });
    },
    [change],
  );

  const takeLibrary = useTakeLibrary(() => {
    const was = latest.current;
    const inLibrary = asInLibrary(was.opened, was.draft);
    if (inLibrary === null) return null;
    change((now) => ({
      ...now,
      opened: inLibrary,
      draft: inLibrary.draft,
      openSet: 0,
      isRestEmpty: false,
    }));
    return () => {
      change(() => was);
    };
  });

  // A form that is only looked at shows the group the exercise is in; it saves nothing.
  const inGroupOf = (draft: ExerciseDraft, groups: readonly Group[]): ExerciseDraft =>
    inArchive === null ? withOfferedGroup(draft, groups) : draft;
  const draft = inGroupOf(state.draft, useGroups());
  const end = useFormEnd(opened, inArchive, () => ({
    opened: latest.current.opened,
    draft: inGroupOf(latest.current.draft, readAppState(groupsOf)),
  }));

  return {
    state: { ...state, draft },
    defaults: opened.defaults,
    isNew: opened.origin.kind === 'new',
    /** The workout of a program it is the form of; null: it is of the library. */
    workoutName: opened.origin.kind === 'program' ? opened.origin.workoutName : null,
    edit,
    chooseType,
    chooseWeightUnit,
    chooseDistanceUnit,
    toggleField,
    changeRest,
    /** Null: a save would leave nothing of its own there, or it is the form of the library. */
    takeLibrary: asInLibrary(opened, draft) === null ? null : takeLibrary,
    sets: { openSet, changeSet, addSet: addOneSet, removeSet: removeOneSet },
    ...end,
  };
};
export type ExerciseFormModel = ReturnType<typeof useExerciseForm>;
