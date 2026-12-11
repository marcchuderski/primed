<?php

declare(strict_types=1);

namespace Primed\Dish;

use DateTimeImmutable;
use PDO;
use Primed\Food\Processing;
use Primed\Support\Db;
use Primed\Support\Row;

final class DishRepository
{
    private const SELECT = 'SELECT d.id, d.name, d.cooked_on, d.split, d.portions_total, d.weight_g, d.removed_share,
            d.kcal, d.protein, d.carbs, d.sugar, d.fat, d.proc_min, d.proc_proc, d.proc_upf, d.proc_sport,
            d.discarded_at, d.based_on_dish_id,
            COALESCE((SELECT SUM(e.dish_share) FROM entries e
                       WHERE e.dish_id = d.id AND e.user_id = d.user_id AND e.kind = \'dish\'), 0) AS eaten,
            (SELECT e.amount FROM entries e
              WHERE e.dish_id = d.id AND e.user_id = d.user_id AND e.kind = \'dish\' AND e.unit = \'g\'
              ORDER BY e.date DESC, e.time_min DESC, e.id DESC LIMIT 1) AS last_grams
          FROM dishes d';

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @return list<Dish> newest first
     */
    public function all(int $userId): array
    {
        $statement = $this->pdo->prepare(self::SELECT . ' WHERE d.user_id = ? ORDER BY d.cooked_on DESC, d.id DESC');
        $statement->execute([$userId]);
        $dishes = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $dishes[] = self::hydrate($row, []);
            }
        }

        return $dishes;
    }

    public function find(int $userId, int $id, bool $withIngredients = false): ?Dish
    {
        $statement = $this->pdo->prepare(self::SELECT . ' WHERE d.user_id = ? AND d.id = ?');
        $statement->execute([$userId, $id]);
        $row = $statement->fetch();
        if (!is_array($row)) {
            return null;
        }

        return self::hydrate($row, $withIngredients ? $this->ingredients($id) : []);
    }

    /**
     * @param list<DishIngredient> $ingredients
     * @param array{kcal: float, protein: float, carbs: float, sugar: float, fat: float} $totals
     * @param array{min: float, proc: float, upf: float, sport: float} $processing
     */
    public function create(
        int $userId,
        string $name,
        string $cookedOn,
        DishSplit $split,
        array $totals,
        array $processing,
        array $ingredients,
        ?int $basedOn,
        DateTimeImmutable $now,
    ): int {
        $this->pdo->prepare(
            'INSERT INTO dishes (user_id, name, cooked_on, split, portions_total, weight_g, kcal, protein, carbs, sugar,
                                 fat, proc_min, proc_proc, proc_upf, proc_sport, based_on_dish_id, created_at,
                                 updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )->execute([
            $userId,
            $name,
            $cookedOn,
            $split->split,
            $split->portionsTotal,
            $split->weightG,
            $totals['kcal'],
            $totals['protein'],
            $totals['carbs'],
            $totals['sugar'],
            $totals['fat'],
            $processing['min'],
            $processing['proc'],
            $processing['upf'],
            $processing['sport'],
            $basedOn,
            Db::dateTime($now),
            Db::dateTime($now),
        ]);
        $id = (int) $this->pdo->lastInsertId();
        $this->insertIngredients($id, $ingredients);

        return $id;
    }

    /**
     * @param list<DishIngredient> $ingredients
     * @param array{kcal: float, protein: float, carbs: float, sugar: float, fat: float} $totals
     * @param array{min: float, proc: float, upf: float, sport: float} $processing
     */
    public function update(
        int $userId,
        int $id,
        string $name,
        DishSplit $split,
        float $removedShare,
        array $totals,
        array $processing,
        array $ingredients,
        DateTimeImmutable $now,
    ): void {
        $this->pdo->prepare(
            'UPDATE dishes SET name = ?, split = ?, portions_total = ?, weight_g = ?, removed_share = ?, kcal = ?,
                    protein = ?, carbs = ?, sugar = ?, fat = ?, proc_min = ?, proc_proc = ?, proc_upf = ?,
                    proc_sport = ?, updated_at = ?
              WHERE user_id = ? AND id = ?',
        )->execute([
            $name,
            $split->split,
            $split->portionsTotal,
            $split->weightG,
            round($removedShare, 8),
            $totals['kcal'],
            $totals['protein'],
            $totals['carbs'],
            $totals['sugar'],
            $totals['fat'],
            $processing['min'],
            $processing['proc'],
            $processing['upf'],
            $processing['sport'],
            Db::dateTime($now),
            $userId,
            $id,
        ]);
        $this->pdo->prepare('DELETE FROM dish_ingredients WHERE dish_id = ?')->execute([$id]);
        $this->insertIngredients($id, $ingredients);
    }

    public function discard(int $userId, int $id, DateTimeImmutable $now): void
    {
        $this->pdo->prepare('UPDATE dishes SET discarded_at = ? WHERE user_id = ? AND id = ? AND discarded_at IS NULL')
            ->execute([Db::dateTime($now), $userId, $id]);
    }

    /**
     * @param list<DishIngredient> $ingredients
     */
    private function insertIngredients(int $dishId, array $ingredients): void
    {
        $insert = $this->pdo->prepare(
            'INSERT INTO dish_ingredients (dish_id, food_id, sort, name_snapshot, food_type, amount, unit, quantity,
                                           kcal, protein, carbs, sugar, fat)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        );
        foreach ($ingredients as $sort => $i) {
            $insert->execute([
                $dishId,
                $i->foodId,
                $sort,
                $i->name,
                $i->foodType,
                $i->amount,
                $i->unit,
                $i->quantity,
                $i->nutrients['kcal'],
                $i->nutrients['protein'],
                $i->nutrients['carbs'],
                $i->nutrients['sugar'],
                $i->nutrients['fat'],
            ]);
        }
    }

    /**
     * @return list<DishIngredient>
     */
    private function ingredients(int $dishId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT i.food_id, i.name_snapshot, i.food_type, i.amount, i.unit, i.quantity, i.kcal, i.protein,
                    i.carbs, i.sugar, i.fat, f.basis
               FROM dish_ingredients i LEFT JOIN foods f ON f.id = i.food_id
              WHERE i.dish_id = ? ORDER BY i.sort',
        );
        $statement->execute([$dishId]);
        $list = [];
        foreach ($statement->fetchAll() as $row) {
            if (!is_array($row)) {
                continue;
            }
            $list[] = new DishIngredient(
                ($row['food_id'] ?? null) === null ? null : Row::int($row, 'food_id'),
                Row::string($row, 'name_snapshot'),
                Row::string($row, 'food_type'),
                Row::float($row, 'amount'),
                Row::string($row, 'unit'),
                Row::float($row, 'quantity'),
                self::nutrients($row),
                Row::nullableString($row, 'basis'),
            );
        }

        return $list;
    }

    /**
     * @param array<mixed> $row
     * @return array{kcal: float, protein: float, carbs: float, sugar: float, fat: float}
     */
    private static function nutrients(array $row): array
    {
        return [
            'kcal' => Row::float($row, 'kcal'),
            'protein' => Row::float($row, 'protein'),
            'carbs' => Row::float($row, 'carbs'),
            'sugar' => Row::float($row, 'sugar'),
            'fat' => Row::float($row, 'fat'),
        ];
    }

    /**
     * @param array<mixed> $row
     * @param list<DishIngredient> $ingredients
     */
    private static function hydrate(array $row, array $ingredients): Dish
    {
        return new Dish(
            Row::int($row, 'id'),
            Row::string($row, 'name'),
            Row::string($row, 'cooked_on'),
            Row::string($row, 'split') === 'weight' ? 'weight' : 'portions',
            ($row['portions_total'] ?? null) === null ? null : Row::float($row, 'portions_total'),
            ($row['weight_g'] ?? null) === null ? null : Row::float($row, 'weight_g'),
            Row::float($row, 'eaten'),
            self::nutrients($row),
            ($row['discarded_at'] ?? null) !== null,
            ($row['based_on_dish_id'] ?? null) === null ? null : Row::int($row, 'based_on_dish_id'),
            $ingredients,
            Processing::fromRow($row),
            ($row['last_grams'] ?? null) === null ? null : Row::float($row, 'last_grams'),
            Row::float($row, 'removed_share'),
        );
    }
}
