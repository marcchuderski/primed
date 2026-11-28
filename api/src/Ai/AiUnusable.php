<?php

declare(strict_types=1);

namespace Primed\Ai;

use RuntimeException;

/** The model answered, but not with something Primed may use (implausible or incomplete values). */
final class AiUnusable extends RuntimeException
{
}
