import { useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { Switch } from '../../components/Switch/Switch.tsx';
import { HIGH_FROM_PCT, LOW_BELOW_PCT } from '../../domain/processing.ts';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import { useAutoSave } from './useAutoSave.ts';
import styles from './Settings.module.css';

/** Processing analysis in the history on or off (D-190, D-195). */
export function ProcessingPage({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const [enabled, setEnabled] = useState(settings.processingEnabled);
  const saver = useAutoSave(async (processingEnabled: boolean) => {
    await updateSettings({ processingEnabled });
  });

  return (
    <SettingsPage
      title="Verarbeitungsgrad von Lebensmitteln (NOVA)"
      onBack={onBack}
      status={saver.status}
      error={saver.error}
    >
      <p className={styles['hint']}>
        Der Verlauf zeigt, wie viel deiner Kalorien aus unverarbeiteten, verarbeiteten und hochverarbeiteten
        Lebensmitteln kam, mit kurzen Tipps. Die Einordnung (NOVA) stammt von Open Food Facts und gilt für
        Produkte per Barcode oder Online-Suche sowie für die Richtwerte. Unter {LOW_BELOW_PCT} %
        Hochverarbeitetem gilt als wenig, ab {HIGH_FROM_PCT} % als viel. Proteinpulver und Supplements zählen
        nicht mit.
      </p>
      <div className={styles['card']}>
        <SettingRow label="Verarbeitung analysieren" hint={enabled ? 'an' : 'aus'}>
          <Switch
            label="Verarbeitung analysieren"
            checked={enabled}
            onChange={(next) => {
              setEnabled(next);
              saver.schedule(next);
            }}
          />
        </SettingRow>
      </div>
      <p className={styles['hint']}>
        Ausgeschaltet verschwindet die Karte im Verlauf. Primed merkt sich die Werte trotzdem, damit beim
        Einschalten der ganze Verlauf da ist.
      </p>
    </SettingsPage>
  );
}
