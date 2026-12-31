import { type Program, TAB } from '@setvik/shared/model';
import { useCallback, useState } from 'react';

import { useOnOtherTab } from '@/lib/navigation/use-on-other-tab';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectActiveProgram, selectOpenProgram } from '../lib/read-programs';

/** The sheets that are of a program. */
type SheetKind = 'menu' | 'list' | 'delete';
const READY = { kind: 'ready' } as const;

type ShownProgram = {
  /** The one that was opened, or the active one; null: there is no program. */
  readonly program: Program | null;
  /** Its name is a field. */
  readonly isRenaming: boolean;
  /**
   * What is open over the tab, with the program it was opened for, whichever one the tab shows; the ready programs are
   * opened for none.
   */
  readonly sheet: { readonly kind: SheetKind; readonly program: Program } | typeof READY | null;
  readonly open: (id: string) => void;
  /** Shows the active one again. */
  readonly openActive: () => void;
  /** The program comes back from the archive by a choice of the user, who sees it in the list: the tab stays on what it shows. */
  readonly forget: (id: string) => void;
  readonly rename: (id: string) => void;
  readonly endRenaming: () => void;
  readonly openSheet: (kind: SheetKind, programId: string) => void;
  readonly openReady: () => void;
  readonly closeSheet: () => void;
};

/**
 * Which program the tab shows, and what is open over it. An opened one stays opened when it is made active, when it goes
 * to the archive and when it is deleted, so «Отменить» brings back what was seen; another tab returns the screen to the active one
 * (requirements 6.1) and closes the sheet, which was about the one before. A workout opened from it does not.
 * `newId`: the program another tab added and opened this one with; it is shown once, its name to type.
 * That it is gone says nothing: the way back from a workout drops the parameter of the route.
 */
export const useShownProgram = (newId: string | null): ShownProgram => {
  const [openedId, open] = useState<string | null>(null);
  const [renamedId, rename] = useState<string | null>(null);
  const [over, setOver] = useState<{ kind: SheetKind; programId: string } | typeof READY | null>(
    null,
  );
  const [seenNewId, setSeenNewId] = useState<string | null>(null);
  if (newId !== null && newId !== seenNewId) {
    setSeenNewId(newId);
    open(newId);
    rename(newId);
  }
  const program = useAppStore(
    (state) =>
      (openedId === null ? undefined : selectOpenProgram(state, openedId)) ??
      selectActiveProgram(state),
  );
  const about = useAppStore(({ programs }) =>
    over === null || over.kind === 'ready' ? undefined : programs[over.programId],
  );
  const endRenaming = useCallback(() => {
    rename(null);
  }, []);
  const openSheet = useCallback((kind: SheetKind, programId: string) => {
    setOver({ kind, programId });
  }, []);
  const openReady = useCallback(() => {
    setOver(READY);
  }, []);
  const openActive = useCallback(() => {
    open(null);
  }, []);
  const forget = useCallback((id: string) => {
    open((opened) => (opened === id ? null : opened));
  }, []);
  const closeSheet = useCallback(() => {
    setOver(null);
  }, []);
  useOnOtherTab(
    TAB.Program,
    useCallback(() => {
      open(null);
      rename(null);
      setOver(null);
    }, []),
  );
  const isRenaming = program !== null && renamedId === program.id;
  const ofProgram =
    over === null || over.kind === 'ready' || about === undefined
      ? null
      : { kind: over.kind, program: about };
  return {
    program,
    isRenaming,
    sheet: over?.kind === 'ready' ? over : ofProgram,
    open,
    openActive,
    forget,
    rename,
    endRenaming,
    openSheet,
    openReady,
    closeSheet,
  };
};
