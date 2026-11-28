import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from '../../api/auth.ts';
import { fetchSettings } from '../../api/days.ts';
import { TopNav, type Tab } from '../../components/TopNav/TopNav.tsx';
import { EssenScreen } from '../essen/EssenScreen.tsx';
import { HistoryScreen } from '../history/HistoryScreen.tsx';
import { MenuScreen } from '../menu/MenuScreen.tsx';
import { applyTheme } from '../menu/theme.ts';
import { TodayScreen } from '../today/TodayScreen.tsx';
import { useViewDay } from '../today/useViewDay.ts';
import styles from './AppShell.module.css';
import { PULL_TRIGGER_PX, usePullToRefresh, useRefreshOnResume } from './usePullToRefresh.ts';

/** Arrow that follows the pull and turns into "release to refresh" at the trigger distance (10.4). */
function PullIndicator({ pull }: { pull: number }) {
  if (pull <= 0) {
    return null;
  }
  const ready = pull >= PULL_TRIGGER_PX;
  return (
    <div
      className={`${styles['pull'] ?? ''} ${ready ? (styles['ready'] ?? '') : ''}`}
      style={{
        transform: `translate(-50%, ${String(pull)}px)`,
        opacity: Math.min(1, pull / PULL_TRIGGER_PX),
      }}
      role="status"
      aria-label={ready ? 'Loslassen zum Aktualisieren' : 'Zum Aktualisieren ziehen'}
    >
      <RefreshCw
        size={20}
        strokeWidth={2.4}
        aria-hidden="true"
        style={{ rotate: `${String(pull * 3)}deg` }}
      />
    </div>
  );
}

/** Logged-in app: text tabs on top (D-024), "Heute" first. */
export function AppShell({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>('heute');
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewDate, setViewDate] = useViewDay();
  // Bumped by pull-to-refresh and on resume: remounts the current screen, which reloads its data (10.4).
  const [refreshes, setRefreshes] = useState(0);
  const reload = () => {
    setRefreshes((n) => n + 1);
  };
  const pull = usePullToRefresh(reload);
  useRefreshOnResume(reload);

  // Apply the saved theme after login; also refreshes the local copy used for the flash-free start (7.2).
  useEffect(() => {
    fetchSettings()
      .then((s) => {
        applyTheme(s.theme);
      })
      .catch(() => undefined);
  }, [user.id]);

  if (menuOpen) {
    return (
      <main className={styles['shell']}>
        <MenuScreen
          user={user}
          onClose={() => {
            setMenuOpen(false);
          }}
        />
      </main>
    );
  }

  return (
    <main className={styles['shell']}>
      <TopNav
        active={tab}
        onSelect={(next) => {
          // The "Heute" tab always means today (D-178).
          if (next === 'heute') {
            setViewDate(null);
          }
          setTab(next);
        }}
        onMenu={() => {
          setMenuOpen(true);
        }}
      />
      {/* Keyed by tab and, on "Heute", by day: every screen change plays the same enter animation (D-187). */}
      <PullIndicator pull={pull} />
      <div
        key={`${tab === 'heute' ? `heute-${viewDate ?? 'today'}` : tab}-${String(refreshes)}`}
        className="screen-enter"
      >
        {tab === 'heute' && (
          // A new day remounts the screen, so no open sheet keeps logging into the previous day.
          <TodayScreen
            key={viewDate ?? 'today'}
            displayName={user.displayName}
            date={viewDate}
            onDateChange={setViewDate}
          />
        )}
        {tab === 'essen' && <EssenScreen />}
        {tab === 'verlauf' && (
          <HistoryScreen
            onOpenDay={(date, isToday) => {
              setViewDate(isToday ? null : date);
              setTab('heute');
            }}
          />
        )}
      </div>
    </main>
  );
}
