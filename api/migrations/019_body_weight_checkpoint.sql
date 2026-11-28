-- 019_body_weight_checkpoint: optional body weight for the pre-workout target (10.1, D-188),
-- checkpoint moves to training start - 2 h so the pre-workout meal counts towards it.

ALTER TABLE user_settings
    ADD COLUMN body_weight_kg SMALLINT UNSIGNED NULL DEFAULT NULL AFTER protein_default,
    MODIFY COLUMN checkpoint_offset_min SMALLINT UNSIGNED NOT NULL DEFAULT 120 COMMENT 'training start - 2 h';

-- Only users still on the old default; a deliberately chosen offset stays.
UPDATE user_settings SET checkpoint_offset_min = 120 WHERE checkpoint_offset_min = 180;

INSERT INTO schema_migrations (version, applied_at) VALUES ('019_body_weight_checkpoint', UTC_TIMESTAMP());
