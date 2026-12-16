
<?php
header('Content-Type: application/json; charset=utf-8');

$verbindung = include('db.inc.php');

/**
 * Gibt eine JSON-Fehlermeldung zurück und beendet das Skript.
 */
function fehlerAntwort($meldung, $status = 400) {
    http_response_code($status);
    echo json_encode(
        array('status' => 'error', 'error' => $meldung),
        JSON_INVALID_UTF8_SUBSTITUTE
    );
    exit;
}

/**
 * Führt eine vorbereitete SELECT-Abfrage aus.
 */
function holeDaten($verbindung, $sql, $typen = '', $werte = array()) {
    $stmt = mysqli_prepare($verbindung, $sql);

    if (!$stmt) {
        fehlerAntwort('Fehler beim Erstellen der SQL-Abfrage.', 500);
    }

    if ($typen !== '') {
        $parameter = array($typen);

        foreach ($werte as $key => $wert) {
            $parameter[] = &$werte[$key];
        }

        call_user_func_array(
            array($stmt, 'bind_param'),
            $parameter
        );
    }

    if (!mysqli_stmt_execute($stmt)) {
        mysqli_stmt_close($stmt);
        fehlerAntwort('Fehler beim Ausführen der SQL-Abfrage.', 500);
    }

    $result = mysqli_stmt_get_result($stmt);
    $zeilen = array();

    while ($row = mysqli_fetch_assoc($result)) {
        $zeilen[] = $row;
    }

    mysqli_stmt_close($stmt);

    return $zeilen;
}

// --------------------------------------------------
// 1. Erlaubte Filter und Spaltentypen
// --------------------------------------------------

$filterGruppen = array(
    'UJAHR' => array('typ' => 'i', 'werte' => array()),
    'UMONAT' => array('typ' => 's', 'werte' => array()),
    'USTUNDE' => array('typ' => 'i', 'werte' => array()),
    'UWOCHENTAG' => array('typ' => 's', 'werte' => array()),
    'UKATEGORIE' => array('typ' => 's', 'werte' => array()),
    'UTYP1' => array('typ' => 's', 'werte' => array()),
    'UART' => array('typ' => 's', 'werte' => array()),
    'ULAND' => array('typ' => 's', 'werte' => array()),
    'ULICHTVERH' => array('typ' => 's', 'werte' => array())
);

// Verkehrsarten mit festen Spaltennamen
$verkehrsarten = array(
    'verkehrsart_strasse' => 'IstStrasse',
    'verkehrsart_pkw' => 'IstPKW',
    'verkehrsart_fahrrad' => 'IstRad',
    'verkehrsart_kraftrad' => 'IstKrad',
    'verkehrsart_fussganger' => 'IstFuss',
    'verkehrsart_gueterkraftfahrzeug' => 'IstGkfz',
    'verkehrsart_sonstiges' => 'IstSonstig'
);

$erlaubteVerkehrsarten = array_values($verkehrsarten);

$wochentage = array(
    'montag_wochentag' => '1',
    'dienstag_wochentag' => '2',
    'mittwoch_wochentag' => '3',
    'donnerstag_wochentag' => '4',
    'freitag_wochentag' => '5',
    'samstag_wochentag' => '6',
    'sonntag_wochentag' => '7'
);

$ausgewaehlteVerkehrsarten = array();

// --------------------------------------------------
// 2. POST- oder GET-Daten einlesen
// --------------------------------------------------

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    // JSON-Daten aus POST
    $eingabe = json_decode(
        file_get_contents('php://input'),
        true
    );

    if (
        !is_array($eingabe) ||
        !isset($eingabe['filter']) ||
        !is_array($eingabe['filter'])
    ) {
        fehlerAntwort('Ungültige Filterdaten.');
    }

    $ausgewaehlteFilter = $eingabe['filter'];

} elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {

    // GET-Parameter aus der URL
    $eingabe = $_GET;
    $ausgewaehlteFilter = array();

    // Zuordnung der GET-Parameter zu den Datenbankspalten
    $getZuSpalte = array(
        'jahr' => 'UJAHR',
        'monat' => 'UMONAT',
        'stunde' => 'USTUNDE',
        'wochentag' => 'UWOCHENTAG',
        'ukategorie' => 'UKATEGORIE',
        'utyp' => 'UTYP1',
        'uart' => 'UART',
        'uland' => 'ULAND',
        'ulichtverh' => 'ULICHTVERH'
    );

    foreach ($getZuSpalte as $param => $spalte) {

        if (!isset($_GET[$param]) || $_GET[$param] === '') {
            continue;
        }

        foreach (explode(',', $_GET[$param]) as $teil) {

            $teil = trim($teil);

            if ($teil === '') {
                continue;
            }

            $wert = filter_var(
                $teil,
                FILTER_VALIDATE_INT
            );

            if ($wert === false) {
                fehlerAntwort('Ungültiger Filterwert.');
            }

            $filterGruppen[$spalte]['werte'][] = $wert;
        }
    }

    // Verkehrsarten aus GET übernehmen
    if (
        isset($_GET['verkehrsart']) &&
        $_GET['verkehrsart'] !== ''
    ) {
        foreach (explode(',', $_GET['verkehrsart']) as $art) {

            $art = trim($art);

            if (in_array($art, $erlaubteVerkehrsarten, true)) {
                $ausgewaehlteVerkehrsarten[] = $art;
            }
        }
    }

} else {
    fehlerAntwort('Es ist nur GET oder POST erlaubt.', 405);
}

// --------------------------------------------------
// 3. POST-Checkbox-IDs auswerten
// --------------------------------------------------

if ($_SERVER['REQUEST_METHOD'] === 'POST') {

    foreach ($ausgewaehlteFilter as $id) {

        if (!is_string($id)) {
            continue;
        }

        // Jahre: 2016 bis 2022
        if (preg_match('/^(\d{4})_jahre$/', $id, $treffer)) {

            $jahr = (int)$treffer[1];

            if ($jahr >= 2016 && $jahr <= 2022) {
                $filterGruppen['UJAHR']['werte'][] = $jahr;
            }

            continue;
        }

        // Monate: 01 bis 12
        if (preg_match('/^monat_(\d{2})$/', $id, $treffer)) {

            $monat = $treffer[1];

            if ((int)$monat >= 1 && (int)$monat <= 12) {
                $filterGruppen['UMONAT']['werte'][] = $monat;
            }

            continue;
        }

        // Stunden: 00 bis 23
        if (preg_match('/^stunde_(\d{2})$/', $id, $treffer)) {

            $stunde = (int)$treffer[1];

            if ($stunde >= 0 && $stunde <= 23) {
                $filterGruppen['USTUNDE']['werte'][] = $stunde;
            }

            continue;
        }

        // Wochentage
        if (isset($wochentage[$id])) {
            $filterGruppen['UWOCHENTAG']['werte'][] = $wochentage[$id];
            continue;
        }

        // Unfallkategorien
        if (preg_match('/^ukategorie_([1-7])$/', $id, $treffer)) {
            $filterGruppen['UKATEGORIE']['werte'][] = $treffer[1];
            continue;
        }

        // Unfalltypen
        if (preg_match('/^utyp_([1-7])$/', $id, $treffer)) {
            $filterGruppen['UTYP1']['werte'][] = $treffer[1];
            continue;
        }

        // Unfallarten
        if (preg_match('/^uart_(10|[1-9])$/', $id, $treffer)) {
            $filterGruppen['UART']['werte'][] = $treffer[1];
            continue;
        }

        // Bundesländer
        if (preg_match('/^uland_(\d{2})$/', $id, $treffer)) {

            $land = $treffer[1];

            if ((int)$land >= 1 && (int)$land <= 16) {
                $filterGruppen['ULAND']['werte'][] = $land;
            }

            continue;
        }

        // Lichtverhältnisse
        if (preg_match('/^ulichtverh_(\d+)$/', $id, $treffer)) {
            $filterGruppen['ULICHTVERH']['werte'][] = $treffer[1];
            continue;
        }

        // Verkehrsarten
        if (isset($verkehrsarten[$id])) {
            $ausgewaehlteVerkehrsarten[] = $verkehrsarten[$id];
        }
    }
}

// --------------------------------------------------
// 4. SQL-WHERE-Bedingungen aufbauen
// --------------------------------------------------

$bedingungen = array();
$typen = '';
$werte = array();

foreach ($filterGruppen as $spalte => $gruppe) {

    // Doppelte Werte entfernen
    $auswahl = array_values(
        array_unique($gruppe['werte'])
    );

    if (count($auswahl) === 0) {
        continue;
    }

    $platzhalter = implode(
        ',',
        array_fill(0, count($auswahl), '?')
    );

    $bedingungen[] = "$spalte IN ($platzhalter)";

    foreach ($auswahl as $wert) {
        $typen .= $gruppe['typ'];
        $werte[] = $wert;
    }
}

// Verkehrsarten mit OR verbinden
$ausgewaehlteVerkehrsarten = array_values(
    array_unique($ausgewaehlteVerkehrsarten)
);

if (count($ausgewaehlteVerkehrsarten) > 0) {

    $verkehrsBedingungen = array();

    foreach ($ausgewaehlteVerkehrsarten as $spalte) {
        $verkehrsBedingungen[] = "$spalte = 1";
    }

    $bedingungen[] = '(' .
        implode(' OR ', $verkehrsBedingungen) .
        ')';
}

// --------------------------------------------------
// 5. WHERE-Klausel erstellen
// --------------------------------------------------

$where = count($bedingungen) > 0
    ? 'WHERE ' . implode(' AND ', $bedingungen)
    : '';

// POST verlangt mindestens einen gültigen Filter.
// GET erlaubt weiterhin Abfragen ohne Filter.
if (
    $_SERVER['REQUEST_METHOD'] === 'POST' &&
    count($bedingungen) === 0
) {
    fehlerAntwort('Es wurde kein gültiger Filter gesetzt.');
}

// --------------------------------------------------
// 6. Kennzahlen berechnen (US-12)
// --------------------------------------------------

$kennzahlen = holeDaten(
    $verbindung,
    "SELECT
        COUNT(*) AS gesamt,
        COALESCE(SUM(IstRad = 1), 0) AS mitRad,
        COALESCE(SUM(UKATEGORIE = '2'), 0) AS mitSchwerverletzten
     FROM Unfalldaten
     $where",
    $typen,
    $werte
);

// --------------------------------------------------
// 7. Unfälle nach Monat und Jahr gruppieren (US-13)
// --------------------------------------------------

$monate = holeDaten(
    $verbindung,
    "SELECT
        UJAHR,
        UMONAT,
        COUNT(*) AS anzahl
     FROM Unfalldaten
     $where
     GROUP BY UJAHR, UMONAT
     ORDER BY UJAHR, UMONAT",
    $typen,
    $werte
);

// --------------------------------------------------
// 8. Unfälle nach Kategorie gruppieren (US-14)
// --------------------------------------------------

$kategorien = holeDaten(
    $verbindung,
    "SELECT
        UKATEGORIE,
        COUNT(*) AS anzahl
     FROM Unfalldaten
     $where
     GROUP BY UKATEGORIE
     ORDER BY UKATEGORIE",
    $typen,
    $werte
);

// --------------------------------------------------
// 9. Gesamtanzahl der Treffer ermitteln
// --------------------------------------------------

$anzahlTreffer = holeDaten(
    $verbindung,
    "SELECT COUNT(*) AS anzahl
     FROM Unfalldaten
     $where",
    $typen,
    $werte
);

$gesamtTreffer = (int)$anzahlTreffer[0]['anzahl'];

// --------------------------------------------------
// 10. Detailtabelle mit Seitennavigation
// --------------------------------------------------

$limit = 500;

$seite = isset($eingabe['seite'])
    ? filter_var($eingabe['seite'], FILTER_VALIDATE_INT)
    : 1;

if ($seite === false || $seite === null || $seite < 1) {
    $seite = 1;
}

$gesamtSeiten = (int)ceil($gesamtTreffer / $limit);

// Seite begrenzen
if ($gesamtSeiten > 0 && $seite > $gesamtSeiten) {
    $seite = $gesamtSeiten;
}

$offset = ($seite - 1) * $limit;

$tabellenDaten = holeDaten(
    $verbindung,
    "SELECT *
     FROM Unfalldaten
     $where
     ORDER BY FID, OBJECTID
     LIMIT ? OFFSET ?",
    $typen . 'ii',
    array_merge($werte, array($limit, $offset))
);

// --------------------------------------------------
// 11. Verbindung schließen und JSON zurückgeben
// --------------------------------------------------

mysqli_close($verbindung);

echo json_encode(
    array(
        'status' => 'success',

        'kennzahlen' => $kennzahlen[0],

        'monate' => $monate,

        'kategorien' => $kategorien,

        'tabelle' => $tabellenDaten,

        'pagination' => array(
            'seite' => $seite,
            'proSeite' => $limit,
            'gesamtTreffer' => $gesamtTreffer,
            'gesamtSeiten' => $gesamtSeiten
        )
    ),
    JSON_INVALID_UTF8_SUBSTITUTE
);
?>
