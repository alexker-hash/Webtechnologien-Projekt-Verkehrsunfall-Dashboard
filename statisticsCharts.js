
"use strict";

// --------------------------------------------------
// 1. KONSTANTEN UND GLOBALE VARIABLEN
// --------------------------------------------------

const MONATSNAMEN = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember"
];

const KATEGORIEN = [
    "Unfall mit Getöteten",
    "Unfall mit Schwerverletzten",
    "Unfall mit Leichtverletzten"
];

const FARBEN = ["crimson", "darkorange", "gold"];

const FARBEN_INAKTIV = [
    "rgba(220, 20, 60, 0.25)",
    "rgba(255, 140, 0, 0.25)",
    "rgba(255, 215, 0, 0.25)"
];

// Wochentage: Montag = 1 bis Sonntag = 7
const WOCHENTAGE = {
    montag_wochentag: "1",
    dienstag_wochentag: "2",
    mittwoch_wochentag: "3",
    donnerstag_wochentag: "4",
    freitag_wochentag: "5",
    samstag_wochentag: "6",
    sonntag_wochentag: "7"
};

// Zuordnung der Checkboxen zu den Datenbankspalten
const VERKEHRSARTEN = {
    verkehrsart_strasse: "IstStrasse",
    verkehrsart_pkw: "IstPKW",
    verkehrsart_fahrrad: "IstRad",
    verkehrsart_kraftrad: "IstKrad",
    verkehrsart_fussganger: "IstFuss",
    verkehrsart_gueterkraftfahrzeug: "IstGkfz",
    verkehrsart_sonstiges: "IstSonstig"
};

// Checkboxen für die jeweiligen Filtergruppen
const ALLE_BOXEN = [
    "alles_jahre",
    "alle_monate",
    "alle_stunden",
    "ukategorie_alle",
    "utyp_alle",
    "uart_alle",
    "uland_alle"
];

let zeitChart = null;
let kategorieChart = null;
let aktiverKategorieFilter = null;

// Verhindert, dass ältere Anfragen neuere Ergebnisse überschreiben.
let aktuelleAnfrage = null;


// --------------------------------------------------
// 2. INITIALISIERUNG
// --------------------------------------------------

document.addEventListener("DOMContentLoaded", function () {

    erstelleDiagramme();

    // Bei Änderungen der Checkboxen Statistiken neu laden.
    const filterBereich = document.querySelector(".filter");

    if (filterBereich) {
        filterBereich.addEventListener("change", function () {
            ladeStatistiken();
        });
    }

    // Beim Laden der Seite Statistiken initialisieren.
    ladeStatistiken();
});


// --------------------------------------------------
// 3. DIAGRAMME ERSTELLEN
// --------------------------------------------------

function erstelleDiagramme() {

    // Liniendiagramm: Unfallentwicklung nach Monaten
    zeitChart = new Chart(
        document.getElementById("zeitDiagramm"),
        {
            type: "line",

            data: {
                labels: [],

                datasets: [{
                    label: "Anzahl Unfälle",
                    data: [],
                    borderColor: "#3158d5",
                    backgroundColor: "#3158d5",
                    tension: 0.2
                }]
            },

            options: {
                responsive: true,

                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        }
    );

    // Balkendiagramm: Unfälle nach Schwerekategorie
    kategorieChart = new Chart(
        document.getElementById("kategorieDiagramm"),
        {
            type: "bar",

            data: {
                labels: KATEGORIEN,

                datasets: [{
                    label: "Unfälle nach Schwerekategorie",
                    data: [0, 0, 0],
                    backgroundColor: FARBEN.slice(),
                    borderRadius: 6
                }]
            },

            options: {
                responsive: true,

                scales: {
                    y: {
                        beginAtZero: true
                    }
                },

                // Klick auf einen Balken setzt den Kategoriefilter.
                onClick: function (event, elements) {

                    if (elements.length > 0) {
                        setzeKategorieFilter(elements[0].index + 1);
                    }
                }
            }
        }
    );
}


// --------------------------------------------------
// 4. AUSGEWÄHLTE FILTER AUSLESEN
// --------------------------------------------------

function holeAusgewaehlteFilter() {

    const filter = Array.from(
        document.querySelectorAll(
            '.filter input[type="checkbox"]:checked'
        )
    ).map(cb => cb.id);

    // Alle-Checkboxen sind keine eigenständigen Filter.
    let aktiveFilter = filter.filter(id => {
        return !ALLE_BOXEN.includes(id);
    });

    // Einen Diagrammfilter ergänzen.
    // Dabei vorhandene Kategorienfilter ersetzen.
    if (aktiverKategorieFilter !== null) {

        aktiveFilter = aktiveFilter.filter(id => {
            return !/^ukategorie_[1-7]$/.test(id);
        });

        aktiveFilter.push(
            "ukategorie_" + aktiverKategorieFilter
        );
    }

    // Doppelte Filter entfernen.
    return [...new Set(aktiveFilter)];
}


// --------------------------------------------------
// 5. FILTER PER POST AN statistics.php ÜBERTRAGEN
// --------------------------------------------------

async function ladeStatistiken() {

    const ausgewaehlteFilter = holeAusgewaehlteFilter();

    const hinweis = document.getElementById("statistikHinweis");

    // Keine Filter ausgewählt: Diagramme und Kennzahlen zurücksetzen.
    if (ausgewaehlteFilter.length === 0) {

        if (aktuelleAnfrage) {
            aktuelleAnfrage.abort();
            aktuelleAnfrage = null;
        }

        console.log("Keine Filter ausgewählt.");

        document.getElementById("kpiGesamt").textContent = "0";
        document.getElementById("kpiRad").textContent = "0";
        document.getElementById("kpiSchwerverletzte").textContent = "0";

        zeitChart.data.labels = [];
        zeitChart.data.datasets[0].data = [];
        zeitChart.update();

        kategorieChart.data.datasets[0].data = [0, 0, 0];

        kategorieChart.data.datasets[0].backgroundColor =
            FARBEN.slice();

        kategorieChart.update();

        if (hinweis) {
            hinweis.textContent = "Bitte wählen Sie mindestens einen Filter aus.";
        }

        return;
    }

    // Vorherige Anfrage abbrechen.
    if (aktuelleAnfrage) {
        aktuelleAnfrage.abort();
    }

    aktuelleAnfrage = new AbortController();

    if (hinweis) {
        hinweis.textContent = "Lade Statistiken...";
    }

    try {

        const response = await fetch("statistics.php", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                filter: ausgewaehlteFilter
            }),

            signal: aktuelleAnfrage.signal
        });

        const daten = await response.json();

        if (!response.ok) {
            throw new Error(
                daten.error || "HTTP-Fehler " + response.status
            );
        }

        if (daten.status !== "success") {
            throw new Error(
                daten.error || "Die Daten konnten nicht geladen werden."
            );
        }

        console.log("Statistiken erfolgreich geladen:");
        console.log(daten);

        aktualisiereAnsicht(daten);

    } catch (error) {

        // Abgebrochene Anfragen sind kein eigentlicher Fehler.
        if (error.name === "AbortError") {
            return;
        }

        console.error(
            "Fehler beim Laden der Statistiken:",
            error
        );

        if (hinweis) {
            hinweis.textContent =
                "Fehler beim Laden der Statistiken: " + error.message;
        }

    } finally {

        // Nur die aktuelle Anfrage zurücksetzen.
        if (aktuelleAnfrage &&
            !aktuelleAnfrage.signal.aborted) {
            aktuelleAnfrage = null;
        }
    }
}

// Funktion auch für filter.js verfügbar machen.
window.ladeStatistiken = ladeStatistiken;


// --------------------------------------------------
// 6. KENNZAHLEN UND DIAGRAMME AKTUALISIEREN
// --------------------------------------------------

function aktualisiereAnsicht(daten) {

    const gesamt = Number(daten.kennzahlen.gesamt);

    document.getElementById("kpiGesamt").textContent =
        gesamt;

    document.getElementById("kpiRad").textContent =
        Number(daten.kennzahlen.mitRad);

    document.getElementById("kpiSchwerverletzte").textContent =
        Number(daten.kennzahlen.mitSchwerverletzten);

    const hinweis = document.getElementById("statistikHinweis");

    if (hinweis) {
        hinweis.textContent =
            gesamt === 0
                ? "Keine Unfälle für die aktuelle Auswahl gefunden."
                : "";
    }

    updateZeitDiagramm(daten.monate);

    updateKategorieDiagramm(daten.kategorien);
}


// --------------------------------------------------
// 7. LINIENDIAGRAMM: UNFÄLLE NACH MONAT UND JAHR
// --------------------------------------------------

function updateZeitDiagramm(monatsDaten) {

    const labels = [];
    const werte = [];

    if (monatsDaten.length > 0) {

        const werteMap = {};

        // Daten in einer Map nach Jahr und Monat speichern.
        for (const eintrag of monatsDaten) {

            const schluessel =
                Number(eintrag.UJAHR) + "-" +
                Number(eintrag.UMONAT);

            werteMap[schluessel] =
                Number(eintrag.anzahl);
        }

        let jahr = Number(monatsDaten[0].UJAHR);
        let monat = Number(monatsDaten[0].UMONAT);

        const endJahr =
            Number(monatsDaten[monatsDaten.length - 1].UJAHR);

        const endMonat =
            Number(monatsDaten[monatsDaten.length - 1].UMONAT);

        // Alle Monate chronologisch durchlaufen.
        // Monate ohne Unfälle erhalten den Wert 0.
        while (
            jahr < endJahr ||
            (jahr === endJahr && monat <= endMonat)
        ) {

            const schluessel = jahr + "-" + monat;

            labels.push(
                MONATSNAMEN[monat - 1] + " " + jahr
            );

            werte.push(
                werteMap[schluessel] || 0
            );

            monat++;

            if (monat > 12) {
                monat = 1;
                jahr++;
            }
        }
    }

    zeitChart.data.labels = labels;

    zeitChart.data.datasets[0].data = werte;

    zeitChart.update();
}


// --------------------------------------------------
// 8. BALKENDIAGRAMM: UNFÄLLE NACH KATEGORIE
// --------------------------------------------------

function updateKategorieDiagramm(kategorieDaten) {

    const werte = [0, 0, 0];

    // Anzahl der Unfälle den Kategorien zuordnen.
    for (const eintrag of kategorieDaten) {

        const index =
            Number(eintrag.UKATEGORIE) - 1;

        if (index >= 0 && index < 3) {
            werte[index] = Number(eintrag.anzahl);
        }
    }

    // Aktive Kategorie farbig hervorheben.
    // Inaktive Kategorien werden ausgegraut.
    const farben = [];

    for (let i = 0; i < FARBEN.length; i++) {

        if (
            aktiverKategorieFilter === null ||
            i === aktiverKategorieFilter - 1
        ) {
            farben.push(FARBEN[i]);
        } else {
            farben.push(FARBEN_INAKTIV[i]);
        }
    }

    kategorieChart.data.datasets[0].data = werte;

    kategorieChart.data.datasets[0].backgroundColor =
        farben;

    kategorieChart.update();
}


// --------------------------------------------------
// 9. KATEGORIEFILTER DURCH DIAGRAMMKLICK SETZEN
// --------------------------------------------------

function setzeKategorieFilter(kategorieCode) {

    // Erneuter Klick auf dieselbe Kategorie hebt den Filter auf.
    if (aktiverKategorieFilter === kategorieCode) {
        resetKategorieFilter();
        return;
    }

    aktiverKategorieFilter = kategorieCode;

    document.getElementById("diagrammFilterInfo").textContent =
        "Aktiver Kategoriefilter: " +
        KATEGORIEN[kategorieCode - 1];

    document.getElementById("resetDiagrammFilterBtn").disabled =
        false;

    ladeStatistiken();

    // Andere JavaScript-Dateien können auf die Änderung reagieren.
    if (typeof window.onDiagrammKategorieChange === "function") {
        window.onDiagrammKategorieChange(aktiverKategorieFilter);
    }
}


// --------------------------------------------------
// 10. KATEGORIEFILTER ZURÜCKSETZEN
// --------------------------------------------------

function resetKategorieFilter() {

    aktiverKategorieFilter = null;

    document.getElementById("diagrammFilterInfo").textContent =
        "Aktiver Kategoriefilter: keiner";

    document.getElementById("resetDiagrammFilterBtn").disabled =
        true;

    ladeStatistiken();

    // Andere JavaScript-Dateien über das Zurücksetzen informieren.
    if (typeof window.onDiagrammKategorieChange === "function") {
        window.onDiagrammKategorieChange(null);
    }
}
