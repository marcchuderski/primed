-- 022_processing_setting: the processing analysis in the history can be switched off (D-195). Data keeps being
-- recorded, so switching it on again shows the whole history.

ALTER TABLE user_settings
    ADD COLUMN processing_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER shakes_enabled;

INSERT INTO schema_migrations (version, applied_at) VALUES ('022_processing_setting', UTC_TIMESTAMP());
