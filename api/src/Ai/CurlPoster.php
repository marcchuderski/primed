<?php

declare(strict_types=1);

namespace Primed\Ai;

/**
 * HTTPS POST to the Gemini API only (D-197): host allowlist, no redirects, timeouts, response size limit.
 * The key goes in a header, never in the URL, so it cannot end up in access logs.
 */
final class CurlPoster implements HttpPoster
{
    private const ALLOWED_HOSTS = ['generativelanguage.googleapis.com'];
    private const MAX_BYTES = 1_048_576;
    /** Message for "no HTTP answer at all" (DNS, connect, timeout); GeminiClient retries these once. */
    public const NO_RESPONSE = 'request failed';

    public function __construct(private readonly int $timeoutSeconds = 40)
    {
    }

    public function post(string $url, array $headers, string $body): string
    {
        $parts = parse_url($url);
        if (
            !is_array($parts)
            || ($parts['scheme'] ?? '') !== 'https'
            || !in_array($parts['host'] ?? '', self::ALLOWED_HOSTS, true)
            || isset($parts['user']) || isset($parts['pass']) || isset($parts['port'])
        ) {
            throw new AiUnavailable('URL not allowed');
        }
        $handle = curl_init($url);
        if ($handle === false) {
            throw new AiUnavailable('curl init failed');
        }
        $lines = [];
        foreach ($headers as $name => $value) {
            $lines[] = $name . ': ' . $value;
        }
        $response = '';
        $tooLarge = false;
        curl_setopt_array($handle, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => $this->timeoutSeconds,
            CURLOPT_HTTPHEADER => $lines,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_WRITEFUNCTION => static function ($ch, string $chunk) use (&$response, &$tooLarge): int {
                if (strlen($response) + strlen($chunk) > self::MAX_BYTES) {
                    $tooLarge = true;

                    return 0;
                }
                $response .= $chunk;

                return strlen($chunk);
            },
        ]);
        $ok = curl_exec($handle);
        $status = curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        curl_close($handle);

        if ($tooLarge) {
            throw new AiUnavailable('response too large');
        }
        if ($ok === false) {
            throw new AiUnavailable(self::NO_RESPONSE);
        }
        if ($status !== 200) {
            // Status only; the body may echo parts of the request.
            throw new AiUnavailable('unexpected status ' . $status);
        }

        return $response;
    }
}
