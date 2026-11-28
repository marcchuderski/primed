<?php

declare(strict_types=1);

namespace Primed\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Primed\Off\NovaEstimator;
use Primed\Off\OffProduct;

final class NovaEstimatorTest extends TestCase
{
    public function testUltraProcessedMarkers(): void
    {
        // Real OFF ingredient lists of products from the library.
        self::assertSame(4, NovaEstimator::estimate(
            '62% Hafervollkornflocken, Glukosesirup, Hartweizenmehl, Sonnenblumenöl, Zucker, Weizenkeime',
        ));
        self::assertSame(4, NovaEstimator::estimate(
            'Milcheiweißerzeugnis, Schlagsahne, modifizierte Stärke, Stärke, Säureregulator Natriumphosphat',
        ));
        self::assertSame(4, NovaEstimator::estimate('Dinkelmehl, Wasser, Hefe, Backmittel (Weizenmehl)'));
        self::assertSame(4, NovaEstimator::estimate('Wasser, Zucker, E 471'));
        self::assertSame(4, NovaEstimator::estimate(null, ['en:e330', 'en:e951']));
    }

    public function testProcessedCulinaryAndUnprocessed(): void
    {
        self::assertSame(3, NovaEstimator::estimate(
            'Kartoffeln 88,5%, Sonnenblumenöl 6%, Weizenmehl, Reismehl, Salz',
        ));
        self::assertSame(2, NovaEstimator::estimate('Sonnenblumenöl'));
        self::assertSame(1, NovaEstimator::estimate('100% Hähnchen-Oberkeulensteaks'));
        self::assertSame(1, NovaEstimator::estimate('40% Himbeeren, 40% Brombeeren, 20% Cranberries.'));
        self::assertSame(1, NovaEstimator::estimate('Eier.'));
    }

    public function testStaysOpenWhenUnclear(): void
    {
        self::assertNull(NovaEstimator::estimate(null));
        self::assertNull(NovaEstimator::estimate(''));
        // Other language without markers.
        self::assertNull(NovaEstimator::estimate('eau, fromage mozzarella, oignon en poudre'));
        // OFF text that is no ingredient list (nutrition table, best-before, recycling).
        self::assertNull(NovaEstimator::estimate(
            'davon Zucker 100,0g ja! RAFFINADE Durchschnittliche Nährwerte pro 100g 1700KJ 400 kcal 0g',
        ));
        self::assertNull(NovaEstimator::estimate(
            '21003361 mindestens haltbar bis 30.04.2026 Trennen für die Umwelt BEUTEL GELBER SACK edeka.de',
        ));
        self::assertNull(NovaEstimator::estimate('Enthält Palmöl, Molkereistraße 5 Nährwerte /100 g Energie 386 kJ'));
        // Long list without any marker: not sure enough for NOVA 1.
        self::assertNull(NovaEstimator::estimate('Hafer, Weizen, Roggen, Gerste, Dinkel, Hirse'));
    }

    public function testOffValueWinsOverTheEstimate(): void
    {
        self::assertSame(3, OffProduct::novaFrom(['nova_group' => 3, 'ingredients_text_de' => 'Wasser, Aroma']));
        self::assertSame(4, OffProduct::novaFrom(['ingredients_text' => 'Wasser, Aroma']));
        self::assertSame(1, OffProduct::novaFrom(['ingredients_text_de' => 'Eier', 'ingredients_text' => 'x']));
    }
}
