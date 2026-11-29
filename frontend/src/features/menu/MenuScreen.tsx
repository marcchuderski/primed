import { ChevronRight, X } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { User } from '../../api/auth.ts';
import {
  fetchDayTypes,
  fetchSettings,
  fetchWeekTemplate,
  updateSettings,
  type DayType,
  type Settings,
  type TemplateDay,
} from '../../api/days.ts';
import { Footer } from '../../components/Footer/Footer.tsx';
import { Button } from '../../components/Button/Button.tsx';
import { Bone } from '../../components/Skeleton/Skeleton.tsx';
import { useAuth } from '../auth/useAuth.ts';
import { ChangelogPage } from './ChangelogPage.tsx';
import { BodyPage } from './BodyPage.tsx';
import { CheckpointsPage } from './CheckpointsPage.tsx';
import { RELEASES } from './changelog.ts';
import { DayTypesPage } from './DayTypesPage.tsx';
import { checkpointSummary, shakesSummary, weekSummary } from './menuSummaries.ts';
import { ProfilePage } from './ProfilePage.tsx';
import { AiPage } from './AiPage.tsx';
import { ProcessingPage } from './ProcessingPage.tsx';
import { RatingPage } from './RatingPage.tsx';
import { ShakesPage } from './ShakesPage.tsx';
import { applyTheme } from './theme.ts';
import { WeekTemplatePage } from './WeekTemplatePage.tsx';
import styles from './MenuScreen.module.css';
import common from './Settings.module.css';
import { LoadError } from '../../components/LoadError/LoadError.tsx';

type Page =
  | 'profile'
  | 'dayTypes'
  | 'week'
  | 'body'
  | 'shakes'
  | 'checkpoints'
  | 'rating'
  | 'processing'
  | 'ai'
  | 'changelog';

const THEMES: { id: Settings['theme']; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Hell' },
  { id: 'dark', label: 'Dunkel' },
];

interface Data {
  settings: Settings;
  types: DayType[];
  template: TemplateDay[];
}

/** Screen 16: profile, appearance, settings list, logout (BRIEFING §12). */
export function MenuScreen({ user, onClose }: { user: User; onClose: () => void }) {
  const { logout, logoutEverywhere } = useAuth();
  const [page, setPage] = useState<Page | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([fetchSettings(), fetchDayTypes(), fetchWeekTemplate()])
      .then(([settings, types, template]) => {
        setData({ settings, types, template });
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Einstellungen konnten nicht geladen werden.');
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Es ist ein Fehler aufgetreten.');
      setBusy(false);
    }
  }

  function chooseTheme(theme: Settings['theme']) {
    if (data === null || data.settings.theme === theme) {
      return;
    }
    const previous = data.settings.theme;
    applyTheme(theme);
    setData({ ...data, settings: { ...data.settings, theme } });
    updateSettings({ theme }).catch((e: unknown) => {
      applyTheme(previous);
      setData((d) => (d === null ? d : { ...d, settings: { ...d.settings, theme: previous } }));
      setError(e instanceof Error ? e.message : 'Darstellung konnte nicht gespeichert werden.');
    });
  }

  const back = () => {
    setPage(null);
    load();
  };

  function renderPage(id: Page): ReactNode {
    if (id === 'changelog') {
      return <ChangelogPage onBack={back} />;
    }
    if (data === null) {
      return null;
    }
    const props = { settings: data.settings, onBack: back };
    switch (id) {
      case 'profile':
        return <ProfilePage user={user} onBack={back} />;
      case 'dayTypes':
        return <DayTypesPage {...props} />;
      case 'week':
        return <WeekTemplatePage {...props} />;
      case 'shakes':
        return <ShakesPage {...props} />;
      case 'body':
        return <BodyPage {...props} />;
      case 'checkpoints':
        return <CheckpointsPage {...props} />;
      case 'rating':
        return <RatingPage {...props} />;
      case 'processing':
        return <ProcessingPage {...props} />;
      case 'ai':
        return <AiPage {...props} />;
    }
  }
  const subPage = page === null ? null : renderPage(page);
  if (subPage !== null) {
    // Same enter animation as every other screen change (D-187).
    return (
      <div key={page} className="screen-enter">
        {subPage}
      </div>
    );
  }

  // Names are fixed, so the list stands at once; only the summaries wait for the data (D-157).
  const items: { id: Page; name: string; meta: string | null }[] = [
    {
      id: 'dayTypes',
      name: 'Tagesarten & Sollwerte',
      meta: data === null ? null : `${String(data.types.length)} Tagesarten · kcal, Protein, KH`,
    },
    {
      id: 'week',
      name: 'Wochenvorlage',
      meta: data === null ? null : weekSummary(data.template, data.types),
    },
    {
      id: 'body',
      name: 'Körperdaten',
      meta:
        data === null
          ? null
          : data.settings.bodyWeightKg === null
            ? 'Nicht angegeben'
            : `${String(data.settings.bodyWeightKg)} kg`,
    },
    { id: 'checkpoints', name: 'Checkpoints', meta: data === null ? null : checkpointSummary(data.settings) },
    {
      id: 'rating',
      name: 'Bewertung',
      meta: data === null ? null : `Toleranz ±${String(data.settings.tolerancePct)} % im Verlauf`,
    },
    {
      id: 'shakes',
      name: 'Shakes',
      meta: data === null ? null : data.settings.shakesEnabled ? shakesSummary(data.settings) : 'Aus',
    },
    {
      id: 'processing',
      name: 'Verarbeitungsgrad von Lebensmitteln (NOVA)',
      meta: data === null ? null : data.settings.processingEnabled ? 'Analyse im Verlauf an' : 'Aus',
    },
    // Only for released accounts (D-197); appears once the settings are loaded.
    ...(data?.settings.ai.allowed === true
      ? [
          {
            id: 'ai' as const,
            name: 'KI-Funktionen',
            meta: data.settings.ai.enabled
              ? 'Foto + KI an'
              : data.settings.ai.configured
                ? 'Aus'
                : 'Kein Schlüssel',
          },
        ]
      : []),
  ];

  return (
    // Opening the menu and coming back from a settings page enter like every other screen (D-187).
    <div className={`${styles['screen'] ?? ''} screen-enter`}>
      <div className={styles['head']}>
        <h1 className={styles['title']}>Menü</h1>
        <button type="button" className={common['close']} aria-label="Menü schließen" onClick={onClose}>
          <X size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        className={styles['profile']}
        onClick={() => {
          setPage('profile');
        }}
        disabled={data === null}
      >
        <span className={styles['avatar']} aria-hidden="true">
          {(user.displayName.at(0) ?? '?').toUpperCase()}
        </span>
        <span className={styles['profileTexts']}>
          <span className={styles['profileName']}>{user.displayName}</span>
          <span className={styles['profileMeta']}>@{user.username} · Profil bearbeiten</span>
        </span>
        <ChevronRight size={20} strokeWidth={2.2} className={common['chevron']} aria-hidden="true" />
      </button>

      <section className={common['section']} aria-labelledby="menu-theme">
        <h2 id="menu-theme" className={common['sectionLabel']}>
          Darstellung
        </h2>
        <div className={styles['segment']} role="group" aria-label="Darstellung">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={data?.settings.theme === t.id}
              disabled={data === null}
              onClick={() => {
                chooseTheme(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className={common['hint']}>System folgt der Einstellung deines Geräts.</p>
      </section>

      <section className={common['section']} aria-labelledby="menu-settings">
        <h2 id="menu-settings" className={common['sectionLabel']}>
          Einstellungen
        </h2>
        <div className={common['card']} aria-busy={data === null && error === null}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={common['link']}
              disabled={data === null}
              onClick={() => {
                setPage(item.id);
              }}
            >
              <span className={common['linkTexts']}>
                <span className={common['linkName']}>{item.name}</span>
                {item.meta === null ? (
                  <span className={styles['boneMeta']}>
                    <Bone width="58%" height={12} />
                  </span>
                ) : (
                  <span className={common['linkMeta']}>{item.meta}</span>
                )}
              </span>
              <ChevronRight size={20} strokeWidth={2.2} className={common['chevron']} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section className={common['section']} aria-labelledby="menu-app">
        <h2 id="menu-app" className={common['sectionLabel']}>
          App
        </h2>
        <div className={common['card']}>
          <button
            type="button"
            className={common['link']}
            onClick={() => {
              setPage('changelog');
            }}
          >
            <span className={common['linkTexts']}>
              <span className={common['linkName']}>Changelog</span>
              <span className={common['linkMeta']}>Version {RELEASES[0]?.version}</span>
            </span>
            <ChevronRight size={20} strokeWidth={2.2} className={common['chevron']} aria-hidden="true" />
          </button>
        </div>
      </section>

      {error !== null &&
        (data === null ? (
          <LoadError
            title="Deine Einstellungen lassen sich gerade nicht laden."
            message={error}
            onRetry={() => {
              setError(null);
              load();
            }}
          />
        ) : (
          <p className={common['error']} role="alert">
            {error}
          </p>
        ))}

      <div className={styles['actions']}>
        <Button variant="tonal" block busy={busy} onClick={() => void run(logout)}>
          Abmelden
        </Button>
        <button
          type="button"
          className={styles['textLink']}
          disabled={busy}
          onClick={() => void run(logoutEverywhere)}
        >
          Überall abmelden
        </button>
      </div>
      <Footer />
    </div>
  );
}
