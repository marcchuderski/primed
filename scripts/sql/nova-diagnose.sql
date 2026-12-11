-- NOVA diagnosis (roadmap 14.1): where does the share of ultra-processed food come from?
-- Read only: SELECT statements only, nothing is written. Run in phpMyAdmin (or `ddev mysql` locally).
-- Set the username and the period in the first two lines (if every table is empty, the username is wrong); each SELECT gives one result table.
-- Shares as in the app: NOVA 4 kcal / kcal with a known NOVA group; supplements (proc_sport) are left out.

SET @uid = (SELECT id FROM users WHERE username = 'dein-username');
SET @days = 90;

-- 0) Check: which user was found, and how many entries they have in the period.
--    If user_id is NULL, the username above does not match; the list below shows the names in the database.
SELECT
    @uid                                                                 AS user_id,
    (SELECT COUNT(*) FROM entries WHERE user_id = @uid)                  AS eintraege_gesamt,
    (SELECT COUNT(*) FROM entries WHERE user_id = @uid
        AND date >= CURDATE() - INTERVAL @days DAY)                      AS eintraege_zeitraum,
    (SELECT MIN(date) FROM entries WHERE user_id = @uid)                 AS erster_tag,
    (SELECT MAX(date) FROM entries WHERE user_id = @uid)                 AS letzter_tag;

SELECT u.id, u.username, COUNT(e.id) AS eintraege
FROM users u
LEFT JOIN entries e ON e.user_id = u.id
GROUP BY u.id, u.username;

-- 1) Overview of the period: kcal by group, unknown kcal, NOVA-4 share and coverage.
SELECT
    COUNT(DISTINCT e.date)                                               AS tage,
    ROUND(SUM(e.kcal))                                                   AS kcal_gesamt,
    ROUND(SUM(e.proc_min))                                               AS nova1,
    ROUND(SUM(e.proc_proc))                                              AS nova2_3,
    ROUND(SUM(e.proc_upf))                                               AS nova4,
    ROUND(SUM(e.proc_sport))                                             AS supplements,
    ROUND(SUM(e.kcal - e.proc_min - e.proc_proc - e.proc_upf - e.proc_sport)) AS unbekannt,
    ROUND(100 * SUM(e.proc_upf) / NULLIF(SUM(e.proc_min + e.proc_proc + e.proc_upf), 0), 1) AS anteil_nova4_pct,
    ROUND(100 * SUM(e.proc_min + e.proc_proc + e.proc_upf) / NULLIF(SUM(e.kcal - e.proc_sport), 0), 1) AS abdeckung_pct
FROM entries e
WHERE e.user_id = @uid
  AND e.date >= CURDATE() - INTERVAL @days DAY;

-- 2) The 25 largest NOVA-4 sources: what, how often, where the product comes from.
SELECT
    COALESCE(d.name, f.name, e.name_snapshot)                            AS lebensmittel,
    CASE WHEN e.dish_id IS NOT NULL THEN 'gericht' ELSE COALESCE(f.source, 'ohne Produkt') END AS quelle,
    f.nova_group                                                         AS nova,
    f.barcode                                                            AS barcode,
    COUNT(*)                                                             AS eintraege,
    ROUND(SUM(e.proc_upf))                                               AS kcal_nova4,
    ROUND(100 * SUM(e.proc_upf) / NULLIF((
        SELECT SUM(e2.proc_upf) FROM entries e2
        WHERE e2.user_id = @uid AND e2.date >= CURDATE() - INTERVAL @days DAY
    ), 0), 1)                                                            AS anteil_an_nova4_pct
FROM entries e
LEFT JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
LEFT JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
WHERE e.user_id = @uid
  AND e.date >= CURDATE() - INTERVAL @days DAY
  AND e.proc_upf > 0
GROUP BY lebensmittel, quelle, nova, barcode
ORDER BY kcal_nova4 DESC
LIMIT 25;

-- 3) The 25 largest sources without a NOVA group (they lower the coverage, not the share).
SELECT
    COALESCE(d.name, f.name, e.name_snapshot)                            AS lebensmittel,
    CASE WHEN e.dish_id IS NOT NULL THEN 'gericht' ELSE COALESCE(f.source, 'ohne Produkt') END AS quelle,
    COUNT(*)                                                             AS eintraege,
    ROUND(SUM(e.kcal - e.proc_min - e.proc_proc - e.proc_upf - e.proc_sport)) AS kcal_unbekannt
FROM entries e
LEFT JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
LEFT JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
WHERE e.user_id = @uid
  AND e.date >= CURDATE() - INTERVAL @days DAY
  AND e.kcal - e.proc_min - e.proc_proc - e.proc_upf - e.proc_sport > 1
GROUP BY lebensmittel, quelle
ORDER BY kcal_unbekannt DESC
LIMIT 25;

-- 4) NOVA-4 share by source of the product (Open Food Facts, own, reference values, AI, dishes).
SELECT
    CASE WHEN e.dish_id IS NOT NULL THEN 'gericht' ELSE COALESCE(f.source, 'ohne Produkt') END AS quelle,
    ROUND(SUM(e.proc_min + e.proc_proc + e.proc_upf))                    AS kcal_bekannt,
    ROUND(SUM(e.proc_upf))                                               AS kcal_nova4,
    ROUND(100 * SUM(e.proc_upf) / NULLIF(SUM(e.proc_min + e.proc_proc + e.proc_upf), 0), 1) AS anteil_nova4_pct
FROM entries e
LEFT JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
WHERE e.user_id = @uid
  AND e.date >= CURDATE() - INTERVAL @days DAY
GROUP BY quelle
ORDER BY kcal_nova4 DESC;
