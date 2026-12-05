import type { Settings, SettingsPatch } from '../../api/days.ts';
import type { ActivityLevel } from '../../domain/weight.ts';

/** Values of the body data page (D-214, D-215, D-217, D-218). */
export interface Draft {
  bodyWeightKg: number | null;
  startWeightKg: number | null;
  startWeightDate: string | null;
  goalWeightKg: number | null;
  activityLevel: ActivityLevel;
  heightCm: number | null;
  birthYear: number | null;
  sex: Settings['sex'];
}

/**
 * Only the fields that changed since the last save. Sending an unchanged current weight would store a new
 * weighing with today's date (D-217), so the weight goes out only when it was really changed.
 */
export function changedFields(previous: Draft, next: Draft): SettingsPatch {
  const patch: SettingsPatch = {};
  if (next.bodyWeightKg !== previous.bodyWeightKg) {
    patch.bodyWeightKg = next.bodyWeightKg;
  }
  if (next.startWeightKg !== previous.startWeightKg || next.startWeightDate !== previous.startWeightDate) {
    patch.startWeightKg = next.startWeightKg;
    if (next.startWeightKg !== null && next.startWeightDate !== null) {
      patch.startWeightDate = next.startWeightDate;
    }
  }
  if (next.goalWeightKg !== previous.goalWeightKg) {
    patch.goalWeightKg = next.goalWeightKg;
  }
  if (next.activityLevel !== previous.activityLevel) {
    patch.activityLevel = next.activityLevel;
  }
  if (next.heightCm !== previous.heightCm) {
    patch.heightCm = next.heightCm;
  }
  if (next.birthYear !== previous.birthYear) {
    patch.birthYear = next.birthYear;
  }
  if (next.sex !== previous.sex) {
    patch.sex = next.sex;
  }
  return patch;
}
