<?php

declare(strict_types=1);

namespace Primed;

use PDO;
use Primed\Auth\AuthService;
use Primed\Auth\CsrfTokens;
use Primed\Auth\IpHasher;
use Primed\Auth\Keys;
use Primed\Auth\LoginAttemptRepository;
use Primed\Auth\PasswordHasher;
use Primed\Auth\PasswordPolicy;
use Primed\Auth\RateLimiter;
use Primed\Auth\SessionRepository;
use Primed\Auth\UserRepository;
use Primed\Config\Config;
use Primed\Ai\AiConfig;
use Primed\Ai\CurlPoster;
use Primed\Controller\AiController;
use Primed\Controller\AuthController;
use Primed\Controller\HealthController;
use Primed\Controller\HistoryController;
use Primed\Controller\WeekTemplateController;
use Primed\Controller\SettingsController;
use Primed\Controller\DayTypeController;
use Primed\Controller\DishController;
use Primed\Controller\EntryController;
use Primed\Controller\FoodController;
use Primed\Off\CurlFetcher;
use Primed\Controller\DayController;
use Primed\Database\ConnectionFactory;
use Primed\Http\HttpException;
use Primed\Http\OriginGuard;
use Primed\Http\Request;
use Primed\Http\Router;
use Primed\Log\FileLogger;
use Primed\Log\Logger;
use Primed\Support\Clock;
use Primed\Support\SystemClock;

/**
 * Wires the application together and runs one request.
 */
final class Kernel
{
    public const MAX_BODY_BYTES = 65536;
    /** Only the photo endpoint takes a larger body: base64 of an image up to 1.5 MB plus JSON (D-197). */
    public const MAX_AI_BODY_BYTES = 2_200_000;
    public const AI_PHOTO_PATH = '/v1/ai/food-photo';

    public function __construct(private readonly App $app)
    {
    }

    public static function create(Config $config, string $appRoot): self
    {
        $logger = new FileLogger($appRoot . '/var/log/app.log');
        $clock = new SystemClock();
        $container = new Container(
            static fn (): PDO => ConnectionFactory::create($config),
            static fn (PDO $pdo, Clock $c): AuthService => self::authService($config, $pdo, $c, $logger, $appRoot),
            $clock,
            static function () use ($config): CurlFetcher {
                $agent = sprintf(
                    '%s (%s)',
                    $config->string('OFF_USER_AGENT', 'Primed/0.1'),
                    $config->string('OFF_CONTACT_EMAIL'),
                );

                return new CurlFetcher($agent);
            },
            AiConfig::fromValues(
                $config->string('GEMINI_API_KEY', ''),
                $config->string('GEMINI_MODEL', AiConfig::DEFAULT_MODEL),
                $config->string('AI_ALLOWED_USERS', ''),
            ),
            static fn (): CurlPoster => new CurlPoster(),
        );

        $origins = [OriginGuard::originOf($config->string('APP_URL'))];
        foreach (explode(',', $config->string('ALLOWED_ORIGINS', '')) as $extra) {
            if (trim($extra) !== '') {
                $origins[] = OriginGuard::originOf(trim($extra));
            }
        }

        return new self(new App(
            self::routes($container),
            $logger,
            $config->string('API_BASE_PATH', '/api'),
            new OriginGuard($origins),
        ));
    }

    public static function authService(
        Config $config,
        PDO $pdo,
        Clock $clock,
        Logger $logger,
        string $appRoot,
    ): AuthService {
        $keys = Keys::fromBase64($config->string('APP_KEY'));
        $attempts = new LoginAttemptRepository($pdo);

        return new AuthService(
            new UserRepository($pdo),
            new SessionRepository($pdo),
            $attempts,
            new RateLimiter($attempts),
            new PasswordHasher(),
            new PasswordPolicy($appRoot . '/resources/common-passwords.txt'),
            new CsrfTokens($keys->csrfKey()),
            new IpHasher($keys->ipHashKey()),
            $clock,
            $logger,
            $config->int('SESSION_IDLE_DAYS', 30),
            $config->int('SESSION_ABSOLUTE_DAYS', 90),
        );
    }

    public static function routes(?Container $c = null): Router
    {
        $router = new Router();
        $health = new HealthController();
        $router->add('GET', '/v1/health', $health->show(...));

        if ($c === null) {
            return $router;
        }

        $auth = new AuthController($c);
        $router->add('POST', '/v1/auth/login', $auth->login(...));
        $router->add('GET', '/v1/auth/me', $auth->me(...));
        $router->add('POST', '/v1/auth/logout', $auth->logout(...));
        $router->add('POST', '/v1/auth/logout-all', $auth->logoutEverywhere(...));
        $router->add('POST', '/v1/auth/password', $auth->changePassword(...));
        $router->add('PATCH', '/v1/profile', $auth->updateProfile(...));
        $router->add('POST', '/v1/account/delete', $auth->deleteAccount(...));

        $settings = new SettingsController($c);
        $router->add('GET', '/v1/settings', $settings->show(...));
        $router->add('PATCH', '/v1/settings', $settings->update(...));

        $dayTypes = new DayTypeController($c);
        $router->add('GET', '/v1/day-types', $dayTypes->index(...));
        $router->add('POST', '/v1/day-types', $dayTypes->create(...));
        $router->add('PATCH', '/v1/day-types/{id}', $dayTypes->update(...));
        $router->add('DELETE', '/v1/day-types/{id}', $dayTypes->delete(...));

        $template = new WeekTemplateController($c);
        $router->add('GET', '/v1/week-template', $template->show(...));
        $router->add('PUT', '/v1/week-template', $template->replace(...));

        $days = new DayController($c);
        $router->add('GET', '/v1/days/today', $days->today(...));
        $router->add('GET', '/v1/days/{date}', $days->show(...));
        $router->add('PUT', '/v1/days/{date}', $days->update(...));
        $router->add('PUT', '/v1/days/{date}/stats', $days->stats(...));
        $router->add('PUT', '/v1/days/{date}/flex', $days->flex(...));
        $router->add('GET', '/v1/history', (new HistoryController($c))->index(...));

        $foods = new FoodController($c);
        $router->add('GET', '/v1/foods', $foods->index(...));
        $router->add('POST', '/v1/foods', $foods->create(...));
        $router->add('GET', '/v1/foods/frequent', $foods->frequent(...));
        $router->add('GET', '/v1/foods/barcode/{ean}', $foods->barcode(...));
        $router->add('GET', '/v1/foods/{id}', $foods->show(...));
        $router->add('PATCH', '/v1/foods/{id}', $foods->update(...));
        $router->add('DELETE', '/v1/foods/{id}', $foods->delete(...));
        $router->add('GET', '/v1/off/search', $foods->searchOnline(...));
        $router->add('GET', '/v1/references', $foods->references(...));
        $router->add('POST', '/v1/references/{id}/adopt', $foods->adopt(...));

        $entries = new EntryController($c);
        $router->add('GET', '/v1/days/{date}/entries', $entries->index(...));
        $router->add('POST', '/v1/entries', $entries->create(...));
        $router->add('POST', '/v1/entries/shake', $entries->createShake(...));
        $router->add('POST', '/v1/entries/dish', $entries->createDish(...));

        $dishes = new DishController($c);
        $router->add('GET', '/v1/dishes', $dishes->index(...));
        $router->add('POST', '/v1/dishes', $dishes->create(...));
        $router->add('GET', '/v1/dishes/{id}', $dishes->show(...));
        $router->add('PUT', '/v1/dishes/{id}', $dishes->update(...));
        $router->add('POST', '/v1/dishes/{id}/discard', $dishes->discard(...));
        $router->add('GET', '/v1/shakes', $entries->shakes(...));
        $router->add('PATCH', '/v1/entries/{id}', $entries->update(...));
        $router->add('DELETE', '/v1/entries/{id}', $entries->delete(...));
        $router->add('POST', self::AI_PHOTO_PATH, (new AiController($c))->foodPhoto(...));

        return $router;
    }

    /**
     * The larger limit only for POST to the photo endpoint; every other request keeps 64 KB.
     *
     * @param array<mixed> $server
     */
    public static function bodyLimitFor(array $server): int
    {
        $method = is_string($server['REQUEST_METHOD'] ?? null) ? strtoupper($server['REQUEST_METHOD']) : '';
        $uri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '';
        $path = parse_url($uri, PHP_URL_PATH);

        return $method === 'POST' && is_string($path) && str_ends_with($path, self::AI_PHOTO_PATH)
            ? self::MAX_AI_BODY_BYTES
            : self::MAX_BODY_BYTES;
    }

    public function run(): void
    {
        try {
            $request = Request::fromGlobals(self::bodyLimitFor($_SERVER));
        } catch (HttpException $e) {
            App::error($e->status, $e->errorCode, $e->getMessage())->send();

            return;
        }

        $this->app->handle($request)->send();
    }
}
