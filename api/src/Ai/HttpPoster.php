<?php

declare(strict_types=1);

namespace Primed\Ai;

/** Outbound JSON POST for the AI service (fake in tests). */
interface HttpPoster
{
    /**
     * @param array<string, string> $headers
     * @throws AiUnavailable on network errors, timeouts and non-200 answers
     */
    public function post(string $url, array $headers, string $body): string;
}
