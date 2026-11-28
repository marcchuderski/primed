<?php

declare(strict_types=1);

namespace Primed\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Primed\Ai\AiConfig;
use Primed\Ai\AiUnavailable;
use Primed\Ai\AiUnusable;
use Primed\Ai\FoodPhotoResult;
use Primed\Ai\GeminiClient;

/** The model's answer is untrusted (D-197): only known fields, fixed enums, plausible numbers, clean text. */
final class FoodPhotoResultTest extends TestCase
{
    /** @var array<string, mixed> */
    private const BASE = [
        'recognized' => true,
        'name' => 'Skyr',
        'category' => 'dairy',
        'basis' => 'per_100g',
        'nutrients' => ['kcal' => 63, 'protein' => 11, 'carbs' => 4, 'sugar' => 4, 'fat' => 0.2],
        'portionAmount' => 150,
        'confidence' => 'high',
    ];

    public function testUnknownValuesFallBackToSafeDefaults(): void
    {
        $result = FoodPhotoResult::normalize([
            'category' => 'DROP TABLE', 'basis' => 'per_kg', 'confidence' => 'sure', 'novaGroup' => 9,
            'name' => "Skyr\u{0000}\n  <b>Natur</b>", 'uncertain' => ['sugar', 'kcal', 'evil', 'sugar'],
            'extra' => 'ignored',
        ] + self::BASE, 'label', null);
        self::assertNotNull($result);
        self::assertSame('other', $result['category']);
        self::assertSame('per_100g', $result['basis']);
        self::assertSame('low', $result['confidence']);
        self::assertNull($result['novaGroup']);
        self::assertSame('Skyr <b>Natur</b>', $result['name']); // shown as text by React, never as HTML
        self::assertSame(['sugar', 'kcal'], $result['uncertain']);
        self::assertArrayNotHasKey('extra', $result);
        self::assertNull($result['portionAmount']); // label mode
    }

    public function testImplausibleNumbersMakeTheAnswerUnusable(): void
    {
        foreach (
            [
                ['nutrients' => ['kcal' => 1200, 'protein' => 1, 'carbs' => 1, 'fat' => 1]],
                ['nutrients' => ['kcal' => 100, 'protein' => '10', 'carbs' => 1, 'fat' => 1]],
                ['nutrients' => ['kcal' => 100, 'protein' => -1, 'carbs' => 1, 'fat' => 1]],
                ['portionAmount' => 5000],
                ['name' => '   '],
            ] as $override
        ) {
            try {
                FoodPhotoResult::normalize($override + self::BASE, 'food', null);
                self::fail('expected unusable: ' . json_encode($override));
            } catch (AiUnusable) {
                self::addToAssertionCount(1);
            }
        }
    }

    public function testSugarNeverAboveCarbsAndNotRecognizedIsNull(): void
    {
        $result = FoodPhotoResult::normalize(
            ['nutrients' => ['kcal' => 63, 'protein' => 11, 'carbs' => 4, 'sugar' => 9, 'fat' => 0]] + self::BASE,
            'food',
            200,
        );
        self::assertNotNull($result);
        self::assertSame(4.0, $result['nutrients']['sugar']);
        self::assertSame(200.0, $result['portionAmount']);
        self::assertSame('high', $result['confidence']); // own weight may stay "high"
        self::assertNull(FoodPhotoResult::normalize(['recognized' => false], 'food', null));
    }

    public function testExtractsTheJsonAnswerAndRejectsEverythingElse(): void
    {
        $wrap = static fn (string $text): string => (string) json_encode(
            ['candidates' => [['content' => ['parts' => [['text' => $text]]]]]],
        );
        self::assertSame(['a' => 1], GeminiClient::textJson($wrap('{"a":1}')));
        self::assertSame(['a' => 1], GeminiClient::textJson($wrap("```json\n{\"a\":1}\n```")));
        $blocked = (string) json_encode(['promptFeedback' => ['blockReason' => 'SAFETY']]);
        foreach (['not json', '{"candidates":[]}', $blocked, $wrap('nope'), $wrap('"text"')] as $raw) {
            try {
                GeminiClient::textJson($raw);
                self::fail('expected unavailable');
            } catch (AiUnavailable) {
                self::addToAssertionCount(1);
            }
        }
    }

    public function testConfigReadsReleasedAccountsAndKeepsAValidModel(): void
    {
        $config = AiConfig::fromValues(' key ', 'evil/../model', ' MarcCh , ,freund2 ');
        self::assertTrue($config->configured());
        self::assertTrue($config->allows('marcch'));
        self::assertFalse($config->allows('freund'));
        self::assertSame(AiConfig::DEFAULT_MODEL, $config->model);
        self::assertFalse(AiConfig::fromValues('', 'gemini-3.5-flash-lite', '')->configured());
    }
}
