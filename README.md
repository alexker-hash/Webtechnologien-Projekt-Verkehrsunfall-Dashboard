# Webtechnologien – Projekt: Interaktives Verkehrsunfall-Dashboard (WiSe 2026/27)

Eine datenbankgestützte Webanwendung (PHP, MySQL, HTML, CSS, JavaScript, Leaflet, Chart.js) zur interaktiven Analyse von Verkehrsunfällen in Deutschland auf Basis des offiziellen Unfallatlas (`Unfallorte_[2016-2022]_LinRef.csv`).

---

## 1. Voraussetzungen

- **XAMPP** (Apache-Webserver + MySQL/MariaDB, PHP ≥ 8.0)
- **Aktueller Desktop-Browser** (Chrome, Firefox oder Edge)
- **Datensatz** aus dem Unfallatlas (z. B. `Unfallorte2016_LinRef.csv`, Semikolon-getrennt)

---

## 2. Projektstruktur

| Datei | Aufgabe |
|---|---|
| `index.html` | Zentrale Dashboard-Oberfläche (Filter, Karte, Upload, Tabelle, KPIs & Diagramme) |
| `styles.css` | Layout und Gestaltung (Grid/Flexbox, abgerundete Container, Buttons, Hinweisfelder) |
| `db.inc.php` | MySQLi-Datenbankverbindung (`localhost`, Benutzer `root`, DB `unfalldaten`) |
| `statistics.php` | Serverseitige JSON-Schnittstelle für KPIs, Monatsverlauf, Kategorien und Tabellendaten |
| `export.php` | CSV-Import-Endpunkt für den Upload in die Tabelle `Unfalldaten` |
| `statisticsCharts.js` | Filterauswertung, gemeinsamer AJAX-Abruf (`XMLHttpRequest`) und Chart.js-Diagramme |
| `sqlTable.js` | Tabellarische Ergebnisansicht mit gestaffeltem Nachladen beim Scrollen |
| `dMap.js` | Interaktive Leaflet-Karte mit Marker-Clustering und Detail-Popups |
| `unfallZuordnung.js` | Übersetzung der Unfallatlas-Zahlencodes in lesbare Beschriftungen & Markerfarben |
| `exportData.js` | Asynchroner CSV-Upload und Anzeige des ausgewählten Dateinamens |

---

## 3. Datenbank einrichten

1. Im **XAMPP Control Panel** die Module **Apache** und **MySQL** starten.
2. **phpMyAdmin** öffnen (`http://localhost/phpmyadmin`).
3. Eine neue Datenbank mit dem Namen **`unfalldaten`** (Kollation `utf8mb4_general_ci`) anlegen.
4. Falls abweichende Zugangsdaten verwendet werden, diese in `db.inc.php` anpassen (Standard: Server `localhost`, Benutzer `root`, Passwort leer).
5. In der Datenbank `unfalldaten` folgende Tabelle anlegen:

```sql
CREATE TABLE `unfalldaten` (
  `FID` int(11) NOT NULL,
  `OBJECTID` int(11) DEFAULT NULL,
  `ULAND` char(2) DEFAULT NULL,
  `UREGBEZ` char(1) DEFAULT NULL,
  `UKREIS` char(2) DEFAULT NULL,
  `UGEMEINDE` char(3) DEFAULT NULL,
  `UJAHR` int(11) DEFAULT NULL,
  `UMONAT` int(11) DEFAULT NULL,
  `USTUNDE` int(11) DEFAULT NULL,
  `UWOCHENTAG` int(11) DEFAULT NULL,
  `UKATEGORIE` int(11) DEFAULT NULL,
  `UART` int(11) DEFAULT NULL,
  `UTYP1` int(11) DEFAULT NULL,
  `ULICHTVERH` int(11) DEFAULT NULL,
  `IstStrasse` int(11) DEFAULT NULL,
  `IstRad` int(11) DEFAULT NULL,
  `IstPKW` int(11) DEFAULT NULL,
  `IstFuss` int(11) DEFAULT NULL,
  `IstKrad` int(11) DEFAULT NULL,
  `IstGkfz` int(11) DEFAULT NULL,
  `IstSonstig` int(11) DEFAULT NULL,
  `LINREFX` decimal(22,15) DEFAULT NULL,
  `LINREFY` decimal(22,15) DEFAULT NULL,
  `XGCSWGS84` decimal(18,15) DEFAULT NULL,
  `YGCSWGS84` decimal(18,15) DEFAULT NULL,
  PRIMARY KEY (`FID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
```

---

## 4. Unfalldaten importieren

1. Den Projektordner in `C:\xampp\htdocs\Webtechnologien-Projekt-Verkehrsunfall-Dashboard` ablegen.
2. Im Browser **`http://localhost/Webtechnologien-Projekt-Verkehrsunfall-Dashboard/`** aufrufen.
3. Unterhalb der Karte auf **„Datei wählen“** klicken, z. B. `Unfallorte2016_LinRef.csv` auswählen und auf **„CSV in Datenbank laden“** klicken.
4. Alternativ ist der direkte Import über phpMyAdmin (*Importieren → CSV*) möglich.

---

## 5. Anwendung starten & bedienen

- **Startadresse:** `http://localhost/Webtechnologien-Projekt-Verkehrsunfall-Dashboard/`
- **Filtern:** Gewünschte Kriterien im Filtermenü auswählen und **„Filter anwenden“** klicken; **„Filter zurücksetzen“** stellt den Ausgangszustand wieder her. Alle aktiven Filter werden unterhalb der Buttons zusammengefasst.
- **Interaktion zwischen Diagramm & Dashboard:** Ein Klick auf einen Balken im Diagramm *Verteilung der Unfallkategorien* filtert Kennzahlen, Liniendiagramm, Tabelle und Karte auf diese Unfallschwere (erneuter Klick oder Button hebt den Filter auf).

---

## 6. Bekannte Einschränkungen

- **Treffer-Limit für Karte & Tabelle:** Aus Performancegründen zeigen Karte und Tabelle maximal **5.000 Datensätze** (`ORDER BY FID LIMIT 5000`); Kennzahlen und Diagramme aggregieren dagegen stets **alle** passenden Datensätze direkt in MySQL.
- **CSV-Spaltenformat:** `export.php` erwartet das 25-spaltige Unfallatlas-CSV-Format (wie Jahrgang 2016). Jahrgänge ab 2017 mit anderer Spaltenanzahl/Trennzeichen müssten vorab angepasst oder direkt in MySQL gemappt werden.
- **Offline-Hinweis:** Kartenkacheln (OpenStreetMap), Leaflet und Chart.js werden über CDN geladen; für die Darstellung wird eine aktive Internetverbindung benötigt.
