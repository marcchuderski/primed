<?php

declare(strict_types=1);

namespace Primed\Day;

final class UserSettings
{
    public function __construct(
        public readonly string $theme,
        public readonly int $proteinDefault,
        public readonly int $defaultDurationMin,
        public readonly int $earliestTrainingMin,
        public readonly int $checkpointOffsetMin,
        public readonly int $checkpointPct,
        public readonly int $earliestCheckpointMin,
        public readonly int $dayBoundaryMin,
        public readonly ?int $proteinPowderFoodId = null,
        public readonly int $shakePowderG = 30,
        /** @var array{milkLow: bool, milkHigh: bool, water: bool} */
        public readonly array $shakeLiquids = ['milkLow' => true, 'milkHigh' => true, 'water' => true],
        public readonly int $tolerancePct = 5,
        /** @var array<string, int> */
        public readonly array $thresholds = [],
        public readonly bool $shakesEnabled = true,
        /** Optional, only used for the pre-workout target (D-188). */
        public readonly ?int $bodyWeightKg = null,
        /** Carbs of the current rest day type; training intensity = difference to it (D-188). */
        public readonly ?int $restDayCarbs = null,
        /** Processing analysis in the history shown (D-195). */
        public readonly bool $processingEnabled = true,
        /** Photo + AI switched on (D-197); the public state comes from AiService::status. */
        public readonly bool $aiEnabled = false,
        /** Optional body data for the history rating (D-215). */
        public readonly ?int $heightCm = null,
        public readonly ?int $birthYear = null,
        /** 'female' | 'male' | null */
        public readonly ?string $sex = null,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function toPublic(): array
    {
        return [
            'theme' => $this->theme,
            'proteinDefault' => $this->proteinDefault,
            'defaultDurationMin' => $this->defaultDurationMin,
            'earliestTrainingMin' => $this->earliestTrainingMin,
            'checkpoint' => [
                'offsetMin' => $this->checkpointOffsetMin,
                'pct' => $this->checkpointPct,
                'earliestMin' => $this->earliestCheckpointMin,
            ],
            'dayBoundaryMin' => $this->dayBoundaryMin,
            'shakeFoods' => ['proteinPowder' => $this->proteinPowderFoodId],
            'shakePowderG' => $this->shakePowderG,
            'shakeLiquids' => $this->shakeLiquids,
            'tolerancePct' => $this->tolerancePct,
            'shakesEnabled' => $this->shakesEnabled,
            'thresholds' => $this->thresholds,
            'bodyWeightKg' => $this->bodyWeightKg,
            'heightCm' => $this->heightCm,
            'birthYear' => $this->birthYear,
            'sex' => $this->sex,
            'restDayCarbs' => $this->restDayCarbs,
            'processingEnabled' => $this->processingEnabled,
        ];
    }
}
