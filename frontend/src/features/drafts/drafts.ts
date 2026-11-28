/**
 * Unsaved editor drafts on the device (10.5, D-192): iOS often ends an installed web app in the background,
 * which used to lose a half-filled product or dish. Drafts live in localStorage for at most 24 hours, belong to
 * the logged-in user and are removed on save, discard, logout and account deletion. No auth data is stored here.
 */

const PREFIX = 'primed.draft.';
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

interface Stored {
  owner: number;
  savedAt: number;
  data: unknown;
}

let owner: number | null = null;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function draftKeys(store: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(PREFIX) === true) {
      keys.push(key);
    }
  }
  return keys;
}

function read(store: Storage, key: string): Stored | null {
  try {
    const value: unknown = JSON.parse(store.getItem(key) ?? 'null');
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const { owner: o, savedAt, data } = value as Record<string, unknown>;
    return typeof o === 'number' && typeof savedAt === 'number' ? { owner: o, savedAt, data } : null;
  } catch {
    return null;
  }
}

function isFresh(stored: Stored | null, userId: number, now: number): stored is Stored {
  return stored?.owner === userId && now - stored.savedAt <= DRAFT_TTL_MS;
}

/** Sets the logged-in user and removes drafts of other users and expired ones. */
export function setDraftOwner(userId: number, now: number = Date.now()): void {
  owner = userId;
  const store = storage();
  if (store === null) {
    return;
  }
  for (const key of draftKeys(store)) {
    const stored = read(store, key);
    if (!isFresh(stored, userId, now)) {
      store.removeItem(key);
    }
  }
}

/** Logout and account deletion: no draft stays on the device. */
export function clearAllDrafts(): void {
  owner = null;
  const store = storage();
  if (store === null) {
    return;
  }
  for (const key of draftKeys(store)) {
    store.removeItem(key);
  }
}

export function saveDraft(key: string, data: unknown, now: number = Date.now()): void {
  const store = storage();
  if (store === null || owner === null) {
    return;
  }
  try {
    store.setItem(PREFIX + key, JSON.stringify({ owner, savedAt: now, data } satisfies Stored));
  } catch {
    // Storage full or blocked: the editor keeps working, only without a draft.
  }
}

/** The draft of the current user if it is younger than 24 h and passes the shape check. */
export function loadDraft<T>(
  key: string,
  isValid: (data: unknown) => data is T,
  now: number = Date.now(),
): T | null {
  const store = storage();
  if (store === null || owner === null) {
    return null;
  }
  const stored = read(store, PREFIX + key);
  if (!isFresh(stored, owner, now) || !isValid(stored.data)) {
    store.removeItem(PREFIX + key);
    return null;
  }
  return stored.data;
}

export function clearDraft(key: string): void {
  storage()?.removeItem(PREFIX + key);
}
