-- 026_flex_day: Gönnertag (D-216). A day with a planned exception: counts in the kcal sum and the energy
-- balance, not in ratings, averages or tiles. Mutually exclusive with stats_excluded (D-180); the
-- repository clears the other flag when one is set.

ALTER TABLE days
    ADD COLUMN flex_day TINYINT(1) NOT NULL DEFAULT 0 AFTER stats_excluded;

INSERT INTO schema_migrations (version, applied_at) VALUES ('026_flex_day', UTC_TIMESTAMP());
