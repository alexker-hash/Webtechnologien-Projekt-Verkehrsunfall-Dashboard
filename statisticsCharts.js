"use strict";

const MONATSNAMEN = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember"
];

// Zuordnung gemäß DSB_Unfallatlas (UKATEGORIE: 1, 2, 3)
const KATEGORIEN = [
    "Unfall mit Getöteten",
    "Unfall mit Schwerverletzten",
    "Unfall mit Leichtverletzten"
];

let zeitChart = null;
let kategorieChart = null;
let aktiverKategorieFilter = null; // 1, 2, 3 oder null

document.addEventListener("DOMContentLoaded", function () {
    erstelleDiagramme();
    ladeStatistiken();
});

/**
 * Erstellt beide Chart.js-Instanzen einmalig (später Aktualisierung über chart.update()).
 */
function erstelleDiagramme() {
    zeitChart = new Chart(document.getElementById("zeitDiagramm"), {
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
                y: { beginAtZero: true }
            }
        }
    });

    kategorieChart = new Chart(document.getElementById("kategorieDiagramm"), {
        type: "bar",
        data: {
            labels: KATEGORIEN,
            datasets: [{
                label: "Unfälle nach Schwerekategorie",
                data: [0, 0, 0],
                backgroundColor: ["crimson", "darkorange", "gold"],
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true }
            },
            // US-15: Klick auf Balken setzt Kategoriefilter (Index 0..2 -> UKATEGORIE 1..3)
            onClick: function (event, elements) {
                if (elements.length > 0) {
                    setzeKategorieFilter(elements[0].index + 1);
                }
            }
        }
    });
}

/**
 * Lädt aggregierte Kennzahlen und Diagrammdaten asynchron von statistiken.php.
 */
async function ladeStatistiken(zusatzFilter = {}) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(zusatzFilter)) {
        if (value !== null && value !== undefined && value !== "") {
            params.set(key, value);
        }
    }

    if (aktiverKategorieFilter !== null) {
        params.set("ukategorie", aktiverKategorieFilter);
    }

    const query = params.toString();
    const url = query !== "" ? "statistics.php?" + query : "statistics.php";

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error("HTTP-Fehler " + response.status);
        }
        const daten = await response.json();
        aktualisiereAnsicht(daten);
    } catch (error) {
        console.error("Fehler beim Laden der Statistiken:", error);
    }
}

/**
 * Aktualisiert alle Bestandteile von Epic E-03 mit den Serverdaten.
 */
function aktualisiereAnsicht(daten) {
    // US-12: Drei Kennzahlen
    document.getElementById("kpiGesamt").textContent = Number(daten.kennzahlen.gesamt);
    document.getElementById("kpiRad").textContent = Number(daten.kennzahlen.mitRad);
    document.getElementById("kpiSchwerverletzte").textContent = Number(daten.kennzahlen.mitSchwerverletzten);

    updateZeitDiagramm(daten.monate);
    updateKategorieDiagramm(daten.kategorien);
}

/**
 * US-13: Baut die chronologische Monatsachse inkl. 0-Monaten und aktualisiert das Liniendiagramm.
 */
function updateZeitDiagramm(monatsDaten) {
    if (monatsDaten.length === 0) {
        zeitChart.data.labels = [];
        zeitChart.data.datasets[0].data = [];
        zeitChart.update();
        return;
    }

    const werteMap = {};
    for (const eintrag of monatsDaten) {
        const schluessel = Number(eintrag.UJAHR) + "-" + Number(eintrag.UMONAT);
        werteMap[schluessel] = Number(eintrag.anzahl);
    }

    let jahr = Number(monatsDaten[0].UJAHR);
    let monat = Number(monatsDaten[0].UMONAT);
    const endJahr = Number(monatsDaten[monatsDaten.length - 1].UJAHR);
    const endMonat = Number(monatsDaten[monatsDaten.length - 1].UMONAT);

    const labels = [];
    const werte = [];

    while (jahr < endJahr || (jahr === endJahr && monat <= endMonat)) {
        const schluessel = jahr + "-" + monat;
        labels.push(MONATSNAMEN[monat - 1] + " " + jahr);
        werte.push(werteMap[schluessel] || 0);

        monat = monat + 1;
        if (monat > 12) {
            monat = 1;
            jahr = jahr + 1;
        }
    }

    zeitChart.data.labels = labels;
    zeitChart.data.datasets[0].data = werte;
    zeitChart.update();
}

/**
 * US-14: Aktualisiert die Balkenwerte der drei Schwerekategorien.
 */
function updateKategorieDiagramm(kategorieDaten) {
    const werte = [0, 0, 0];

    for (const eintrag of kategorieDaten) {
        const index = Number(eintrag.UKATEGORIE) - 1;
        if (index >= 0 && index < 3) {
            werte[index] = Number(eintrag.anzahl);
        }
    }

    kategorieChart.data.datasets[0].data = werte;
    kategorieChart.update();
}

/**
 * US-15: Setzt den Kategoriefilter nach Balkenklick und lädt neu.
 */
function setzeKategorieFilter(kategorieCode) {
    aktiverKategorieFilter = kategorieCode;
    document.getElementById("diagrammFilterInfo").textContent =
        "Aktiver Kategoriefilter: " + KATEGORIEN[kategorieCode - 1];
    document.getElementById("resetDiagrammFilterBtn").disabled = false;

    // TODO: Gemeinsame Filterfunktion des Teams aufrufen (Karte & Tabelle mitfiltern)
    ladeStatistiken();
}

/**
 * US-15: Hebt nur den Diagrammfilter auf und lädt neu.
 */
function resetKategorieFilter() {
    aktiverKategorieFilter = null;
    document.getElementById("diagrammFilterInfo").textContent = "Aktiver Kategoriefilter: keiner";
    document.getElementById("resetDiagrammFilterBtn").disabled = true;

    // TODO: Gemeinsame Filterfunktion des Teams ohne Kategoriefilter aufrufen
    ladeStatistiken();
}
