<?php

declare(strict_types=1);

namespace Primed\Food;

use Primed\Support\Row;

/**
 * Degree of processing as a kcal snapshot (10.3, D-190), stored next to the nutrients of entries and dishes:
 * min = NOVA 1 (unprocessed/minimally processed), proc = NOVA 2–3 (culinary ingredients, processed),
 * upf = NOVA 4 (ultra-processed), sport = supplements (protein powder etc.), kept out of the rating.
 * kcal without a known NOVA group are in none of the buckets.
 */
final class Processing
{
    public const KEYS = ['min', 'proc', 'upf', 'sport'];

    /**
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public static function zero(): array
    {
        return ['min' => 0.0, 'proc' => 0.0, 'upf' => 0.0, 'sport' => 0.0];
    }

    /**
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public static function split(?int $novaGroup, string $category, float $kcal): array
    {
        $result = self::zero();
        if ($category === 'supplements') {
            $result['sport'] = round($kcal, 1);
        } elseif ($novaGroup === 1) {
            $result['min'] = round($kcal, 1);
        } elseif ($novaGroup === 2 || $novaGroup === 3) {
            $result['proc'] = round($kcal, 1);
        } elseif ($novaGroup === 4) {
            $result['upf'] = round($kcal, 1);
        }

        return $result;
    }

    /**
     * @param array{min: float, proc: float, upf: float, sport: float} $a
     * @param array{min: float, proc: float, upf: float, sport: float} $b
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public static function add(array $a, array $b): array
    {
        return [
            'min' => round($a['min'] + $b['min'], 1),
            'proc' => round($a['proc'] + $b['proc'], 1),
            'upf' => round($a['upf'] + $b['upf'], 1),
            'sport' => round($a['sport'] + $b['sport'], 1),
        ];
    }

    /**
     * @param array{min: float, proc: float, upf: float, sport: float} $p
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public static function scale(array $p, float $factor): array
    {
        return [
            'min' => round($p['min'] * $factor, 1),
            'proc' => round($p['proc'] * $factor, 1),
            'upf' => round($p['upf'] * $factor, 1),
            'sport' => round($p['sport'] * $factor, 1),
        ];
    }

    /**
     * Reads the columns proc_min, proc_proc, proc_upf, proc_sport.
     *
     * @param array<mixed> $row
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public static function fromRow(array $row): array
    {
        return [
            'min' => Row::float($row, 'proc_min'),
            'proc' => Row::float($row, 'proc_proc'),
            'upf' => Row::float($row, 'proc_upf'),
            'sport' => Row::float($row, 'proc_sport'),
        ];
    }

    /** NOVA group from untrusted data (OFF, client): 1–4 or null. */
    public static function novaGroup(mixed $value): ?int
    {
        if (is_int($value) || (is_string($value) && preg_match('/^[1-4]$/D', $value) === 1)) {
            $group = (int) $value;

            return $group >= 1 && $group <= 4 ? $group : null;
        }
        if (is_float($value) && in_array($value, [1.0, 2.0, 3.0, 4.0], true)) {
            return (int) $value;
        }

        return null;
    }
}
