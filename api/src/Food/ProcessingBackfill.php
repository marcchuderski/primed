<?php

declare(strict_types=1);

namespace Primed\Food;

use PDO;
use Primed\Support\Row;

/**
 * One-off backfill for data from before 10.3 (D-190): NOVA groups of products with a barcode (from Open Food Facts)
 * and the processing snapshot of existing entries and dishes. Idempotent: only touches rows without data yet.
 * Uses the current NOVA group of the food, since older entries never stored one.
 */
final class ProcessingBackfill
{
    /** Rows with no processing yet (all buckets 0). Constant SQL fragment. */
    private const EMPTY = '%1$s.proc_min = 0 AND %1$s.proc_proc = 0 AND %1$s.proc_upf = 0 AND %1$s.proc_sport = 0';

    /** kcal of a joined row by bucket; f = foods, k = kcal column. Constant SQL, no input. */
    private const BUCKETS = "proc_min = ROUND(IF(f.category <> 'supplements' AND f.nova_group = 1, %1\$s, 0), 1),
        proc_proc = ROUND(IF(f.category <> 'supplements' AND f.nova_group IN (2, 3), %1\$s, 0), 1),
        proc_upf = ROUND(IF(f.category <> 'supplements' AND f.nova_group = 4, %1\$s, 0), 1),
        proc_sport = ROUND(IF(f.category = 'supplements', %1\$s, 0), 1)";

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * Looks up the NOVA group of every distinct barcode without one.
     *
     * @param \Closure(string): ?int $lookup barcode → NOVA group (null if unknown or not found)
     * @param \Closure(string): void $progress
     * @return array{checked: int, found: int}
     */
    public function novaFromBarcodes(\Closure $lookup, \Closure $progress): array
    {
        $statement = $this->pdo->query(
            'SELECT DISTINCT barcode FROM foods WHERE barcode IS NOT NULL AND nova_group IS NULL ORDER BY barcode',
        );
        $barcodes = $statement === false ? [] : $statement->fetchAll(PDO::FETCH_COLUMN);
        $update = $this->pdo->prepare('UPDATE foods SET nova_group = ? WHERE barcode = ? AND nova_group IS NULL');
        $found = 0;
        foreach ($barcodes as $barcode) {
            if (!is_string($barcode) || !Barcode::isValid($barcode)) {
                continue;
            }
            $nova = $lookup($barcode);
            $progress(sprintf('%s → %s', $barcode, $nova === null ? 'unbekannt' : 'NOVA ' . $nova));
            if ($nova !== null) {
                $update->execute([$nova, $barcode]);
                $found++;
            }
        }

        return ['checked' => count($barcodes), 'found' => $found];
    }

    /**
     * Fills the processing snapshot of entries and dishes that have none yet.
     *
     * @return array{food: int, dishes: int, dish: int, shake: int}
     */
    public function snapshots(): array
    {
        $food = $this->pdo->exec(
            'UPDATE entries e JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
                SET ' . sprintf(self::BUCKETS, 'e.kcal') . "
              WHERE e.kind = 'food' AND " . sprintf(self::EMPTY, 'e'),
        );

        $dishes = $this->pdo->exec(
            "UPDATE dishes d JOIN (
                SELECT i.dish_id,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group = 1, i.kcal, 0)), 1) AS m,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group IN (2, 3), i.kcal, 0)), 1) AS p,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group = 4, i.kcal, 0)), 1) AS u,
                       ROUND(SUM(IF(f.category = 'supplements', i.kcal, 0)), 1) AS s
                  FROM dish_ingredients i
                  JOIN dishes dd ON dd.id = i.dish_id
                  JOIN foods f ON f.id = i.food_id AND f.user_id = dd.user_id
                 GROUP BY i.dish_id
             ) x ON x.dish_id = d.id
                SET d.proc_min = x.m, d.proc_proc = x.p, d.proc_upf = x.u, d.proc_sport = x.s
              WHERE " . sprintf(self::EMPTY, 'd'),
        );

        $dish = $this->pdo->exec(
            "UPDATE entries e JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
                SET e.proc_min = ROUND(d.proc_min * e.amount / d.portions_total, 1),
                    e.proc_proc = ROUND(d.proc_proc * e.amount / d.portions_total, 1),
                    e.proc_upf = ROUND(d.proc_upf * e.amount / d.portions_total, 1),
                    e.proc_sport = ROUND(d.proc_sport * e.amount / d.portions_total, 1)
              WHERE e.kind = 'dish' AND d.portions_total > 0 AND " . sprintf(self::EMPTY, 'e'),
        );

        return [
            'food' => $food === false ? 0 : $food,
            'dishes' => $dishes === false ? 0 : $dishes,
            'dish' => $dish === false ? 0 : $dish,
            'shake' => $this->shakes(),
        ];
    }

    /** Shakes: milk part from the fixed liquid values (name snapshot), the rest is the protein powder. */
    private function shakes(): int
    {
        $statement = $this->pdo->query(
            "SELECT id, name_snapshot, kcal FROM entries e WHERE e.kind = 'shake' AND " . sprintf(self::EMPTY, 'e'),
        );
        $rows = $statement === false ? [] : $statement->fetchAll();
        $update = $this->pdo->prepare(
            'UPDATE entries SET proc_min = ?, proc_sport = ? WHERE id = ? AND ' . sprintf(self::EMPTY, 'entries'),
        );
        $count = 0;
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $milk = self::milkKcal(Row::string($row, 'name_snapshot'));
            if ($milk === null) {
                continue;
            }
            $kcal = Row::float($row, 'kcal');
            $update->execute([round(min($milk, $kcal), 1), round(max(0.0, $kcal - $milk), 1), Row::int($row, 'id')]);
            $count++;
        }

        return $count;
    }

    /** "Shake Groß · Milch 1,5 %" → kcal of the liquid, null if the name does not match. */
    public static function milkKcal(string $name): ?float
    {
        foreach (ShakeService::SIZES as $size => $ml) {
            foreach (ShakeService::LIQUIDS as $liquid) {
                $label = 'Shake ' . ($size === 'big' ? 'Groß' : 'Klein') . ' · ' . $liquid['label'];
                if ($name === $label) {
                    return $liquid['per100']['kcal'] * $ml / 100;
                }
            }
        }

        return null;
    }
}
