import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, TODAY_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import { router } from 'expo-router';
import { useCallback, useContext, useState } from 'react';

import { OneAtATimeContext, OutlinedButton, TileCard, UiText } from '@/components/ui';
import { ReadyPrograms, useProgramGestures, WaysToProgram } from '@/features/program';
import { useMessages } from '@/lib/i18n/use-messages';

/** «С чего начнём?» while there is no program (requirements 5.1); `onStart` begins an empty workout. */
export const FirstStart = ({ onStart }: { readonly onStart: () => void }) => {
  const t = useMessages();
  const oneAtATime = useContext(OneAtATimeContext);
  const { create } = useProgramGestures();
  const [isChoosing, setChoosing] = useState(false);
  const stopChoosing = useCallback(() => {
    setChoosing(false);
  }, []);
  const welcome = t(MESSAGE_KEY.FirstWelcome);
  const title = t(MESSAGE_KEY.FirstTitle);
  const hint = t(MESSAGE_KEY.FirstHint);
  return (
    <>
      <TileCard
        testID={TODAY_TEST_ID.First}
        accessibilityLabel={`${welcome}. ${title} ${hint}`}
        actions={
          <>
            <WaysToProgram
              onReady={() => {
                oneAtATime(() => {
                  setChoosing(true);
                });
              }}
              onCreate={() => {
                oneAtATime(() => {
                  const id = create();
                  // Its name is there to be typed at once.
                  if (id !== null) router.navigate(APP_ROUTES.newProgram(id));
                });
              }}
            />
            <OutlinedButton
              testID={WORKOUT_TEST_ID.Start}
              label={t(MESSAGE_KEY.FirstJustStart)}
              onPress={onStart}
            />
          </>
        }
      >
        <UiText size="caption" weight="bold" tone="textSecondary">
          {welcome}
        </UiText>
        <UiText size="running" weight="heading">
          {title}
        </UiText>
        <UiText size="caption" tone="textSecondary">
          {hint}
        </UiText>
      </TileCard>
      {isChoosing ? <ReadyPrograms onClose={stopChoosing} /> : null}
    </>
  );
};
