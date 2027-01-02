import { TAB, TABS } from '@setvik/shared/model';
import { Tabs } from 'expo-router';

import { TabBar } from '@/components/tab-bar';
import { useMessages } from '@/lib/i18n/use-messages';
import { TAB_TITLE } from '@/lib/navigation/tab-titles';

export default function TabsLayout() {
  const t = useMessages();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab}
          name={tab}
          options={{
            title: t(TAB_TITLE[tab]),
            // Another tab returns «Программа» to the active program (requirements 6.1), from a workout of it too, and
            // «Прогресс» to «История», as in the prototype.
            popToTopOnBlur: tab === TAB.Program || tab === TAB.Progress,
          }}
        />
      ))}
    </Tabs>
  );
}
