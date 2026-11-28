<?php

declare(strict_types=1);

namespace Primed\Food;

final class Food
{
    public function __construct(
        public readonly int $id,
        public readonly string $type,
        public readonly string $name,
        public readonly ?string $brand,
        public readonly ?string $barcode,
        public readonly string $category,
        public readonly string $basis,
        public readonly float $kcal,
        public readonly float $protein,
        public readonly float $carbs,
        public readonly float $sugar,
        public readonly float $fat,
        public readonly ?float $packageAmount,
        public readonly int $usageCount,
        public readonly ?float $lastAmount,
        public readonly ?string $lastUnit,
        /** g or ml of one piece on a g/ml basis (D-170). */
        public readonly ?float $pieceWeight = null,
        /** NOVA group 1–4, null if unknown (D-190). */
        public readonly ?int $novaGroup = null,
        /** seed/manual/off/bls/ai; "ai" is shown as the tag "KI" (D-197). */
        public readonly string $source = 'manual',
    ) {
    }

    /**
     * @return array{kcal: float, protein: float, carbs: float, sugar: float, fat: float}
     */
    public function perBasis(): array
    {
        return [
            'kcal' => $this->kcal,
            'protein' => $this->protein,
            'carbs' => $this->carbs,
            'sugar' => $this->sugar,
            'fat' => $this->fat,
        ];
    }

    /**
     * kcal of a quantity split by processing (D-190).
     *
     * @return array{min: float, proc: float, upf: float, sport: float}
     */
    public function processing(float $kcal): array
    {
        return Processing::split($this->novaGroup, $this->category, $kcal);
    }

    /**
     * @return array<string, mixed>
     */
    public function toPublic(): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'name' => $this->name,
            'brand' => $this->brand,
            'barcode' => $this->barcode,
            'category' => $this->category,
            'basis' => $this->basis,
            'nutrients' => $this->perBasis(),
            'packageAmount' => $this->packageAmount,
            'pieceWeight' => $this->pieceWeight,
            'usageCount' => $this->usageCount,
            'lastAmount' => $this->lastAmount,
            'lastUnit' => $this->lastUnit,
            'novaGroup' => $this->novaGroup,
            'source' => $this->source,
        ];
    }
}
