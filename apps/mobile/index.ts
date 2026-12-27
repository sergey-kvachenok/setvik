// Node's types first: Expo declares `process` too, and the first declaration that is read counts.
/// <reference types="node" />

// The entry of the bundle. The first import has to be the first (expo-router/entry). The screens are loaded when the
// app is shown; what is here runs without one too, for a button of a notification.
import 'expo-router/entry';

import { getSentryDsn } from '@/config/env';
import { registerAnswer } from '@/features/workout';
import { startErrorReporting } from '@/lib/errors/error-reporting';

// Before the first render, so a failing start is reported too; off without a DSN.
startErrorReporting(getSentryDsn());
registerAnswer();
