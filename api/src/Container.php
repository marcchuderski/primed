<?php

declare(strict_types=1);

namespace Primed;

use PDO;
use Primed\Ai\AiConfig;
use Primed\Ai\AiService;
use Primed\Ai\GeminiClient;
use Primed\Ai\HttpPoster;
use Primed\Auth\AuthService;
use Primed\Auth\RequestAuthenticator;
use Primed\Day\DayRepository;
use Primed\Day\DayService;
use Primed\Day\DayTypeRepository;
use Primed\Day\LogicalCalendar;
use Primed\Day\SettingsRepository;
use Primed\Day\UserSeeder;
use Primed\Day\WeekTemplateRepository;
use Primed\Dish\DishRepository;
use Primed\Dish\DishService;
use Primed\Entry\EntryRepository;
use Primed\Entry\EntryService;
use Primed\Food\FoodRepository;
use Primed\Food\FoodService;
use Primed\Food\ProcessingRefresh;
use Primed\Food\ShakeService;
use Primed\Off\HttpFetcher;
use Primed\Off\OffClient;
use Primed\Off\OffUnavailable;
use Primed\Support\UserRateLimit;
use Primed\Food\FoodSeeder;
use Primed\Support\Clock;

/**
 * Lazily built services for one request. The database connection is opened on first use only.
 */
final class Container
{
    private ?PDO $pdo = null;
    private ?AuthService $auth = null;
    private ?DayService $days = null;
    private ?EntryService $entries = null;
    private ?FoodService $foods = null;
    private ?DishService $dishes = null;
    private ?AiService $ai = null;

    /**
     * @param \Closure(): PDO $connect
     * @param \Closure(PDO, Clock): AuthService $authFactory
     * @param (\Closure(): HttpFetcher)|null $offFetcher outbound HTTP for Open Food Facts
     * @param (\Closure(): HttpPoster)|null $aiPoster outbound HTTP for the AI service (D-197)
     */
    public function __construct(
        private readonly \Closure $connect,
        private readonly \Closure $authFactory,
        public readonly Clock $clock,
        private readonly ?\Closure $offFetcher = null,
        public readonly AiConfig $aiConfig = new AiConfig(),
        private readonly ?\Closure $aiPoster = null,
    ) {
    }

    public function ai(): AiService
    {
        return $this->ai ??= new AiService(
            $this->aiConfig,
            $this->aiPoster === null
                ? null
                : fn (): GeminiClient => new GeminiClient(($this->aiPoster)(), $this->aiConfig),
            $this->pdo(),
            $this->settings(),
            $this->days(),
            $this->foods(),
            new UserRateLimit($this->pdo(), $this->clock),
        );
    }

    public function foods(): FoodService
    {
        return $this->foods ??= new FoodService(
            new FoodRepository($this->pdo()),
            $this->settings(),
            new LogicalCalendar($this->clock),
            $this->clock,
            new UserRateLimit($this->pdo(), $this->clock),
            function (): OffClient {
                if ($this->offFetcher === null) {
                    throw new OffUnavailable('Open Food Facts not configured');
                }

                return new OffClient(($this->offFetcher)(), $this->pdo(), $this->clock);
            },
            new ProcessingRefresh($this->pdo()),
        );
    }

    public function pdo(): PDO
    {
        return $this->pdo ??= ($this->connect)();
    }

    public function auth(): AuthService
    {
        return $this->auth ??= ($this->authFactory)($this->pdo(), $this->clock);
    }

    public function authenticator(): RequestAuthenticator
    {
        return new RequestAuthenticator($this->auth());
    }

    public function days(): DayService
    {
        return $this->days ??= new DayService(
            $this->pdo(),
            new DayRepository($this->pdo()),
            new DayTypeRepository($this->pdo()),
            new WeekTemplateRepository($this->pdo()),
            $this->settings(),
            new LogicalCalendar($this->clock),
            $this->clock,
        );
    }

    public function entries(): EntryService
    {
        return $this->entries ??= new EntryService(
            new EntryRepository($this->pdo()),
            new FoodRepository($this->pdo()),
            $this->days(),
            $this->settings(),
            $this->clock,
            $this->shakes(),
            $this->dishes(),
        );
    }

    public function dishes(): DishService
    {
        return $this->dishes ??= new DishService(
            new DishRepository($this->pdo()),
            new FoodRepository($this->pdo()),
            $this->days(),
            $this->clock,
        );
    }

    public function shakes(): ShakeService
    {
        return new ShakeService($this->pdo(), new FoodRepository($this->pdo()));
    }

    public function settings(): SettingsRepository
    {
        return new SettingsRepository($this->pdo());
    }

    public function dayTypes(): DayTypeRepository
    {
        return new DayTypeRepository($this->pdo());
    }

    public function seeder(): UserSeeder
    {
        return new UserSeeder(
            new DayTypeRepository($this->pdo()),
            new WeekTemplateRepository($this->pdo()),
            new FoodSeeder(new FoodRepository($this->pdo())),
        );
    }
}
