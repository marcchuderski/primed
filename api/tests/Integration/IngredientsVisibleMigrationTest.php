<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Database\Migrator;

/**
 * Migration 021 (10.6, D-193): foods stored as "ingredient" by the dish editor become products, so they show up
 * in the quick add search; everything else stays as it is.
 */
final class IngredientsVisibleMigrationTest extends DatabaseTestCase
{
    public function testIngredientsBecomeProducts(): void
    {
        $pdo = self::freshDatabase();
        $before = sys_get_temp_dir() . '/primed-migrations-' . bin2hex(random_bytes(4));
        mkdir($before);
        $files = glob(__DIR__ . '/../../migrations/0*.sql');
        self::assertNotFalse($files);
        foreach ($files as $file) {
            if (basename($file) < '021') {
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
        $userId = (int) $pdo->lastInsertId();
        $food = $pdo->prepare(
            "INSERT INTO foods (user_id, type, name, category, basis, kcal, protein, carbs, sugar, fat, source,
                                created_at, updated_at)
             VALUES (?, ?, ?, 'other', 'per_100g', 1, 1, 1, 1, 1, 'off', UTC_TIMESTAMP(), UTC_TIMESTAMP())",
        );
        foreach ([['ingredient', 'Kidneybohnen'], ['product', 'Skyr'], ['reference', 'Apfel']] as [$type, $name]) {
            $food->execute([$userId, $type, $name]);
        }

        $applied = (new Migrator($pdo, __DIR__ . '/../../migrations'))->migrate();
        self::assertSame('021_ingredients_visible', $applied[0] ?? null);

        $rows = $pdo->query('SELECT name, type FROM foods ORDER BY name');
        self::assertNotFalse($rows);
        self::assertSame(
            [
                ['name' => 'Apfel', 'type' => 'reference'],
                ['name' => 'Kidneybohnen', 'type' => 'product'],
                ['name' => 'Skyr', 'type' => 'product'],
            ],
            $rows->fetchAll(\PDO::FETCH_ASSOC),
        );
    }
}
