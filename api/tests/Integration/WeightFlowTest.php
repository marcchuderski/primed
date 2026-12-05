<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

/**
 * Weight as start, current and goal (D-217) and everyday activity (D-218). "Today" is Tue 2026-10-20.
 */
final class WeightFlowTest extends ApiTestCase
{
    public function testFirstWeightBecomesStartAndEveryChangeIsKeptWithItsDate(): void
    {
        $set = $this->settings(['bodyWeightKg' => 77.4]);
        self::assertEqualsWithDelta(77.4, $set['bodyWeightKg'], 1e-9);
        self::assertEqualsWithDelta(77.4, $set['startWeightKg'], 1e-9);
        self::assertSame('2026-10-20', $set['startWeightDate']);

        $this->clock->advance('+3 days');
        $later = $this->settings(['bodyWeightKg' => 76.8]);
        self::assertEqualsWithDelta(76.8, $later['bodyWeightKg'], 1e-9);
        self::assertEqualsWithDelta(77.4, $later['startWeightKg'], 1e-9, 'the start stays');

        self::assertSame(
            [['date' => '2026-10-20', 'kg' => 77.4], ['date' => '2026-10-23', 'kg' => 76.8]],
            $this->weights(),
        );
    }

    public function testSwitchingOffKeepsStartGoalAndHistory(): void
    {
        $this->settings(['bodyWeightKg' => 80, 'goalWeightKg' => 76]);
        $off = $this->settings(['bodyWeightKg' => null]);
        self::assertNull($off['bodyWeightKg']);
        self::assertEqualsWithDelta(80.0, $off['startWeightKg'], 1e-9);
        self::assertEqualsWithDelta(76.0, $off['goalWeightKg'], 1e-9);
        $weights = $this->weights();
        self::assertIsArray($weights);
        self::assertCount(1, $weights);
    }

    public function testStartWithPastDateGoalAndActivity(): void
    {
        $set = $this->settings([
            'startWeightKg' => 80.4,
            'startWeightDate' => '2026-10-01',
            'goalWeightKg' => 76,
            'activityLevel' => 'standing',
        ]);
        self::assertEqualsWithDelta(80.4, $set['startWeightKg'], 1e-9);
        self::assertSame('2026-10-01', $set['startWeightDate']);
        self::assertEqualsWithDelta(76.0, $set['goalWeightKg'], 1e-9);
        self::assertSame('standing', $set['activityLevel']);
        self::assertSame([], $this->weights(), 'the start alone is no weighing');
    }

    public function testDefaultsValidationAndIsolation(): void
    {
        $defaults = $this->settings([]);
        self::assertSame('sitting', $defaults['activityLevel']);
        self::assertNull($defaults['startWeightKg']);
        self::assertNull($defaults['goalWeightKg']);

        $invalid = [
            ['startWeightKg' => 80, 'startWeightDate' => '2026-10-21'],
            ['startWeightKg' => 80, 'startWeightDate' => '2026-02-30'],
            ['goalWeightKg' => 29.9],
            ['goalWeightKg' => 70.25],
            ['activityLevel' => 'active'],
        ];
        foreach ($invalid as $body) {
            self::assertSame(422, $this->call('PATCH', '/api/v1/settings', $body)->status, (string) json_encode($body));
        }

        $this->settings(['bodyWeightKg' => 77]);
        $friend = self::json($this->call('GET', '/api/v1/history?from=2026-10-15&to=2026-10-20', null, 'freund'));
        self::assertSame([], $friend['weights'], 'weights belong to one user only');
    }

    /**
     * @param array<string, mixed> $body
     * @return array<mixed>
     */
    private function settings(array $body): array
    {
        $response = $body === []
            ? $this->call('GET', '/api/v1/settings')
            : $this->call('PATCH', '/api/v1/settings', $body);
        self::assertSame(200, $response->status, $response->body);
        $settings = self::json($response)['settings'] ?? null;
        self::assertIsArray($settings);

        return $settings;
    }

    /**
     * @return mixed
     */
    private function weights(): mixed
    {
        return self::json($this->call('GET', '/api/v1/history?from=2026-10-15&to=2026-10-20'))['weights'] ?? null;
    }
}
