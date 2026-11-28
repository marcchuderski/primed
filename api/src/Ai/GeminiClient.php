<?php

declare(strict_types=1);

namespace Primed\Ai;

/**
 * Calls Gemini generateContent with one image and asks for a JSON object (D-197). The request uses only the
 * long-standing fields (contents/parts/inline_data, generationConfig.responseMimeType) so it does not depend on
 * newer schema features; the answer is validated strictly by FoodPhotoResult, never trusted.
 */
final class GeminiClient
{
    private const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

    public function __construct(private readonly HttpPoster $http, private readonly AiConfig $config)
    {
    }

    /**
     * @param 'food'|'label' $mode
     * @param string|null $imageBase64 null: estimate from the description only (D-200)
     * @return array<mixed> the JSON object the model answered with
     * @throws AiUnavailable
     */
    public function analyze(string $mode, ?string $imageBase64, ?string $mimeType, ?string $hint, ?int $weightG): array
    {
        if (!$this->config->configured()) {
            throw new AiUnavailable('not configured');
        }
        $body = [
            'contents' => [[
                'role' => 'user',
                'parts' => $imageBase64 === null || $mimeType === null
                    ? [['text' => FoodPhotoPrompt::build($mode, $hint, $weightG, false)]]
                    : [
                        ['text' => FoodPhotoPrompt::build($mode, $hint, $weightG, true)],
                        ['inline_data' => ['mime_type' => $mimeType, 'data' => $imageBase64]],
                    ],
            ]],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'temperature' => 0.2,
                'maxOutputTokens' => 2048,
            ],
        ];
        $url = self::BASE . rawurlencode($this->config->model) . ':generateContent';
        $headers = ['Content-Type' => 'application/json', 'x-goog-api-key' => $this->config->apiKey];
        $json = json_encode($body, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        try {
            $raw = $this->http->post($url, $headers, $json);
        } catch (AiUnavailable $e) {
            // One retry when the request never got an answer (network hiccup); HTTP errors are not retried.
            if ($e->getMessage() !== CurlPoster::NO_RESPONSE) {
                throw $e;
            }
            $raw = $this->http->post($url, $headers, $json);
        }

        return self::textJson($raw);
    }

    /**
     * Extracts the model's JSON answer from a generateContent response.
     *
     * @return array<mixed>
     */
    public static function textJson(string $raw): array
    {
        try {
            $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new AiUnavailable('invalid response');
        }
        $candidate = is_array($data) && is_array($data['candidates'] ?? null) ? ($data['candidates'][0] ?? null) : null;
        $content = is_array($candidate) ? ($candidate['content'] ?? null) : null;
        $parts = is_array($content) ? ($content['parts'] ?? null) : null;
        if (!is_array($parts)) {
            throw new AiUnavailable('no candidate'); // e.g. blocked by safety settings
        }
        $text = '';
        foreach ($parts as $part) {
            if (is_array($part) && is_string($part['text'] ?? null) && ($part['thought'] ?? false) !== true) {
                $text .= $part['text'];
            }
        }
        // Tolerate a fenced block although JSON mode was requested.
        $text = trim((string) preg_replace('/^```(?:json)?\s*|\s*```$/', '', trim($text)));
        try {
            $answer = json_decode($text, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new AiUnavailable('answer is no JSON');
        }
        if (!is_array($answer)) {
            throw new AiUnavailable('answer is no object');
        }

        return $answer;
    }
}
