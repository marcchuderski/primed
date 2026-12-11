<?php

declare(strict_types=1);

namespace Primed\Food;

use PDO;
use Throwable;

/**
 * Recomputes the processing snapshot after the NOVA group or category of a food changed (14.2, D-244):
 * its food entries, the dishes that contain it and their dish entries. Uses the stored kcal of each row,
 * so nutrients stay a snapshot; only the split by processing follows the corrected group.
 */
final class ProcessingRefresh
{
    /** kcal of a joined row by bucket; f = foods. Constant SQL, no input. */
    private const BUCKETS = "proc_min = ROUND(IF(f.category <> 'supplements' AND f.nova_group = 1, %1\$s, 0), 1),
        proc_proc = ROUND(IF(f.category <> 'supplements' AND f.nova_group IN (2, 3), %1\$s, 0), 1),
        proc_upf = ROUND(IF(f.category <> 'supplements' AND f.nova_group = 4, %1\$s, 0), 1),
        proc_sport = ROUND(IF(f.category = 'supplements', %1\$s, 0), 1)";

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * Runs $change and, if it reports a change to NOVA group or category, recomputes the food, in one transaction.
     *
     * @param \Closure(): bool $change
     */
    public function around(int $userId, int $foodId, \Closure $change): void
    {
        $this->pdo->beginTransaction();
        try {
            if ($change()) {
                $this->food($userId, $foodId);
            }
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    /**
     * Sets the NOVA group of one of the user's foods and recomputes it (CLI, 14.4). False if the food is not theirs.
     */
    public function setNova(int $userId, int $foodId, ?int $novaGroup): bool
    {
        $found = false;
        $this->around($userId, $foodId, function () use ($userId, $foodId, $novaGroup, &$found): bool {
            $check = $this->pdo->prepare('SELECT 1 FROM foods WHERE user_id = ? AND id = ?');
            $check->execute([$userId, $foodId]);
            $found = $check->fetchColumn() !== false;
            if ($found) {
                $this->pdo->prepare('UPDATE foods SET nova_group = ? WHERE user_id = ? AND id = ?')
                    ->execute([$novaGroup, $userId, $foodId]);
            }

            return $found;
        });

        return $found;
    }

    /**
     * @return array{entries: int, dishes: int, dishEntries: int}
     */
    public function food(int $userId, int $foodId): array
    {
        $entries = $this->pdo->prepare(
            'UPDATE entries e JOIN foods f ON f.id = e.food_id AND f.user_id = e.user_id
                SET ' . sprintf(self::BUCKETS, 'e.kcal') . "
              WHERE e.user_id = ? AND e.food_id = ? AND e.kind = 'food'",
        );
        $entries->execute([$userId, $foodId]);

        $dishes = $this->pdo->prepare(
            "UPDATE dishes d JOIN (
                SELECT i.dish_id,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group = 1, i.kcal, 0)), 1) AS m,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group IN (2, 3), i.kcal, 0)), 1) AS p,
                       ROUND(SUM(IF(f.category <> 'supplements' AND f.nova_group = 4, i.kcal, 0)), 1) AS u,
                       ROUND(SUM(IF(f.category = 'supplements', i.kcal, 0)), 1) AS s
                  FROM dish_ingredients i
                  JOIN dishes dd ON dd.id = i.dish_id AND dd.user_id = ?
                  LEFT JOIN foods f ON f.id = i.food_id AND f.user_id = dd.user_id
                 WHERE i.dish_id IN (SELECT di.dish_id FROM dish_ingredients di WHERE di.food_id = ?)
                 GROUP BY i.dish_id
             ) x ON x.dish_id = d.id
                SET d.proc_min = x.m, d.proc_proc = x.p, d.proc_upf = x.u, d.proc_sport = x.s
              WHERE d.user_id = ?",
        );
        $dishes->execute([$userId, $foodId, $userId]);

        $dishEntries = $this->pdo->prepare(
            "UPDATE entries e JOIN dishes d ON d.id = e.dish_id AND d.user_id = e.user_id
                SET e.proc_min = ROUND(d.proc_min * e.amount / d.portions_total, 1),
                    e.proc_proc = ROUND(d.proc_proc * e.amount / d.portions_total, 1),
                    e.proc_upf = ROUND(d.proc_upf * e.amount / d.portions_total, 1),
                    e.proc_sport = ROUND(d.proc_sport * e.amount / d.portions_total, 1)
              WHERE e.user_id = ? AND e.kind = 'dish' AND d.portions_total > 0
                AND e.dish_id IN (SELECT di.dish_id FROM dish_ingredients di WHERE di.food_id = ?)",
        );
        $dishEntries->execute([$userId, $foodId]);

        return [
            'entries' => $entries->rowCount(),
            'dishes' => $dishes->rowCount(),
            'dishEntries' => $dishEntries->rowCount(),
        ];
    }
}
