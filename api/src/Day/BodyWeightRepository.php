<?php

declare(strict_types=1);

namespace Primed\Day;

use DateTimeImmutable;
use PDO;
use Primed\Support\Db;
use Primed\Support\Row;

/**
 * Changes of the current body weight with their logical date (D-217), one value per day. Not shown as a list;
 * the history uses them so that every day is computed with the weight that was valid then.
 */
final class BodyWeightRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function upsert(int $userId, string $date, float $kg, DateTimeImmutable $now): void
    {
        $this->pdo->prepare(
            'INSERT INTO body_weights (user_id, date, weight_kg, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE weight_kg = VALUES(weight_kg), updated_at = VALUES(updated_at)',
        )->execute([$userId, $date, $kg, Db::dateTime($now), Db::dateTime($now)]);
    }

    /**
     * @return list<array{date: string, kg: float}> ordered by date
     */
    public function all(int $userId): array
    {
        $statement = $this->pdo->prepare('SELECT date, weight_kg FROM body_weights WHERE user_id = ? ORDER BY date');
        $statement->execute([$userId]);
        $weights = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $weights[] = ['date' => Row::string($row, 'date'), 'kg' => Row::float($row, 'weight_kg')];
            }
        }

        return $weights;
    }
}
