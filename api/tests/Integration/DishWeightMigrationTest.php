<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Database\Migrator;

/**
 * Migration 028 (D-246): existing dish entries get their share of the dish from portions / total portions.
 */
final class DishWeightMigrationTest extends DatabaseTestCase
{
    public function testBackfillsSharesOfExistingDishEntries(): void
    {
        $pdo = self::freshDatabase();
        $before = sys_get_temp_dir() . '/primed-migrations-' . bin2hex(random_bytes(4));
        mkdir($before);
        $files = glob(__DIR__ . '/../../migrations/0*.sql');
        self::assertNotFalse($files);
        foreach ($files as $file) {
            if (basename($file) < '028') {
                copy($file, $before . '/' . basename($file));
            }
        }
        (new Migrator($pdo, $before))->migrate();
        $copies = glob($before . '/*.sql');
        self::assertNotFalse($copies);
        array_map('unlink', $copies);
        rmdir($before);

        $pdo->exec("INSERT INTO users (username, display_name, password_hash, password_changed_at, created_at)
                    VALUES ('a', 'A', 'x', UTC_TIMESTAMP(), UTC_TIMESTAMP())");
        $pdo->exec("INSERT INTO dishes (user_id, name, cooked_on, portions_total, kcal, protein, carbs, sugar, fat,
                                        created_at, updated_at)
                    VALUES (1, 'Chili', '2026-12-01', 4, 2000, 160, 200, 20, 60, UTC_TIMESTAMP(), UTC_TIMESTAMP())");
        $entry = $pdo->prepare(
            "INSERT INTO entries (user_id, date, time_min, kind, dish_id, name_snapshot, amount, unit, quantity, kcal,
                                  protein, carbs, sugar, fat, created_at, updated_at)
             VALUES (1, '2026-12-01', 720, ?, ?, 'x', ?, ?, ?, 1, 1, 1, 1, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())",
        );
        $entry->execute(['dish', 1, 1.5, 'portion', 1.5]);
        $entry->execute(['food', null, 100, 'g', 100]);

        $applied = (new Migrator($pdo, __DIR__ . '/../../migrations'))->migrate();
        self::assertSame('028_dish_weight', $applied[0] ?? null);

        $shares = $pdo->query('SELECT kind, dish_share FROM entries ORDER BY id');
        self::assertNotFalse($shares);
        self::assertEquals([['dish', '0.37500000'], ['food', null]], $shares->fetchAll(\PDO::FETCH_NUM));
        $dish = $pdo->query('SELECT split, portions_total, weight_g, removed_share FROM dishes');
        self::assertNotFalse($dish);
        self::assertEquals([['portions', '4.0000', null, '0.00000000']], $dish->fetchAll(\PDO::FETCH_NUM));
    }
}
