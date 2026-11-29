// Reference screens from the running app (D-210): logs in with a demo account on the local DDEV site and saves
// PNG screenshots to design/screens/{light,dark}/. Usage (from frontend/):
//   PRIMED_DEMO_USER=… PRIMED_DEMO_PASSWORD=… npm run screens
// Optional: PRIMED_URL (default https://primed.ddev.site), CHROME_PATH (default: installed Google Chrome on macOS).
// Only local URLs are allowed, so real accounts and data never end up in the repository.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const BASE = process.env.PRIMED_URL ?? 'https://primed.ddev.site';
const USER = process.env.PRIMED_DEMO_USER;
const PASSWORD = process.env.PRIMED_DEMO_PASSWORD;
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'design', 'screens');

const host = new URL(BASE).hostname;
if (!(host.endsWith('.ddev.site') || host === 'localhost' || host === '127.0.0.1')) {
  console.error(`Nur lokale Adressen erlaubt (DDEV oder localhost), nicht ${host}.`);
  process.exit(1);
}
if (!USER || !PASSWORD) {
  console.error('PRIMED_DEMO_USER und PRIMED_DEMO_PASSWORD fehlen (Demo-Konto, siehe design/DESIGN.md §11).');
  process.exit(1);
}

/** Each screen starts on "Heute" after login; `open` brings the app into the state to capture. */
const SCREENS = [
  { id: '03-heute', title: 'Heute', open: async () => {} },
  {
    id: '04-hinzufuegen',
    title: 'Hinzufügen',
    open: async (p) => {
      await p.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
      await p.getByRole('dialog', { name: 'Hinzufügen' }).waitFor();
    },
  },
  {
    id: '05-suche',
    title: 'Suche',
    open: async (p) => {
      await p.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
      await p.getByRole('searchbox', { name: 'Lebensmittel suchen' }).fill('skyr');
      await p.getByRole('group', { name: 'Treffer' }).waitFor();
      await p.waitForTimeout(1500);
    },
  },
  {
    id: '06-menge',
    title: 'Menge',
    open: async (p) => {
      await p.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
      await p.getByRole('searchbox', { name: 'Lebensmittel suchen' }).fill('skyr');
      await p.getByRole('region', { name: 'Deine Bibliothek' }).getByRole('button').first().click();
      await p.getByLabel(/Menge in/).waitFor();
    },
  },
  {
    id: '07-produkt-anlegen',
    title: 'Produkt anlegen',
    open: async (p) => {
      await p.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
      await p.getByRole('button', { name: 'Produkt anlegen' }).click();
      await p.getByRole('dialog').last().waitFor();
    },
  },
  {
    id: '08-tagesart',
    title: 'Tagesart',
    open: async (p) => {
      await p.getByRole('button', { name: /^Tagesart:/ }).click();
      await p.getByRole('dialog').waitFor();
    },
  },
  {
    id: '09-vorschlaege',
    title: 'Vorschläge',
    open: async (p) => {
      await p.getByRole('button', { name: 'Vorschläge' }).click();
      await p.getByRole('dialog').waitFor();
    },
  },
  {
    id: '10-essen-gerichte',
    title: 'Essen · Gerichte',
    open: async (p) => {
      await tab(p, 'Essen');
      await p.getByRole('button', { name: 'Gerichte', exact: true }).click();
    },
  },
  {
    id: '11-essen-bibliothek',
    title: 'Essen · Bibliothek',
    open: async (p) => {
      await tab(p, 'Essen');
      await p.getByRole('button', { name: 'Bibliothek' }).click();
    },
  },
  {
    id: '12-meal-prep',
    title: 'Meal Prep',
    open: async (p) => {
      await tab(p, 'Essen');
      await p.getByRole('button', { name: 'Gerichte', exact: true }).click();
      await p.getByRole('button', { name: /Neues Gericht kochen/ }).click();
      await p.getByRole('dialog').waitFor();
    },
  },
  { id: '13-verlauf-woche', title: 'Verlauf · Woche', open: (p) => tab(p, 'Verlauf') },
  {
    id: '14-verlauf-monat',
    title: 'Verlauf · Monat',
    open: async (p) => {
      await tab(p, 'Verlauf');
      await p.getByRole('button', { name: 'Monat' }).click();
    },
  },
  {
    id: '15-verlauf-jahr',
    title: 'Verlauf · Jahr',
    open: async (p) => {
      await tab(p, 'Verlauf');
      await p.getByRole('button', { name: 'Jahr' }).click();
    },
  },
  {
    id: '16-menue',
    title: 'Menü',
    open: async (p) => {
      await p.getByRole('button', { name: 'Menü', exact: true }).click();
      await p.getByRole('heading', { name: 'Menü' }).waitFor();
    },
  },
  {
    id: '19-tagesarten',
    title: 'Tagesarten & Sollwerte',
    open: async (p) => {
      await p.getByRole('button', { name: 'Menü', exact: true }).click();
      await p.getByRole('button', { name: /Tagesarten & Sollwerte/ }).click();
    },
  },
  {
    id: '20-richtwerte-hilfe',
    title: 'Richtwerte ermitteln',
    open: async (p) => {
      await p.getByRole('button', { name: 'Menü', exact: true }).click();
      await p.getByRole('button', { name: /Tagesarten & Sollwerte/ }).click();
      await p.getByRole('button', { name: /Richtwerte/ }).click();
      await p.getByRole('dialog').waitFor();
    },
  },
];

async function tab(page, name) {
  await page
    .getByRole('navigation', { name: 'Bereiche' })
    .getByRole('button', { name })
    .or(page.getByRole('navigation', { name: 'Bereiche' }).getByRole('link', { name }))
    .first()
    .click();
}

/** Fresh start on "Heute"; a reload may land on the login screen, then log in again. */
async function home(page) {
  await page.goto(BASE);
  const today = page.getByRole('button', { name: 'Hinzufügen', exact: true });
  const loginButton = page.getByRole('button', { name: 'Einloggen' });
  await today.or(loginButton).first().waitFor();
  if (await loginButton.isVisible()) {
    await login(page);
  }
  await today.waitFor();
}

async function login(page) {
  await page.goto(BASE);
  await page.getByLabel('Username').fill(USER);
  await page.getByLabel('Passwort').fill(PASSWORD);
  await page.getByRole('button', { name: 'Einloggen' }).click();
  await page.getByRole('heading', { level: 1 }).waitFor();
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const done = [];
const failed = [];
for (const theme of ['light', 'dark']) {
  mkdirSync(join(OUT, theme), { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: theme,
    locale: 'de-DE',
    timezoneId: 'Europe/Berlin',
    reducedMotion: 'reduce',
    ignoreHTTPSErrors: host.endsWith('.ddev.site'),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  // Login screen first, before the session exists.
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Einloggen' }).waitFor();
  await page.waitForTimeout(1600); // logo animation (DESIGN.md §8)
  await page.screenshot({ path: join(OUT, theme, '02-login.png') });
  done.push(`${theme}/02-login`);
  for (const screen of SCREENS) {
    try {
      await home(page);
      await screen.open(page);
      await page.waitForTimeout(900);
      await page.screenshot({ path: join(OUT, theme, `${screen.id}.png`), fullPage: true });
      done.push(`${theme}/${screen.id}`);
    } catch (error) {
      failed.push(
        `${theme}/${screen.id}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`,
      );
    }
  }
  await context.close();
}
await browser.close();

const rows = [{ id: '02-login', title: 'Login' }, ...SCREENS]
  .map(
    (s) =>
      `<li><span>${s.id.slice(0, 2)} · ${s.title}</span><a href="light/${s.id}.png"><img src="light/${s.id}.png" alt="${s.title}, hell" loading="lazy"></a><a href="dark/${s.id}.png"><img src="dark/${s.id}.png" alt="${s.title}, dunkel" loading="lazy"></a></li>`,
  )
  .join('\n');
writeFileSync(
  join(OUT, 'index.html'),
  `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Primed Screens</title>
<style>body{font-family:system-ui,sans-serif;margin:32px auto;max-width:960px;padding:0 16px;background:#d8d2c8;color:#2e2721}ul{list-style:none;padding:0;display:grid;gap:28px}li{display:grid;grid-template-columns:1fr 1fr;gap:12px}li span{grid-column:1/-1;font-weight:700}img{width:100%;border-radius:18px;display:block}</style></head>
<body><h1>Primed · Screens</h1><p>Aufnahmen der App (Stand ${new Date().toISOString().slice(0, 10)}), Demo-Konto mit Beispieldaten, erzeugt mit <code>npm run screens</code> (D-210). Screen 18 (PWA-Installation) ist eine Doku-Grafik: <a href="light/18-pwa-installation.html">hell</a> · <a href="dark/18-pwa-installation.html">dunkel</a>.</p>
<ul>
${rows}
</ul></body></html>
`,
);

console.log(`Gespeichert: ${String(done.length)} Aufnahmen.`);
if (failed.length > 0) {
  console.log(`Nicht geklappt (${String(failed.length)}):\n  ${failed.join('\n  ')}`);
  process.exitCode = 1;
}
