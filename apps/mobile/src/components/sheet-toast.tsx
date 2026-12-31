import { useEffect } from 'react';

import { setToastInSheet, toastStore } from '@/lib/store/toast-store';

import { ShownToast } from './shown-toast';

/**
 * The toasts of a sheet that stays open after a gesture (`over` of Sheet): it is a window over that of the screens, where a
 * toast would be neither seen nor tapped. Every other sheet closes first (useCloseThen).
 */
export const SheetToast = () => {
  useEffect(() => {
    setToastInSheet(toastStore, true);
    return () => {
      setToastInSheet(toastStore, false);
    };
  }, []);
  return <ShownToast />;
};
