# Deployment (Plesk, manuell per SFTP)

Wird von Claude Code mit jedem Schritt präzisiert (Befehle, Dateilisten, Migrationen). Laufender Betrieb (User-CLI, Backups, Logs, Störungen): [`BETRIEB.md`](BETRIEB.md). Anleitung für Nutzer: [`ANLEITUNG.md`](ANLEITUNG.md).

## Einmalig einrichten

1. Subdomain `primed.dev-pfeffermond.de` in Plesk anlegen, **Let's Encrypt** aktivieren, HTTPS-Weiterleitung an.
2. PHP 8.3 wählen (Erweiterungen: pdo_mysql, mbstring, sodium, curl), `display_errors` aus (auch serverseitig nötig: Parse-Fehler entstehen, bevor `bootstrap.php` es abschalten kann). CLI per SSH immer mit `/opt/plesk/php/8.3/bin/php` (das Standard-`php` kann eine andere Version sein).
3. Datenbank (MariaDB 10.11) anlegen, **tägliches DB-Backup** in Plesk einrichten. Zwei DB-User (Least Privilege):
   - `primed_app` (für `.env`): nur `SELECT, INSERT, UPDATE, DELETE`.
   - Migrationen: über phpMyAdmin (Plesk-Admin) oder einen zweiten User mit zusätzlich `CREATE, ALTER, INDEX, REFERENCES, DROP`, der **nicht** in der `.env` steht.
4. Ordner `primed-app/` **neben** `httpdocs/` anlegen (nicht darin).
5. `.env` aus `api/.env.example` erstellen, ausfüllen, nach `primed-app/.env` hochladen (Rechte `600`). `APP_KEY` neu erzeugen: `php -r 'echo base64_encode(random_bytes(32)), PHP_EOL;'`. `ALLOWED_ORIGINS` leer lassen.
6. SFTP-Zugang nutzen, **kein** unverschlüsseltes FTP. SSH ist verfügbar, Composer nicht (wird lokal ausgeführt).
7. In Plesk unter **Apache & nginx-Einstellungen** für die Subdomain: „Proxymodus“ **an**, „Intelligente Bearbeitung statischer Dateien“ **aus** und „Statische Dateien direkt durch nginx bedienen“ **aus** (beim ersten Deploy-Check bestätigt: mit der intelligenten Bearbeitung fehlten alle Sicherheits-Header) (sonst gelten die Header und Cache-Regeln aus `.htaccess` nicht für JS/CSS/Bilder/`sw.js`). Falls möglich `ServerTokens Prod` (sonst bleibt der `Server`-Header; unkritisch).
8. Ersten User anlegen: `/opt/plesk/php/8.3/bin/php primed-app/bin/user-create.php --set-password` (Username `marcch`, Display-Name „Marc“, Passwort verdeckt eingeben); für den Betreiber zusätzlich `--owner-defaults` (persönliche Wochenvorlage). Bestehende User ohne Startdaten: `bin/user-seed.php`. Freunde: ohne `--set-password` → zufälliges Startpasswort wird einmalig angezeigt. Passwort zurücksetzen: `bin/user-password.php`.

## Lokal (DDEV)

- Demo-Konto für Aufnahmen und optische Prüfung: Benutzer `demo`, Passwort `local-password`, nur in der lokalen DDEV-Datenbank (auf dem Server gibt es dieses Konto nicht; dort nie dieses Passwort verwenden). Für die Skripte stehen die Zugangsdaten zusätzlich in `.env.local` im Projektordner (`PRIMED_DEMO_USER`, `PRIMED_DEMO_PASSWORD`, per `.gitignore` ausgeschlossen, nie committen). Aufnahmen: `set -a; source ../.env.local; set +a; npm run screens` in `frontend/` (D-210).
- Aufnahmen für die optische Prüfung gegen Entwürfe: `npm run shots -- woche monat jahr` in `frontend/`, Entwürfe mit `npm run shots -- design/proposals/<ordner>/<datei>.html` (Ansichten: heute, gestern, woche, woche-prev, monat, monat-prev, jahr; `THEME=light` optional), gegen den Vite-Dev-Server, Bilder in `frontend/shots/` (gitignored), Zugangsdaten aus `.env.local` (D-235).
- Passwort lokal ändern, ohne verdeckte Eingabe: `ddev exec -s web "cd api && php -r '\$a = require \"bin/cli-bootstrap.php\"; \$a->resetPassword(\"demo\", \"<passwort>\");'"`. Auf dem Server immer `bin/user-password.php` verwenden.

## Erster Deploy-Check (einmalig, vor der Freigabe an Freunde)

1. Erstes Release nach „Jedes Release“ einspielen, alle Migrationen `001`–`017` in Reihenfolge.
2. ✓ (2026-10-19, alle ok) `scripts/check-headers.sh https://primed.dev-pfeffermond.de` vom eigenen Rechner (nicht auf dem Server): alles `ok`. Die Proben auf `.env`/`.git` wirken wie ein Angriffs-Scan; Fail2Ban (Jail `plesk-apache`, zählt die 403-Antworten) sperrt dann die eigene IP (`Failed to connect`). Den Check daher über einen Wegwerf-Anschluss laufen lassen (Handy-Hotspot) oder die eigene IP für die Dauer des Checks unter Tools & Einstellungen › IP-Adressensperre (Fail2Ban) › Vertrauenswürdige IP-Adressen eintragen und danach wieder entfernen. Gesperrt? Dort unter „Gesperrte IP-Adressen“ entsperren. (inkl. Header auf `/assets/*.js` und HTTP→HTTPS für `/api/`).
3. ✓ (2026-10-19) **Echte Client-IP prüfen** (Rate-Limit, D-061): je einmal mit falschem Passwort aus zwei verschiedenen Netzen anmelden (z. B. WLAN und Mobilfunk), dann in phpMyAdmin `SELECT HEX(ip_hash), attempted_at FROM login_attempts ORDER BY id DESC LIMIT 5;`. Die beiden Hashes **müssen verschieden** sein. Sind sie gleich, sieht Apache nur die Proxy-Adresse: in Plesk `mod_remoteip` (bzw. „Real IP“) für nginx → Apache aktivieren und erneut prüfen. Forward-Header werden in PHP bewusst nicht ausgewertet.
4. Smoke-Test auf iPhone und Android: Login, App installieren (`ANLEITUNG.md`), Theme Hell/Dunkel (startet ohne Flackern), Eintrag anlegen/löschen, Barcode-Scan mit Kamera, offline öffnen („Keine Verbindung“).
5. Trusted Types testen: in Chrome DevTools einmal mit zusätzlichem Header `Content-Security-Policy-Report-Only: require-trusted-types-for 'script'` (z. B. per Override) alle Bildschirme und den Scanner öffnen; keine Verstöße in der Konsole → Entscheidung über Aktivierung festhalten (`DECISIONS.md`).
6. Ergebnis in `SECURITY.md` (Audit-Log) eintragen.

## Jedes Release

1. Lokal: alles committet, Tests grün (`cd frontend && npm run check`, `ddev composer check`), Security Audit dokumentiert.
2. Paket bauen: `scripts/build-release.sh` → `build/release-<version>-<commit>/` mit `httpdocs/`, `primed-app/`, `migrations/`, `SHA256SUMS`, `RELEASE.txt`. Das Skript baut das Frontend, installiert die API ohne Dev-Abhängigkeiten (nur Autoloader), setzt Rechte 644/755 und bricht ab bei fehlenden Dateien, Dev-Paketen, `.env`, Source Maps, PHP im Web-Root oder möglichen Geheimnissen. Lokal geprüft: die API startet aus diesem Layout.
3. Hochladen per SFTP: Inhalt von `httpdocs/` nach `httpdocs/` (`assets/` vorher komplett leeren), Inhalt von `primed-app/` nach `primed-app/` (die `.env` und `var/log/` auf dem Server bleiben; `var/log/` muss für PHP schreibbar sein). `migrations/` wird **nicht** hochgeladen. `bin/migrate.php` ist bewusst nicht im Paket (Migrationen nur per phpMyAdmin).
4. Vorher Datenbank-Backup in Plesk. Neue Migrationen (`api/migrations/NNN_*.sql`) **in Reihenfolge** über phpMyAdmin ausführen (Datei-Inhalt im SQL-Tab). Jede Migration trägt sich selbst in `schema_migrations` ein; Stand prüfen mit `SELECT * FROM schema_migrations`.
5. Smoke-Test: Login, Heute laden, Eintrag anlegen/löschen, Barcode-Suche; `scripts/check-headers.sh https://primed.dev-pfeffermond.de` (inkl. PWA-Dateien).
   - Zum `dist/`-Inhalt gehören seit 7.3 auch `sw.js`, `manifest.webmanifest` und `pwa/` (Icons). Alles komplett ersetzen; alte `assets/` dürfen weg.
   - **Notfall: Service Worker abschalten.** `httpdocs/sw.js` durch diesen Inhalt ersetzen, dann entfernt er sich beim nächsten Aufruf selbst und löscht seine Caches:
     ```js
     self.addEventListener('install', () => self.skipWaiting());
     self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))).then(() => self.registration.unregister())));
     ```
6. `CHANGELOG.md` mit Version und Datum ergänzen.

## Ausgeführte Migrationen

| Nr. | Datei | Ausgeführt am |
|---|---|---|
| 001–011 | `001_init.sql` … `011_shake_liquids.sql` | 2026-10-19 (erster Deploy) |
| 012 | `012_lean_library.sql` | 2026-10-19 |
| 013 | `013_sauces_category.sql` | 2026-10-20 |
| 014 | `014_supplements_meals.sql` | 2026-10-20 |
| 015 | `015_reference_foods.sql` | 2026-10-20 |
| 016 | `016_categories_v2.sql` | 2026-10-20 |
| 017 | `017_recategorize_library.sql` | 2026-10-20 |
| 018 | `018_stats_excluded.sql` | 2026-11-28 (Version 1.7.0) |
| 019 | `019_body_weight_checkpoint.sql` | 2026-11-28 (Version 1.7.0) |
| 020 | `020_processing.sql` | 2026-11-28 (Version 1.7.0) |
| 021 | `021_ingredients_visible.sql` | 2026-11-28 (Version 1.7.0) |
| 022 | `022_processing_setting.sql` | 2026-11-28 (Version 1.8.0) |
| 023 | `023_nova_curated.sql` | 2026-11-28 (Version 1.8.0) |
| 024 | `024_ai.sql` | 2026-11-28 (Version 2.0.0), dazu `.env`: `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_ALLOWED_USERS` |
| 025 | `025_body_data.sql` | 2026-11-29 (Version 2.2.0) |
| 026 | `026_flex_day.sql` | offen (Version 2.3.0; Versionen 2.4.0 und 2.5.0 bringen keine eigene Migration, setzen 026 und 027 aber voraus) |
| 027 | `027_body_weights.sql` | offen (Version 2.3.0, auch für 2.4.0 und 2.5.0); übernimmt das bisherige Gewicht als Start und Aktuell. 026 und 027 in dieser Reihenfolge vor dem Upload ausführen, der neue Code setzt beide voraus |
| 028 | `028_dish_weight.sql` | offen (Version 2.6.0): Gerichte nach Gewicht; füllt `entries.dish_share` aus den bisherigen Portionen. Setzt 026 und 027 voraus; vor dem Upload ausführen, der neue Code setzt sie voraus |

**Version 2.5.0, einmalig nach dem Upload (14.4, D-244):** Export `scripts/sql/nova-own-foods.sql` in phpMyAdmin ausführen (nur lesend), daraus die geprüfte Zuordnung als JSON (`{"userId": 1, "foods": [{"id": 12, "name": "Döner", "nova": 4}]}`) per SFTP nach `primed-app/var/` legen, dann `/opt/plesk/php/8.3/bin/php primed-app/bin/nova-set.php primed-app/var/<datei>.json` (Probelauf, zeigt jede Änderung) und mit `--apply` ausführen. Danach die Datei wieder löschen. Keine Migration.
Alternative ohne SSH (genutzt am 11.12.2026): aus der geprüften JSON eine SQL-Datei erzeugen (gleiche Logik wie `ProcessingRefresh`: je Produkt `UPDATE … WHERE user_id AND id AND name AND nova_group IS NULL`, dann Einträge, Gerichte, Gericht-Einträge neu, alles in einer Transaktion) und in phpMyAdmin ausführen. Datei liegt nur lokal in `build/` (ignoriert), nicht im Repo. Funktioniert auch vor dem Upload von 2.5.0, das Schema ist seit `020` gleich.
