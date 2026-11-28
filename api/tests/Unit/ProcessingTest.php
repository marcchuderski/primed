<?php

declare(strict_types=1);

namespace Primed\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Primed\Food\Processing;
use Primed\Off\OffProduct;

final class ProcessingTest extends TestCase
{
    public function testSplitsKcalByNovaGroupAndKeepsSupplementsApart(): void
    {
        $min = Processing::split(1, 'produce', 100);
        self::assertSame(['min' => 100.0, 'proc' => 0.0, 'upf' => 0.0, 'sport' => 0.0], $min);
        self::assertSame(50.0, Processing::split(2, 'sauces', 50)['proc']);
        self::assertSame(50.0, Processing::split(3, 'dairy', 50)['proc']);
        self::assertSame(80.0, Processing::split(4, 'snacks', 80)['upf']);
        $sport = Processing::split(4, 'supplements', 120);
        self::assertSame(['min' => 0.0, 'proc' => 0.0, 'upf' => 0.0, 'sport' => 120.0], $sport);
        self::assertSame(Processing::zero(), Processing::split(null, 'other', 300));
    }

    public function testScalesAndAdds(): void
    {
        $p = Processing::add(Processing::split(1, 'produce', 100), Processing::split(4, 'snacks', 50));
        self::assertSame(['min' => 50.0, 'proc' => 0.0, 'upf' => 25.0, 'sport' => 0.0], Processing::scale($p, 0.5));
    }

    public function testAcceptsOnlyNovaGroupsOneToFour(): void
    {
        foreach ([1 => 1, 4 => 4, '3' => 3] as $in => $out) {
            self::assertSame($out, Processing::novaGroup($in));
        }
        self::assertSame(2, Processing::novaGroup(2.0));
        foreach ([0, 5, '5', '1 ', 'x', 2.5, true, null, []] as $bad) {
            self::assertNull(Processing::novaGroup($bad), (string) json_encode($bad));
        }
    }

    public function testOffProductReadsTheNovaGroup(): void
    {
        $raw = [
            'code' => '4000000000006',
            'product_name' => 'Chips',
            'nutriments' => ['energy-kcal_100g' => 530, 'proteins_100g' => 6, 'carbohydrates_100g' => 50,
                'fat_100g' => 33, 'sugars_100g' => 1],
            'nova_group' => 4,
        ];
        $product = OffProduct::fromOff($raw);
        self::assertInstanceOf(OffProduct::class, $product);
        self::assertSame(4, $product->novaGroup);
        self::assertSame(4, $product->toArray()['novaGroup']);
        $invalid = OffProduct::fromOff(['nova_group' => 9] + $raw);
        self::assertInstanceOf(OffProduct::class, $invalid);
        self::assertNull($invalid->novaGroup);
        $withoutNova = $raw;
        unset($withoutNova['nova_group']);
        $missing = OffProduct::fromOff($withoutNova);
        self::assertInstanceOf(OffProduct::class, $missing);
        self::assertNull($missing->novaGroup);
    }
}
