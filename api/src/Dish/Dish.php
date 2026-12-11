<?php

declare(strict_types=1);

namespace Primed\Dish;

/**
 * A meal prep dish, split by portions or by weight (D-246). The whole dish is portionsTotal portions or weightG grams;
 * entries take a share of it, so what is left never depends on the unit an entry was logged in.
 */
final class Dish
{
    /** Shares below this count as eaten up (rounding of DECIMAL(10,8) sums). */
    public const EPSILON = 0.000001;

    /**
     * @param 'portions'|'weight' $split
     * @param array{kcal: float, protein: float, carbs: float, sugar: float, fat: float} $totals whole dish
     * @param list<DishIngredient> $ingredients empty in list views
     */
    public function __construct(
        public readonly int $id,
        public readonly string $name,
        public readonly string $cookedOn,
        public readonly string $split,
        public readonly ?float $portionsTotal,
        public readonly ?float $weightG,
        /** Sum of the shares of all entries of this dish. */
        public readonly float $eatenShare,
        public readonly array $totals,
        public readonly bool $discarded,
        public readonly ?int $basedOnDishId,
        public readonly array $ingredients = [],
        /** @var array{min: float, proc: float, upf: float, sport: float} kcal of the whole dish by processing (D-190) */
        public readonly array $processing = ['min' => 0.0, 'proc' => 0.0, 'upf' => 0.0, 'sport' => 0.0],
        /** Grams of the latest entry logged by weight, the default for the next one (D-246). */
        public readonly ?float $lastGrams = null,
        /** Part that went away without an entry (less left than computed, F3). */
        public readonly float $removedShare = 0.0,
    ) {
    }

    /** Part of the whole dish that is left (0 when discarded or eaten up). */
    public function leftShare(): float
    {
        $left = 1.0 - $this->eatenShare - $this->removedShare;

        return $this->discarded || $left < self::EPSILON ? 0.0 : $left;
    }

    public function portionsLeft(): ?float
    {
        return $this->split === 'portions' && $this->portionsTotal !== null
            ? round($this->leftShare() * $this->portionsTotal, 1)
            : null;
    }

    public function weightLeftG(): ?float
    {
        return $this->split === 'weight' && $this->weightG !== null
            ? round($this->leftShare() * $this->weightG)
            : null;
    }

    /** active (something left), archived (eaten up) or discarded ("Rest entsorgen"). */
    public function status(): string
    {
        if ($this->discarded) {
            return 'discarded';
        }
        $left = $this->split === 'weight' ? ($this->weightLeftG() ?? 0.0) >= 1 : ($this->portionsLeft() ?? 0.0) > 0;

        return $left ? 'active' : 'archived';
    }

    /**
     * @return array{kcal: float, protein: float, carbs: float, sugar: float, fat: float}|null
     */
    public function perPortion(): ?array
    {
        return $this->split === 'portions' && $this->portionsTotal !== null && $this->portionsTotal > 0
            ? $this->scaled(1 / $this->portionsTotal)
            : null;
    }

    /**
     * @return array{kcal: float, protein: float, carbs: float, sugar: float, fat: float}|null
     */
    public function per100g(): ?array
    {
        return $this->split === 'weight' && $this->weightG !== null && $this->weightG > 0
            ? $this->scaled(100 / $this->weightG)
            : null;
    }

    /**
     * Nutrients of a share of the whole dish, from the totals to avoid double rounding.
     *
     * @return array{kcal: float, protein: float, carbs: float, sugar: float, fat: float}
     */
    public function scaled(float $share): array
    {
        return array_map(static fn (float $v): float => round($v * $share, 1), $this->totals);
    }

    /**
     * @return array<string, mixed>
     */
    public function toPublic(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'cookedOn' => $this->cookedOn,
            'split' => $this->split,
            // Shown as "2 von 3": after a later switch the whole dish is rarely a half step (D-246).
            'portionsTotal' => $this->split !== 'portions' || $this->portionsTotal === null
                ? null
                : round($this->portionsTotal * 2) / 2,
            'portionsLeft' => $this->portionsLeft(),
            'weightG' => $this->split !== 'weight' || $this->weightG === null ? null : round($this->weightG),
            'weightLeftG' => $this->weightLeftG(),
            'leftShare' => round($this->leftShare(), 6),
            'lastGrams' => $this->lastGrams,
            'status' => $this->status(),
            'totals' => $this->totals,
            'perPortion' => $this->perPortion(),
            'per100g' => $this->per100g(),
            'basedOnDishId' => $this->basedOnDishId,
            'ingredients' => array_map(static fn (DishIngredient $i): array => $i->toPublic(), $this->ingredients),
        ];
    }
}
