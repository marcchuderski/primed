import { CircleAlert, RotateCw } from 'lucide-react';
import { Button } from '../Button/Button.tsx';
import styles from './LoadError.module.css';

/**
 * A screen or list that could not be loaded (D-207, reference screen 22): cause in one sentence and a way out.
 * The icon uses the "over target" status colour, never orange (DESIGN.md §3).
 */
export function LoadError({
  title,
  message,
  onRetry,
  busy = false,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  busy?: boolean;
}) {
  return (
    <div className={styles['card']} role="alert">
      <span className={styles['icon']} aria-hidden="true">
        <CircleAlert size={22} strokeWidth={2.2} />
      </span>
      <h2 className={styles['title']}>{title}</h2>
      <p className={styles['message']}>{message}</p>
      <Button variant="tonal" block busy={busy} onClick={onRetry}>
        <RotateCw size={18} strokeWidth={2.2} aria-hidden="true" />
        Nochmal versuchen
      </Button>
    </div>
  );
}
