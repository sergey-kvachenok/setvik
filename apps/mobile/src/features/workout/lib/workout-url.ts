import { APP_ROUTES } from '@setvik/shared/model';
import { createURL } from 'expo-linking';

/** What a notification opens: the running workout. */
export const workoutUrl = (): string => createURL(APP_ROUTES.workout());
