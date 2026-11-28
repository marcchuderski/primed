-- 023_nova_curated: NOVA group for products of the live library that Open Food Facts lists without one and
-- without a usable ingredient list (D-196). Classified by hand from product name and type, following the NOVA
-- definitions (Monteiro et al. 2019) and how OFF classifies comparable products. Only rows without a value;
-- matched by barcode, so on other installations it only affects the same products.
-- Left open on purpose: Ananas (fresh or canned?), Pankomehl and Mischbrot (vary by maker), 4337256064910
-- (not in OFF).

-- 1: unprocessed (milk, fresh minced meat, frozen vegetables, dried pasta from durum wheat)
UPDATE foods SET nova_group = 1 WHERE nova_group IS NULL AND barcode IN (
    '4025839043154', -- Sachsen Milch 1,5 %
    '4063367109041', -- Putenhack
    '4316268639453', -- Broccoli
    '8001740722421'  -- Fusilli No. 99
);

-- 2: culinary ingredients on their own
UPDATE foods SET nova_group = 2 WHERE nova_group IS NULL AND barcode IN (
    '4056489666318', -- Sonnenblumenöl
    '4388840217595'  -- Zucker (Raffinade)
);

-- 3: processed (organic wholemeal rolls: flour, water, yeast, salt; no emulsifiers allowed in organic baking aids)
UPDATE foods SET nova_group = 3 WHERE nova_group IS NULL AND barcode IN (
    '4260248720009'  -- Bio-Vollkorn Brötchen
);

-- 4: ultra-processed (biscuits, flavoured snacks, protein products with sweeteners/thickeners, cured sausage
-- with dextrose/phosphates, diet soft drink, ice cream, oyster sauce with flavour enhancer and thickener)
UPDATE foods SET nova_group = 4 WHERE nova_group IS NULL AND barcode IN (
    '4005561007525', -- Keks Freunde Vanille
    '4013423920073', -- Makkaroni Chips
    '4016623486691', -- Thüringer Rostbratwurst
    '4065019005527', -- Milsani Protein
    '4311501149430', -- Crunchy Chips Smoky Paprika
    '4335619171169', -- Traditions Edelsalami
    '4335619230552', -- High Protein Joghurt Erdbeere + Crisp
    '5099873026083', -- Jack Daniel's Cola Zero
    '5900130045047', -- Biscoff Sticks
    '8850206251865'  -- Oyster Sauce
);

INSERT INTO schema_migrations (version, applied_at) VALUES ('023_nova_curated', UTC_TIMESTAMP());
