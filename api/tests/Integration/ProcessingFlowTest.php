<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Food\NovaImport;
use Primed\Food\ProcessingBackfill;
use Primed\Food\ProcessingRefresh;

/**
 * Degree of processing (10.3, D-190): NOVA group on foods, kcal snapshot by processing on entries and dishes,
 * sums in the history.
 */
final class ProcessingFlowTest extends ApiTestCase
{
    public function testFoodEntriesSnapshotTheirProcessingAndScaleOnEdit(): void
    {
        $chips = $this->createFood('Chips', 'snacks', 4);
        $entry = $this->entry(['foodId' => $chips, 'amount' => 100, 'unit' => 'g']);
        self::assertSame(
            ['min' => 0.0, 'proc' => 0.0, 'upf' => 500.0, 'sport' => 0.0],
            $this->processingOf('2026-10-20'),
        );

        $patched = $this->call('PATCH', '/api/v1/entries/' . $entry, ['amount' => 50]);
        self::assertSame(200, $patched->status, $patched->body);
        $scaled = $this->processingOf('2026-10-20');
        self::assertSame(250.0, $scaled['upf']);

        // Editing the nutrients keeps the snapshot; the processing split follows only the NOVA group.
        $this->call('PATCH', '/api/v1/foods/' . $chips, ['kcal' => 100] + $this->foodBody('Chips', 'snacks'));
        self::assertSame(250.0, $this->processingOf('2026-10-20')['upf']);
    }

    public function testCorrectingTheNovaGroupRecomputesThePast(): void
    {
        $chips = $this->createFood('Chips', 'snacks', 4);
        $rice = $this->createFood('Reis', 'grains', 1);
        $other = $this->createFood('Brezel', 'snacks', 4);
        $this->entry(['foodId' => $chips, 'amount' => 100, 'unit' => 'g']);
        $this->entry(['foodId' => $other, 'amount' => 100, 'unit' => 'g']);
        $dish = $this->call('POST', '/api/v1/dishes', [
            'name' => 'Reis mit Chips', 'portions' => 2,
            'ingredients' => [
                ['foodId' => $rice, 'amount' => 100, 'unit' => 'g'],
                ['foodId' => $chips, 'amount' => 100, 'unit' => 'g'],
            ],
        ]);
        $dishData = self::json($dish)['dish'];
        self::assertIsArray($dishData);
        $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20', 'timeMin' => 720, 'dishId' => $dishData['id'], 'portions' => 1,
        ]);
        // Chips 500 + Brezel 500 + half the dish (250 rice, 250 chips).
        self::assertSame(1250.0, $this->processingOf('2026-10-20')['upf']);

        $body = $this->foodBody('Chips', 'snacks');
        $patched = $this->call('PATCH', '/api/v1/foods/' . $chips, $body + ['novaGroup' => 3]);
        self::assertSame(200, $patched->status, $patched->body);
        self::assertSame(
            ['min' => 250.0, 'proc' => 750.0, 'upf' => 500.0, 'sport' => 0.0],
            $this->processingOf('2026-10-20'),
        );

        // Unknown: the kcal drop out of every bucket.
        $this->call('PATCH', '/api/v1/foods/' . $chips, $this->foodBody('Chips', 'snacks') + ['novaGroup' => null]);
        self::assertSame(
            ['min' => 250.0, 'proc' => 0.0, 'upf' => 500.0, 'sport' => 0.0],
            $this->processingOf('2026-10-20'),
        );

        // Moving into supplements counts the food as sport.
        $this->call('PATCH', '/api/v1/foods/' . $other, $this->foodBody('Brezel', 'supplements'));
        self::assertSame(500.0, $this->processingOf('2026-10-20')['sport']);
    }

    public function testCliSetsNovaOnlyForTheUsersOwnFoods(): void
    {
        $doener = $this->createFood('Döner', 'meals', null);
        $this->entry(['foodId' => $doener, 'amount' => 100, 'unit' => 'g']);
        $refresh = new ProcessingRefresh($this->pdo);
        self::assertTrue($refresh->setNova($this->userIdOf('marcch'), $doener, 4));
        self::assertSame(500.0, $this->processingOf('2026-10-20')['upf']);
        self::assertFalse($refresh->setNova($this->userIdOf('freund'), $doener, 1));
        self::assertSame(500.0, $this->processingOf('2026-10-20')['upf']);
    }

    public function testEditingAFoodWithoutNovaGroupKeepsIt(): void
    {
        $id = $this->createFood('Haferflocken', 'grains', 1);
        $response = $this->call('PATCH', '/api/v1/foods/' . $id, $this->foodBody('Haferflocken zart', 'grains'));
        self::assertSame(200, $response->status, $response->body);
        $food = self::json($response)['food'];
        self::assertIsArray($food);
        self::assertSame(1, $food['novaGroup']);
    }

    public function testSupplementsAndUnknownFoodsAreKeptApart(): void
    {
        $powder = $this->createFood('Casein', 'supplements', 4);
        $unknown = $this->createFood('Hausgemachtes', 'meals', null);
        $this->entry(['foodId' => $powder, 'amount' => 100, 'unit' => 'g']);
        $this->entry(['foodId' => $unknown, 'amount' => 100, 'unit' => 'g']);
        self::assertSame(
            ['min' => 0.0, 'proc' => 0.0, 'upf' => 0.0, 'sport' => 500.0],
            $this->processingOf('2026-10-20'),
        );
    }

    public function testShakesCountMilkAsUnprocessedAndPowderAsSupplement(): void
    {
        $created = $this->call('POST', '/api/v1/entries/shake', [
            'date' => '2026-10-20', 'timeMin' => 600, 'shake' => 'big_milk_low',
        ]);
        self::assertSame(201, $created->status, $created->body);
        $p = $this->processingOf('2026-10-20');
        self::assertSame(188.0, $p['min']); // 400 ml milk 1.5 % (47 kcal/100 ml)
        self::assertGreaterThan(0.0, $p['sport']);
        self::assertSame(0.0, $p['upf']);
    }

    public function testHistoryListsTheNova4SourcesPerDay(): void
    {
        $chips = $this->createFood('Chips', 'snacks', 4);
        $rice = $this->createFood('Reis', 'grains', 1);
        $this->entry(['foodId' => $chips, 'amount' => 100, 'unit' => 'g']);
        $this->entry(['foodId' => $chips, 'amount' => 20, 'unit' => 'g']);
        $this->entry(['foodId' => $rice, 'amount' => 100, 'unit' => 'g']);
        $days = self::json($this->call('GET', '/api/v1/history?from=2026-10-20&to=2026-10-20'))['days'] ?? null;
        self::assertIsArray($days);
        $day = $days[0] ?? null;
        self::assertIsArray($day);
        self::assertEquals([['name' => 'Chips', 'kcal' => 600]], $day['upfSources']);

        // Only the user's own entries.
        $path = '/api/v1/history?from=2026-10-20&to=2026-10-20';
        $other = self::json($this->call('GET', $path, null, 'freund'))['days'] ?? null;
        self::assertIsArray($other);
        $first = $other[0] ?? null;
        self::assertIsArray($first);
        self::assertSame([], $first['upfSources']);
    }

    public function testDishPortionsCarryTheShareOfTheirIngredients(): void
    {
        $rice = $this->createFood('Reis', 'grains', 1);
        $sauce = $this->createFood('Fertigsauce', 'sauces', 4);
        $dish = $this->call('POST', '/api/v1/dishes', [
            'name' => 'Reis mit Sauce',
            'portions' => 2,
            'ingredients' => [
                ['foodId' => $rice, 'amount' => 200, 'unit' => 'g'],
                ['foodId' => $sauce, 'amount' => 100, 'unit' => 'g'],
            ],
        ]);
        self::assertSame(201, $dish->status, $dish->body);
        $dishData = self::json($dish)['dish'];
        self::assertIsArray($dishData);
        $created = $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20', 'timeMin' => 720, 'dishId' => $dishData['id'], 'portions' => 1,
        ]);
        self::assertSame(201, $created->status, $created->body);
        // One of two portions: half of 1000 kcal rice and 500 kcal sauce.
        self::assertSame(
            ['min' => 500.0, 'proc' => 0.0, 'upf' => 250.0, 'sport' => 0.0],
            $this->processingOf('2026-10-20'),
        );
    }

    public function testAdoptedReferenceValuesKeepTheirNovaGroup(): void
    {
        $refs = self::json($this->call('GET', '/api/v1/references?q=Croissant'))['references'] ?? null;
        self::assertIsArray($refs);
        $croissant = $refs[0] ?? null;
        self::assertIsArray($croissant);
        self::assertSame(4, $croissant['novaGroup']);
        self::assertIsInt($croissant['id']);
        $adopted = self::json($this->call('POST', '/api/v1/references/' . $croissant['id'] . '/adopt'))['food'] ?? null;
        self::assertIsArray($adopted);
        self::assertSame(4, $adopted['novaGroup']);
    }

    public function testBackfillFillsOlderDataOnce(): void
    {
        $chips = $this->createFood('Chips', 'snacks', null, '4000000000006');
        $rice = $this->createFood('Reis', 'grains', 1);
        $this->entry(['foodId' => $chips, 'amount' => 100, 'unit' => 'g']);
        $dish = $this->call('POST', '/api/v1/dishes', [
            'name' => 'Reis mit Chips', 'portions' => 2,
            'ingredients' => [
                ['foodId' => $rice, 'amount' => 100, 'unit' => 'g'],
                ['foodId' => $chips, 'amount' => 100, 'unit' => 'g'],
            ],
        ]);
        $dishData = self::json($dish)['dish'];
        self::assertIsArray($dishData);
        $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20', 'timeMin' => 720, 'dishId' => $dishData['id'], 'portions' => 1,
        ]);
        $this->call('POST', '/api/v1/entries/shake', [
            'date' => '2026-10-20', 'timeMin' => 900, 'shake' => 'small_milk_low',
        ]);
        // Data from before 10.3: no snapshot at all.
        $this->pdo->exec('UPDATE entries SET proc_min = 0, proc_proc = 0, proc_upf = 0, proc_sport = 0');
        $this->pdo->exec('UPDATE dishes SET proc_min = 0, proc_proc = 0, proc_upf = 0, proc_sport = 0');

        $backfill = new ProcessingBackfill($this->pdo);
        $looked = [];
        $result = $backfill->novaFromBarcodes(
            static function (string $barcode) use (&$looked): int {
                $looked[] = $barcode;

                return 4;
            },
            static function (string $line): void {
            },
        );
        // Our chips and the start whey (seed) have a barcode but no NOVA group yet.
        self::assertSame(['4000000000006', '4250519647234'], $looked);
        self::assertSame(2, $result['found']);
        self::assertSame(['food' => 1, 'dishes' => 1, 'dish' => 1, 'shake' => 1], $backfill->snapshots());

        $p = $this->processingOf('2026-10-20');
        // Chips 500 + half the dish (250 rice, 250 chips) + 200 ml milk 1.5 % (94 kcal).
        self::assertSame(750.0, $p['upf']);
        self::assertSame(344.0, $p['min']);
        self::assertGreaterThan(0.0, $p['sport']);
        // A second run changes nothing.
        self::assertSame(['food' => 0, 'dishes' => 0, 'dish' => 0, 'shake' => 0], $backfill->snapshots());
    }

    public function testNovaGroupIsValidated(): void
    {
        foreach ([0, 5, '4', 2.5, true] as $value) {
            $response = $this->call('POST', '/api/v1/foods', $this->foodBody('X' . json_encode($value), 'other')
                + ['novaGroup' => $value]);
            self::assertSame(422, $response->status, (string) json_encode($value));
        }
    }

    public function testNovaImportChecksNamesAndRunsDryFirst(): void
    {
        $doener = $this->createFood('Döner', 'meals', null);
        $cake = $this->createFood('Zupfkuchen', 'snacks', null);
        $this->entry(['foodId' => $doener, 'amount' => 100, 'unit' => 'g']);
        $input = NovaImport::parse((string) json_encode(['userId' => $this->userIdOf('marcch'), 'foods' => [
            ['id' => $doener, 'name' => 'Döner', 'nova' => 4],
            ['id' => $cake, 'name' => 'Apfelkuchen', 'nova' => 4],
            ['id' => 999999, 'name' => 'Gibt es nicht', 'nova' => 1],
        ]]));
        $import = new NovaImport($this->pdo, new ProcessingRefresh($this->pdo));
        $lines = [];
        $log = static function (string $line) use (&$lines): void {
            $lines[] = $line;
        };

        $dry = $import->apply($input['userId'], $input['foods'], true, $log);
        self::assertSame(['changed' => 1, 'unchanged' => 0, 'skipped' => 2], $dry);
        self::assertSame(0.0, $this->processingOf('2026-10-20')['upf']);
        self::assertContains('#' . $doener . ' Döner: unbekannt → NOVA 4', $lines);

        $import->apply($input['userId'], $input['foods'], false, $log);
        self::assertSame(500.0, $this->processingOf('2026-10-20')['upf']);
        $again = $import->apply($input['userId'], $input['foods'], false, $log);
        self::assertSame(['changed' => 0, 'unchanged' => 1, 'skipped' => 2], $again);

        // Another user's id list touches nothing of ours.
        $foreign = [['id' => $doener, 'name' => 'Döner', 'nova' => 1]];
        $other = $import->apply($this->userIdOf('freund'), $foreign, false, $log);
        self::assertSame(1, $other['skipped']);
        self::assertSame(500.0, $this->processingOf('2026-10-20')['upf']);
    }

    public function testNovaImportRejectsBadFiles(): void
    {
        $bad = [
            'kein json',
            '{"foods": []}',
            '{"userId": 1, "foods": {"a": 1}}',
            '{"userId": 1, "foods": [{"id": 1, "name": "X", "nova": 5}]}',
            '{"userId": 1, "foods": [{"id": 1, "name": "X", "nova": "4"}]}',
            '{"userId": 1, "foods": [{"id": 1, "nova": 4}]}',
            '{"userId": 1, "foods": [{"id": 1, "name": "X"}]}',
        ];
        foreach ($bad as $json) {
            try {
                NovaImport::parse($json);
                self::fail('accepted: ' . $json);
            } catch (\InvalidArgumentException) {
                self::addToAssertionCount(1);
            }
        }
        self::assertSame(
            ['userId' => 1, 'foods' => [['id' => 2, 'name' => 'X', 'nova' => null]]],
            NovaImport::parse('{"userId": 1, "foods": [{"id": 2, "name": "X", "nova": null}]}'),
        );
    }

    private function userIdOf(string $username): int
    {
        $statement = $this->pdo->prepare('SELECT id FROM users WHERE username = ?');
        $statement->execute([$username]);

        return (int) $statement->fetchColumn();
    }

    /**
     * @return array<string, mixed>
     */
    private function foodBody(string $name, string $category): array
    {
        return [
            'type' => 'product', 'name' => $name, 'category' => $category, 'basis' => 'per_100g',
            'kcal' => 500, 'protein' => 10, 'carbs' => 50, 'sugar' => 5, 'fat' => 20,
        ];
    }

    private function createFood(string $name, string $category, ?int $nova, ?string $barcode = null): int
    {
        $response = $this->call(
            'POST',
            '/api/v1/foods',
            $this->foodBody($name, $category) + ['novaGroup' => $nova, 'barcode' => $barcode],
        );
        self::assertSame(201, $response->status, $response->body);
        $food = self::json($response)['food'];
        self::assertIsArray($food);
        self::assertSame($nova, $food['novaGroup']);
        self::assertIsInt($food['id']);

        return $food['id'];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function entry(array $body): int
    {
        $response = $this->call('POST', '/api/v1/entries', ['date' => '2026-10-20', 'timeMin' => 600] + $body);
        self::assertSame(201, $response->status, $response->body);
        $entry = self::json($response)['entry'];
        self::assertIsArray($entry);
        self::assertIsInt($entry['id']);

        return $entry['id'];
    }

    /**
     * @return array<array-key, float>
     */
    private function processingOf(string $date): array
    {
        $days = self::json($this->call('GET', '/api/v1/history?from=' . $date . '&to=' . $date))['days'] ?? null;
        self::assertIsArray($days);
        $day = $days[0] ?? null;
        self::assertIsArray($day);
        self::assertIsArray($day['processing']);

        return array_map(static fn (mixed $v): float => is_numeric($v) ? (float) $v : -1.0, $day['processing']);
    }
}
