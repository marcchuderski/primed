<?php

declare(strict_types=1);

namespace Primed\Ai;

/**
 * Photo + AI (10.8, D-197): Gemini key and model from .env, and the accounts the feature is released for.
 * Without key the feature cannot be switched on; without a username in AI_ALLOWED_USERS it stays invisible.
 */
final class AiConfig
{
    public const DEFAULT_MODEL = 'gemini-3.1-flash-lite';
    public const DAILY_LIMIT = 5;

    /**
     * @param list<string> $allowedUsernames
     */
    public function __construct(
        public readonly string $apiKey = '',
        public readonly string $model = self::DEFAULT_MODEL,
        public readonly array $allowedUsernames = [],
    ) {
    }

    public static function fromValues(string $apiKey, string $model, string $allowedUsers): self
    {
        $names = array_values(array_filter(
            array_map(static fn (string $n): string => strtolower(trim($n)), explode(',', $allowedUsers)),
            static fn (string $n): bool => $n !== '',
        ));
        $model = trim($model);

        return new self(
            trim($apiKey),
            preg_match('/^[a-z0-9.-]{3,64}$/D', $model) === 1 ? $model : self::DEFAULT_MODEL,
            $names,
        );
    }

    public function configured(): bool
    {
        return $this->apiKey !== '';
    }

    public function allows(string $username): bool
    {
        return in_array(strtolower($username), $this->allowedUsernames, true);
    }
}
