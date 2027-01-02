import { calendarDayMessage, dayOfMonth } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import type { WorkoutSummary } from '@setvik/shared/workout';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { TapArea, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { useTheme } from '@/lib/theme/use-theme';

/** Today has a frame around its square, whatever the day is like. */
const TodayRing = () => {
  const { theme } = useTheme();
  const { radius, ring } = theme.layout.history.days;
  const out = ring.away + ring.width;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -out,
        right: -out,
        bottom: -out,
        left: -out,
        borderWidth: ring.width,
        borderColor: theme.colors.text,
        borderRadius: radius + out,
      }}
    />
  );
};

/** How many workouts the day has, over its corner. */
const Many = ({ count }: { readonly count: number }) => {
  const { theme } = useTheme();
  const { many } = theme.layout.history.days;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -many.over,
        right: -many.over,
        // As wide as high, besides the room at its sides.
        minWidth: many.height + 2 * many.side,
        height: many.height,
        paddingHorizontal: many.side,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: many.radius,
        backgroundColor: theme.colors.text,
      }}
    >
      <UiText
        size="calendarMany"
        weight="numbers"
        maxFontScale={theme.maxFontScale.picture}
        style={[styles.digits, { color: theme.colors.background }]}
      >
        {String(count)}
      </UiText>
    </View>
  );
};

type Props = {
  /** Null: it is a day of another month, whose place is empty. */
  readonly day: string | null;
  readonly today: string;
  /** What was done on it, the earliest first. */
  readonly workouts: readonly WorkoutSummary[];
  readonly onPress: (day: string) => void;
};

/**
 * A day of the calendar (requirements 7.1): lime with a workout, and a tap opens it; grey without one; a pale number when it has
 * not come yet, which TalkBack passes by.
 */
export const CalendarDay = ({ day, today, workouts, onPress }: Props) => {
  const { theme } = useTheme();
  const format = useFormatMessage();
  const nameOf = useWorkoutName();
  const { colors, layout, opacity, maxFontScale } = theme;
  const { most, gap, radius } = layout.history.days;
  const place: ViewStyle = { flexGrow: 0, flexShrink: 1, flexBasis: most, aspectRatio: 1 };
  if (day === null) return <View style={place} />;
  const isDone = workouts.length > 0;
  const isAhead = !isDone && day > today;
  const number = (
    <UiText
      size="calendar"
      weight="numbers"
      tone={isDone ? 'onAccentSecondary' : 'textSecondary'}
      maxFontScale={maxFontScale.dayNumber}
      style={[styles.digits, isAhead ? { opacity: opacity.notYet } : null]}
    >
      {String(dayOfMonth(day))}
    </UiText>
  );
  const ring = day === today ? <TodayRing /> : null;
  const testID = HISTORY_TEST_ID.day(day);
  const said = format(calendarDayMessage(day, today));
  if (!isDone)
    return (
      <View
        testID={testID}
        // A day to come has nothing to say yet.
        {...(isAhead
          ? { 'aria-hidden': true, importantForAccessibility: 'no-hide-descendants' }
          : { accessible: true, accessibilityLabel: said })}
        style={[
          place,
          styles.square,
          { borderRadius: radius, backgroundColor: isAhead ? undefined : colors.surfaceRaised },
        ]}
      >
        {number}
        {ring}
      </View>
    );
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={`${said}: ${workouts.map(({ name }) => nameOf(name)).join(', ')}`}
      onPress={() => {
        onPress(day);
      }}
      drawnHeight={most}
      // The squares stand closer than a finger takes: each has a half of the gap around it.
      room={{ top: gap / 2, right: gap / 2, bottom: gap / 2, left: gap / 2 }}
      style={[
        place,
        styles.square,
        {
          // On a narrow phone the squares are smaller than `most`.
          minHeight: 0,
          borderWidth: layout.border,
          borderColor: colors.text,
          borderRadius: radius,
          backgroundColor: colors.accentSecondary,
          // The number of them is over the next day too.
          zIndex: workouts.length > 1 ? 1 : 0,
        },
      ]}
    >
      {number}
      {ring}
      {workouts.length > 1 ? <Many count={workouts.length} /> : null}
    </TapArea>
  );
};

const styles = StyleSheet.create({
  square: { alignItems: 'center', justifyContent: 'center' },
  /**
   * In the middle of its box at any font size: on Android the line of a text grows even where its letters do not, and a text that
   * takes part in the layout is cut to the height of the box, so it would begin at the top of it and go down.
   */
  digits: { position: 'absolute' },
});
