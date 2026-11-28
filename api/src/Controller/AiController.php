<?php

declare(strict_types=1);

namespace Primed\Controller;

use Primed\Container;
use Primed\Http\Input;
use Primed\Http\Request;
use Primed\Http\Response;

/** Photo + AI (10.8, D-197). */
final class AiController
{
    public function __construct(private readonly Container $c)
    {
    }

    /**
     * POST /v1/ai/food-photo {mode, image (base64), mimeType, hint?, weightG?} → {result, offMatches, remainingToday}
     *
     * @param array<string, string> $params
     */
    public function foodPhoto(Request $request, array $params): Response
    {
        $user = $this->c->authenticator()->require($request)->user;

        return Response::json($this->c->ai()->analyze($user, Input::fromRequest($request)));
    }
}
