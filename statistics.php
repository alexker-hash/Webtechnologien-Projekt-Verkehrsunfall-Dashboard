<?php
header('Content-Type: application/json; charset=utf-8');
$verbindung = include('db.inc.php');

// Führt eine SQL-Abfrage (mit Prepared Statement bei Filtern) aus und gibt alle Zeilen zurück
function holeDaten($verbindung, $sql, $typen, $werte) {
    $zeilen = array();
    $stmt = mysqli_prepare($verbindung, $sql);
    if ($typen !== '') {
        mysqli_stmt_bind_param($stmt, $typen, ...$werte);
    }
    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);
    while ($row = mysqli_fetch_assoc($result)) {
        array_push($zeilen, $row);
    }
    mysqli_stmt_close($stmt);
    return $zeilen;
}

// Erlaubte Zahlen-Filter aus $_GET und zugehörige Tabellenspalten
$intFilter = array(
    'jahr' => 'UJAHR',
    'monat' => 'UMONAT',
    'stunde' => 'USTUNDE',
    'wochentag' => 'UWOCHENTAG',
    'ukategorie' => 'UKATEGORIE',
    'utyp' => 'UTYP1',
    'uart' => 'UART',
    'uland' => 'ULAND',
    'ulichtverh' => 'ULICHTVERH',
);

$bedingungen = array();
$typen = '';
$werte = array();

foreach ($intFilter as $param => $spalte) {
    if (isset($_GET[$param]) && $_GET[$param] !== '') {
        $platzhalter = array();
        foreach (explode(',', $_GET[$param]) as $teil) {
            $teil = trim($teil);
            if ($teil === '') continue;
            $wert = filter_var($teil, FILTER_VALIDATE_INT);
            if ($wert === false) {
                echo json_encode(array('error' => 'Ungültiger Filterwert.'));
                mysqli_close($verbindung);
                exit;
            }
            array_push($platzhalter, '?');
            $typen .= 'i';
            array_push($werte, $wert);
        }
        if (count($platzhalter) > 0) {
            array_push($bedingungen, "$spalte IN (" . implode(',', $platzhalter) . ")");
        }
    }
}

// Erlaubte Verkehrsarten gegen feste Liste prüfen
$erlaubteVerkehrsarten = array('IstRad', 'IstPKW', 'IstFuss', 'IstKrad', 'IstGkfz', 'IstSonstig');
if (isset($_GET['verkehrsart']) && $_GET['verkehrsart'] !== '') {
    foreach (explode(',', $_GET['verkehrsart']) as $teil) {
        $art = trim($teil);
        if ($art !== '' && in_array($art, $erlaubteVerkehrsarten)) {
            array_push($bedingungen, "$art = 1");
        }
    }
}

$where = count($bedingungen) > 0 ? 'WHERE ' . implode(' AND ', $bedingungen) : '';

// US-12 Kennzahlen, US-13 Monatsverlauf, US-14 Kategorien abfragen
$kennzahlen = holeDaten($verbindung,
    "SELECT COUNT(*) AS gesamt, COALESCE(SUM(IstRad = 1), 0) AS mitRad, COALESCE(SUM(UKATEGORIE = 2), 0) AS mitSchwerverletzten FROM Unfalldaten $where",
    $typen, $werte);
$monate = holeDaten($verbindung,
    "SELECT UJAHR, UMONAT, COUNT(*) AS anzahl FROM Unfalldaten $where GROUP BY UJAHR, UMONAT ORDER BY UJAHR, UMONAT",
    $typen, $werte);
$kategorien = holeDaten($verbindung,
    "SELECT UKATEGORIE, COUNT(*) AS anzahl FROM Unfalldaten $where GROUP BY UKATEGORIE ORDER BY UKATEGORIE",
    $typen, $werte);

// Die Detailansicht bleibt auch bei großen Treffermengen auf 5.000 Zeilen begrenzt.
$tabellenDaten = holeDaten($verbindung,
    "SELECT * FROM Unfalldaten $where ORDER BY FID, OBJECTID LIMIT 5000",
    $typen, $werte);

mysqli_close($verbindung);

echo json_encode(array(
    'kennzahlen' => $kennzahlen[0],
    'monate' => $monate,
    'kategorien' => $kategorien,
    'tabelle' => $tabellenDaten,
), JSON_INVALID_UTF8_SUBSTITUTE);
?>
