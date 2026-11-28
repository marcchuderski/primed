import { useEffect, useState } from 'react';
import { clearDraft, loadDraft, saveDraft } from './drafts.ts';

/** The draft found when the editor opened, or null (10.5, D-192). Read once, before the editor's own state. */
export function useRestoredDraft<T>(key: string, isValid: (data: unknown) => data is T): T | null {
  const [restored] = useState<T | null>(() => loadDraft(key, isValid));
  return restored;
}

/**
 * Saves the editor's state as a draft while it differs from the start (`dirty`), removes it otherwise.
 * Returns `clear` for after saving and for closing the editor on purpose.
 */
export function useDraftSync(key: string, current: unknown, dirty: boolean): () => void {
  const serialized = JSON.stringify(current);

  useEffect(() => {
    if (dirty) {
      saveDraft(key, JSON.parse(serialized) as unknown);
    } else {
      clearDraft(key);
    }
  }, [key, serialized, dirty]);

  return () => {
    clearDraft(key);
  };
}
