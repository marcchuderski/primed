<?php

declare(strict_types=1);

namespace Primed\Food;

use PDO;
use Primed\Support\Row;

/**
 * Sets NOVA groups of a user's own foods from a reviewed JSON list (14.4, D-244) and recomputes their past.
 * Format: {"userId": 1, "foods": [{"id": 12, "name": "Döner", "nova": 4}, ...]}; nova 1–4 or null.
 * The name must match the stored one, so a mixed-up id changes nothing.
 */
final class NovaImport
{
    public const MAX_FOODS = 2000;

    public function __construct(private readonly PDO $pdo, private readonly ProcessingRefresh $refresh)
    {
    }

    /**
     * @return array{userId: int, foods: list<array{id: int, name: string, nova: int|null}>}
     */
    public static function parse(string $json): array
    {
        try {
            $data = json_decode($json, true, 8, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new \InvalidArgumentException('Keine gültige JSON-Datei.');
        }
        if (!is_array($data) || !is_int($data['userId'] ?? null) || $data['userId'] < 1) {
            throw new \InvalidArgumentException('"userId" fehlt oder ist ungültig.');
        }
        $foods = $data['foods'] ?? null;
        if (!is_array($foods) || !array_is_list($foods) || count($foods) > self::MAX_FOODS) {
            throw new \InvalidArgumentException(
                '"foods" muss eine Liste mit höchstens ' . self::MAX_FOODS . ' Einträgen sein.',
            );
        }
        $result = [];
        foreach ($foods as $i => $food) {
            $where = sprintf('Eintrag %d', $i + 1);
            if (!is_array($food) || !is_int($food['id'] ?? null) || $food['id'] < 1) {
                throw new \InvalidArgumentException($where . ': "id" fehlt oder ist ungültig.');
            }
            if (!is_string($food['name'] ?? null) || $food['name'] === '') {
                throw new \InvalidArgumentException($where . ': "name" fehlt.');
            }
            $nova = array_key_exists('nova', $food) ? $food['nova'] : false;
            if ($nova !== null && !in_array($nova, [1, 2, 3, 4], true)) {
                throw new \InvalidArgumentException($where . ': "nova" muss 1, 2, 3, 4 oder null sein.');
            }
            $result[] = ['id' => $food['id'], 'name' => $food['name'], 'nova' => $nova];
        }

        return ['userId' => $data['userId'], 'foods' => $result];
    }

    /**
     * @param list<array{id: int, name: string, nova: int|null}> $foods
     * @param \Closure(string): void $progress
     * @return array{changed: int, unchanged: int, skipped: int}
     */
    public function apply(int $userId, array $foods, bool $dryRun, \Closure $progress): array
    {
        $find = $this->pdo->prepare('SELECT name, nova_group FROM foods WHERE user_id = ? AND id = ?');
        $counts = ['changed' => 0, 'unchanged' => 0, 'skipped' => 0];
        foreach ($foods as $food) {
            $find->execute([$userId, $food['id']]);
            $row = $find->fetch();
            $find->closeCursor();
            if (!is_array($row)) {
                $progress(sprintf('#%d %s: nicht gefunden, übersprungen', $food['id'], $food['name']));
                $counts['skipped']++;
                continue;
            }
            $stored = Row::string($row, 'name');
            if ($stored !== $food['name']) {
                $progress(sprintf(
                    '#%d: Name passt nicht („%s“ statt „%s“), übersprungen',
                    $food['id'],
                    $stored,
                    $food['name'],
                ));
                $counts['skipped']++;
                continue;
            }
            $before = ($row['nova_group'] ?? null) === null ? null : Row::int($row, 'nova_group');
            if ($before === $food['nova']) {
                $counts['unchanged']++;
                continue;
            }
            $progress(
                sprintf('#%d %s: %s → %s', $food['id'], $stored, self::label($before), self::label($food['nova'])),
            );
            if (!$dryRun) {
                $this->refresh->setNova($userId, $food['id'], $food['nova']);
            }
            $counts['changed']++;
        }

        return $counts;
    }

    private static function label(?int $nova): string
    {
        return $nova === null ? 'unbekannt' : 'NOVA ' . $nova;
    }
}
