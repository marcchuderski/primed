-- 028_dish_weight: dishes split by portions (as before) or by weight (15.1, D-246).
-- split says how the dish is taken: 'portions' (portions_total, half steps when created) or 'weight'
-- (weight_g = the whole cooked dish in g). Each dish entry stores dish_share, the part of the whole dish it took;
-- what is left is always 1 - SUM(dish_share), whatever unit the entries were logged in. Switching the split later
-- rescales the whole dish from what is left, so earlier entries (and their snapshots) stay unchanged.
-- removed_share is the part that went away without an entry (given away, eaten without logging): when less is
-- left than computed, the values per portion / per 100 g stay and the difference counts as gone (F3).
-- portions_total gets more decimals, since "N portions left" after eating part of a dish rarely gives a half step,
-- and is NULL for dishes created by weight.

ALTER TABLE dishes
    ADD COLUMN split ENUM('portions', 'weight') NOT NULL DEFAULT 'portions' AFTER cooked_on,
    MODIFY COLUMN portions_total DECIMAL(9,4) NULL DEFAULT NULL,
    ADD COLUMN weight_g DECIMAL(9,1) NULL DEFAULT NULL AFTER portions_total,
    ADD COLUMN removed_share DECIMAL(10,8) NOT NULL DEFAULT 0 AFTER weight_g;

ALTER TABLE entries
    ADD COLUMN dish_share DECIMAL(10,8) NULL DEFAULT NULL COMMENT 'part of the whole dish (kind dish)' AFTER dish_id;

-- Every existing dish entry was logged in portions of its dish.
UPDATE entries e
  JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
   SET e.dish_share = e.amount / d.portions_total
 WHERE e.kind = 'dish' AND d.portions_total > 0;

INSERT INTO schema_migrations (version, applied_at) VALUES ('028_dish_weight', UTC_TIMESTAMP());
