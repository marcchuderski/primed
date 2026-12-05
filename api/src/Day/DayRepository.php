<?php

declare(strict_types=1);

namespace Primed\Day;

use DateTimeImmutable;
use PDO;
use Primed\Support\Db;
use Primed\Support\Row;

final class DayRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    private const COLUMNS = 'date, day_type_id, day_type_name, is_training, training_start, duration_min,
                    target_kcal, target_protein, target_carbs, target_sugar, source, stats_excluded, flex_day';

    public function find(int $userId, string $date): ?Day
    {
        $statement = $this->pdo->prepare('SELECT ' . self::COLUMNS . ' FROM days WHERE user_id = ? AND date = ?');
        $statement->execute([$userId, $date]);
        $row = $statement->fetch();

        return is_array($row) ? self::hydrate($row) : null;
    }

    /**
     * @return list<Day> ordered by date
     */
    public function range(int $userId, string $from, string $to): array
    {
        $statement = $this->pdo->prepare(
            'SELECT ' . self::COLUMNS . ' FROM days WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date',
        );
        $statement->execute([$userId, $from, $to]);
        $days = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $days[] = self::hydrate($row);
            }
        }

        return $days;
    }

    /**
     * @param array<mixed> $row
     */
    private static function hydrate(array $row): Day
    {
        return new Day(
            Row::string($row, 'date'),
            ($row['day_type_id'] ?? null) === null ? null : Row::int($row, 'day_type_id'),
            Row::string($row, 'day_type_name'),
            Row::int($row, 'is_training') === 1,
            ($row['training_start'] ?? null) === null ? null : Row::int($row, 'training_start'),
            ($row['duration_min'] ?? null) === null ? null : Row::int($row, 'duration_min'),
            Row::int($row, 'target_kcal'),
            Row::int($row, 'target_protein'),
            Row::int($row, 'target_carbs'),
            Row::int($row, 'target_sugar'),
            Row::string($row, 'source'),
            Row::int($row, 'stats_excluded') === 1,
            Row::int($row, 'flex_day') === 1,
        );
    }

    /** Inserts or replaces the day of the user; the statistics flag of an existing row stays as it is. */
    public function save(int $userId, Day $day, DateTimeImmutable $now): void
    {
        $this->pdo->prepare(
            'INSERT INTO days (user_id, date, day_type_id, day_type_name, is_training, training_start, duration_min,
                               target_kcal, target_protein, target_carbs, target_sugar, source, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE day_type_id = VALUES(day_type_id), day_type_name = VALUES(day_type_name),
                 is_training = VALUES(is_training), training_start = VALUES(training_start),
                 duration_min = VALUES(duration_min), target_kcal = VALUES(target_kcal),
                 target_protein = VALUES(target_protein), target_carbs = VALUES(target_carbs),
                 target_sugar = VALUES(target_sugar), source = VALUES(source), updated_at = VALUES(updated_at)',
        )->execute([
            $userId,
            $day->date,
            $day->dayTypeId,
            $day->dayTypeName,
            $day->isTraining ? 1 : 0,
            $day->trainingStart,
            $day->durationMin,
            $day->targetKcal,
            $day->targetProtein,
            $day->targetCarbs,
            $day->targetSugar,
            $day->source,
            Db::dateTime($now),
            Db::dateTime($now),
        ]);
    }

    /** Sets the statistics flag of an existing day (D-180); leaving out clears a Gönnertag (D-216). */
    public function setStatsExcluded(int $userId, string $date, bool $excluded, DateTimeImmutable $now): void
    {
        $this->pdo->prepare(
            'UPDATE days SET stats_excluded = ?, flex_day = IF(?, 0, flex_day), updated_at = ?
             WHERE user_id = ? AND date = ?',
        )->execute([$excluded ? 1 : 0, $excluded ? 1 : 0, Db::dateTime($now), $userId, $date]);
    }

    /** Sets the Gönnertag flag of an existing day (D-216); marking it clears "left out" (D-180). */
    public function setFlexDay(int $userId, string $date, bool $flex, DateTimeImmutable $now): void
    {
        $this->pdo->prepare(
            'UPDATE days SET flex_day = ?, stats_excluded = IF(?, 0, stats_excluded), updated_at = ?
             WHERE user_id = ? AND date = ?',
        )->execute([$flex ? 1 : 0, $flex ? 1 : 0, Db::dateTime($now), $userId, $date]);
    }

    /**
     * @return array<string, true> dates (Y-m-d) that already have a row in [from, to]
     */
    public function existingDates(int $userId, string $from, string $to): array
    {
        $statement = $this->pdo->prepare('SELECT date FROM days WHERE user_id = ? AND date BETWEEN ? AND ?');
        $statement->execute([$userId, $from, $to]);

        $dates = [];
        foreach ($statement->fetchAll(PDO::FETCH_COLUMN) as $date) {
            if (is_string($date)) {
                $dates[$date] = true;
            }
        }

        return $dates;
    }
}
