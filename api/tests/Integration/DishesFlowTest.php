<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Http\Response;

/**
 * Meal prep dishes through the HTTP kernel (phase 4).
 */
final class DishesFlowTest extends ApiTestCase
{
    public function testCreateDishWithSnapshotsAndEvenPortions(): void
    {
        $dish = $this->createChili(4);

        self::assertSame('Chili', $dish['name']);
        self::assertSame('2026-10-20', $dish['cookedOn']);
        self::assertEquals(4, $dish['portionsLeft']);
        self::assertSame('active', $dish['status']);
        // 400 g rice (1404 kcal) + 2 EL olive oil = 30 g (269.7 kcal)
        self::assertIsArray($dish['totals']);
        self::assertEquals(1673.7, $dish['totals']['kcal']);
        self::assertIsArray($dish['perPortion']);
        self::assertEquals(418.4, $dish['perPortion']['kcal']);
        self::assertIsArray($dish['ingredients']);
        self::assertCount(2, $dish['ingredients']);
    }

    public function testLoggingPortionsCountsDownArchivesAndReactivates(): void
    {
        $id = self::id($this->createChili(2));

        $first = $this->logPortion($id, 1.5);
        self::assertSame(201, $first->status, $first->body);
        $entry = self::json($first)['entry'];
        self::assertIsArray($entry);
        self::assertSame('dish', $entry['kind']);
        self::assertSame('portion', $entry['unit']);
        self::assertIsArray($entry['nutrients']);
        self::assertEquals(1255.3, $entry['nutrients']['kcal']);

        self::assertSame(422, $this->logPortion($id, 1)->status, 'only 0.5 left');
        self::assertSame(422, $this->logPortion($id, 0.3)->status, 'half steps only');
        self::assertSame(201, $this->logPortion($id, 0.5)->status);

        self::assertSame([], $this->dishNames('active'));
        self::assertSame(['Chili'], $this->dishNames('archived'));

        // Deleting an entry brings the dish back from the archive.
        self::assertIsInt($entry['id']);
        $this->call('DELETE', '/api/v1/entries/' . $entry['id']);
        self::assertSame(['Chili'], $this->dishNames('active'));

        // Editing a portion entry respects what is left (0.5 left + 0 already in this entry).
        $last = $this->logPortion($id, 0.5);
        $lastEntry = self::json($last)['entry'];
        self::assertIsArray($lastEntry);
        self::assertIsInt($lastEntry['id']);
        $path = '/api/v1/entries/' . $lastEntry['id'];
        self::assertSame(422, $this->call('PATCH', $path, ['amount' => 2])->status);
        self::assertSame(200, $this->call('PATCH', $path, ['amount' => 1])->status);
    }

    public function testDiscardMovesToArchiveWithoutEntries(): void
    {
        $id = self::id($this->createChili(4));
        $this->logPortion($id, 1);

        $discarded = self::json($this->call('POST', '/api/v1/dishes/' . $id . '/discard'))['dish'];
        self::assertIsArray($discarded);
        self::assertSame('discarded', $discarded['status']);
        self::assertEquals(0, $discarded['portionsLeft']);
        self::assertSame(422, $this->logPortion($id, 0.5)->status);
        self::assertSame(['Chili'], $this->dishNames('archived'));
    }

    public function testEditingSetsWhatIsLeft(): void
    {
        $id = self::id($this->createChili(4));
        $this->logPortion($id, 2);
        $path = '/api/v1/dishes/' . $id;

        // Less left (one portion given away): the portion keeps its values (D-246, F3).
        $fewer = $this->dish($this->call('PUT', $path, $this->rest('Chili scharf', ['portionsLeft' => 1])));
        self::assertSame('Chili scharf', $fewer['name']);
        self::assertEquals(1, $fewer['portionsLeft']);
        self::assertEquals(4, $fewer['portionsTotal']);
        self::assertIsArray($fewer['perPortion']);
        self::assertEquals(418.4, $fewer['perPortion']['kcal']);

        // More left: the rest is rescaled, the portions get smaller.
        $more = $this->dish($this->call('PUT', $path, $this->rest('Chili', ['portionsLeft' => 2])));
        self::assertEquals(2, $more['portionsLeft']);
        self::assertIsArray($more['perPortion']);
        self::assertEquals(209.2, $more['perPortion']['kcal']); // 1/4 of the dish left in 2 portions

        // Only the name changed: the exact scale stays.
        $same = $this->dish($this->call('PUT', $path, $this->rest('Chili mild', ['portionsLeft' => 2])));
        self::assertEquals(2, $same['portionsLeft']);

        self::assertSame(422, $this->call('PUT', $path, $this->rest('Chili', ['portionsLeft' => 0]))->status);
        self::assertSame(422, $this->call('PUT', $path, $this->rest('Chili', ['portionsLeft' => 1.3]))->status);
        self::assertSame(422, $this->call('PUT', $path, $this->rest('Chili', ['portions' => 2]))->status, 'old field');
    }

    public function testDishByWeight(): void
    {
        $response = $this->call('POST', '/api/v1/dishes', $this->rest('Nudelsalat', [
            'split' => 'weight',
            'weightG' => 1000,
        ]));
        $dish = $this->dish($response, 201);
        self::assertSame('weight', $dish['split']);
        self::assertEquals(1000, $dish['weightG']);
        self::assertEquals(1000, $dish['weightLeftG']);
        self::assertNull($dish['portionsTotal']);
        self::assertNull($dish['perPortion']);
        self::assertIsArray($dish['per100g']);
        self::assertEquals(167.4, $dish['per100g']['kcal']);
        self::assertNull($dish['lastGrams']);
        $id = self::id($dish);

        $entry = self::json($this->logGrams($id, 300))['entry'];
        self::assertIsArray($entry);
        self::assertSame('g', $entry['unit']);
        self::assertIsArray($entry['nutrients']);
        self::assertEquals(502.1, $entry['nutrients']['kcal']);
        self::assertSame(422, $this->logPortion($id, 1)->status, 'by weight only');
        self::assertSame(422, $this->logGrams($id, 701)->status, 'only 700 g left');

        $after = $this->dish($this->call('GET', '/api/v1/dishes/' . $id));
        self::assertEquals(700, $after['weightLeftG']);
        self::assertEquals(300, $after['lastGrams']);

        // The rest within rounding takes exactly what is left and archives the dish.
        self::assertSame(201, $this->logGrams($id, 700.4)->status);
        self::assertSame(['Nudelsalat'], $this->dishNames('archived'));

        // Editing a weight entry keeps its unit and scales its share.
        self::assertIsInt($entry['id']);
        $path = '/api/v1/entries/' . $entry['id'];
        self::assertSame(422, $this->call('PATCH', $path, ['amount' => 400])->status, 'nothing left');
        self::assertSame(422, $this->call('PATCH', $path, ['amount' => 1, 'unit' => 'portion'])->status);
        $smaller = self::json($this->call('PATCH', $path, ['amount' => 200]))['entry'];
        self::assertIsArray($smaller);
        self::assertIsArray($smaller['nutrients']);
        self::assertEquals(334.7, $smaller['nutrients']['kcal']);
        self::assertEquals(100, $this->dish($this->call('GET', '/api/v1/dishes/' . $id))['weightLeftG']);
    }

    public function testSwitchingTheSplitRescalesTheRest(): void
    {
        $id = self::id($this->createChili(4));
        $this->logPortion($id, 1);
        $path = '/api/v1/dishes/' . $id;

        // 3 of 4 portions left weigh 1200 g: the whole dish counts as 1600 g.
        $weighed = $this->dish($this->call('PUT', $path, ['split' => 'weight', 'weightLeftG' => 1200]
            + $this->rest('Chili', [])));
        self::assertSame('weight', $weighed['split']);
        self::assertEquals(1200, $weighed['weightLeftG']);
        self::assertEquals(1600, $weighed['weightG']);
        self::assertIsArray($weighed['per100g']);
        self::assertEquals(104.6, $weighed['per100g']['kcal']);

        self::assertSame(201, $this->logGrams($id, 400)->status);

        // 800 g left, split into 2 portions: each is a quarter of the dish again.
        $split = $this->dish($this->call('PUT', $path, $this->rest('Chili', ['portionsLeft' => 2])));
        self::assertSame('portions', $split['split']);
        self::assertEquals(2, $split['portionsLeft']);
        self::assertEquals(4, $split['portionsTotal']);
        self::assertNull($split['weightG']);
        self::assertSame(422, $this->logGrams($id, 100)->status, 'in portions now');
        self::assertSame(201, $this->logPortion($id, 2)->status);
        self::assertSame(['Chili'], $this->dishNames('archived'));
        self::assertSame(422, $this->call('PUT', $path, $this->rest('Chili', ['portionsLeft' => 1]))->status);
    }

    public function testRescalingATinyRestIsRejectedNotOverflowing(): void
    {
        $id = self::id($this->createChili(50));
        $this->logPortion($id, 49.5); // 1 % left
        $path = '/api/v1/dishes/' . $id;
        // Removal keeps the scale; growing a tiny rest to 20 kg would make the whole dish 2 t.
        $this->dish($this->call('PUT', $path, $this->rest('Chili', ['split' => 'weight', 'weightLeftG' => 10])));
        $this->dish($this->call('PUT', $path, $this->rest('Chili', ['split' => 'weight', 'weightLeftG' => 5])));
        $this->pdo->prepare('UPDATE dishes SET removed_share = 0.00999 WHERE id = ?')->execute([$id]);
        $huge = $this->call('PUT', $path, $this->rest('Chili', ['split' => 'weight', 'weightLeftG' => 20000]));
        self::assertSame(422, $huge->status, $huge->body);
    }

    public function testCookAgainCreatesANewDishFromTheOldOne(): void
    {
        $old = self::id($this->createChili(2));
        $response = $this->call('POST', '/api/v1/dishes', ['basedOnDishId' => $old] + $this->payload('Chili', 3, 300));
        self::assertSame(201, $response->status, $response->body);
        $new = self::json($response)['dish'];
        self::assertIsArray($new);
        self::assertSame($old, $new['basedOnDishId']);
        self::assertNotSame($old, $new['id']);
    }

    public function testValidationAndOwnership(): void
    {
        $id = self::id($this->createChili(2));
        $rice = $this->foodId('Reis, roh');

        $grams = [['foodId' => $rice, 'amount' => 100, 'unit' => 'g']];
        $millilitres = [['foodId' => $rice, 'amount' => 100, 'unit' => 'ml']];
        foreach (
            [
                ['name' => '', 'portions' => 2, 'ingredients' => $grams],
                ['name' => 'X', 'split' => 'weight', 'portions' => 2, 'ingredients' => $grams],
                ['name' => 'X', 'split' => 'weight', 'weightG' => 0, 'ingredients' => $grams],
                ['name' => 'X', 'split' => 'weight', 'weightG' => 20001, 'ingredients' => $grams],
                ['name' => 'X', 'split' => 'bowl', 'portions' => 2, 'ingredients' => $grams],
                ['name' => 'X', 'portions' => 2.3, 'ingredients' => $grams],
                ['name' => 'X', 'portions' => 2, 'ingredients' => []],
                ['name' => 'X', 'portions' => 2, 'ingredients' => $millilitres],
            ] as $payload
        ) {
            $status = $this->call('POST', '/api/v1/dishes', $payload)->status;
            self::assertSame(422, $status, (string) json_encode($payload));
        }

        self::assertSame(404, $this->call('GET', '/api/v1/dishes/' . $id, null, 'freund')->status);
        self::assertSame(404, $this->call('POST', '/api/v1/dishes/' . $id . '/discard', null, 'freund')->status);
        self::assertSame(404, $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20',
            'timeMin' => 780,
            'dishId' => $id,
            'portions' => 1,
        ], 'freund')->status);
        // The friend's own rice is a different food; foreign food ids are rejected.
        self::assertSame(404, $this->call('POST', '/api/v1/dishes', $this->payload('X', 2), 'freund')->status);
    }

    /**
     * @return array<string, mixed>
     */
    private function createChili(float $portions): array
    {
        $response = $this->call('POST', '/api/v1/dishes', $this->payload('Chili', $portions));
        self::assertSame(201, $response->status, $response->body);
        $dish = self::json($response)['dish'];
        self::assertIsArray($dish);

        /** @var array<string, mixed> $dish */
        return $dish;
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(string $name, float $portions, float $rice = 400): array
    {
        return [
            'name' => $name,
            'portions' => $portions,
            'ingredients' => [
                ['foodId' => $this->foodId('Reis, roh'), 'amount' => $rice, 'unit' => 'g'],
                ['foodId' => $this->foodId('Olivenöl'), 'amount' => 2, 'unit' => 'el'],
            ],
        ];
    }

    /**
     * PUT payload with the same ingredients and the given rest fields.
     *
     * @param array<string, mixed> $rest
     * @return array<string, mixed>
     */
    private function rest(string $name, array $rest): array
    {
        $payload = $this->payload($name, 0);
        unset($payload['portions']);

        return $rest + $payload;
    }

    /**
     * @return array<string, mixed>
     */
    private function dish(Response $response, int $status = 200): array
    {
        self::assertSame($status, $response->status, $response->body);
        $dish = self::json($response)['dish'];
        self::assertIsArray($dish);

        /** @var array<string, mixed> $dish */
        return $dish;
    }

    private function logGrams(int $dishId, float $grams): Response
    {
        return $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20',
            'timeMin' => 780,
            'dishId' => $dishId,
            'grams' => $grams,
        ]);
    }

    private function logPortion(int $dishId, float $portions): Response
    {
        return $this->call('POST', '/api/v1/entries/dish', [
            'date' => '2026-10-20',
            'timeMin' => 780,
            'dishId' => $dishId,
            'portions' => $portions,
        ]);
    }

    /**
     * @return list<string>
     */
    private function dishNames(string $status): array
    {
        $dishes = self::json($this->call('GET', '/api/v1/dishes?status=' . $status))['dishes'];
        self::assertIsArray($dishes);
        $names = [];
        foreach ($dishes as $dish) {
            if (is_array($dish) && is_string($dish['name'])) {
                $names[] = $dish['name'];
            }
        }

        return $names;
    }

    /**
     * @param array<string, mixed> $dish
     */
    private static function id(array $dish): int
    {
        self::assertIsInt($dish['id']);

        return $dish['id'];
    }

    private function foodId(string $name): int
    {
        $stmt = $this->pdo->prepare(
            "SELECT f.id FROM foods f JOIN users u ON u.id = f.user_id WHERE u.username = 'marcch' AND f.name = ?",
        );
        $stmt->execute([$name]);

        return (int) $stmt->fetchColumn();
    }
}
