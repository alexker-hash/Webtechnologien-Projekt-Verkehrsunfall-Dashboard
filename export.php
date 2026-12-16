<?php
$verbindung = new mysqli("localhost", "root", "", "unfalldaten");
if ($verbindung->connect_error) {
    die(json_encode(["error" => "Datenbankverbindung fehlgeschlagen: " . $verbindung->connect_error]));
}
if (!isset($_FILES['csv_datei']) || $_FILES['csv_datei']['error'] !== UPLOAD_ERR_OK) {
    exit('Bitte eine gültige CSV-Datei auswählen.');
}

$tmpName = $_FILES['csv_datei']['tmp_name'];
if (($handle = fopen($tmpName, 'r')) !== false) {
    
    // Optional: Erste Zeile (Kopfzeile/Überschriften) überspringen
    fgetcsv($handle, 1000, ';', '"', '');

    // SQL-Befehl vorbereiten (schützt vor SQL-Injection)
    $stmt = $verbindung->prepare("INSERT INTO Unfalldaten (FID, OBJECTID, ULAND, UREGBEZ, UKREIS, UGEMEINDE, UJAHR, UMONAT, USTUNDE, UWOCHENTAG, UKATEGORIE, UART, UTYP1, ULICHTVERH, IstStrasse, IstRad, IstPKW, IstFuss, IstKrad, IstGkfz, IstSonstig, LINREFX, LINREFY, XGCSWGS84, YGCSWGS84) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?); ");

    $zeilenImportiert = 0;

    // Transaktion starten, um den Massenimport deutlich zu beschleunigen
    $verbindung->begin_transaction();

    // Alle weiteren Zeilen durchlaufen (Trennzeichen ';' ggf. auf ',' ändern)
    while (($daten = fgetcsv($handle, 1000, ';', '"', '')) !== false) {
        // Leere Zeilen überspringen
        if (count($daten) !== 25) continue;

        $werte = array_map('trim', $daten);

        // Dezimalkomma in Dezimalpunkt umwandeln (LINREFX, LINREFY, XGCSWGS84, YGCSWGS84)
        for ($i = 21; $i <= 24; $i++) {
            $werte[$i] = str_replace(',', '.', $werte[$i]);
        }

        $stmt->bind_param(str_repeat('s', 25), ...$werte);
        $stmt->execute();
        $zeilenImportiert++;
    }

    $verbindung->commit();

    fclose($handle);
    echo "Erfolg! Es wurden $zeilenImportiert Datensätze importiert.";
} else {
    echo "Fehler beim Öffnen der CSV-Datei.";
}
