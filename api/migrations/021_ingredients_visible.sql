-- 021_ingredients_visible: foods created in the dish editor were stored as type "ingredient" and therefore
-- missing from the quick add search and "Häufig" (10.6, D-193). New ones are products now; existing
-- ingredients of all users become products; the type "Zutat" stays available when chosen on purpose.

UPDATE foods SET type = 'product' WHERE type = 'ingredient';

INSERT INTO schema_migrations (version, applied_at) VALUES ('021_ingredients_visible', UTC_TIMESTAMP());
