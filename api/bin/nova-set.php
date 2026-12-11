<?php

declare(strict_types=1);

// 14.4 (D-244): sets the NOVA group of a user's own foods from a reviewed JSON list and recomputes the
// processing of their past entries, dishes and dish entries. Without --apply it only shows what would change.
// Usage: php bin/nova-set.php <file.json> [--apply]
// File: {"userId": 1, "foods": [{"id": 12, "name": "Döner", "nova": 4}]}; the name must match the stored one.

use Primed\Cli\Console;
use Primed\Config\Config;
use Primed\Database\ConnectionFactory;
use Primed\Food\NovaImport;
use Primed\Food\ProcessingRefresh;

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}

require __DIR__ . '/../vendor/autoload.php';

$file = null;
foreach (array_slice($argv, 1) as $arg) {
    if (!str_starts_with($arg, '--')) {
        $file = $arg;
    }
}
if ($file === null || !is_file($file) || filesize($file) > 1_000_000) {
    Console::line('Aufruf: php bin/nova-set.php <datei.json> [--apply] (Datei fehlt oder ist größer als 1 MB)');
    exit(1);
}
$apply = Console::hasFlag('--apply');

try {
    $input = NovaImport::parse((string) file_get_contents($file));
} catch (\InvalidArgumentException $e) {
    Console::line($e->getMessage());
    exit(1);
}

$config = Config::fromEnvFile(dirname(__DIR__) . '/.env');
$pdo = ConnectionFactory::create($config);
$import = new NovaImport($pdo, new ProcessingRefresh($pdo));
$counts = $import->apply($input['userId'], $input['foods'], !$apply, static function (string $line): void {
    Console::line($line);
});

Console::line(sprintf(
    '%s: %d geändert, %d schon richtig, %d übersprungen',
    $apply ? 'Fertig' : 'Probelauf (nichts gespeichert, mit --apply ausführen)',
    $counts['changed'],
    $counts['unchanged'],
    $counts['skipped'],
));
