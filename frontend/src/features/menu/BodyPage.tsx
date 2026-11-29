import { useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { Switch } from '../../components/Switch/Switch.tsx';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import { useAutoSave } from './useAutoSave.ts';
import styles from './Settings.module.css';

/** Preset when the body weight is switched on. */
const DEFAULT_WEIGHT_KG = 75;

/** Body data as its own setting (D-214); for now only the body weight, used for the pre-workout need (D-188). */
export function BodyPage({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const [weight, setWeight] = useState<number | null>(settings.bodyWeightKg);
  const saver = useAutoSave(async (bodyWeightKg: number | null) => {
    await updateSettings({ bodyWeightKg });
  });

  const change = (next: number | null) => {
    setWeight(next);
    saver.schedule(next);
  };

  return (
    <SettingsPage title="Körperdaten" onBack={onBack} status={saver.status} error={saver.error}>
      <p className={styles['hint']}>Optional. Damit rechnet Primed deinen Bedarf genauer.</p>
      <div className={styles['card']}>
        <SettingRow label="Körpergewicht angeben">
          <Switch
            label="Körpergewicht angeben"
            checked={weight !== null}
            onChange={(on) => {
              change(on ? DEFAULT_WEIGHT_KG : null);
            }}
          />
        </SettingRow>
        {weight !== null && (
          <SettingRow label="Körpergewicht">
            <Stepper
              label="Körpergewicht"
              value={weight}
              min={30}
              max={250}
              step={1}
              unit="kg"
              onChange={change}
            />
          </SettingRow>
        )}
      </div>
      <p className={styles['hint']}>
        Das Gewicht bestimmt das Ziel vor dem Training: 1 bis 2 g Kohlenhydrate pro kg, je nachdem, wie
        intensiv die Tagesart im Vergleich zum Ruhetag ist. Ohne Gewicht wird der Bedarf aus diesem
        Unterschied geschätzt.
      </p>
    </SettingsPage>
  );
}
