import { Camera, Clock, Search, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { Switch } from '../../components/Switch/Switch.tsx';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import styles from './Settings.module.css';

/**
 * "KI-Funktionen" (10.8, D-197, screen design/proposals/ki-foto/06): only visible for released accounts.
 * Switching on is the consent; the server refuses it without a key, so the switch is locked then.
 */
export function AiPage({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const [enabled, setEnabled] = useState(settings.ai.enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { configured, dailyLimit, remainingToday } = settings.ai;

  async function toggle(next: boolean) {
    setBusy(true);
    setError(null);
    setEnabled(next);
    try {
      const saved = await updateSettings({ aiEnabled: next });
      setEnabled(saved.ai.enabled);
    } catch (e) {
      setEnabled(!next);
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsPage title="KI-Funktionen" onBack={onBack} error={error}>
      <p className={styles['hint']}>
        Essen und Nährwerttabellen per Foto erfassen: Eine KI (Google Gemini) schätzt, was es ist und welche
        Nährwerte es hat. Du prüfst und bestätigst vor dem Speichern.
      </p>
      <div className={styles['card']}>
        <SettingRow
          label="Foto + KI verwenden"
          hint={enabled ? `an · heute noch ${String(remainingToday)} von ${String(dailyLimit)} Fotos` : 'aus'}
        >
          <Switch
            label="Foto + KI verwenden"
            checked={enabled}
            disabled={busy || !configured}
            onChange={(next) => void toggle(next)}
          />
        </SettingRow>
      </div>
      {configured ? (
        <ul className={styles['facts']}>
          <li>
            <ShieldCheck size={18} strokeWidth={2.2} aria-hidden="true" />
            Foto und Hinweis gehen verschlüsselt an Google, nur zur Auswertung. Google nutzt sie nicht zum
            Training. Primed speichert das Foto nicht, nur das bestätigte Produkt.
          </li>
          <li>
            <Camera size={18} strokeWidth={2.2} aria-hidden="true" />
            Nur Essen oder Verpackungen fotografieren, keine Personen.
          </li>
          <li>
            <Search size={18} strokeWidth={2.2} aria-hidden="true" />
            Erkennt die KI ein Markenprodukt, sucht Primed dazu bei Open Food Facts.
          </li>
          <li>
            <Clock size={18} strokeWidth={2.2} aria-hidden="true" />
            Bis zu {dailyLimit} Fotos pro Tag.
          </li>
        </ul>
      ) : (
        <p className={styles['warning']} role="status">
          <TriangleAlert size={18} strokeWidth={2.2} aria-hidden="true" />
          <span>
            <strong>Kein KI-Schlüssel hinterlegt.</strong> Auf dem Server fehlt <code>GEMINI_API_KEY</code> in
            der <code>.env</code>. Danach lässt sich die Funktion hier einschalten.
          </span>
        </p>
      )}
      <p className={styles['hint']}>
        Schätzungen können deutlich danebenliegen. Kein Ersatz für ärztliche oder ernährungsfachliche
        Beratung.
      </p>
    </SettingsPage>
  );
}
