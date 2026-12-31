import {
  DISTANCE_UNIT,
  type DistanceUnit,
  WEIGHT_UNIT,
  type WeightUnit,
} from '@setvik/shared/model';

// In the order they are offered.
export const WEIGHT_UNITS: readonly WeightUnit[] = Object.values(WEIGHT_UNIT);
export const DISTANCE_UNITS: readonly DistanceUnit[] = Object.values(DISTANCE_UNIT);
