// Screenshots for the visual check against the approved drafts (not the reference screens, see screens.js):
// logs in with the local demo account and saves full-page PNGs of the chosen views to frontend/shots/ (gitignored).
// Usage (from frontend/): npm run shots -- woche monat jahr        Views: heute gestern ki woche woche-prev monat monat-prev jahr … produkt
//   koerperdaten shakes hinzufuegen suche (SEARCH=<text>, default Banane) gerichte (Essen › Gerichte; OPEN=<Name>
//   opens the editor of a dish, with hinzufuegen OPEN=<Name> the quantity sheet of a dish)
// Drafts: npm run shots -- design/proposals/<name>/<file>.html (path from the repo root, desktop width, no login).
// Options: OPEN=<name> taps the button whose name starts with it (e.g. an accordion) before the shot,
// THEME=light|dark (default dark), PRIMED_URL (default http://localhost:5173, the Vite dev server).
// Credentials come from the environment or ../.env.local (PRIMED_DEMO_USER, PRIMED_DEMO_PASSWORD), never the repo.
// Only local URLs are allowed, so real accounts and data never end up in a screenshot.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENV_FILE = join(HERE, '..', '..', '.env.local');
if (existsSync(ENV_FILE)) {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2];
    }
  }
}

const BASE = process.env.PRIMED_URL ?? 'http://localhost:5173';
const USER = process.env.PRIMED_DEMO_USER;
const PASSWORD = process.env.PRIMED_DEMO_PASSWORD;
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const THEME = process.env.THEME === 'light' ? 'light' : 'dark';
const OUT = join(HERE, '..', 'shots');
const VIEWS = [
  'heute',
  'gestern',
  'ki',
  'woche',
  'woche-prev',
  'monat',
  'monat-prev',
  'jahr',
  'koerperdaten',
  'shakes',
  'hinzufuegen',
  'suche',
  'produkt',
  'gerichte',
];
// Settings pages reached from the menu (16.1, 16.2).
const PAGES = { koerperdaten: /^Körperdaten/, shakes: /^Shakes/ };

const host = new URL(BASE).hostname;
if (!(host.endsWith('.ddev.site') || host === 'localhost' || host === '127.0.0.1')) {
  console.error(`Nur lokale Adressen erlaubt (DDEV oder localhost), nicht ${host}.`);
  process.exit(1);
}
if (!USER || !PASSWORD) {
  console.error(
    'PRIMED_DEMO_USER und PRIMED_DEMO_PASSWORD fehlen (.env.local, siehe docs/DEPLOYMENT.md „Lokal“).',
  );
  process.exit(1);
}
const ROOT = join(HERE, '..', '..');
const DRAFTS = join(ROOT, 'design', 'proposals');
const args = process.argv.slice(2);
const drafts = args.filter((a) => a.endsWith('.html'));
const views = args.filter((a) => !a.endsWith('.html'));
// Drafts only from design/proposals, so the tool never opens other files.
const badDraft = drafts.find(
  (d) => !resolve(ROOT, d).startsWith(DRAFTS + '/') || !existsSync(resolve(ROOT, d)),
);
if (badDraft !== undefined) {
  console.error(`Entwurf nicht gefunden oder nicht unter design/proposals: ${badDraft}`);
  process.exit(1);
}
const unknown = views.filter((v) => !VIEWS.includes(v));
if ((views.length === 0 && drafts.length === 0) || unknown.length > 0) {
  console.error(`Ansichten angeben: ${VIEWS.join(' ')}`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  for (const draft of drafts) {
    const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: THEME });
    const dpage = await dctx.newPage();
    await dpage.goto(pathToFileURL(resolve(ROOT, draft)).href);
    await dpage.waitForTimeout(800);
    const file = join(OUT, `draft-${basename(dirname(draft))}-${basename(draft, '.html')}-${THEME}.png`);
    await dpage.screenshot({ path: file, fullPage: true });
    console.log(file);
    await dctx.close();
  }
  if (views.length > 0) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      colorScheme: THEME,
      locale: 'de-DE',
      timezoneId: 'Europe/Berlin',
      ignoreHTTPSErrors: host.endsWith('.ddev.site'),
    });
    const page = await ctx.newPage();
    const add = page.getByRole('button', { name: 'Hinzufügen', exact: true });
    const loginButton = page.getByRole('button', { name: 'Einloggen' });
    await page.goto(BASE);
    await add.or(loginButton).first().waitFor();
    if (await loginButton.isVisible()) {
      await page.getByLabel('Username').fill(USER);
      await page.getByLabel('Passwort').fill(PASSWORD);
      await loginButton.click();
      await add.waitFor();
    }
    for (const view of views) {
      await page.goto(BASE);
      await add.waitFor();
      if (view === 'ki') {
        // AI estimate with an own weight typed into the field (12.27).
        await add.click();
        await page.getByRole('button', { name: 'Mit Foto und KI erfassen' }).click();
        await page.getByRole('button', { name: 'Ich gebe an' }).click();
        const weight = page.getByRole('textbox', { name: 'Gewicht' });
        await weight.click();
        await weight.fill('275');
      } else if (view === 'gestern') {
        await page.getByRole('button', { name: /anderen Tag wählen$/ }).click();
        await page.getByRole('button', { name: /^Gestern · / }).click();
        await page.getByRole('dialog').waitFor({ state: 'detached' });
      } else if (view === 'hinzufuegen' || view === 'suche' || view === 'produkt') {
        await add.click();
        if (view === 'produkt') {
          await page.getByRole('button', { name: 'Produkt anlegen' }).first().click();
        }
        if (view === 'suche') {
          await page
            .getByRole('searchbox', { name: 'Lebensmittel suchen' })
            .fill(process.env.SEARCH ?? 'Banane');
        }
      } else if (view === 'gerichte') {
        await page.getByRole('button', { name: 'Essen', exact: true }).first().click();
        await page.getByRole('button', { name: /Neues Gericht kochen/ }).waitFor();
      } else if (view in PAGES) {
        await page.getByRole('button', { name: 'Menü', exact: true }).click();
        await page.getByRole('button', { name: PAGES[view] }).click();
      } else if (view !== 'heute') {
        await page.getByRole('button', { name: 'Verlauf', exact: true }).first().click();
        await page.getByRole('button', { name: 'Woche' }).waitFor();
        if (view.startsWith('monat')) await page.getByRole('button', { name: 'Monat' }).click();
        if (view === 'jahr') await page.getByRole('button', { name: 'Jahr' }).click();
        if (view === 'monat-prev') await page.getByRole('button', { name: /Vorheriger Monat/ }).click();
        if (view === 'woche-prev') await page.getByRole('button', { name: 'Vorherige Woche' }).click();
      }
      await page.waitForTimeout(1500);
      if (process.env.OPEN) {
        const name = process.env.OPEN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        await page
          .getByRole('button', { name: new RegExp(`^${name}`) })
          .first()
          .click();
        await page.waitForTimeout(300);
      }
      const file = join(OUT, `${view}-${THEME}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log(file);
    }
  }
} finally {
  await browser.close();
}
