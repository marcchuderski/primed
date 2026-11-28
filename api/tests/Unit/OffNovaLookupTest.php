<?php

declare(strict_types=1);

namespace Primed\Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;
use Primed\Off\OffClient;
use Primed\Off\OffUnavailable;
use Primed\Tests\Support\FakeFetcher;
use Primed\Support\FixedClock;

/** OffClient::novaGroup for the backfill (D-196): also without nutrition data, estimate as fallback. */
final class OffNovaLookupTest extends TestCase
{
    private function client(FakeFetcher $fetcher): OffClient
    {
        // novaGroup never touches the cache, so no database is needed.
        return new OffClient($fetcher, self::createStub(PDO::class), new FixedClock('2026-11-28 10:00:00'));
    }

    public function testReadsNovaEvenWithoutNutritionData(): void
    {
        $fetcher = new FakeFetcher([
            '20884291' => (string) json_encode(['status' => 1, 'product' => ['code' => '20884291', 'nova_group' => 4]]),
            '4000789381907' => (string) json_encode(['status' => 1, 'product' => [
                'code' => '4000789381907', 'ingredients_text_de' => '100% Hähnchen-Oberkeulensteaks',
            ]]),
            '4000000000006' => (string) json_encode(['status' => 0]),
        ]);
        $off = $this->client($fetcher);
        self::assertSame(4, $off->novaGroup('20884291'));
        self::assertSame(1, $off->novaGroup('4000789381907'));
        self::assertNull($off->novaGroup('4000000000006'));
        self::assertNull($off->novaGroup('4006381333931')); // 404
        self::assertStringContainsString('fields=code,nova_group,', $fetcher->requests[0] ?? '');
    }

    public function testThrottlingIsReportedNotTreatedAsUnknown(): void
    {
        $this->expectException(OffUnavailable::class);
        $this->client(new FakeFetcher([], true))->novaGroup('20884291');
    }
}
