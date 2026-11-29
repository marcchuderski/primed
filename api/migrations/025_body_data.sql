-- 025_body_data: optional body data for the rating in the history (D-215): height, birth year (year only) and sex
-- for an estimate of the resting energy expenditure (Mifflin-St Jeor 1990). All NULL until the user enters them;
-- deleted with the account (user_settings cascades).

ALTER TABLE user_settings
    ADD COLUMN height_cm SMALLINT UNSIGNED NULL DEFAULT NULL AFTER body_weight_kg,
    ADD COLUMN birth_year SMALLINT UNSIGNED NULL DEFAULT NULL AFTER height_cm,
    ADD COLUMN sex ENUM('female', 'male') NULL DEFAULT NULL AFTER birth_year;

INSERT INTO schema_migrations (version, applied_at) VALUES ('025_body_data', UTC_TIMESTAMP());
