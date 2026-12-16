"use strict";
const MONATSNAMEN = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember"
];
const KATEGORIEN = [
    "Unfall mit Getöteten",
    "Unfall mit Schwerverletzten",
    "Unfall mit Leichtverletzten"
];
let zeitChart = null;
let kategorieChart = null;
let aktiverKategorieFilter = null;
document.addEventListener("DOMContentLoaded", function () {
    erstelleDiagramme();
    // Beim Laden der Seite noch keine Datenabfrage durchführen.
    // Erst nach Auswahl eines Filters werden Daten geladen.
});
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
            onClick: function (event, elements) {
                if (elements.length > 0) {
                    setzeKategorieFilter(elements[0].index + 1);
                }
            }
        }
    });
}
/**
 * Liest die aktuell ausgewählten Checkboxen aus.
 */
function holeAusgewaehlteFilter() {
    const filter = Array.from(
        document.querySelectorAll('.filter input[type="checkbox"]:checked')
    ).map(cb => cb.id);
    // Alle-Checkboxen sind keine eigenständigen Filter.
    const alleCheckboxen = [
        "alles_jahre",
        "alle_monate",
        "alle_stunden",
        "ukategorie_alle",
        "utyp_alle",
        "uart_alle",
        "uland_alle"
    ];
    const aktiveFilter = filter.filter(id => {
        return !alleCheckboxen.includes(id);
    });
    // Einen eventuell durch Diagrammklick gesetzten Filter ergänzen.
    if (aktiverKategorieFilter !== null) {
        aktiveFilter.push("ukategorie_" + aktiverKategorieFilter);
    }
    return [...new Set(aktiveFilter)];
}
/**
 * Lädt die Statistiken per POST aus statistics.php.
 */
async function ladeStatistiken() {
    const ausgewaehlteFilter = holeAusgewaehlteFilter();
    if (ausgewaehlteFilter.length === 0) {
        console.log("Keine Filter ausgewählt. Keine Datenabfrage.");
        document.getElementById("kpiGesamt").textContent = "0";
        document.getElementById("kpiRad").textContent = "0";
        document.getElementById("kpiSchwerverletzte").textContent = "0";
        zeitChart.data.labels = [];
        zeitChart.data.datasets[0].data = [];
        zeitChart.update();
        kategorieChart.data.datasets[0].data = [0, 0, 0];
        kategorieChart.update();
        return;
    }
    try {
        const response = await fetch("statistics.php", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                filter: ausgewaehlteFilter
            })
        });
        const daten = await response.json();
        if (!response.ok) {
            throw new Error(daten.error || "HTTP-Fehler " + response.status);
        }
        if (daten.status !== "success") {
            throw new Error(daten.error || "Die Daten konnten nicht geladen werden.");
        }
        console.log("Statistiken erfolgreich geladen:");
        console.log(daten);
        aktualisiereAnsicht(daten);
    } catch (error) {
        console.error("Fehler beim Laden der Statistiken:", error);
    }
}
// Funktion auch für filter.js verfügbar machen.
window.ladeStatistiken = ladeStatistiken;
/**
 * Aktualisiert Kennzahlen und Diagramme.
 */
function aktualisiereAnsicht(daten) {
    document.getElementById("kpiGesamt").textContent =
        Number(daten.kennzahlen.gesamt);
    document.getElementById("kpiRad").textContent =
        Number(daten.kennzahlen.mitRad);
    document.getElementById("kpiSchwerverletzte").textContent =
        Number(daten.kennzahlen.mitSchwerverletzten);
    updateZeitDiagramm(daten.monate);
    updateKategorieDiagramm(daten.kategorien);
}
/**
 * Aktualisiert das Liniendiagramm.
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
        const schluessel =
            Number(eintrag.UJAHR) + "-" + Number(eintrag.UMONAT);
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
        monat++;
        if (monat > 12) {
            monat = 1;
            jahr++;
        }
    }
    zeitChart.data.labels = labels;
    zeitChart.data.datasets[0].data = werte;
    zeitChart.update();
}
/**
 * Aktualisiert das Balkendiagramm.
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
 * Setzt den Kategoriefilter durch Klick auf einen Balken.
 */
function setzeKategorieFilter(kategorieCode) {
    aktiverKategorieFilter = kategorieCode;
    document.getElementById("diagrammFilterInfo").textContent = "Aktiver Kategoriefilter: " + KATEGORIEN[kategorieCode - 1];
    document.getElementById("resetDiagrammFilterBtn").disabled = false;
    ladeStatistiken();
}
/**
 * Setzt den Diagrammfilter zurück.
 */
function resetKategorieFilter() {
    aktiverKategorieFilter = null;
    document.getElementById("diagrammFilterInfo").textContent ="Aktiver Kategoriefilter: keiner";
    document.getElementById("resetDiagrammFilterBtn").disabled = true;
    ladeStatistiken();
}
