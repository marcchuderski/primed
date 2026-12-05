-- 027_body_weights: weight as start, current and goal (D-217) plus everyday activity for the energy balance (D-218).
-- body_weights keeps every change of the current weight with its logical date (one value per day), so each
-- period of the history uses the weight that was valid then. Weights now take one decimal (0.1 kg).
-- Switching the weight off (body_weight_kg = NULL) keeps start, goal and history; deleting the account
-- removes everything (cascade).

CREATE TABLE body_weights (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    date DATE NOT NULL COMMENT 'logical day',
    weight_kg DECIMAL(4,1) NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_body_weights_user_date (user_id, date),
    CONSTRAINT fk_body_weights_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE user_settings
    MODIFY COLUMN body_weight_kg DECIMAL(4,1) NULL DEFAULT NULL,
    ADD COLUMN start_weight_kg DECIMAL(4,1) NULL DEFAULT NULL AFTER body_weight_kg,
    ADD COLUMN start_weight_date DATE NULL DEFAULT NULL AFTER start_weight_kg,
    ADD COLUMN goal_weight_kg DECIMAL(4,1) NULL DEFAULT NULL AFTER start_weight_date,
    ADD COLUMN activity_level ENUM('sitting', 'standing', 'heavy') NOT NULL DEFAULT 'sitting' AFTER sex;

-- Existing weights become start and current, dated with the last change of the settings (D-217).
INSERT INTO body_weights (user_id, date, weight_kg, created_at, updated_at)
SELECT user_id, DATE(updated_at), body_weight_kg, UTC_TIMESTAMP(), UTC_TIMESTAMP()
  FROM user_settings WHERE body_weight_kg IS NOT NULL;
UPDATE user_settings
   SET start_weight_kg = body_weight_kg, start_weight_date = DATE(updated_at)
 WHERE body_weight_kg IS NOT NULL;

INSERT INTO schema_migrations (version, applied_at) VALUES ('027_body_weights', UTC_TIMESTAMP());
