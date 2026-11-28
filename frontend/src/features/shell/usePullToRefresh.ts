import { useEffect, useRef, useState } from 'react';

/** Pull distance (after damping) that triggers a refresh, and the most the indicator follows the finger. */
export const PULL_TRIGGER_PX = 64;
export const PULL_MAX_PX = 96;
/** The finger moves twice as far as the indicator (feels like the native control). */
const DAMPING = 0.5;

/** True while a sheet or dialog is open: then the page must not refresh under it (10.4). */
export function dialogOpen(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

/**
 * Pull down at the top of the page to refresh (10.4). iOS has no pull-to-refresh in an installed web app.
 * Only starts when the page is scrolled to the top, no sheet is open and the touch did not begin in a dialog;
 * horizontal swipes (e.g. delete on an entry) are ignored. Returns the current pull distance for the indicator.
 */
export function usePullToRefresh(onRefresh: () => void): number {
  const [pull, setPull] = useState(0);
  const refresh = useRef(onRefresh);
  useEffect(() => {
    refresh.current = onRefresh;
  });

  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    let distance = 0;

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      const target = event.target instanceof Element ? event.target : null;
      if (event.touches.length !== 1 || touch === undefined || window.scrollY > 0 || dialogOpen()) {
        start = null;
        return;
      }
      if (target !== null && target.closest('dialog') !== null) {
        start = null;
        return;
      }
      start = { x: touch.clientX, y: touch.clientY };
      distance = 0;
    };

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (start === null || touch === undefined) {
        return;
      }
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (distance === 0 && Math.abs(dx) > Math.abs(dy)) {
        start = null; // a horizontal swipe, not a pull
        return;
      }
      distance = dy > 0 && window.scrollY <= 0 ? Math.min(PULL_MAX_PX, dy * DAMPING) : 0;
      setPull(distance);
    };

    const onEnd = () => {
      if (start !== null && distance >= PULL_TRIGGER_PX && !dialogOpen()) {
        refresh.current();
      }
      start = null;
      distance = 0;
      setPull(0);
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return pull;
}

/** Minimum time in the background after which coming back reloads the screen, like reopening the app. */
export const RESUME_REFRESH_MS = 60_000;

/**
 * Calls onResume when the app becomes visible again after at least RESUME_REFRESH_MS in the background
 * and no sheet is open (open sheets may hold input; 10.4).
 */
export function useRefreshOnResume(onResume: () => void, now: () => number = Date.now): void {
  const callback = useRef(onResume);
  useEffect(() => {
    callback.current = onResume;
  });

  useEffect(() => {
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = now();
        return;
      }
      if (hiddenAt !== null && now() - hiddenAt >= RESUME_REFRESH_MS && !dialogOpen()) {
        callback.current();
      }
      hiddenAt = null;
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [now]);
}
