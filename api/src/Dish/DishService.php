<?php

declare(strict_types=1);

namespace Primed\Dish;

use Primed\Day\DayService;
use Primed\Food\FoodRepository;
use Primed\Food\Processing;
use Primed\Food\Units;
use Primed\Http\HttpException;
use Primed\Http\Input;
use Primed\Support\Clock;

/**
 * Meal prep (BRIEFING §8, D-046, D-118, D-246): ingredients are snapshotted when the dish is saved; the dish is split
 * evenly into portions or taken by weight; what is left is derived from the shares of the logged entries; dishes stay
 * editable; archived dishes can be cooked again.
 */
final class DishService
{
    public const MAX_INGREDIENTS = 40;
    public const MAX_WEIGHT_G = 20000;
    /** Upper bounds of the whole dish after rescaling, well below DECIMAL(9,1) / DECIMAL(9,4). */
    private const MAX_WHOLE_G = 1000000;
    private const MAX_WHOLE_PORTIONS = 10000;

    public function __construct(
        private readonly DishRepository $dishes,
        private readonly FoodRepository $foods,
        private readonly DayService $days,
        private readonly Clock $clock,
    ) {
    }

    /**
     * @return list<Dish>
     */
    public function list(int $userId, string $status): array
    {
        return array_values(array_filter(
            $this->dishes->all($userId),
            static fn (Dish $d): bool => $status === 'active' ? $d->status() === 'active' : $d->status() !== 'active',
        ));
    }

    public function get(int $userId, int $id): Dish
    {
        return $this->dishes->find($userId, $id, true) ?? throw HttpException::notFound();
    }

    /**
     * @param 'portions'|'weight' $split
     * @param float $amount whole dish: portions (half steps) or grams of the cooked dish
     * @param list<array{foodId: int, amount: float, unit: string}> $ingredients
     */
    public function create(
        int $userId,
        string $name,
        string $split,
        float $amount,
        array $ingredients,
        ?int $basedOn,
    ): Dish {
        self::assertAmount($split, $amount);
        if ($basedOn !== null) {
            $this->get($userId, $basedOn);
        }
        [$list, $totals, $processing] = $this->resolve($userId, $ingredients);
        $id = $this->dishes->create(
            $userId,
            $name,
            $this->days->today($userId),
            $split === 'weight' ? DishSplit::weight($amount) : DishSplit::portions($amount),
            $totals,
            $processing,
            $list,
            $basedOn,
            $this->clock->now(),
        );

        return $this->get($userId, $id);
    }

    /**
     * Dishes stay editable (D-046). The amount describes what is LEFT (D-246, F3): portions left or the weight of
     * the rest; with nothing eaten yet that is the whole dish. Logged entries and their snapshots never change.
     * - same split, less left than computed (after something was eaten): the difference counts as gone (given away,
     *   eaten without logging); values per portion / per 100 g stay;
     * - otherwise (more left, nothing eaten yet, or a switch of the split): the whole dish is rescaled from the rest,
     *   so the values per portion / per 100 g follow ("Rest portionieren", "Rest wiegen").
     *
     * @param 'portions'|'weight' $split
     * @param list<array{foodId: int, amount: float, unit: string}> $ingredients
     */
    public function update(int $userId, int $id, string $name, string $split, float $left, array $ingredients): Dish
    {
        $dish = $this->get($userId, $id);
        $leftShare = $dish->leftShare();
        if ($leftShare <= 0) {
            throw Input::invalid('Von diesem Gericht ist nichts mehr übrig.');
        }
        $removed = $dish->removedShare;
        $sameSplit = $split === $dish->split;
        $current = $split === 'weight' ? $dish->weightLeftG() : $dish->portionsLeft();
        $whole = $split === 'weight' ? $dish->weightG : $dish->portionsTotal;
        if ($sameSplit && $current !== null && $whole !== null && abs($current - $left) < 0.05) {
            // Unchanged rest (e.g. only the name or ingredients changed): keep the exact scale.
            $scale = $whole;
        } else {
            self::assertAmount($split, $left);
            if ($sameSplit && $whole !== null && $whole > 0 && $leftShare < 1 - Dish::EPSILON && $left < $current) {
                $scale = $whole;
                $removed += $leftShare - $left / $whole;
            } else {
                $scale = $left / $leftShare;
            }
        }
        // A tiny rest rescaled to a big amount would overflow the columns (security audit 15.1): a clear 422 instead.
        if ($scale > ($split === 'weight' ? self::MAX_WHOLE_G : self::MAX_WHOLE_PORTIONS)) {
            throw Input::invalid('So viel kann nicht mehr übrig sein. Prüf den Rest oder entsorge ihn.');
        }
        [$list, $totals, $processing] = $this->resolve($userId, $ingredients);
        $this->dishes->update(
            $userId,
            $id,
            $name,
            $split === 'weight' ? DishSplit::weight($scale) : DishSplit::portions($scale),
            $removed,
            $totals,
            $processing,
            $list,
            $this->clock->now(),
        );

        return $this->get($userId, $id);
    }

    /** "Rest entsorgen": moves the dish to the archive without entries. */
    public function discard(int $userId, int $id): Dish
    {
        $this->get($userId, $id);
        $this->dishes->discard($userId, $id, $this->clock->now());

        return $this->get($userId, $id);
    }

    /**
     * A new entry: portions (half steps) of a dish split by portions, or grams of a dish split by weight.
     * Not more than is left; asking for the rest within rounding takes exactly the rest.
     *
     * @param 'portion'|'g' $unit
     * @return array{dish: Dish, amount: float, share: float,
     *     nutrients: array{kcal: float, protein: float, carbs: float,
     *     sugar: float, fat: float}, processing: array{min: float, proc: float, upf: float, sport: float}}
     */
    public function take(int $userId, int $dishId, string $unit, float $amount): array
    {
        $dish = $this->dishes->find($userId, $dishId) ?? throw HttpException::notFound();
        if ($unit === 'portion') {
            if ($dish->split !== 'portions' || $dish->portionsTotal === null) {
                throw Input::invalid('Dieses Gericht wird nach Gewicht eingetragen.');
            }
            self::assertEntryAmount($unit, $amount);
            $share = $amount / $dish->portionsTotal;
            $tolerance = 0.001 / $dish->portionsTotal;
        } else {
            if ($dish->split !== 'weight' || $dish->weightG === null) {
                throw Input::invalid('Dieses Gericht wird in Portionen eingetragen.');
            }
            self::assertEntryAmount($unit, $amount);
            $share = $amount / $dish->weightG;
            $tolerance = 0.5 / $dish->weightG;
        }
        $left = $dish->leftShare();
        if ($left <= 0 || $share > $left + $tolerance) {
            throw Input::invalid(
                $unit === 'g' ? 'So viel ist nicht mehr übrig.' : 'So viele Portionen sind nicht mehr übrig.',
            );
        }
        if ($share > $left) {
            // "Rest" within rounding: exactly what is left.
            $share = $left;
            $amount = $unit === 'g' ? round($left * $dish->weightG, 1) : $amount;
        }

        return [
            'dish' => $dish,
            'amount' => $amount,
            'share' => $share,
            'nutrients' => $dish->scaled($share),
            'processing' => Processing::scale($dish->processing, $share),
        ];
    }

    /**
     * Changing the amount of an existing entry: checks the new share against what is left. Less is always fine.
     */
    public function assertShareAvailable(int $userId, int $dishId, float $newShare, float $oldShare): void
    {
        if ($newShare <= $oldShare + Dish::EPSILON) {
            return;
        }
        $dish = $this->dishes->find($userId, $dishId) ?? throw HttpException::notFound();
        if ($dish->discarded || $newShare > $dish->leftShare() + $oldShare + 0.0005) {
            throw Input::invalid('So viel ist nicht mehr übrig.');
        }
    }

    /**
     * @param 'portion'|'g' $unit
     */
    public static function assertEntryAmount(string $unit, float $amount): void
    {
        if ($unit === 'portion' && ($amount <= 0 || !self::isHalfStep($amount))) {
            throw Input::invalid('Portionen gehen in Schritten von 0,5.');
        }
        if ($unit === 'g' && ($amount < 1 || $amount > self::MAX_WEIGHT_G)) {
            throw Input::invalid('Bitte gib eine Menge ab 1 g ein.');
        }
    }

    /**
     * @param list<array{foodId: int, amount: float, unit: string}> $items
     * @return array{0: list<DishIngredient>,
     *     1: array{kcal: float, protein: float, carbs: float, sugar: float, fat: float},
     *     2: array{min: float, proc: float, upf: float, sport: float}}
     */
    private function resolve(int $userId, array $items): array
    {
        if ($items === [] || count($items) > self::MAX_INGREDIENTS) {
            throw Input::invalid(sprintf('Ein Gericht braucht 1 bis %d Zutaten.', self::MAX_INGREDIENTS));
        }
        $list = [];
        $totals = ['kcal' => 0.0, 'protein' => 0.0, 'carbs' => 0.0, 'sugar' => 0.0, 'fat' => 0.0];
        $processing = Processing::zero();
        foreach ($items as $item) {
            $food = $this->foods->findAny($userId, $item['foodId']) ?? throw HttpException::notFound();
            $quantity = Units::toQuantity(
                $food->basis,
                $item['unit'],
                $item['amount'],
                $food->packageAmount,
                $food->pieceWeight,
            );
            $nutrients = Units::nutrients($food->basis, $food->perBasis(), $quantity);
            $list[] = new DishIngredient(
                $food->id,
                $food->name,
                $food->type,
                $item['amount'],
                $item['unit'],
                round($quantity, 2),
                $nutrients,
            );
            foreach ($totals as $key => $value) {
                $totals[$key] = round($value + $nutrients[$key], 1);
            }
            $processing = Processing::add($processing, $food->processing($nutrients['kcal']));
        }

        return [$list, $totals, $processing];
    }

    /**
     * Whole dish when created, or what is left when edited.
     *
     * @param 'portions'|'weight' $split
     */
    private static function assertAmount(string $split, float $amount): void
    {
        if ($split === 'weight') {
            if ($amount < 1 || $amount > self::MAX_WEIGHT_G) {
                throw Input::invalid('Gewicht: 1 bis 20.000 g.');
            }
        } elseif ($amount < 0.5 || $amount > 50 || !self::isHalfStep($amount)) {
            throw Input::invalid('Portionen: 0,5 bis 50 in Schritten von 0,5.');
        }
    }

    private static function isHalfStep(float $value): bool
    {
        return abs($value * 2 - round($value * 2)) < 0.0001;
    }
}
