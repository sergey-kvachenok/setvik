import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutSet } from '@tally/shared/model';
import { isDone } from '@tally/shared/workout';
import type { ReactNode } from 'react';

import { PART_TEST_ID, TapArea, touchGrowth } from '@/components/ui';
import { type SetFieldLook, useSetTitle } from '@/features/exercise';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { setText } from '../lib/set-text';
import { SetPages } from './set-pages';
import { SetsLine } from './sets-line';

type Props = {
  readonly sets: readonly WorkoutSet[];
  /** The place of the open set. */
  readonly at: number;
  readonly looks: readonly SetFieldLook[];
  readonly onSpread: () => void;
  /** The open set. */
  readonly children: ReactNode;
};

/**
 * The open set as the top page of a stack: the edges of the others around it, and all of them in one line.
 * A tap on the edges or on the line spreads them out.
 */
export const StackedSets = ({ sets, at, looks, onSpread, children }: Props) => {
  const t = useMessages();
  const locale = useLocale();
  const titleOf = useSetTitle();
  const { layout, touch } = useTheme().theme;
  const { iconButton, dragHandle, setList, workout } = layout;
  const { pages, line, open } = workout;
  const all = t(MESSAGE_KEY.SetsAll);
  const said = sets
    .map((set, index) => `${titleOf(index, isDone(set))}: ${setText(looks, set, locale)}`)
    .join('; ');
  const { outside, vertical } = setList.open;
  // They come right out of the open set: its margin goes to the far side of them. Each says its place
  // over or under what is beside it, so that the order of its own pages stays inside it.
  const sides = { marginHorizontal: -outside };
  // ⠿ and «⋯» in the title over the edges: drawn, they end at the foot of the title or, in the middle of a
  // title of more lines, over it; their touch zones go further down, that of the lower one the most.
  const drawn = Math.min(iconButton.alone, dragHandle.height);
  const titleZone = touchGrowth({ drawn, zone: touch.minDp });
  const seenOf = (count: number): number => Math.min(count, pages.most) * pages.seen;
  return (
    <>
      {at === 0 ? null : (
        <TapArea
          testID={PART_TEST_ID.toggle(WORKOUT_TEST_ID.PagesBefore)}
          accessibilityLabel={all}
          accessibilityState={{ expanded: false }}
          onPress={onSpread}
          drawnHeight={seenOf(at)}
          // Under them the open set begins, over them the touch zones of ⠿ and «⋯» end. That leaves less than
          // the least zone; the line under the open set spreads the sets too.
          room={{ top: vertical + open.title.bottom - titleZone.bottom, bottom: 0 }}
          style={[sides, { marginTop: vertical, marginBottom: -vertical, zIndex: 0 }]}
        >
          <SetPages
            testID={WORKOUT_TEST_ID.PagesBefore}
            side="before"
            sets={sets.slice(0, at).reverse()}
          />
        </TapArea>
      )}
      {children}
      {sets.length === 1 ? null : (
        <TapArea
          testID={PART_TEST_ID.toggle(WORKOUT_TEST_ID.Line)}
          accessibilityLabel={`${all}: ${said}`}
          accessibilityState={{ expanded: false }}
          onPress={onSpread}
          drawnHeight={seenOf(sets.length - 1 - at) + line.minHeight}
          // Over it the open set takes the tap; under it is the empty end of the card.
          room={{ top: 0, bottom: line.bottom + open.bottom }}
          style={[sides, { marginTop: -vertical, marginBottom: line.bottom, zIndex: -1 }]}
        >
          {at === sets.length - 1 ? null : (
            <SetPages testID={WORKOUT_TEST_ID.PagesAfter} side="after" sets={sets.slice(at + 1)} />
          )}
          <SetsLine sets={sets} looks={looks} />
        </TapArea>
      )}
    </>
  );
};
