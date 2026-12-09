<?php
// Liefert aggregierte Kennzahlen und Diagrammdaten (Epic E-03) als JSON aus der Datenbank.
$verbindung = require __DIR__ . '/db.inc.php';

header('Content-Type: application/json; charset=utf-8');

/**
 * Führt eine SQL-Abfrage (optional mit Prepared-Statement-Parametern) aus und gibt alle Zeilen zurück.
 */
function fuehreAbfrageAus(mysqli $verbindung, string $sql, string $typen, array $werte): array
{
    $stmt = $verbindung->prepare($sql);
    if ($typen !== '') {
        $stmt->bind_param($typen, ...$werte);
    }
    $stmt->execute();
    $ergebnis = $stmt->get_result();
    $zeilen = $ergebnis->fetch_all(MYSQLI_ASSOC);
    $ergebnis->free();
    $stmt->close();
    return $zeilen;
}

try {
    // Optionale Filterparameter aus $_GET sicher prüfen
    $intFilter = [
        'jahr' => 'UJAHR',
        'monat' => 'UMONAT',
        'wochentag' => 'UWOCHENTAG',
        'ukategorie' => 'UKATEGORIE',
        'uart' => 'UART',
        'ulichtverh' => 'ULICHTVERH',
    ];

    $bedingungen = [];
    $typen = '';
    $werte = [];

    foreach ($intFilter as $param => $spalte) {
        if (isset($_GET[$param]) && $_GET[$param] !== '') {
            $wert = filter_var($_GET[$param], FILTER_VALIDATE_INT);
            if ($wert === false) {
                http_response_code(400);
                echo json_encode(['error' => "Ungültiger Filterwert für '$param'."], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $bedingungen[] = "$spalte = ?";
            $typen .= 'i';
            $werte[] = $wert;
        }
    }

    // Verkehrsart gegen Whitelist prüfen (kein direkter Benutzereingabe-String im SQL)
    $erlaubteVerkehrsarten = ['IstRad', 'IstPKW', 'IstFuss', 'IstKrad', 'IstGkfz', 'IstSonstig'];
    if (isset($_GET['verkehrsart']) && $_GET['verkehrsart'] !== '') {
        $verkehrsart = $_GET['verkehrsart'];
        if (!in_array($verkehrsart, $erlaubteVerkehrsarten, true)) {
            http_response_code(400);
            echo json_encode(['error' => "Ungültige Verkehrsart."], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $bedingungen[] = "$verkehrsart = 1";
    }

    $where = count($bedingungen) > 0 ? 'WHERE ' . implode(' AND ', $bedingungen) : '';

    // US-12: Drei Kennzahlen zur aktuellen Auswahl
    $sqlKennzahlen = "SELECT COUNT(*) AS gesamt,
                             COALESCE(SUM(IstRad = 1), 0) AS mitRad,
                             COALESCE(SUM(UKATEGORIE = 2), 0) AS mitSchwerverletzten
                      FROM Unfalldaten $where";
    $kennzahlen = fuehreAbfrageAus($verbindung, $sqlKennzahlen, $typen, $werte);

    // US-13: Monatliche Entwicklung nach Jahr und Monat
    $sqlMonate = "SELECT UJAHR, UMONAT, COUNT(*) AS anzahl
                  FROM Unfalldaten $where
                  GROUP BY UJAHR, UMONAT
                  ORDER BY UJAHR, UMONAT";
    $monate = fuehreAbfrageAus($verbindung, $sqlMonate, $typen, $werte);

    // US-14: Verteilung der Unfallkategorien
    $sqlKategorien = "SELECT UKATEGORIE, COUNT(*) AS anzahl
                      FROM Unfalldaten $where
                      GROUP BY UKATEGORIE
                      ORDER BY UKATEGORIE";
    $kategorien = fuehreAbfrageAus($verbindung, $sqlKategorien, $typen, $werte);

    echo json_encode(
        [
            'kennzahlen' => $kennzahlen[0],
            'monate' => $monate,
            'kategorien' => $kategorien,
        ],
        JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
    );
} catch (mysqli_sql_exception | JsonException $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo json_encode(['error' => 'Die Statistiken konnten nicht geladen werden.'], JSON_UNESCAPED_UNICODE);
} finally {
    $verbindung->close();
}
