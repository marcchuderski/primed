<?php

declare(strict_types=1);

namespace Primed\Controller;

use Primed\Auth\User;
use Primed\Container;
use Primed\Day\BodyWeightRepository;
use Primed\Day\LogicalCalendar;
use Primed\Day\SettingsRepository;
use Primed\Food\FoodRepository;
use Primed\Http\HttpException;
use Primed\Http\Input;
use Primed\Http\Request;
use Primed\Http\Response;

final class SettingsController
{
    /** Allowed ranges per threshold: [min, max, step]. */
    private const THRESHOLD_RANGES = [
        'minProteinGap' => [10, 60, 1],
        'bigShakeProtein' => [20, 80, 1],
        'bigShakeKcal' => [200, 1500, 10],
        'lightMealKcal' => [300, 2000, 10],
        'restShakeFrom' => [960, 1380, 15],
        'richMilkKcal' => [100, 1000, 10],
        'overKcalProtein' => [10, 80, 1],
    ];

    public function __construct(private readonly Container $c)
    {
    }

    /**
     * @param array<string, string> $params
     */
    public function show(Request $request, array $params): Response
    {
        $user = $this->c->authenticator()->require($request)->user;

        return Response::json(['settings' => $this->publicSettings($user)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function publicSettings(User $user): array
    {
        return $this->c->settings()->get($user->id)->toPublic() + ['ai' => $this->c->ai()->status($user)];
    }

    /**
     * Partial update; only the given groups are validated and changed.
     *
     * @param array<string, string> $params
     */
    public function update(Request $request, array $params): Response
    {
        $user = $this->c->authenticator()->require($request)->user;
        $input = Input::fromRequest($request);
        $now = $this->c->clock->now();
        $settings = $this->c->settings();
        $values = [];

        if ($input->has('theme')) {
            $settings->updateTheme($user->id, $input->enum('theme', ['system', 'light', 'dark'], 'Darstellung'), $now);
        }
        if ($input->has('checkpoint')) {
            $cp = $input->object('checkpoint', 'Checkpoints');
            $values['checkpoint_offset_min'] = self::stepped($cp->int('offsetMin', 60, 300, 'Abstand'), 15, 'Abstand');
            $values['checkpoint_pct'] = self::stepped($cp->int('pct', 50, 95, 'Anteil'), 5, 'Anteil');
            $values['earliest_checkpoint_min'] = self::stepped(
                $cp->int('earliestMin', 240, 600, 'Frühester Checkpoint'),
                15,
                'Frühester Checkpoint',
            );
        }
        // Weight as start, current and goal, 0.1 kg (D-217); null switches the current weight off.
        $weightToday = null;
        if ($input->has('bodyWeightKg')) {
            $weightToday = self::weight($input, 'bodyWeightKg', 'Körpergewicht');
            $values['body_weight_kg'] = $weightToday;
        }
        if ($input->has('startWeightKg')) {
            $start = self::weight($input, 'startWeightKg', 'Startgewicht');
            $values['start_weight_kg'] = $start;
            $values['start_weight_date'] = $start === null ? null : $this->startDate($input, $user->id);
        }
        if ($input->has('goalWeightKg')) {
            $values['goal_weight_kg'] = self::weight($input, 'goalWeightKg', 'Zielgewicht');
        }
        if ($input->has('activityLevel')) {
            $values['activity_level'] = $input->enum('activityLevel', ['sitting', 'standing', 'heavy'], 'Alltag');
        }
        // Optional body data (D-215); null clears a value.
        if ($input->has('heightCm')) {
            $values['height_cm'] = $input->nullableInt('heightCm', 120, 230, 'Größe');
        }
        if ($input->has('birthYear')) {
            $year = (int) $now->format('Y');
            $values['birth_year'] = $input->nullableInt('birthYear', 1920, $year - 14, 'Geburtsjahr');
        }
        if ($input->has('sex')) {
            $values['sex'] = $input->isNull('sex') ? null : $input->enum('sex', ['female', 'male'], 'Geschlecht');
        }
        if ($input->has('earliestTrainingMin')) {
            $values['earliest_training_min'] = self::stepped(
                $input->int('earliestTrainingMin', 300, 720, 'Frühester Trainingsbeginn'),
                15,
                'Frühester Trainingsbeginn',
            );
        }
        if ($input->has('shakesEnabled')) {
            $values['shakes_enabled'] = $input->bool('shakesEnabled', 'Shakes') ? 1 : 0;
        }
        if ($input->has('processingEnabled')) {
            $values['processing_enabled'] = $input->bool('processingEnabled', 'Verarbeitung') ? 1 : 0;
        }
        if ($input->has('aiEnabled')) {
            $on = $input->bool('aiEnabled', 'KI-Funktionen');
            if ($on) {
                $this->c->ai()->assertCanEnable($user);
            }
            $values['ai_enabled'] = $on ? 1 : 0;
        }
        if ($input->has('tolerancePct')) {
            $values['tolerance_pct'] = $input->int('tolerancePct', 1, 15, 'Toleranz');
        }
        if ($input->has('thresholds')) {
            $t = $input->object('thresholds', 'Schwellen')->only(...array_keys(self::THRESHOLD_RANGES));
            foreach (self::THRESHOLD_RANGES as $name => [$min, $max, $step]) {
                if (!$t->has($name)) {
                    continue;
                }
                $value = self::stepped($t->int($name, $min, $max, 'Schwelle'), $step, 'Schwelle');
                $values[SettingsRepository::THRESHOLDS[$name]] = $value;
            }
        }
        if ($input->has('shake')) {
            $shake = $input->object('shake', 'Shakes')->only('proteinPowderFoodId', 'powderG', 'liquids');
            if ($shake->has('proteinPowderFoodId')) {
                $id = $shake->nullableInt('proteinPowderFoodId', 1, PHP_INT_MAX, 'Proteinpulver');
                if ($id !== null) {
                    $food = (new FoodRepository($this->c->pdo()))->find($user->id, $id)
                        ?? throw HttpException::notFound();
                    if ($food->basis === 'per_unit') {
                        throw Input::invalid('Für Shakes brauchst du ein Produkt mit Angaben pro 100 g oder 100 ml.');
                    }
                }
                $values['protein_powder_food_id'] = $id;
            }
            if ($shake->has('powderG')) {
                $values['shake_powder_g'] = $shake->int('powderG', 10, 80, 'Proteinpulver');
            }
            if ($shake->has('liquids')) {
                $liquids = $shake->object('liquids', 'Flüssigkeiten')->only('milkLow', 'milkHigh', 'water');
                $current = $settings->get($user->id)->shakeLiquids;
                foreach (
                    ['milkLow' => 'shake_liquid_milk_low', 'milkHigh' => 'shake_liquid_milk_high',
                    'water' => 'shake_liquid_water'] as $field => $column
                ) {
                    if ($liquids->has($field)) {
                        $current[$field] = $liquids->bool($field, 'Flüssigkeit');
                        $values[$column] = $current[$field] ? 1 : 0;
                    }
                }
                if (!in_array(true, $current, true)) {
                    throw Input::invalid('Wähle mindestens eine Flüssigkeit für deine Shakes.');
                }
            }
        }
        if ($weightToday !== null) {
            $today = $this->c->days()->today($user->id);
            (new BodyWeightRepository($this->c->pdo()))->upsert($user->id, $today, $weightToday, $now);
            // The first weight also becomes the start (D-217), unless a start is given in the same request.
            if (!$input->has('startWeightKg') && $settings->get($user->id)->startWeightKg === null) {
                $values['start_weight_kg'] = $weightToday;
                $values['start_weight_date'] = $today;
            }
        }
        $settings->update($user->id, $values, $now);

        if ($input->has('proteinDefault')) {
            $protein = $input->int('proteinDefault', 20, 400, 'Protein-Standard');
            $this->c->days()->updateProteinDefault($user->id, $protein);
        }

        return Response::json(['settings' => $this->publicSettings($user)]);
    }

    /** Weight in kg, 30–250, at most one decimal; null allowed. */
    private static function weight(Input $input, string $field, string $label): ?float
    {
        if ($input->isNull($field)) {
            return null;
        }
        $kg = $input->number($field, 30, 250, $label);
        if (abs($kg * 10 - round($kg * 10)) > 1e-6) {
            throw Input::invalid(sprintf('%s geht auf 0,1 kg genau.', $label));
        }

        return round($kg, 1);
    }

    /** Date of the start weight: a valid day, not in the future (D-217). */
    private function startDate(Input $input, int $userId): string
    {
        $date = $input->has('startWeightDate') ? $input->text('startWeightDate', 10, 10, 'Startdatum') : '';
        $today = $this->c->days()->today($userId);
        if ($date === '') {
            return $today;
        }
        if (!LogicalCalendar::isValidDate($date) || $date > $today) {
            throw Input::invalid('Das Startdatum muss ein gültiger Tag sein, nicht in der Zukunft.');
        }

        return $date;
    }

    private static function stepped(int $value, int $step, string $label): int
    {
        if ($value % $step !== 0) {
            throw Input::invalid(sprintf('%s muss in Schritten von %d angegeben werden.', $label, $step));
        }

        return $value;
    }
}
