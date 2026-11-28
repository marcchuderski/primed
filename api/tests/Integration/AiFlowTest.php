<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Ai\AiConfig;
use Primed\Auth\UserRepository;
use Primed\Container;
use Primed\Kernel;
use Primed\Tests\Support\FakePoster;

/**
 * Photo + AI (10.8, D-197): release per account, switch needs a key, daily limit, image checks, strict
 * validation of the model answer, Open Food Facts matches, foods saved with the tag "KI".
 */
final class AiFlowTest extends ApiTestCase
{
    private const CAKE = [
        'recognized' => true,
        'name' => 'Zupfkuchen Bäckerei Schwerdtner',
        'brand' => null,
        'category' => 'snacks',
        'basis' => 'per_100g',
        'nutrients' => ['kcal' => 310, 'protein' => 7, 'carbs' => 38, 'sugar' => 22, 'fat' => 14],
        'portionAmount' => 140,
        'packageAmount' => null,
        'novaGroup' => 4,
        'confidence' => 'high',
        'reason' => 'Russischer Zupfkuchen, Größe am Teller geschätzt.',
        'offQuery' => null,
        'uncertain' => [],
    ];

    public function testStatusAndSwitchArePerAccount(): void
    {
        $ai = $this->settings()['ai'];
        self::assertSame(
            ['allowed' => true, 'configured' => true, 'enabled' => false, 'dailyLimit' => 5, 'remainingToday' => 5],
            $ai,
        );
        $friend = $this->settings('freund')['ai'];
        self::assertIsArray($friend);
        self::assertFalse($friend['allowed']);
        self::assertSame(403, $this->call('PATCH', '/api/v1/settings', ['aiEnabled' => true], 'freund')->status);

        $on = self::json($this->call('PATCH', '/api/v1/settings', ['aiEnabled' => true]))['settings'];
        self::assertIsArray($on);
        self::assertIsArray($on['ai']);
        self::assertTrue($on['ai']['enabled']);
        $off = self::json($this->call('PATCH', '/api/v1/settings', ['aiEnabled' => false]))['settings'];
        self::assertIsArray($off);
        self::assertIsArray($off['ai']);
        self::assertFalse($off['ai']['enabled']);
    }

    public function testCannotBeSwitchedOnWithoutKey(): void
    {
        $user = (new UserRepository($this->pdo))->findByUsername('marcch');
        self::assertNotNull($user);
        $pdo = $this->pdo;
        $container = new Container(
            static fn (): \PDO => $pdo,
            static fn (): never => throw new \LogicException('no auth needed'),
            $this->clock,
            null,
            new AiConfig('', AiConfig::DEFAULT_MODEL, ['marcch']),
        );
        self::assertFalse($container->ai()->status($user)['configured']);
        $this->expectException(\Primed\Http\HttpException::class);
        $this->expectExceptionMessage('Kein KI-Schlüssel');
        $container->ai()->assertCanEnable($user);
    }

    public function testPhotoIsAnalysedAndCountedAgainstTheDailyLimit(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(self::CAKE);

        $response = $this->photo(['hint' => 'Zupfkuchen von Bäckerei Schwerdtner']);
        self::assertSame(200, $response->status, $response->body);
        $body = self::json($response);
        self::assertSame(4, $body['remainingToday']);
        self::assertSame([], $body['offMatches']);
        $result = $body['result'];
        self::assertIsArray($result);
        self::assertSame('Zupfkuchen Bäckerei Schwerdtner', $result['name']);
        self::assertEquals(140, $result['portionAmount']);
        // An estimated amount is never "high".
        self::assertSame('medium', $result['confidence']);

        $sent = $this->aiPoster->requests[0] ?? null;
        self::assertIsArray($sent);
        self::assertStringContainsString('/models/gemini-3.1-flash-lite:generateContent', $sent['url']);
        self::assertStringNotContainsString('test-key', $sent['url']);
        self::assertSame('test-key', $sent['headers']['x-goog-api-key'] ?? null);
        self::assertStringContainsString('"inline_data"', $sent['body']);
        self::assertStringContainsString('Zupfkuchen von Bäckerei Schwerdtner', $sent['body']);

        for ($i = 0; $i < 4; $i++) {
            self::assertSame(200, $this->photo()->status);
        }
        $limited = $this->photo();
        self::assertSame(429, $limited->status);
        self::assertStringContainsString('alle 5 Fotos', $limited->body);
        self::assertCount(5, $this->aiPoster->requests);
    }

    public function testOwnWeightWinsAndLabelModeHasNoPortion(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(self::CAKE);
        $result = self::json($this->photo(['weightG' => 95]))['result'];
        self::assertIsArray($result);
        self::assertEquals(95, $result['portionAmount']);
        self::assertStringContainsString('Die Menge ist bekannt: 95 g', $this->aiPoster->requests[0]['body'] ?? '');

        $label = self::json($this->photo(['mode' => 'label', 'weightG' => 95]))['result'];
        self::assertIsArray($label);
        self::assertNull($label['portionAmount']);
    }

    public function testBrandProductsGetOpenFoodFactsMatches(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(['offQuery' => 'KFC Crispy Strips'] + self::CAKE);
        // New search index: only the code; the product API delivers the values (D-199).
        $this->offFetcher->responses['search.openfoodfacts.org'] = (string) json_encode([
            'hits' => [['code' => '4006381333931', 'product_name_de' => 'KFC Original Crispy Strips']],
        ]);
        $this->offFetcher->responses['/product/4006381333931'] = (string) json_encode(['status' => 1, 'product' => [
            'code' => '4006381333931',
            'product_name' => 'KFC Original Crispy Strips',
            'nutriments' => ['energy-kcal_100g' => 255, 'proteins_100g' => 18, 'carbohydrates_100g' => 15,
                'sugars_100g' => 1, 'fat_100g' => 14],
        ]]);
        $matches = self::json($this->photo())['offMatches'];
        self::assertIsArray($matches);
        self::assertCount(1, $matches);
        self::assertIsArray($matches[0]);
        self::assertSame('KFC Original Crispy Strips', $matches[0]['name']);
    }

    public function testUnusableOrFailedAnswersAreNotCounted(): void
    {
        $this->enable();
        $bad = self::CAKE;
        $bad['nutrients'] = ['kcal' => 300, 'protein' => 60, 'carbs' => 60, 'sugar' => 1, 'fat' => 10];
        $this->aiPoster->response = FakePoster::answer($bad);
        self::assertSame(422, $this->photo()->status);
        $this->aiPoster->response = '{"candidates":[]}';
        $empty = $this->photo();
        self::assertSame(503, $empty->status);
        $this->aiPoster->down = true;
        $down = $this->photo();
        self::assertSame(503, $down->status);
        $ai = $this->settings()['ai'];
        self::assertIsArray($ai);
        self::assertSame(5, $ai['remainingToday']);

        // Nothing recognised is a valid answer and counts.
        $this->aiPoster->down = false;
        $this->aiPoster->response = FakePoster::answer(['recognized' => false]);
        $nothing = self::json($this->photo());
        self::assertNull($nothing['result']);
        self::assertSame(4, $nothing['remainingToday']);
    }

    public function testEstimatesFromADescriptionWithoutPhoto(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(self::CAKE);
        $response = $this->call('POST', '/api/v1/ai/food-photo', [
            'mode' => 'food',
            'hint' => 'Zupfkuchen von Bäckerei Schwerdtner',
        ]);
        self::assertSame(200, $response->status, $response->body);
        $result = self::json($response)['result'];
        self::assertIsArray($result);
        self::assertSame('medium', $result['confidence']);
        $sent = $this->aiPoster->requests[0]['body'] ?? '';
        self::assertStringNotContainsString('inline_data', $sent);
        self::assertStringContainsString('Es gibt kein Foto', $sent);
        self::assertSame(4, self::json($response)['remainingToday']);

        // Own weight without photo: still not "high".
        $this->aiPoster->response = FakePoster::answer(self::CAKE);
        $weighed = self::json($this->call('POST', '/api/v1/ai/food-photo', [
            'mode' => 'food', 'hint' => 'Zupfkuchen', 'weightG' => 120,
        ]))['result'];
        self::assertIsArray($weighed);
        self::assertSame('medium', $weighed['confidence']);

        // Neither photo nor description, or a label without photo: refused before calling the AI.
        $before = count($this->aiPoster->requests);
        self::assertSame(422, $this->call('POST', '/api/v1/ai/food-photo', ['mode' => 'food'])->status);
        self::assertSame(422, $this->call('POST', '/api/v1/ai/food-photo', ['mode' => 'label', 'hint' => 'x'])->status);
        self::assertCount($before, $this->aiPoster->requests);
    }

    public function testRetriesOnceWhenTheNetworkHiccups(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(self::CAKE);
        $this->aiPoster->hiccups = 1;
        self::assertSame(200, $this->photo()->status);
        self::assertCount(2, $this->aiPoster->requests);
        $this->aiPoster->hiccups = 2;
        self::assertSame(503, $this->photo()->status);
    }

    public function testBrandMatchesComeFirstAndBrandWordsAreDroppedWhenNothingIsFound(): void
    {
        $this->enable();
        $this->aiPoster->response = FakePoster::answer(
            ['offQuery' => 'Spreewaldhof Gourmet-Rotkohl', 'brand' => 'Spreewaldhof'] + self::CAKE,
        );
        $hit = static fn (string $code, string $brand): array => [
            'code' => $code, 'product_name' => 'Gourmet-Rotkohl', 'brands' => $brand,
            'nutriments' => ['energy-kcal_100g' => 60, 'proteins_100g' => 1.1, 'carbohydrates_100g' => 12,
                'sugars_100g' => 10, 'fat_100g' => 0.2],
        ];
        // The full query finds nothing (fake: only the short one is answered).
        $this->offFetcher->responses['spreewaldhof+gourmet'] = (string) json_encode(['hits' => []]);
        $this->offFetcher->responses['search.openfoodfacts.org'] = (string) json_encode(['hits' => [
            $hit('4006381333931', 'Greenland'),
            $hit('4000417025005', 'Spreewaldhof'),
        ]]);
        $matches = self::json($this->photo())['offMatches'];
        self::assertIsArray($matches);
        self::assertIsArray($matches[0]);
        self::assertSame('Spreewaldhof', $matches[0]['brand']);
        $searches = array_values(array_filter(
            $this->offFetcher->requests,
            static fn (string $u): bool => str_contains($u, 'search.openfoodfacts.org'),
        ));
        self::assertCount(2, $searches);
        self::assertStringContainsString('q=gourmet+rotkohl', $searches[1]);
    }

    public function testFailedAttemptsAreLimitedPerHour(): void
    {
        $this->enable();
        $this->aiPoster->down = true;
        for ($i = 0; $i < 10; $i++) {
            self::assertSame(503, $this->photo()->status);
        }
        self::assertSame(429, $this->photo()->status);
        self::assertCount(10, $this->aiPoster->requests);
    }

    public function testRejectsBadRequests(): void
    {
        $this->aiPoster->response = FakePoster::answer(self::CAKE);
        self::assertSame(403, $this->photo()->status); // switched off
        self::assertSame(403, $this->photo([], 'freund')->status);
        $this->enable();
        foreach (
            [
                ['image' => base64_encode('not an image')],
                ['image' => 'ä*%'],
                ['mimeType' => 'image/gif'],
                ['mode' => 'drink'],
                ['hint' => str_repeat('x', 121)],
                ['weightG' => 0],
                ['image' => base64_encode("\xFF\xD8\xFF" . str_repeat('A', \Primed\Ai\AiService::MAX_IMAGE_BYTES))],
            ] as $override
        ) {
            $response = $this->photo($override);
            self::assertSame(422, $response->status, (string) json_encode(array_keys($override)));
        }
        self::assertSame([], $this->aiPoster->requests);
    }

    public function testFoodsFromPhotosCarryTheTag(): void
    {
        $created = $this->call('POST', '/api/v1/foods', [
            'type' => 'product', 'name' => 'Zupfkuchen', 'category' => 'snacks', 'basis' => 'per_100g',
            'kcal' => 310, 'protein' => 7, 'carbs' => 38, 'sugar' => 22, 'fat' => 14, 'source' => 'ai',
        ]);
        self::assertSame(201, $created->status, $created->body);
        $food = self::json($created)['food'];
        self::assertIsArray($food);
        self::assertSame('ai', $food['source']);
    }

    public function testOnlyThePhotoRouteGetsTheLargerBodyLimit(): void
    {
        self::assertSame(
            Kernel::MAX_AI_BODY_BYTES,
            Kernel::bodyLimitFor(['REQUEST_METHOD' => 'POST', 'REQUEST_URI' => '/api/v1/ai/food-photo']),
        );
        self::assertSame(
            Kernel::MAX_BODY_BYTES,
            Kernel::bodyLimitFor(['REQUEST_METHOD' => 'POST', 'REQUEST_URI' => '/api/v1/foods']),
        );
        self::assertSame(
            Kernel::MAX_BODY_BYTES,
            Kernel::bodyLimitFor(['REQUEST_METHOD' => 'GET', 'REQUEST_URI' => '/api/v1/ai/food-photo']),
        );
    }

    private function enable(): void
    {
        self::assertSame(200, $this->call('PATCH', '/api/v1/settings', ['aiEnabled' => true])->status);
    }

    /**
     * @return array<mixed>
     */
    private function settings(string $as = 'marcch'): array
    {
        $settings = self::json($this->call('GET', '/api/v1/settings', null, $as))['settings'];
        self::assertIsArray($settings);

        return $settings;
    }

    /**
     * @param array<string, mixed> $override
     */
    private function photo(array $override = [], string $as = 'marcch'): \Primed\Http\Response
    {
        return $this->call('POST', '/api/v1/ai/food-photo', $override + [
            'mode' => 'food',
            'mimeType' => 'image/jpeg',
            'image' => self::jpeg(),
        ], $as);
    }

    private static function jpeg(): string
    {
        $image = imagecreatetruecolor(64, 48);
        self::assertNotFalse($image);
        ob_start();
        imagejpeg($image, null, 80);

        return base64_encode((string) ob_get_clean());
    }
}
