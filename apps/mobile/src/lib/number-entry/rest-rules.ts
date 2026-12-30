import {
  REST_MAX_SEC,
  REST_MIN_SEC,
  REST_NONE_SEC,
  REST_STEP_SEC,
  restSecondsSchema,
} from '@setvik/shared/model';

import { NUMBER_KIND } from './number-kind';
import type { NumberRules } from './number-rules';

/** A planned rest: none, or one inside the bounds (requirements 4.6 «Отдых»). */
export const REST_RULES: NumberRules = {
  kind: NUMBER_KIND.Time,
  step: REST_STEP_SEC,
  least: REST_MIN_SEC,
  none: REST_NONE_SEC,
  most: REST_MAX_SEC,
  schema: restSecondsSchema,
};
