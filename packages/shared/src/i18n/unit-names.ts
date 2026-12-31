import { DISTANCE_UNIT, type DistanceUnit, WEIGHT_UNIT, type WeightUnit } from '../model/constants';
import type { MessageRef } from './format';
import { MESSAGE_KEY, type MessageKey } from './keys';

export const WEIGHT_UNIT_LABEL: Readonly<Record<WeightUnit, MessageKey>> = {
  [WEIGHT_UNIT.Kg]: MESSAGE_KEY.UnitKg,
  [WEIGHT_UNIT.Lb]: MESSAGE_KEY.UnitLb,
};
export const DISTANCE_UNIT_LABEL: Readonly<Record<DistanceUnit, MessageKey>> = {
  [DISTANCE_UNIT.Km]: MESSAGE_KEY.UnitKm,
  [DISTANCE_UNIT.Mi]: MESSAGE_KEY.UnitMi,
};

/** «102,5 кг». */
export const weightMessage = (weight: number, unit: WeightUnit): MessageRef => ({
  key: MESSAGE_KEY.WeightIn,
  params: { weight, unit: { key: WEIGHT_UNIT_LABEL[unit] } },
});
