<?php

declare(strict_types=1);

namespace Primed\Entry;

use DateTimeImmutable;
use PDO;
use Primed\Food\Processing;
use Primed\Support\Db;
use Primed\Support\Row;

final class EntryRepository
{
    private const COLUMNS = 'e.id, e.date, e.time_min, e.kind, e.food_id, e.dish_id, e.name_snapshot, e.amount, e.unit,
        e.quantity, e.kcal, e.protein, e.carbs, e.sugar, e.fat, e.proc_min, e.proc_proc, e.proc_upf, e.proc_sport,
        e.dish_share, f.basis, f.package_amount,
        f.piece_weight';
    private const FROM = ' FROM entries e LEFT JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id ';

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @return list<Entry> unordered; callers sort by logical time
     */
    public function forDate(int $userId, string $date): array
    {
        $statement = $this->pdo->prepare('SELECT ' . self::COLUMNS . self::FROM . 'WHERE e.user_id = ? AND e.date = ?');
        $statement->execute([$userId, $date]);

        $entries = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $entries[] = self::hydrate($row);
            }
        }

        return $entries;
    }

    /**
     * Sums of the entry snapshots per logical day (history, 6.1).
     *
     * @return array<string, array{kcal: float, protein: float, carbs: float, fat: float, sugar: float, count: int,
     *     processing: array{min: float, proc: float, upf: float, sport: float}}>
     */
    public function totalsByDate(int $userId, string $from, string $to): array
    {
        $statement = $this->pdo->prepare(
            'SELECT date, SUM(kcal) AS kcal, SUM(protein) AS protein, SUM(carbs) AS carbs, SUM(fat) AS fat,
                    SUM(sugar) AS sugar, SUM(proc_min) AS proc_min, SUM(proc_proc) AS proc_proc,
                    SUM(proc_upf) AS proc_upf, SUM(proc_sport) AS proc_sport, COUNT(*) AS n
               FROM entries WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date',
        );
        $statement->execute([$userId, $from, $to]);
        $totals = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $totals[Row::string($row, 'date')] = [
                    'kcal' => Row::float($row, 'kcal'),
                    'protein' => Row::float($row, 'protein'),
                    'carbs' => Row::float($row, 'carbs'),
                    'fat' => Row::float($row, 'fat'),
                    'sugar' => Row::float($row, 'sugar'),
                    'count' => Row::int($row, 'n'),
                    'processing' => Processing::fromRow($row),
                ];
            }
        }

        return $totals;
    }

    /**
     * NOVA-4 kcal of a range by date and source (14.3, D-244): the food's or dish's current name, else the snapshot.
     *
     * @return array<string, list<array{name: string, kcal: float}>> by date
     */
    public function upfSourcesByDate(int $userId, string $from, string $to): array
    {
        $statement = $this->pdo->prepare(
            'SELECT e.date, COALESCE(d.name, f.name, e.name_snapshot) AS source, SUM(e.proc_upf) AS kcal
               FROM entries e
               LEFT JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
               LEFT JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
              WHERE e.user_id = ? AND e.date BETWEEN ? AND ? AND e.proc_upf > 0
              GROUP BY e.date, source
              ORDER BY e.date, kcal DESC',
        );
        $statement->execute([$userId, $from, $to]);
        $sources = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $sources[Row::string($row, 'date')][] = [
                    'name' => Row::string($row, 'source'),
                    'kcal' => round(Row::float($row, 'kcal'), 1),
                ];
            }
        }

        return $sources;
    }

    /**
     * Entries of a range with time and the macros the pre-workout check needs (D-215), ordered by time.
     *
     * @return array<string, list<array{timeMin: int, kcal: float, protein: float, carbs: float}>> by date
     */
    public function mealsByDate(int $userId, string $from, string $to): array
    {
        $statement = $this->pdo->prepare(
            'SELECT date, time_min, kcal, protein, carbs FROM entries
              WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, time_min, id',
        );
        $statement->execute([$userId, $from, $to]);
        $meals = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $meals[Row::string($row, 'date')][] = [
                    'timeMin' => Row::int($row, 'time_min'),
                    'kcal' => round(Row::float($row, 'kcal'), 1),
                    'protein' => round(Row::float($row, 'protein'), 1),
                    'carbs' => round(Row::float($row, 'carbs'), 1),
                ];
            }
        }

        return $meals;
    }

    public function find(int $userId, int $id): ?Entry
    {
        $statement = $this->pdo->prepare('SELECT ' . self::COLUMNS . self::FROM . 'WHERE e.user_id = ? AND e.id = ?');
        $statement->execute([$userId, $id]);
        $row = $statement->fetch();

        return is_array($row) ? self::hydrate($row) : null;
    }

    /**
     * @param array{kcal: float, protein: float, carbs: float, sugar: float, fat: float} $n
     * @param array{min: float, proc: float, upf: float, sport: float} $p
     */
    public function create(
        int $userId,
        string $date,
        int $timeMin,
        string $kind,
        ?int $foodId,
        ?int $dishId,
        string $name,
        float $amount,
        string $unit,
        float $quantity,
        array $n,
        array $p,
        DateTimeImmutable $now,
        ?float $dishShare = null,
    ): int {
        $this->pdo->prepare(
            'INSERT INTO entries (user_id, date, time_min, kind, food_id, dish_id, dish_share, name_snapshot, amount,
                                  unit, quantity, kcal, protein, carbs, sugar, fat, proc_min, proc_proc, proc_upf,
                                  proc_sport, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )->execute([
            $userId,
            $date,
            $timeMin,
            $kind,
            $foodId,
            $dishId,
            $dishShare === null ? null : round($dishShare, 8),
            $name,
            $amount,
            $unit,
            $quantity,
            $n['kcal'],
            $n['protein'],
            $n['carbs'],
            $n['sugar'],
            $n['fat'],
            $p['min'],
            $p['proc'],
            $p['upf'],
            $p['sport'],
            Db::dateTime($now),
            Db::dateTime($now),
        ]);

        return (int) $this->pdo->lastInsertId();
    }

    /**
     * @param array{kcal: float, protein: float, carbs: float, sugar: float, fat: float} $n
     * @param array{min: float, proc: float, upf: float, sport: float} $p
     */
    public function update(
        int $userId,
        int $id,
        int $timeMin,
        float $amount,
        string $unit,
        float $quantity,
        array $n,
        array $p,
        DateTimeImmutable $now,
        ?float $dishShare = null,
    ): void {
        $this->pdo->prepare(
            'UPDATE entries SET time_min = ?, amount = ?, unit = ?, quantity = ?, kcal = ?, protein = ?, carbs = ?,
                    sugar = ?, fat = ?, proc_min = ?, proc_proc = ?, proc_upf = ?, proc_sport = ?,
                    dish_share = COALESCE(?, dish_share), updated_at = ?
              WHERE user_id = ? AND id = ?',
        )->execute([
            $timeMin,
            $amount,
            $unit,
            $quantity,
            $n['kcal'],
            $n['protein'],
            $n['carbs'],
            $n['sugar'],
            $n['fat'],
            $p['min'],
            $p['proc'],
            $p['upf'],
            $p['sport'],
            $dishShare === null ? null : round($dishShare, 8),
            Db::dateTime($now),
            $userId,
            $id,
        ]);
    }

    public function delete(int $userId, int $id): void
    {
        $this->pdo->prepare('DELETE FROM entries WHERE user_id = ? AND id = ?')->execute([$userId, $id]);
    }

    /**
     * @param array<mixed> $row
     */
    private static function hydrate(array $row): Entry
    {
        return new Entry(
            Row::int($row, 'id'),
            Row::string($row, 'date'),
            Row::int($row, 'time_min'),
            Row::string($row, 'kind'),
            ($row['food_id'] ?? null) === null ? null : Row::int($row, 'food_id'),
            ($row['dish_id'] ?? null) === null ? null : Row::int($row, 'dish_id'),
            Row::string($row, 'name_snapshot'),
            Row::float($row, 'amount'),
            Row::string($row, 'unit'),
            Row::float($row, 'quantity'),
            [
                'kcal' => Row::float($row, 'kcal'),
                'protein' => Row::float($row, 'protein'),
                'carbs' => Row::float($row, 'carbs'),
                'sugar' => Row::float($row, 'sugar'),
                'fat' => Row::float($row, 'fat'),
            ],
            Row::nullableString($row, 'basis'),
            Row::nullableFloat($row, 'package_amount'),
            Row::nullableFloat($row, 'piece_weight'),
            Processing::fromRow($row),
            Row::nullableFloat($row, 'dish_share'),
        );
    }
}
