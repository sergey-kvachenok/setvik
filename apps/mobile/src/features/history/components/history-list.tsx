import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { type ReactElement, useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ListFold } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useHistoryPages } from '../hooks/use-history-pages';
import { keyOfItem, type ListItem, listItemsOf } from '../lib/list-items';
import { HistoryRow } from './history-row';
import { MonthTitle } from './month-title';
import { NotRead } from './not-read';

type Props = {
  /** Over the list; it scrolls with it. */
  readonly header: ReactElement;
  /** How many workouts there are. */
  readonly count: number;
  readonly today: string;
  /** A stable function. */
  readonly onOpen: (id: string) => void;
};

/**
 * «Все тренировки · 75 ▾» (requirements 7.1), folded at first: ten years of them are read by pages as they are scrolled to,
 * and only those near what is seen are mounted.
 */
export const HistoryList = ({ header, count, today, onOpen }: Props) => {
  const t = useMessages();
  const { content, history } = useTheme().theme.layout;
  const [isOpen, setOpen] = useState(false);
  const { workouts, isCut, more } = useHistoryPages(isOpen);
  const items = useMemo(() => listItemsOf(workouts), [workouts]);
  const renderItem = useCallback(
    ({ item }: { readonly item: ListItem }) =>
      item.kind === 'month' ? (
        <MonthTitle month={item.month} today={today} />
      ) : (
        <HistoryRow workout={item.workout} today={today} onOpen={onOpen} />
      ),
    [today, onOpen],
  );
  const title = t(MESSAGE_KEY.HistoryAll);
  return (
    <FlatList
      testID={HISTORY_TEST_ID.List}
      data={items}
      keyExtractor={keyOfItem}
      renderItem={renderItem}
      onEndReached={more}
      ListHeaderComponent={
        <>
          {header}
          <View style={{ marginTop: history.gap }}>
            <ListFold
              testID={HISTORY_TEST_ID.All}
              title={title}
              count={count}
              isOpen={isOpen}
              onToggle={() => {
                setOpen((was) => !was);
              }}
              accessibilityLabel={`${title}, ${String(count)}`}
            />
          </View>
        </>
      }
      ListFooterComponent={
        isCut ? (
          <View style={{ marginTop: history.gap }}>
            <NotRead />
          </View>
        ) : undefined
      }
      style={styles.list}
      contentContainerStyle={{
        paddingTop: content.top,
        paddingHorizontal: content.side,
        paddingBottom: content.bottom,
      }}
    />
  );
};

const styles = StyleSheet.create({ list: { flex: 1 } });
