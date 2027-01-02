import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';

import { ICON, InfoBox } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

/** Where the history, or the rest of it, would be: it could not be read, so nothing is said of what it has. */
export const NotRead = () => {
  const t = useMessages();
  return (
    <InfoBox
      testID={HISTORY_TEST_ID.NotRead}
      icon={ICON.Info}
      text={t(MESSAGE_KEY.HistoryNotRead)}
    />
  );
};
