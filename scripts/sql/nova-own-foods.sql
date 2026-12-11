-- NOVA export (roadmap 14.4): products of one user without a NOVA group, as input for bin/nova-set.php.
-- Read only. Run in phpMyAdmin, then "Exportieren" → format JSON (or copy the table).
-- The user id is written into the query (line WHERE f.user_id = 1): phpMyAdmin's export re-runs only the
-- SELECT, so a session variable set before it would be empty.
-- Supplements are left out: they never count towards the rating.

SELECT
    f.id,
    f.name,
    f.brand,
    f.category,
    f.source,
    f.basis,
    f.kcal                                                               AS kcal_pro_basis,
    (f.deleted_at IS NOT NULL)                                           AS geloescht,
    (SELECT COUNT(*) FROM entries e WHERE e.user_id = f.user_id AND e.food_id = f.id) AS eintraege,
    (SELECT ROUND(SUM(e.kcal)) FROM entries e WHERE e.user_id = f.user_id AND e.food_id = f.id) AS kcal_eingetragen,
    (SELECT COUNT(*) FROM dish_ingredients i JOIN dishes d ON d.id = i.dish_id
      WHERE d.user_id = f.user_id AND i.food_id = f.id)                  AS in_gerichten
FROM foods f
WHERE f.user_id = 1
  AND f.nova_group IS NULL
  AND f.category <> 'supplements'
ORDER BY kcal_eingetragen DESC, f.name;
