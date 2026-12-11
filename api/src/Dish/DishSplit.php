<?php

declare(strict_types=1);

namespace Primed\Dish;

/**
 * How the whole dish is measured (D-246): portionsTotal portions or weightG grams of the cooked dish.
 */
final class DishSplit
{
    /**
     * @param 'portions'|'weight' $split
     */
    private function __construct(
        public readonly string $split,
        public readonly ?float $portionsTotal,
        public readonly ?float $weightG,
    ) {
    }

    public static function portions(float $total): self
    {
        return new self('portions', round($total, 4), null);
    }

    public static function weight(float $grams): self
    {
        return new self('weight', null, round($grams, 1));
    }
}
