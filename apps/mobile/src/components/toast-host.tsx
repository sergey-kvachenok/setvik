import { useEffect } from 'react';

import { useRenderProbe } from '@/lib/perf/render-probe';
import { dismissToast, toastLifetimeMs, toastStore } from '@/lib/store/toast-store';
import { useIsToastInSheet, useToast } from '@/lib/store/use-app-store';

import { ShownToast } from './shown-toast';

/** Shows the current toast for its lifetime, over the screens unless an open sheet does it (SheetToast). */
export const ToastHost = () => {
  useRenderProbe('ToastHost');
  const toast = useToast();
  const isInSheet = useIsToastInSheet();
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = setTimeout(() => {
      dismissToast(toastStore, toast);
    }, toastLifetimeMs(toast));
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);
  return isInSheet ? null : <ShownToast />;
};
