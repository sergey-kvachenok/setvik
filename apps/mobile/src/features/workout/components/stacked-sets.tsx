import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutSet } from '@setvik/shared/model';
import type { ReactNode } from 'react';

import { PART_TEST_ID, TapArea, touchGrowth } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { SetPages } from './set-pages';
import { StackFoot } from './stack-foot';

type Props = {
  readonly sets: readonly WorkoutSet[];
  /** The place of the open set. */
  readonly at: number;
  readonly onSpread: () => void;
  /** What adds a set: here only under one that has no others to stack; with more it is in the list they spread to. */
  readonly adding: ReactNode;
  /** The estimated maximum, or nothing: in the foot of the stack, and with one set under what adds the next. */
  readonly maximum: ReactNode;
  /** The empty end of what they are in, under them. */
  readonly roomUnder: number;
  /** The open set. */
  readonly children: ReactNode;
};

/**
 * The open set as the top page of a stack: the edges of the others around it, and its foot. A tap on the edges or on the
 * arrow of the foot spreads them out.
 */
export const StackedSets = ({
  sets,
  at,
  onSpread,
  adding,
  maximum,
  roomUnder,
  children,
}: Props) => {
  const t = useMessages();
  const { layout, touch } = useTheme().theme;
  const { iconButton, dragHandle, setList, workout } = layout;
  const { pages, foot, open, dots } = workout;
  const all = t(MESSAGE_KEY.SetsAll);
  const { outside, vertical } = setList.open;
  // They come right out of the open set: its margin goes to the far side of them. Each says its place
  // over or under what is beside it, so that the order of its own pages stays inside it.
  const sides = { marginHorizontal: -outside };
  // ⠿ and «⋯» in the title over the edges: drawn, they end at the foot of the title or, in the middle of a
  // title of more lines, over it; their touch zones go further down, that of the lower one the most. The dots end
  // there too, and theirs goes down the furthest.
  const drawn = Math.min(iconButton.alone, dragHandle.height);
  const titleZone = Math.max(touchGrowth({ drawn, zone: touch.minDp }).bottom, dots.zone.bottom);
  const after = sets.slice(at + 1);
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
          // Under them the open set begins, over them those of the title end. That leaves less than
          // the least zone; the arrow under the open set spreads the sets too.
          room={{ top: vertical + open.title.bottom - titleZone, bottom: 0 }}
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
      {sets.length === 1 ? (
        <>
          {adding}
          {maximum}
        </>
      ) : (
        <>
          {after.length === 0 ? null : (
            <TapArea
              testID={PART_TEST_ID.toggle(WORKOUT_TEST_ID.PagesAfter)}
              accessibilityLabel={all}
              accessibilityState={{ expanded: false }}
              onPress={onSpread}
              drawnHeight={seenOf(after.length)}
              // Over them the open set takes the tap, under them the foot; its arrow spreads the sets too.
              room={{ top: 0, bottom: 0 }}
              style={[sides, { marginTop: -vertical, zIndex: -1 }]}
            >
              <SetPages testID={WORKOUT_TEST_ID.PagesAfter} side="after" sets={after} />
            </TapArea>
          )}
          <StackFoot
            onSpread={onSpread}
            // Without edges the margin of the open set is over it.
            top={after.length === 0 ? foot.top - vertical : foot.top}
            roomUnder={roomUnder}
          >
            {maximum}
          </StackFoot>
        </>
      )}
    </>
  );
};
