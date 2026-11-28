-- 020_processing: degree of processing (NOVA, 10.3, D-190).
-- foods/reference_foods: NOVA group 1–4 (NULL = unknown). entries/dishes: kcal snapshot by processing
-- (proc_min = NOVA 1, proc_proc = NOVA 2–3, proc_upf = NOVA 4, proc_sport = supplements, not rated).

ALTER TABLE foods
    ADD COLUMN nova_group TINYINT UNSIGNED NULL DEFAULT NULL AFTER fat;

ALTER TABLE reference_foods
    ADD COLUMN nova_group TINYINT UNSIGNED NULL DEFAULT NULL AFTER fat;

ALTER TABLE entries
    ADD COLUMN proc_min DECIMAL(8,1) NOT NULL DEFAULT 0 AFTER fat,
    ADD COLUMN proc_proc DECIMAL(8,1) NOT NULL DEFAULT 0 AFTER proc_min,
    ADD COLUMN proc_upf DECIMAL(8,1) NOT NULL DEFAULT 0 AFTER proc_proc,
    ADD COLUMN proc_sport DECIMAL(8,1) NOT NULL DEFAULT 0 AFTER proc_upf;

ALTER TABLE dishes
    ADD COLUMN proc_min DECIMAL(8,1) NOT NULL DEFAULT 0,
    ADD COLUMN proc_proc DECIMAL(8,1) NOT NULL DEFAULT 0,
    ADD COLUMN proc_upf DECIMAL(8,1) NOT NULL DEFAULT 0,
    ADD COLUMN proc_sport DECIMAL(8,1) NOT NULL DEFAULT 0;

-- Shared reference values (BLS), classified by the NOVA definitions (Monteiro et al. 2019, Public Health Nutr 22(5)).
-- 1: fresh fruit, vegetables, potatoes, eggs, milk, plain fermented milk (yoghurt, quark, skyr, kefir, buttermilk).
UPDATE reference_foods SET nova_group = 1 WHERE name IN (
    'Apfel', 'Banane', 'Birne', 'Orange', 'Mandarine', 'Kiwi', 'Weintrauben', 'Erdbeeren', 'Himbeeren',
    'Heidelbeeren', 'Kirschen', 'Pflaume', 'Pfirsich', 'Nektarine', 'Aprikose', 'Ananas', 'Mango', 'Wassermelone',
    'Honigmelone', 'Grapefruit', 'Granatapfel', 'Avocado', 'Feige', 'Tomate', 'Cherrytomaten', 'Gurke', 'Paprika',
    'Karotte', 'Brokkoli', 'Blumenkohl', 'Zucchini', 'Aubergine', 'Spinat', 'Kopfsalat', 'Rucola', 'Feldsalat',
    'Zwiebel', 'Champignons', 'Kohlrabi', 'Radieschen', 'Lauch', 'Spargel', 'Grüne Bohnen', 'Maiskolben',
    'Kartoffel', 'Süßkartoffel', 'Hokkaido-Kürbis', 'Magerquark', 'Speisequark 20 %', 'Speisequark 40 %',
    'Skyr natur', 'Naturjoghurt 0,1 %', 'Naturjoghurt 1,5 %', 'Naturjoghurt 3,5 %', 'Griechischer Joghurt 10 %',
    'Kefir', 'Buttermilch', 'Ei', 'Milch 1,5 %', 'Milch 3,5 %'
);
-- 2: culinary ingredients.
UPDATE reference_foods SET nova_group = 2 WHERE name IN ('Butter');
-- 3: processed: cheese, breads and rolls freshly baked from flour, water, salt, yeast/sourdough.
UPDATE reference_foods SET nova_group = 3 WHERE name IN (
    'Hüttenkäse', 'Gouda', 'Edamer', 'Emmentaler', 'Mozzarella', 'Feta', 'Parmesan',
    'Weizenbrötchen', 'Dinkelbrötchen', 'Vollkornbrötchen', 'Roggenbrötchen', 'Mehrkornbrötchen',
    'Kürbiskernbrötchen', 'Mohnbrötchen', 'Sesambrötchen', 'Laugenbrezel', 'Laugenstange', 'Laugenbrötchen',
    'Ciabatta', 'Baguette', 'Rosinenbrötchen', 'Milchbrötchen', 'Weizenmischbrot', 'Roggenmischbrot', 'Dinkelbrot',
    'Vollkornbrot', 'Roggenvollkornbrot', 'Sauerteigbrot', 'Mehrkornbrot', 'Bauernbrot'
);
-- 4: sweet pastries and cakes (fillings, glazes, margarine, emulsifiers are typical).
UPDATE reference_foods SET nova_group = 4 WHERE name IN (
    'Croissant', 'Laugencroissant', 'Berliner', 'Apfeltasche', 'Nussschnecke', 'Rosinenschnecke', 'Plunderteilchen',
    'Donut', 'Muffin', 'Amerikaner', 'Streuselkuchen', 'Käsekuchen', 'Bienenstich', 'Butterkuchen', 'Obstkuchen',
    'Marmorkuchen', 'Schwarzwälder Kirschtorte'
);
-- Left open on purpose (additives vary by product): Schlagsahne, Frischkäse Doppelrahm.

-- The users' copies of reference values, and the start milks (D-159).
UPDATE foods f JOIN reference_foods r ON r.id = f.reference_food_id
   SET f.nova_group = r.nova_group
 WHERE f.nova_group IS NULL;
UPDATE foods SET nova_group = 1 WHERE system_key IN ('milk_low', 'milk_high') AND nova_group IS NULL;

-- Cached OFF answers lack the NOVA group; they are fetched again on demand.
DELETE FROM off_cache;

INSERT INTO schema_migrations (version, applied_at) VALUES ('020_processing', UTC_TIMESTAMP());
