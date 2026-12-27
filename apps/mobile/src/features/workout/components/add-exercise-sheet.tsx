import type { Group } from '@tally/shared/exercise';
import { MESSAGE_KEY, type MessageRef } from '@tally/shared/i18n';
import { APP_ROUTES, WORKOUT_TEST_ID } from '@tally/shared/model';
import { router } from 'expo-router';
import { useCallback, useContext, useMemo, useState } from 'react';

import {
  ICON,
  LinkButton,
  ListSheet,
  OneAtATimeContext,
  SearchField,
  UiText,
} from '@/components/ui';
import {
  CreateNamed,
  EmptyList,
  type FoundExercise,
  isSearch,
  type Library,
  ListSectionEnd,
  ListSectionTitle,
  search,
  useGroupName,
  useLibrary,
} from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';

import { useCardName } from '../hooks/use-card';
import { useEnterWorkout } from '../hooks/use-enter-workout';
import { useFolds } from '../hooks/use-folds';
import type { EntryPlace } from '../lib/entry-place';
import { offeredLists } from '../lib/offered';
import { OfferedGroup } from './offered-group';
import { OfferedRow } from './offered-row';

type Section = {
  readonly group: Group;
  /** How many exercises it has, folded ones too. */
  readonly count: number;
  readonly data: readonly FoundExercise[];
};

/** What the sheet is called; `name` is of the exercise that is replaced, or gets a partner. */
const titleOf = ({ replacedId, partnerId }: EntryPlace, name: string): MessageRef => {
  if (replacedId !== null) return { key: MESSAGE_KEY.WorkoutReplaceTitle, params: { name } };
  if (partnerId !== null) return { key: MESSAGE_KEY.SupersetWithTitle, params: { name } };
  return { key: MESSAGE_KEY.WorkoutAddTitle };
};

const NOTHING: readonly FoundExercise[] = [];
const idOf = ({ id }: FoundExercise): string => id;

type Props = {
  readonly workoutId: string;
  /** Where the chosen one comes: «+ Упражнение», «Заменить упражнение», or «Суперсет с…». */
  readonly entry: EntryPlace;
  readonly onClose: () => void;
};

/**
 * «Добавить упражнение», and the same for «Заменить упражнение» and «Суперсет с…» (requirements 5.5, 5.6): the groups of the library,
 * folded, or what a search finds in them. A tap puts the exercise into the workout and closes the sheet;
 * «Создать «…»» leaves it for the form of a new one.
 */
const Offered = ({ library, workoutId, entry, onClose }: Props & { readonly library: Library }) => {
  const t = useMessages();
  const format = useFormatMessage();
  const nameOf = useGroupName();
  const { add } = useEnterWorkout(workoutId, entry);
  const { replacedId, partnerId } = entry;
  const name = useCardName(replacedId ?? partnerId ?? '');
  // The sheet goes away under the finger: a second fast tap is not for the workout.
  const oneAtATime = useContext(OneAtATimeContext);
  const [query, setQuery] = useState('');
  // The keyboard comes for a field of a window that is on the screen.
  const [isShown, setShown] = useState(false);
  const isSearching = isSearch(query);
  const lists = useMemo(() => offeredLists(library), [library]);
  const folds = useFolds(lists.map(({ group }) => group.key));
  const sections: readonly Section[] = isSearching
    ? search(library, query).map(({ group, found }) => ({
        group,
        count: found.length,
        data: found,
      }))
    : lists.map(({ group, exercises }) => ({
        group,
        count: exercises.length,
        data: folds.isOpen(group.key)
          ? exercises.map(({ id }) => ({ id, synonym: null }))
          : NOTHING,
      }));
  const pick = useCallback(
    (id: string, name: string) => {
      oneAtATime(() => {
        // As with the gestures of «⋯»: what is said of a refused one would stand under the sheet.
        onClose();
        add(id, name);
      });
    },
    [add, onClose, oneAtATime],
  );
  const create = (typed: string) => {
    oneAtATime(() => {
      onClose();
      router.push(
        APP_ROUTES.newWorkoutExercise({
          workoutId,
          name: typed,
          replacedId: replacedId ?? undefined,
          partnerId: partnerId ?? undefined,
        }),
      );
    });
  };
  return (
    <ListSheet<FoundExercise, Section>
      testID={WORKOUT_TEST_ID.AddSheet}
      closeLabel={t(MESSAGE_KEY.Cancel)}
      onClose={onClose}
      onShown={() => {
        setShown(true);
      }}
      hasField
      header={
        <>
          <UiText size="sheetTitle" weight="heading" heading>
            {format(titleOf(entry, name))}
          </UiText>
          <SearchField
            testID={WORKOUT_TEST_ID.AddSearch}
            place="sheet"
            value={query}
            onChangeText={setQuery}
            label={t(MESSAGE_KEY.LibrarySearch)}
            clearLabel={t(MESSAGE_KEY.LibrarySearchClear)}
            autoFocus={isShown}
          />
          {isSearching ? null : (
            <LinkButton
              testID={WORKOUT_TEST_ID.FoldAll}
              label={t(folds.isAllOpen ? MESSAGE_KEY.FoldAll : MESSAGE_KEY.UnfoldAll)}
              icon={folds.isAllOpen ? ICON.Fold : ICON.Unfold}
              onPress={folds.toggleAll}
            />
          )}
        </>
      }
      empty={
        <EmptyList
          testID={WORKOUT_TEST_ID.NothingFound}
          text={t(MESSAGE_KEY.LibraryNothingFound)}
        />
      }
      footer={
        isSearching ? (
          <CreateNamed testID={WORKOUT_TEST_ID.Create} query={query} onCreate={create} />
        ) : undefined
      }
      sections={sections}
      keyExtractor={idOf}
      renderItem={({ item, index, section }) => (
        <OfferedRow
          id={item.id}
          synonym={item.synonym}
          isLast={index === section.data.length - 1}
          onPick={pick}
        />
      )}
      renderSectionHeader={({ section: { group, count } }) =>
        isSearching ? (
          <ListSectionTitle>{nameOf(group)}</ListSectionTitle>
        ) : (
          <OfferedGroup
            group={group}
            count={count}
            isOpen={folds.isOpen(group.key)}
            onToggle={folds.toggle}
          />
        )
      }
      renderSectionFooter={() => (isSearching ? <ListSectionEnd /> : null)}
    />
  );
};

/** Nothing until the catalog is read: there is nothing to add yet. */
export const AddExerciseSheet = (props: Props) => {
  const library = useLibrary();
  return library === null ? null : <Offered {...props} library={library} />;
};
