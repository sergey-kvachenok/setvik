import { UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Props = { readonly title: string; readonly hint: string };

/** What stands over the programs of a sheet: its name, and what a tap on one does. */
export const ProgramSheetHead = ({ title, hint }: Props) => {
  const { list } = useTheme().theme.layout.program;
  return (
    <>
      <UiText size="sheetTitle" weight="heading" heading>
        {title}
      </UiText>
      <UiText
        size="caption"
        tone="textSecondary"
        style={{ marginTop: list.hintTop, marginBottom: list.hintBottom }}
      >
        {hint}
      </UiText>
    </>
  );
};
