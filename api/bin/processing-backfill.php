<?php

declare(strict_types=1);

// After migration 020 (10.3, D-190): looks up the NOVA group of existing products with a barcode at
// Open Food Facts (one request every 3 s, waits when OFF throttles); without an OFF value it is estimated
// from the ingredient list (D-196). Then fills the processing snapshot of existing entries and dishes.
// Idempotent, can be run again. Usage: php bin/processing-backfill.php [--no-lookup]

use Primed\Cli\Console;
use Primed\Config\Config;
use Primed\Database\ConnectionFactory;
use Primed\Food\ProcessingBackfill;
use Primed\Off\CurlFetcher;
use Primed\Off\OffClient;
use Primed\Off\OffUnavailable;
use Primed\Support\SystemClock;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}

require __DIR__ . '/../vendor/autoload.php';

$appRoot = dirname(__DIR__);
$config = Config::fromEnvFile($appRoot . '/.env');
$pdo = ConnectionFactory::create($config);
$backfill = new ProcessingBackfill($pdo);

if (!Console::hasFlag('--no-lookup')) {
    $agent = sprintf('%s (%s)', $config->string('OFF_USER_AGENT', 'Primed/0.1'), $config->string('OFF_CONTACT_EMAIL'));
    $off = new OffClient(new CurlFetcher($agent), $pdo, new SystemClock());
    $result = $backfill->novaFromBarcodes(
        static function (string $barcode) use ($off): ?int {
            // OFF throttles product reads (429 even at 1/s): 3 s apart, then wait 30/60/120 s and try again.
            usleep(3_000_000);
            foreach ([30, 60, 120, null] as $wait) {
                try {
                    return $off->novaGroup($barcode);
                } catch (OffUnavailable $e) {
                    if ($wait === null) {
                        Console::line(
                            sprintf('%s nicht erreichbar (%s), später erneut ausführen', $barcode, $e->getMessage()),
                        );

                        return null;
                    }
                    sleep($wait);
                }
            }

            return null;
        },
        static function (string $line): void {
            Console::line($line);
        },
    );
    Console::line(sprintf('Barcodes geprüft: %d, mit NOVA-Gruppe: %d', $result['checked'], $result['found']));
}

$counts = $backfill->snapshots();
Console::line(sprintf(
    'Nachgetragen: %d Lebensmittel-Einträge, %d Gerichte, %d Gericht-Einträge, %d Shakes',
    $counts['food'],
    $counts['dishes'],
    $counts['dish'],
    $counts['shake'],
));
