<?php

declare(strict_types=1);

namespace Primed\Ai;

use PDO;
use Primed\Auth\User;
use Primed\Day\DayService;
use Primed\Day\SettingsRepository;
use Primed\Food\FoodService;
use Primed\Http\HttpException;
use Primed\Http\Input;
use Primed\Off\OffProduct;
use Primed\Support\UserRateLimit;

/**
 * Photo + AI (10.8, D-197): only for released accounts, only with key and switch on, at most 5 photos per
 * logical day (counted only for usable answers). The photo is passed through and never stored or logged.
 */
final class AiService
{
    /** All attempts, also failed or unusable ones (they cost at Google too): at most this many per hour. */
    public const MAX_ATTEMPTS_PER_HOUR = 10;

    /** Decoded image size limit (the client sends at most 1024 px JPEG, usually 100–300 KB). */
    public const MAX_IMAGE_BYTES = 1_500_000;
    private const MAX_DIMENSION = 4096;

    public function __construct(
        private readonly AiConfig $config,
        private readonly ?\Closure $client,
        private readonly PDO $pdo,
        private readonly SettingsRepository $settings,
        private readonly DayService $days,
        private readonly FoodService $foods,
        private readonly UserRateLimit $rateLimit,
    ) {
    }

    /**
     * @return array{allowed: bool, configured: bool, enabled: bool, dailyLimit: int, remainingToday: int}
     */
    public function status(User $user): array
    {
        $allowed = $this->config->allows($user->username);
        $configured = $allowed && $this->config->configured();

        return [
            'allowed' => $allowed,
            'configured' => $configured,
            'enabled' => $configured && $this->settings->get($user->id)->aiEnabled,
            'dailyLimit' => AiConfig::DAILY_LIMIT,
            'remainingToday' => $allowed ? max(0, AiConfig::DAILY_LIMIT - $this->usedToday($user->id)) : 0,
        ];
    }

    /** Switching on needs the release and a key on the server; switching off always works. */
    public function assertCanEnable(User $user): void
    {
        if (!$this->config->allows($user->username)) {
            throw new HttpException(
                403,
                'ai_not_released',
                'KI-Funktionen sind für dein Konto nicht freigeschaltet.',
            );
        }
        if (!$this->config->configured()) {
            throw Input::invalid(
                'Kein KI-Schlüssel auf dem Server hinterlegt. Ohne Schlüssel lässt sich das nicht einschalten.',
            );
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function analyze(User $user, Input $input): array
    {
        $status = $this->status($user);
        if (!$status['enabled']) {
            throw new HttpException(403, 'ai_disabled', 'KI-Funktionen sind ausgeschaltet.');
        }
        if ($status['remainingToday'] <= 0) {
            throw new HttpException(
                429,
                'ai_limit',
                'Du hast heute schon alle 5 Fotos genutzt. Morgen geht es weiter.',
            );
        }
        $input = $input->only('mode', 'image', 'mimeType', 'hint', 'weightG');
        $mode = $input->enum('mode', ['food', 'label'], 'Modus');
        $hint = $input->has('hint') && $input->nullableText('hint') !== null
            ? $input->text('hint', 1, 120, 'Hinweis')
            : null;
        // Without a photo only food with a description can be estimated (D-200); a label always needs one.
        $withPhoto = $input->has('image') && !$input->isNull('image');
        if (!$withPhoto && ($mode === 'label' || $hint === null)) {
            throw Input::invalid('Bitte mach ein Foto oder beschreib das Essen.');
        }
        $mime = $withPhoto ? $input->enum('mimeType', ['image/jpeg', 'image/png'], 'Bildformat') : null;
        $image = $withPhoto && $mime !== null
            ? self::image($input->text('image', 1, 2_100_000, 'Foto'), $mime)
            : null;
        $weight = $mode === 'food' && $input->has('weightG')
            ? $input->nullableInt('weightG', 1, 3000, 'Gewicht')
            : null;

        $this->rateLimit->hit($user->id, 'ai_photo', self::MAX_ATTEMPTS_PER_HOUR, 3600);
        try {
            $client = $this->client === null ? null : ($this->client)();
            if (!$client instanceof GeminiClient) {
                throw new AiUnavailable('no client');
            }
            $answer = $client->analyze($mode, $image, $mime, $hint, $weight);
            $result = FoodPhotoResult::normalize($answer, $mode, $weight, $image !== null);
        } catch (AiUnavailable) {
            throw new HttpException(
                503,
                'ai_unavailable',
                'Auswertung gerade nicht möglich. Versuch es in ein paar Minuten noch einmal.',
            );
        } catch (AiUnusable) {
            throw new HttpException(
                422,
                'ai_unusable',
                'Das Ergebnis war nicht brauchbar. Versuch es mit einem anderen Foto oder einem Hinweis.',
            );
        }
        $this->countPhoto($user->id);

        return [
            'result' => $result,
            'offMatches' => $result === null || $result['offQuery'] === null
                ? []
                : $this->offMatches($user->id, $result['offQuery'], $result['brand']),
            'remainingToday' => max(0, $status['remainingToday'] - 1),
        ];
    }

    /** Strict base64 of a real JPEG/PNG within size and dimension limits; returns the canonical base64. */
    private static function image(string $base64, string $mime): string
    {
        $bytes = base64_decode($base64, true);
        if ($bytes === false || $bytes === '' || strlen($bytes) > self::MAX_IMAGE_BYTES) {
            throw Input::invalid('Das Foto ist ungültig oder zu groß.');
        }
        $magic = $mime === 'image/jpeg' ? "\xFF\xD8\xFF" : "\x89PNG\r\n\x1A\n";
        if (!str_starts_with($bytes, $magic)) {
            throw Input::invalid('Das Foto ist ungültig oder zu groß.');
        }
        $size = @getimagesizefromstring($bytes);
        if (
            $size === false
            || $size['mime'] !== $mime
            || $size[0] < 32 || $size[1] < 32
            || $size[0] > self::MAX_DIMENSION || $size[1] > self::MAX_DIMENSION
        ) {
            throw Input::invalid('Das Foto ist ungültig oder zu groß.');
        }

        return base64_encode($bytes);
    }

    /**
     * Via the normal online search (cache, rate limit), at most 3. OFF often keeps the brand apart from the name,
     * so without hits the query is tried once more without the brand words (D-199).
     *
     * @return list<array<string, mixed>>
     */
    private function offMatches(int $userId, string $query, ?string $brand): array
    {
        $queries = [mb_substr($query, 0, 60)];
        if ($brand !== null) {
            $withoutBrand = trim((string) preg_replace('/\b' . preg_quote($brand, '/') . '\b/iu', ' ', $query));
            $withoutBrand = trim((string) preg_replace('/\s+/u', ' ', $withoutBrand));
            if ($withoutBrand !== $query && mb_strlen($withoutBrand) >= 2) {
                $queries[] = mb_substr($withoutBrand, 0, 60);
            }
        }
        $products = [];
        foreach ($queries as $q) {
            try {
                $products = $this->foods->searchOnline($userId, $q);
            } catch (HttpException) {
                return []; // OFF down or search limit: the estimate still stands
            }
            if ($products !== []) {
                break;
            }
        }

        // Products of the recognised brand first (stable otherwise).
        if ($brand !== null) {
            $needle = mb_strtolower($brand);
            usort($products, static fn (OffProduct $a, OffProduct $b): int =>
                (int) !str_contains(mb_strtolower((string) $a->brand), $needle)
                <=> (int) !str_contains(mb_strtolower((string) $b->brand), $needle));
        }

        return array_map(
            static fn (OffProduct $p): array => $p->toArray(),
            array_slice($products, 0, 3),
        );
    }

    private function usedToday(int $userId): int
    {
        $statement = $this->pdo->prepare('SELECT photos FROM ai_usage WHERE user_id = ? AND day = ?');
        $statement->execute([$userId, $this->days->today($userId)]);
        $value = $statement->fetchColumn();

        return $value === false ? 0 : (int) $value;
    }

    private function countPhoto(int $userId): void
    {
        $this->pdo->prepare(
            'INSERT INTO ai_usage (user_id, day, photos) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE photos = photos + 1',
        )->execute([$userId, $this->days->today($userId)]);
    }
}
