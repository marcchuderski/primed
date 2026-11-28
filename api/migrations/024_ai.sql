-- 024_ai: photo + AI (10.8, D-197). Per-user switch (off by default; switching on is the consent) and a
-- daily counter for the limit of 5 photos per logical day. Photos are never stored.

ALTER TABLE user_settings
    ADD COLUMN ai_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER processing_enabled;

-- Foods created from a photo carry the tag "KI".
ALTER TABLE foods
    MODIFY COLUMN source ENUM('seed', 'manual', 'off', 'bls', 'ai') NOT NULL;

CREATE TABLE ai_usage (
    user_id INT UNSIGNED NOT NULL,
    day DATE NOT NULL COMMENT 'logical day',
    photos SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day),
    CONSTRAINT fk_ai_usage_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, applied_at) VALUES ('024_ai', UTC_TIMESTAMP());
