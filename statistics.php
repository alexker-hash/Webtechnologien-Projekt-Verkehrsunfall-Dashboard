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
    if ($typen !== '') {
        // Parameter als Referenzen an bind_param übergeben.
        $parameter = array($typen);
        foreach ($werte as $key => $wert) {
            $parameter[] = &$werte[$key];
        }
        call_user_func_array(
            array($stmt, 'bind_param'),
            $parameter
        );
    }
    mysqli_stmt_execute($stmt);
    $result = mysqli_stmt_get_result($stmt);
    $zeilen = array();
    while ($row = mysqli_fetch_assoc($result)) {
        $zeilen[] = $row;
    }
    mysqli_stmt_close($stmt);
    return $zeilen;
}
// --------------------------------------------------
// 1. POST-Daten einlesen
// --------------------------------------------------
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    fehlerAntwort('Es ist nur POST erlaubt.', 405);
}
$eingabe = json_decode(file_get_contents('php://input'), true);
if (!is_array($eingabe) || !isset($eingabe['filter']) || !is_array($eingabe['filter'])) {
    fehlerAntwort('Ungültige Filterdaten.');
}
$ausgewaehlteFilter = $eingabe['filter'];
// --------------------------------------------------
// 2. Filtergruppen vorbereiten
// --------------------------------------------------
$filterGruppen = array(
    'UJAHR' => array('typ' => 'i', 'werte' => array()),
    'UMONAT' => array('typ' => 's', 'werte' => array()),
    'USTUNDE' => array('typ' => 'i', 'werte' => array()),
    'UWOCHENTAG' => array('typ' => 's', 'werte' => array()),
    'UKATEGORIE' => array('typ' => 's', 'werte' => array()),
    'UTYP1' => array('typ' => 's', 'werte' => array()),
    'UART' => array('typ' => 's', 'werte' => array()),
    'ULAND' => array('typ' => 's', 'werte' => array())
);
// Verkehrsarten: Die Spaltennamen stammen ausschließlich
// aus dieser festen Liste und niemals direkt vom Benutzer.
$verkehrsarten = array(
    'verkehrsart_strasse' => 'IstStrasse',
    'verkehrsart_pkw' => 'IstPKW',
    'verkehrsart_fahrrad' => 'IstRad',
    'verkehrsart_kraftrad' => 'IstKrad',
    'verkehrsart_fussganger' => 'IstFuss',
    'verkehrsart_gueterkraftfahrzeug' => 'IstGkfz',
    'verkehrsart_sonstiges' => 'IstSonstig'
);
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
// 3. Übermittelte Checkbox-IDs auswerten
// --------------------------------------------------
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
    // Wochentage: Montag = 1 bis Sonntag = 7
    if (isset($wochentage[$id])) {
        $filterGruppen['UWOCHENTAG']['werte'][] = $wochentage[$id];
        continue;
    }
    // Unfallkategorien: 1 bis 7
    if (preg_match('/^ukategorie_([1-7])$/', $id, $treffer)) {
        $filterGruppen['UKATEGORIE']['werte'][] = $treffer[1];
        continue;
    }
    // Unfalltypen: 1 bis 7
    if (preg_match('/^utyp_([1-7])$/', $id, $treffer)) {
        $filterGruppen['UTYP1']['werte'][] = $treffer[1];
        continue;
    }
    // Unfallarten: 1 bis 10
    if (preg_match('/^uart_(10|[1-9])$/', $id, $treffer)) {
        $filterGruppen['UART']['werte'][] = $treffer[1];
        continue;
    }
    // Bundesländer: 01 bis 16
    if (preg_match('/^uland_(\d{2})$/', $id, $treffer)) {
        $land = $treffer[1];
        if ((int)$land >= 1 && (int)$land <= 16) {
            $filterGruppen['ULAND']['werte'][] = $land;
        }
        continue;
    }
    // Verkehrsarten
    if (isset($verkehrsarten[$id])) {
        $ausgewaehlteVerkehrsarten[] = $verkehrsarten[$id];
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
    $auswahl = array_values(array_unique($gruppe['werte']));
    if (count($auswahl) === 0) {
        continue;
    }
    $platzhalter = implode(',', array_fill(0, count($auswahl), '?'));
    $bedingungen[] = "$spalte IN ($platzhalter)";
    foreach ($auswahl as $wert) {
        $typen .= $gruppe['typ'];
        $werte[] = $wert;
    }
}
// Mehrere Verkehrsarten werden mit ODER verknüpft.
// Beispiel: IstPKW = 1 OR IstRad = 1
$ausgewaehlteVerkehrsarten = array_values(
    array_unique($ausgewaehlteVerkehrsarten)
);
if (count($ausgewaehlteVerkehrsarten) > 0) {
    $verkehrsBedingungen = array();
    foreach ($ausgewaehlteVerkehrsarten as $spalte) {
        $verkehrsBedingungen[] = "$spalte = 1";
    }
    $bedingungen[] = '(' . implode(' OR ', $verkehrsBedingungen) . ')';
}
// --------------------------------------------------
// 5. Prüfen, ob mindestens ein Filter gesetzt wurde
// --------------------------------------------------
if (count($bedingungen) === 0) {
    fehlerAntwort('Es wurde kein gültiger Filter gesetzt.');
}
$where = 'WHERE ' . implode(' AND ', $bedingungen);
// --------------------------------------------------
// 6. Kennzahlen berechnen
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
// 7. Unfälle nach Monat und Jahr gruppieren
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
// 8. Unfälle nach Kategorie gruppieren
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
// 9. Anzahl aller passenden Datensätze ermitteln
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
            'gesamtSeiten' => (int)ceil($gesamtTreffer / $limit)
        )
    ),
    JSON_INVALID_UTF8_SUBSTITUTE
);
?>

