<?php

declare(strict_types=1);

namespace Primed\Ai;

use RuntimeException;

/** The AI service could not be reached or answered with an error (never shown to the user verbatim). */
final class AiUnavailable extends RuntimeException
{
}
