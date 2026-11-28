<?php

declare(strict_types=1);

namespace Primed\Tests\Support;

use Primed\Ai\AiUnavailable;
use Primed\Ai\HttpPoster;

/** Canned Gemini answers; records what was sent (D-197). */
final class FakePoster implements HttpPoster
{
    /** @var list<array{url: string, headers: array<string, string>, body: string}> */
    public array $requests = [];

    /** Fail this many calls with "no response" before answering (network hiccup). */
    public int $hiccups = 0;

    public function __construct(public ?string $response = null, public bool $down = false)
    {
    }

    public function post(string $url, array $headers, string $body): string
    {
        $this->requests[] = ['url' => $url, 'headers' => $headers, 'body' => $body];
        if ($this->hiccups > 0) {
            $this->hiccups--;
            throw new AiUnavailable(\Primed\Ai\CurlPoster::NO_RESPONSE);
        }
        if ($this->down || $this->response === null) {
            throw new AiUnavailable('down');
        }

        return $this->response;
    }

    /**
     * A generateContent response whose text is the given JSON answer.
     *
     * @param array<string, mixed> $answer
     */
    public static function answer(array $answer): string
    {
        return (string) json_encode(['candidates' => [[
            'content' => ['parts' => [['text' => (string) json_encode($answer)]], 'role' => 'model'],
        ]]]);
    }
}
