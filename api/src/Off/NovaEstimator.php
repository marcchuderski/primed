<?php

declare(strict_types=1);

namespace Primed\Off;

/**
 * Estimates the NOVA group from a German ingredient list when Open Food Facts has none (D-196).
 * Follows the NOVA definitions (Monteiro et al. 2019, Public Health Nutr 22(5)) and the marker approach of
 * Open Food Facts: group 4 = substances rarely used in kitchens or "cosmetic" additives (flavourings,
 * flavour enhancers, colours, emulsifiers, sweeteners, thickeners, glazing/foaming agents, modified starch,
 * syrups, isolated proteins, hydrogenated fats); group 3 = salt, sugar, oil, vinegar etc. added to foods;
 * group 2 = a single culinary ingredient; group 1 = few unprocessed ingredients without any of these.
 * Returns null when the list is too unclear to say (long lists without markers, other languages).
 */
final class NovaEstimator
{
    /** E numbers of the NOVA 4 additive classes. */
    private const E_NUMBERS_4 = [
        // colours
        'e1[0-9]{2}[a-z]?',
        // emulsifiers, emulsifying salts, thickeners, gelling agents
        'e322', 'e40[0-9]', 'e41[0-9]', 'e42[0-9]', 'e43[0-6]', 'e44[0-5]', 'e47[0-9]', 'e48[0-3]', 'e49[0-5]',
        'e1[45][0-9]{2}', 'e450', 'e451', 'e452', 'e33[19]',
        // flavour enhancers
        'e6[2-5][0-9]',
        // glazing agents, anti-foaming, sweeteners
        'e90[0-9]', 'e91[0-9]', 'e95[0-9]', 'e96[0-9]',
    ];

    /** German words for NOVA 4 markers (lower case, matched as substrings). */
    private const WORDS_4 = [
        'aroma', 'geschmacksverstärker', 'farbstoff', 'emulgator', 'verdickungsmittel', 'geliermittel',
        'stabilisator', 'süßungsmittel', 'süssungsmittel', 'überzugsmittel', 'schaumverhütungsmittel',
        'trennmittel', 'backtriebmittel', 'modifizierte stärke', 'glukosesirup', 'glucosesirup',
        'glukose-fruktose-sirup', 'glucose-fructose-sirup', 'fruktosesirup', 'fructosesirup', 'invertzucker',
        'maltodextrin', 'dextrose', 'traubenzucker', 'milcheiweiß', 'milcheiweiss', 'milchprotein',
        'molkenprotein', 'molkeneiweiß', 'molkeneiweiss', 'molkenerzeugnis', 'sojaprotein', 'sojaeiweiß',
        'sojaeiweiss', 'erbsenprotein', 'weizengluten', 'kollagenhydrolysat', 'hydrolysiert', 'gehärtet',
        'umgeestert', 'maltit', 'sucralose', 'acesulfam', 'aspartam', 'steviolglycosid', 'erythrit', 'sorbit',
        'xylit', 'isomalt', 'backmittel', 'carrageen', 'xanthan', 'guarkernmehl', 'johannisbrotkernmehl',
        'lecithin', 'mono- und diglyceride', 'diphosphat', 'triphosphat', 'polyphosphat',
    ];

    /** Culinary ingredients added to foods (NOVA 2 alone, NOVA 3 as an addition). */
    private const WORDS_3 = [
        'salz', 'zucker', 'öl', 'essig', 'butter', 'honig', 'sirup', 'schmalz', 'sahne', 'käse', 'pökel', 'rauch',
    ];

    /** Typical words of German ingredient lists; without any of them the text is not trusted. */
    private const GERMAN = [
        'zutaten', 'wasser', 'salz', 'zucker', 'mehl', 'milch', 'öl', 'fleisch', 'eier', 'gewürz', 'kartoffel',
        'tomate', 'reis', 'hafer', 'weizen', 'roggen', 'dinkel', 'frucht', 'gemüse', 'joghurt', 'quark', 'rind',
        'schwein', 'hähnchen', 'pute', 'huhn', 'kakao', 'nuss', 'mandel', 'erdbeer', 'himbeer', 'apfel', 'banane',
    ];

    /**
     * Signs that OFF holds no ingredient list but other label text (nutrition table, best-before, recycling);
     * then only markers count, nothing is estimated from the rest (D-196).
     */
    private const NOT_INGREDIENTS = [
        'nährwert', 'naehrwert', 'kcal', 'kj', 'brennwert', 'energie', 'mindestens haltbar', 'haltbar bis',
        'gelber sack', 'tonne', 'www.', '.de', '.com', 'durchschnittlich',
    ];

    /** Up to this many ingredients without markers count as unprocessed (NOVA 1). */
    private const MAX_PLAIN_INGREDIENTS = 3;

    /**
     * @param list<string> $additiveTags OFF additives_tags, e.g. "en:e471"
     */
    public static function estimate(?string $ingredients, array $additiveTags = []): ?int
    {
        foreach ($additiveTags as $tag) {
            $code = strtolower(preg_replace('/^[a-z]{2}:/', '', $tag) ?? '');
            if (self::isNova4Additive($code)) {
                return 4;
            }
        }
        if ($ingredients === null) {
            return null;
        }
        $text = mb_strtolower(trim($ingredients));
        if ($text === '' || mb_strlen($text) > 3000) {
            return null;
        }
        if (preg_match_all('/\be\s?-?\s?(\d{3,4}[a-z]?)\b/u', $text, $matches) > 0) {
            foreach ($matches[1] as $number) {
                if (self::isNova4Additive('e' . $number)) {
                    return 4;
                }
            }
        }
        foreach (self::WORDS_4 as $word) {
            if (str_contains($text, $word)) {
                return 4;
            }
        }
        if (!self::looksGerman($text) || self::isLabelNoise($text)) {
            return null;
        }
        $split = preg_split('/[,;]|\s-\s/u', rtrim($text, '. '));
        $parts = array_values(array_filter(
            array_map('trim', $split === false ? [] : $split),
            static fn (string $p): bool => $p !== '',
        ));
        $culinary = array_filter($parts, self::isCulinary(...));
        if (count($parts) === 1 && count($culinary) === 1) {
            return 2;
        }
        if ($culinary !== []) {
            return 3;
        }

        return count($parts) <= self::MAX_PLAIN_INGREDIENTS ? 1 : null;
    }

    private static function isNova4Additive(string $code): bool
    {
        foreach (self::E_NUMBERS_4 as $pattern) {
            if (preg_match('/^' . $pattern . '$/D', $code) === 1) {
                return true;
            }
        }

        return false;
    }

    private static function isCulinary(string $part): bool
    {
        foreach (self::WORDS_3 as $word) {
            // As a word of its own or at the end of a compound ("Sonnenblumenöl", "Meersalz").
            $quoted = preg_quote($word, '/');
            if (preg_match('/(^|[^a-zäöüß])' . $quoted . '|' . $quoted . '($|[^a-zäöüß])/u', $part) === 1) {
                return true;
            }
        }

        return false;
    }

    private static function isLabelNoise(string $text): bool
    {
        foreach (self::NOT_INGREDIENTS as $word) {
            if (str_contains($text, $word)) {
                return true;
            }
        }

        // Long digit runs: batch numbers, barcodes, addresses.
        return preg_match('/\d{6,}/', $text) === 1;
    }

    private static function looksGerman(string $text): bool
    {
        foreach (self::GERMAN as $word) {
            if (str_contains($text, $word)) {
                return true;
            }
        }

        return false;
    }
}
