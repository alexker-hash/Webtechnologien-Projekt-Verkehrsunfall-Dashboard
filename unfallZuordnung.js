// Wandelt die Codes eines Unfalls um; das ursprüngliche Objekt bleibt unverändert.
// Unterstützt Zahlen und CSV-Zeichenketten wie 1 und "1".
// Unbekannte Beteiligung: null; unbekannte Textwerte: "Unbekannt".
function ordneUnfallwerteZu(unfall = {}) {
    const ergebnis = {};
    // WGS84: Y ist der Breitengrad, X ist der Längengrad.
    // CSV-Werte dürfen einen Punkt oder ein Komma als Dezimalzeichen enthalten.
    const latitude = String(unfall.YGCSWGS84 ?? '').trim().replace(',', '.');
    const longitude = String(unfall.XGCSWGS84 ?? '').trim().replace(',', '.');
    ergebnis.latitude = latitude !== '' && Number.isFinite(Number(latitude))
        ? Number(latitude) : null;
    ergebnis.longitude = longitude !== '' && Number.isFinite(Number(longitude))
        ? Number(longitude) : null;

    const kategorie = String(unfall.UKATEGORIE).trim();

    // Die Farben sind eine Darstellungsentscheidung für unser Dashboard.
    if (kategorie === '1') {
        ergebnis.UKATEGORIE = 'Unfall mit Getöteten';
        ergebnis.markerFarbe = 'red';
    } else if (kategorie === '2') {
        ergebnis.UKATEGORIE = 'Unfall mit Schwerverletzten';
        ergebnis.markerFarbe = 'orange';
    } else if (kategorie === '3') {
        ergebnis.UKATEGORIE = 'Unfall mit Leichtverletzten';
        ergebnis.markerFarbe = 'yellow';
    } else {
        ergebnis.UKATEGORIE = 'Unbekannt';
        ergebnis.markerFarbe = 'gray';
    }

    // Diese Felder kennzeichnen Beteiligung, nicht die Anzahl der Beteiligten.
    const beteiligungsfelder = ['IstRad', 'IstPKW', 'IstFuss', 'IstKrad', 'IstGkfz', 'IstSonstige'];
    for (const feld of beteiligungsfelder) {
        const wert = String(unfall[feld]).trim();
        if (wert === '1') {
            ergebnis[feld] = true;
        } else if (wert === '0') {
            ergebnis[feld] = false;
        } else {
            ergebnis[feld] = null;
        }
    }

    const art = String(unfall.UART).trim();
    if (art === '1') {
        ergebnis.UART = 'Zusammenstoß mit anfahrendem, anhaltendem oder ruhendem Fahrzeug';
    } else if (art === '2') {
        ergebnis.UART = 'Zusammenstoß mit vorausfahrendem oder wartendem Fahrzeug';
    } else if (art === '3') {
        ergebnis.UART = 'Zusammenstoß mit seitlich in gleicher Richtung fahrendem Fahrzeug';
    } else if (art === '4') {
        ergebnis.UART = 'Zusammenstoß mit entgegenkommendem Fahrzeug';
    } else if (art === '5') {
        ergebnis.UART = 'Zusammenstoß mit einbiegendem oder kreuzendem Fahrzeug';
    } else if (art === '6') {
        ergebnis.UART = 'Zusammenstoß zwischen Fahrzeug und Fußgänger';
    } else if (art === '7') {
        ergebnis.UART = 'Aufprall auf Fahrbahnhindernis';
    } else if (art === '8') {
        ergebnis.UART = 'Abkommen von der Fahrbahn nach rechts';
    } else if (art === '9') {
        ergebnis.UART = 'Abkommen von der Fahrbahn nach links';
    } else if (art === '0') {
        ergebnis.UART = 'Unfall anderer Art';
    } else {
        ergebnis.UART = 'Unbekannt';
    }

    const typ = String(unfall.UTYP1).trim();
    if (typ === '1') {
        ergebnis.UTYP1 = 'Fahrunfall';
    } else if (typ === '2') {
        ergebnis.UTYP1 = 'Abbiegeunfall';
    } else if (typ === '3') {
        ergebnis.UTYP1 = 'Einbiegen/Kreuzen-Unfall';
    } else if (typ === '4') {
        ergebnis.UTYP1 = 'Überschreiten-Unfall';
    } else if (typ === '5') {
        ergebnis.UTYP1 = 'Unfall durch ruhenden Verkehr';
    } else if (typ === '6') {
        ergebnis.UTYP1 = 'Unfall im Längsverkehr';
    } else if (typ === '7') {
        ergebnis.UTYP1 = 'Sonstiger Unfall';
    } else {
        ergebnis.UTYP1 = 'Unbekannt';
    }

    const licht = String(unfall.ULICHTVERH).trim();
    if (licht === '0') {
        ergebnis.ULICHTVERH = 'Tageslicht';
    } else if (licht === '1') {
        ergebnis.ULICHTVERH = 'Dämmerung';
    } else if (licht === '2') {
        ergebnis.ULICHTVERH = 'Dunkelheit';
    } else {
        ergebnis.ULICHTVERH = 'Unbekannt';
    }

    // IstStrasse ist kein Boolean! Manche CSV-Versionen nennen es USTRZUSTAND.
    const strasse = String(unfall.IstStrasse ?? unfall.USTRZUSTAND).trim();
    if (strasse === '0') {
        ergebnis.IstStrasse = 'Trocken';
    } else if (strasse === '1') {
        ergebnis.IstStrasse = 'Nass, feucht oder schlüpfrig';
    } else if (strasse === '2') {
        ergebnis.IstStrasse = 'Winterglatt';
    } else {
        ergebnis.IstStrasse = 'Unbekannt';
    }

    return ergebnis;
}
