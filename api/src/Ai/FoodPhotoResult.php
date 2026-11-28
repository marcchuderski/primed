<?php

declare(strict_types=1);

namespace Primed\Ai;

use Primed\Food\FoodInput;
use Primed\Food\Processing;

/**
 * Validates and normalizes the model's answer (LLM output is untrusted, D-197): known fields only, enums from
 * fixed lists, numbers within the same limits as FoodInput and Open Food Facts, texts cleaned and shortened.
 * Anything implausible makes the whole answer unusable instead of being saved.
 */
final class FoodPhotoResult
{
    private const CONFIDENCE = ['high', 'medium', 'low'];

    /**
     * @param array<mixed> $a
     * @return array{recognized: bool, name: string, brand: string|null, category: string, basis: string,
     *     nutrients: array{kcal: float, protein: float, carbs: float, sugar: float, fat: float},
     *     portionAmount: float|null, packageAmount: float|null, novaGroup: int|null, confidence: string,
     *     reason: string, offQuery: string|null, uncertain: list<string>}|null null if nothing was recognized
     * @throws AiUnusable
     */
    public static function normalize(array $a, string $mode, ?int $weightG, bool $withPhoto = true): ?array
    {
        if (($a['recognized'] ?? null) !== true) {
            return null;
        }
        $basis = self::oneOf($a['basis'] ?? null, FoodInput::BASES) ?? 'per_100g';
        if ($mode === 'food' && $basis === 'per_unit') {
            $basis = 'per_100g';
        }
        $perUnit = $basis === 'per_unit';
        $n = is_array($a['nutrients'] ?? null) ? $a['nutrients'] : [];
        $max = $perUnit ? 500.0 : 100.0;
        $nutrients = [
            'kcal' => self::number($n['kcal'] ?? null, 0, $perUnit ? 3000 : 900),
            'protein' => self::number($n['protein'] ?? null, 0, $max),
            'carbs' => self::number($n['carbs'] ?? null, 0, $max),
            'sugar' => self::number($n['sugar'] ?? 0, 0, $max),
            'fat' => self::number($n['fat'] ?? null, 0, $max),
        ];
        $nutrients['sugar'] = min($nutrients['sugar'], $nutrients['carbs']);
        if (!$perUnit && $nutrients['protein'] + $nutrients['carbs'] + $nutrients['fat'] > 100.5) {
            throw new AiUnusable('macros above 100 g');
        }
        $portion = $weightG !== null
            ? (float) $weightG
            : self::optionalNumber($a['portionAmount'] ?? null, 1, 3000);
        if ($mode === 'label') {
            $portion = null;
        } elseif ($portion === null) {
            throw new AiUnusable('no portion');
        }
        $name = self::text($a['name'] ?? null, 80);
        if ($name === null) {
            throw new AiUnusable('no name');
        }
        $confidence = self::oneOf($a['confidence'] ?? null, self::CONFIDENCE) ?? 'low';
        if ($mode === 'food' && ($weightG === null || !$withPhoto) && $confidence === 'high') {
            $confidence = 'medium'; // an estimated amount or a description without photo is never certain
        }
        $uncertain = [];
        if (is_array($a['uncertain'] ?? null)) {
            foreach ($a['uncertain'] as $field) {
                if (is_string($field) && array_key_exists($field, $nutrients) && !in_array($field, $uncertain, true)) {
                    $uncertain[] = $field;
                }
            }
        }

        return [
            'recognized' => true,
            'name' => $name,
            'brand' => self::text($a['brand'] ?? null, 80),
            'category' => self::oneOf($a['category'] ?? null, FoodInput::CATEGORIES) ?? 'other',
            'basis' => $basis,
            'nutrients' => $nutrients,
            'portionAmount' => $portion,
            'packageAmount' => self::optionalNumber($a['packageAmount'] ?? null, 0.1, 100000),
            'novaGroup' => Processing::novaGroup($a['novaGroup'] ?? null),
            'confidence' => $confidence,
            'reason' => self::text($a['reason'] ?? null, 300) ?? '',
            'offQuery' => self::text($a['offQuery'] ?? null, 80),
            'uncertain' => $uncertain,
        ];
    }

    /**
     * @param list<string> $allowed
     */
    private static function oneOf(mixed $value, array $allowed): ?string
    {
        foreach ($allowed as $option) {
            if ($value === $option) {
                return $option;
            }
        }

        return null;
    }

    private static function number(mixed $value, float $min, float $max): float
    {
        if (!is_int($value) && !is_float($value)) {
            throw new AiUnusable('number missing');
        }
        $number = (float) $value;
        if (!is_finite($number) || $number < $min || $number > $max) {
            throw new AiUnusable('number out of range');
        }

        return round($number, 1);
    }

    private static function optionalNumber(mixed $value, float $min, float $max): ?float
    {
        if (!is_int($value) && !is_float($value)) {
            return null;
        }
        $number = (float) $value;

        return is_finite($number) && $number >= $min && $number <= $max ? round($number, 1) : null;
    }

    /** Plain text: control characters removed, whitespace collapsed, shortened; empty → null. */
    private static function text(mixed $value, int $max): ?string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            return null;
        }
        $clean = trim((string) preg_replace('/\s+/u', ' ', (string) preg_replace('/\p{C}+/u', ' ', $value)));
        if ($clean === '') {
            return null;
        }

        return mb_substr($clean, 0, $max);
    }
}
