import type { ReactNode } from 'react';

import { ToastHost } from '@/components/toast-host';
import { TapHintHost } from '@/components/ui';

import { mount, type Mounted } from './render-harness';

/** Tests only: a screen with the messages of the app over it. */
export const mountWithToasts = (screen: ReactNode): Mounted =>
  mount(
    <TapHintHost>
      {screen}
      <ToastHost />
    </TapHintHost>,
  );
