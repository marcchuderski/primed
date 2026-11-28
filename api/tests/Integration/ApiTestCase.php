<?php

declare(strict_types=1);

namespace Primed\Tests\Integration;

use PDO;
use Primed\App;
use Primed\Auth\AuthService;
use Primed\Auth\CsrfTokens;
use Primed\Auth\IpHasher;
use Primed\Auth\LoginAttemptRepository;
use Primed\Auth\PasswordHasher;
use Primed\Auth\PasswordPolicy;
use Primed\Auth\RateLimiter;
use Primed\Auth\SessionCookie;
use Primed\Auth\SessionRepository;
use Primed\Auth\UserRepository;
use Primed\Container;
use Primed\Database\Migrator;
use Primed\Day\DayTypeRepository;
use Primed\Day\UserSeeder;
use Primed\Day\WeekTemplateRepository;
use Primed\Food\FoodRepository;
use Primed\Food\FoodSeeder;
use Primed\Http\OriginGuard;
use Primed\Http\Request;
use Primed\Http\Response;
use Primed\Kernel;
use Primed\Log\MemoryLogger;
use Primed\Support\FixedClock;
use Primed\Ai\AiConfig;
use Primed\Tests\Support\FakeFetcher;
use Primed\Tests\Support\FakePoster;

/**
 * HTTP-level tests through the kernel with two seeded users: "marcch" (owner defaults) and "freund".
 * Accounts are created Thu 2026-10-15; "now" starts at Tue 2026-10-20 12:00 Berlin.
 */
abstract class ApiTestCase extends DatabaseTestCase
{
    protected const ORIGIN = 'https://primed.test';
    protected const PASSWORD = 'Kaffee mit Hafermilch 2026';

    protected PDO $pdo;
    protected FixedClock $clock;
    protected App $app;
    protected FakeFetcher $offFetcher;
    protected FakePoster $aiPoster;
    protected MemoryLogger $logger;
    /** @var array<string, string> username => session token */
    protected array $tokens = [];
    /** @var array<string, string> username => csrf token */
    protected array $csrf = [];

    protected function setUp(): void
    {
        $this->pdo = self::freshDatabase();
        (new Migrator($this->pdo, __DIR__ . '/../../migrations'))->migrate();
        $this->clock = new FixedClock('2026-10-15 08:00:00');
        $hasher = new PasswordHasher(8192, 1);
        $users = new UserRepository($this->pdo);
        $seeder = new UserSeeder(
            new DayTypeRepository($this->pdo),
            new WeekTemplateRepository($this->pdo),
            new FoodSeeder(new FoodRepository($this->pdo)),
        );
        foreach (['marcch' => true, 'freund' => false] as $username => $owner) {
            $id = $users->create($username, ucfirst($username), $hasher->hash(self::PASSWORD), $this->clock->now());
            $seeder->seed($id, $owner, $this->clock->now());
            if ($owner) {
                $this->addFixtureFoods($id);
            }
        }

        $attempts = new LoginAttemptRepository($this->pdo);
        $service = new AuthService(
            $users,
            new SessionRepository($this->pdo),
            $attempts,
            new RateLimiter($attempts),
            $hasher,
            new PasswordPolicy(__DIR__ . '/../../resources/common-passwords.txt'),
            new CsrfTokens(random_bytes(32)),
            new IpHasher(random_bytes(32)),
            $this->clock,
            new MemoryLogger(),
        );
        $pdo = $this->pdo;
        $fetcher = $this->offFetcher = new FakeFetcher();
        $poster = $this->aiPoster = new FakePoster();
        $container = new Container(
            static fn (): PDO => $pdo,
            static fn (): AuthService => $service,
            $this->clock,
            static fn (): FakeFetcher => $fetcher,
            // Photo + AI released for marcch only, with a (fake) key (D-197).
            new AiConfig('test-key', AiConfig::DEFAULT_MODEL, ['marcch']),
            static fn (): FakePoster => $poster,
        );
        $guard = new OriginGuard([self::ORIGIN]);
        $this->logger = new MemoryLogger();
        $this->app = new App(Kernel::routes($container), $this->logger, '/api', $guard);

        $this->clock->advance('+5 days +2 hours'); // 2026-10-20 10:00 UTC = 12:00 Berlin
        foreach (['marcch', 'freund'] as $username) {
            $this->login($username);
        }
    }

    protected function login(string $username): void
    {
        $response = $this->app->handle(new Request(
            'POST',
            '/api/v1/auth/login',
            ['Origin' => self::ORIGIN, 'Content-Type' => 'application/json'],
            (string) json_encode(['username' => $username, 'password' => self::PASSWORD]),
            '203.0.113.7',
        ));
        self::assertSame(200, $response->status);
        $cookie = (string) $response->header('Set-Cookie');
        $this->tokens[$username] = substr($cookie, strlen(SessionCookie::NAME) + 1, 43);
        $csrf = self::json($response)['csrfToken'] ?? null;
        self::assertIsString($csrf);
        $this->csrf[$username] = $csrf;
    }

    /**
     * @param array<string, mixed>|null $json
     */
    protected function call(string $method, string $path, ?array $json = null, string $as = 'marcch'): Response
    {
        $headers = ['Origin' => self::ORIGIN, 'Content-Type' => 'application/json'];
        if ($method !== 'GET') {
            $headers['X-CSRF-Token'] = $this->csrf[$as] ?? '';
        }

        $query = [];
        $parts = explode('?', $path, 2);
        if (isset($parts[1])) {
            parse_str($parts[1], $parsed);
            foreach ($parsed as $key => $value) {
                if (is_string($value)) {
                    $query[(string) $key] = $value;
                }
            }
        }

        return $this->app->handle(new Request(
            $method,
            $parts[0],
            $headers,
            $json === null ? '' : (string) json_encode($json),
            '203.0.113.7',
            $query,
            [SessionCookie::NAME => $this->tokens[$as] ?? ''],
        ));
    }

    /**
     * @return array<string, mixed>
     */
    protected static function json(Response $response): array
    {
        $data = json_decode($response->body, true);
        self::assertIsArray($data, $response->body);

        /** @var array<string, mixed> $data */
        return $data;
    }

    /**
     * Own library entries of the owner that the flows work with (the start library only has milk and whey, D-159).
     * Same values as the former start products, so expected numbers stay meaningful.
     */
    private function addFixtureFoods(int $userId): void
    {
        $foods = new FoodRepository($this->pdo);
        $rows = [
            ['REWE Quarkcreme', 'product', 'dairy', 'per_100g', 67.0, 12.4, 3.2, 2.6, 0.5, 200.0],
            ['REWE Dinkelbrötchen', 'product', 'grains', 'per_100g', 246.0, 10.0, 46.0, 2.7, 1.8, null],
            ['DM Proteinriegel', 'product', 'snacks', 'per_unit', 163.0, 23.0, 12.0, 1.2, 4.6, null],
            ['Reis, roh', 'reference', 'grains', 'per_100g', 351.0, 7.9, 77.1, 0.3, 0.6, null],
            ['Olivenöl', 'reference', 'sauces', 'per_100g', 899.0, 0.0, 0.0, 0.0, 99.9, null],
        ];
        foreach ($rows as [$name, $type, $category, $basis, $kcal, $protein, $carbs, $sugar, $fat, $package]) {
            $foods->create($userId, [
                'type' => $type,
                'name' => $name,
                'brand' => null,
                'barcode' => null,
                'category' => $category,
                'basis' => $basis,
                'kcal' => $kcal,
                'protein' => $protein,
                'carbs' => $carbs,
                'sugar' => $sugar,
                'fat' => $fat,
                'packageAmount' => $package,
                'source' => 'manual',
            ], $this->clock->now());
        }
    }
}
