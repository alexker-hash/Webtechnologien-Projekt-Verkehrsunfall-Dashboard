<?php
// Liest bis zu zehn vorhandene Unfälle, ohne die Datenbank zu verändern.
$verbindung = require __DIR__ . '/db.inc.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $ergebnis = $verbindung->query('SELECT * FROM Unfalldaten ORDER BY FID LIMIT 50');
    $unfaelle = $ergebnis->fetch_all(MYSQLI_ASSOC);

    echo json_encode(
        $unfaelle,
        JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
    );
    $ergebnis->free();
} catch (mysqli_sql_exception | JsonException $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Die Testunfälle konnten nicht geladen werden.']);
} finally {
    $verbindung->close();
}
