import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';

import { PrimaryButton, TileCard, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

/** «Программы пока нет» (requirements 6.4). The ready programs come with step 11, and nothing speaks of them until then. */
export const NoPrograms = ({ onCreate }: { readonly onCreate: () => void }) => {
  const t = useMessages();
  const title = t(MESSAGE_KEY.ProgramsNone);
  const hint = t(MESSAGE_KEY.ProgramsNoneHint);
  return (
    <TileCard
      testID={PROGRAM_TEST_ID.None}
      accessibilityLabel={`${title}. ${hint}`}
      actions={
        <PrimaryButton
          testID={PROGRAM_TEST_ID.CreateFirst}
          label={t(MESSAGE_KEY.ProgramCreateFirst)}
          onPress={onCreate}
        />
      }
    >
      <UiText size="title" weight="heading">
        {title}
      </UiText>
      <UiText size="caption" tone="textSecondary">
        {hint}
      </UiText>
    </TileCard>
  );
};
