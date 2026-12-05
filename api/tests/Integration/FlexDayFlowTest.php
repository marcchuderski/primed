<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use Primed\Http\Response;

/**
 * Gönnertage (D-216): marked inside the edit window, delivered with the day and in the history, exclusive
 * with "left out of the statistics" (D-180). "Today" is Tue 2026-10-20, accounts start Thu 2026-10-15.
 */
final class FlexDayFlowTest extends ApiTestCase
{
    public function testDayCanBeMarkedAndUnmarked(): void
    {
        $marked = $this->call('PUT', '/api/v1/days/2026-10-18/flex', ['flex' => true]);
        self::assertSame(200, $marked->status, $marked->body);
        self::assertTrue($this->day($marked)['flexDay']);
        self::assertTrue($this->day($this->call('GET', '/api/v1/days/2026-10-18'))['flexDay']);
        self::assertSame(['2026-10-18' => true], $this->historyFlex());

        $unmarked = $this->call('PUT', '/api/v1/days/2026-10-18/flex', ['flex' => false]);
        self::assertFalse($this->day($unmarked)['flexDay']);
        self::assertSame([], $this->historyFlex());
    }

    public function testFlexAndLeftOutAreExclusive(): void
    {
        $this->call('PUT', '/api/v1/days/2026-10-18/stats', ['excluded' => true]);
        $flex = $this->day($this->call('PUT', '/api/v1/days/2026-10-18/flex', ['flex' => true]));
        self::assertTrue($flex['flexDay']);
        self::assertFalse($flex['statsExcluded'], 'marking a Gönnertag clears "left out"');

        $excluded = $this->day($this->call('PUT', '/api/v1/days/2026-10-18/stats', ['excluded' => true]));
        self::assertTrue($excluded['statsExcluded']);
        self::assertFalse($excluded['flexDay'], 'leaving out clears the Gönnertag');
    }

    public function testFlagSurvivesDayTypeChangeAndCountsAsFlexInHistory(): void
    {
        $this->call('PUT', '/api/v1/days/2026-10-20/flex', ['flex' => true]);
        $rest = $this->pdo->query("SELECT id FROM day_types WHERE system_key = 'rest' AND user_id =
                                   (SELECT id FROM users WHERE username = 'marcch')");
        self::assertNotFalse($rest);
        $changed = $this->call('PUT', '/api/v1/days/2026-10-20', ['dayTypeId' => (int) $rest->fetchColumn()]);
        self::assertTrue($this->day($changed)['flexDay'], 'changing the day type keeps the Gönnertag');
        self::assertTrue($this->day($this->call('GET', '/api/v1/days/today'))['flexDay']);
    }

    public function testOnlyInsideTheEditWindowAndValidated(): void
    {
        self::assertSame(422, $this->call('PUT', '/api/v1/days/2026-10-21/flex', ['flex' => true])->status);
        self::assertSame(422, $this->call('PUT', '/api/v1/days/2026-10-19/flex', ['flex' => 1])->status);
        self::assertSame(422, $this->call('PUT', '/api/v1/days/2026-10-19/flex', [])->status);
        self::assertSame(422, $this->call('PUT', '/api/v1/days/2026-02-30/flex', ['flex' => true])->status);

        $this->call('PUT', '/api/v1/days/2026-10-19/flex', ['flex' => true]);
        $friend = $this->call('GET', '/api/v1/days/2026-10-19', null, 'freund');
        self::assertFalse($this->day($friend)['flexDay'], 'the flag belongs to one user only');
    }

    /**
     * @return array<mixed>
     */
    private function day(Response $response): array
    {
        $day = self::json($response)['day'] ?? null;
        self::assertIsArray($day, $response->body);

        return $day;
    }

    /**
     * @return array<string, true> Gönnertag dates of the history from account start to today
     */
    private function historyFlex(): array
    {
        $days = self::json($this->call('GET', '/api/v1/history?from=2026-10-15&to=2026-10-20'))['days'] ?? null;
        self::assertIsArray($days);
        $flagged = [];
        foreach ($days as $day) {
            if (is_array($day) && ($day['flexDay'] ?? false) === true && is_string($day['date'] ?? null)) {
                $flagged[$day['date']] = true;
            }
        }

        return $flagged;
    }
}
