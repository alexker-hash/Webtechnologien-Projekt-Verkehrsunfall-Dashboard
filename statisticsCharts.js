"use strict";

const MONATSNAMEN = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember"
];
// Zuordnung gemäß DSB_Unfallatlas (UKATEGORIE 1..3, UWOCHENTAG 1..7)
const KATEGORIEN = ["Unfall mit Getöteten", "Unfall mit Schwerverletzten", "Unfall mit Leichtverletzten"];
const FARBEN = ["crimson", "darkorange", "gold"];
const FARBEN_INAKTIV = ["rgba(220, 20, 60, 0.25)", "rgba(255, 140, 0, 0.25)", "rgba(255, 215, 0, 0.25)"];

const WOCHENTAGE = {
    sonntag_wochentag: 1, montag_wochentag: 2, dienstag_wochentag: 3, mittwoch_wochentag: 4,
    donnerstag_wochentag: 5, freitag_wochentag: 6, samstag_wochentag: 7
};
const VERKEHRSARTEN = {
    verkehrsart_fahrrad: "IstRad", verkehrsart_pkw: "IstPKW", verkehrsart_fussganger: "IstFuss",
    verkehrsart_kraftrad: "IstKrad", verkehrsart_gueterkraftfahrzeug: "IstGkfz", verkehrsart_sonstiges: "IstSonstig"
};
const ALLE_BOXEN = {
    jahr: "alles_jahre", monat: "alle_monate", stunde: "alle_stunden",
    ukategorie: "ukategorie_alle", utyp: "utyp_alle", uart: "uart_alle", uland: "uland_alle"
};

let zeitChart = null;
let kategorieChart = null;
let aktiverKategorieFilter = null;
let angewendeteFilter = [];
let xhrStatistiken = new XMLHttpRequest();

document.addEventListener("DOMContentLoaded", function () {
    erstelleDiagramme();
    const filterBereich = document.querySelector(".filter");
    if (filterBereich) {
        filterBereich.addEventListener("change", function (event) {
            const box = event.target;
            if (box.id === "ukategorie_alle" && box.checked) {
                const katBoxen = filterBereich.querySelectorAll("input[id^='ukategorie_']");
                for (let i = 0; i < katBoxen.length; i++) {
                    if (katBoxen[i] !== box) katBoxen[i].checked = false;
                }
            } else if (box.id.startsWith("ukategorie_") && box.checked) {
                document.getElementById("ukategorie_alle").checked = false;
            }
        });
    }
    document.getElementById("filterAnwenden").addEventListener("click", wendeFilterAn);
    document.getElementById("filterZuruecksetzen").addEventListener("click", function () {
        const alleBoxen = document.querySelectorAll(".filter input[type='checkbox']");
        for (let i = 0; i < alleBoxen.length; i++) {
            alleBoxen[i].checked = alleBoxen[i].defaultChecked;
        }
        aktiverKategorieFilter = null;
        document.getElementById("diagrammFilterInfo").textContent = "Aktiver Kategoriefilter: keiner";
        document.getElementById("resetDiagrammFilterBtn").disabled = true;
        wendeFilterAn();
    });
    uebernehmeFilterauswahl();
    ladeStatistiken();
});

function uebernehmeFilterauswahl() {
    const boxen = document.querySelectorAll(".filter input[type='checkbox']:checked");
    angewendeteFilter = [];
    for (let i = 0; i < boxen.length; i++) {
        angewendeteFilter.push(boxen[i].id);
    }
    zeigeAktiveFilter();
}

// Zeigt alle angewendeten Filter lesbar unterhalb der Filterbuttons an
function zeigeAktiveFilter() {
    const info = document.getElementById("aktiveFilterInfo");
    if (!info) return;
    const namen = [];
    for (let i = 0; i < angewendeteFilter.length; i++) {
        const id = angewendeteFilter[i];
        if (id === "alles_jahre" || id.startsWith("alle_") || id.endsWith("_alle")) continue;
        if (aktiverKategorieFilter !== null && id.startsWith("ukategorie_")) continue;
        const box = document.getElementById(id);
        if (box) namen.push(box.closest("label").textContent.trim());
    }
    if (aktiverKategorieFilter !== null) {
        namen.push("Kategorie: " + KATEGORIEN[aktiverKategorieFilter - 1]);
    }
    info.textContent = namen.length > 0 ? "Aktive Filter: " + namen.join(", ") : "Aktive Filter: keine";
}

function wendeFilterAn() {
    uebernehmeFilterauswahl();
    ladeStatistiken();
    document.dispatchEvent(new Event("filterAngewendet"));
}

// Erstellt beide Chart.js-Diagramme einmalig
function erstelleDiagramme() {
    zeitChart = new Chart(document.getElementById("zeitDiagramm"), {
        type: "line",
        data: {
            labels: [],
            datasets: [{ label: "Anzahl Unfälle", data: [], borderColor: "#3158d5", backgroundColor: "#3158d5", tension: 0.2 }]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });

    kategorieChart = new Chart(document.getElementById("kategorieDiagramm"), {
        type: "bar",
        data: {
            labels: KATEGORIEN,
            datasets: [{ label: "Unfälle nach Schwerekategorie", data: [0, 0, 0], backgroundColor: FARBEN.slice(), borderRadius: 6 }]
        },
        options: {
            responsive: true,
            scales: { y: { beginAtZero: true } },
            onClick: function (event, elements) {
                if (elements.length > 0) {
                    setzeKategorieFilter(elements[0].index + 1);
                }
            }
        }
    });
}

// Baut den GET-Querystring aus der zuletzt angewendeten Filterauswahl.
function baueFilterQuery() {
    const filter = {
        jahr: [], monat: [], stunde: [], wochentag: [],
        ukategorie: [], utyp: [], uart: [], uland: [], verkehrsart: []
    };
    const boxen = angewendeteFilter;

    for (let i = 0; i < boxen.length; i++) {
        const id = boxen[i];
        if (id.endsWith("_jahre") && id !== "alles_jahre") filter.jahr.push(parseInt(id, 10));
        else if (id.startsWith("monat_")) filter.monat.push(parseInt(id.slice(6), 10));
        else if (id.startsWith("stunde_")) filter.stunde.push(parseInt(id.slice(7), 10));
        else if (WOCHENTAGE[id]) filter.wochentag.push(WOCHENTAGE[id]);
        else if (id.startsWith("ukategorie_") && id !== "ukategorie_alle") filter.ukategorie.push(parseInt(id.slice(11), 10));
        else if (id.startsWith("utyp_") && id !== "utyp_alle") filter.utyp.push(parseInt(id.slice(5), 10));
        else if (id.startsWith("uart_") && id !== "uart_alle") filter.uart.push(id === "uart_10" ? 0 : parseInt(id.slice(5), 10));
        else if (id.startsWith("uland_") && id !== "uland_alle") filter.uland.push(parseInt(id.slice(6), 10));
        else if (VERKEHRSARTEN[id]) filter.verkehrsart.push(VERKEHRSARTEN[id]);
    }

    const teile = [];
    for (let key in filter) {
        if (key === "ukategorie" && aktiverKategorieFilter !== null) {
            teile.push("ukategorie=" + aktiverKategorieFilter);
        } else {
            const alleAusgewaehlt = angewendeteFilter.includes(ALLE_BOXEN[key]);
            if (filter[key].length > 0 && !alleAusgewaehlt) {
                teile.push(key + "=" + filter[key].join(","));
            }
        }
    }
    return teile.join("&");
}

// Lädt Kennzahlen, Diagramme, Tabelle und Karte über einen gemeinsamen Request
function ladeStatistiken() {
    const query = baueFilterQuery();
    const url = encodeURI(query !== "" ? "statistics.php?" + query : "statistics.php");
    const tabHinweis = document.getElementById("tabelleHinweis");
    if (tabHinweis) tabHinweis.textContent = "Lade Unfalldaten …";

    xhrStatistiken.open("GET", url, true);
    xhrStatistiken.onload = function () {
        if (xhrStatistiken.status === 200) {
            const daten = JSON.parse(xhrStatistiken.responseText);
            if (daten.error) {
                document.getElementById("statistikHinweis").textContent = daten.error;
                if (typeof setzeTabellenStatus === "function") setzeTabellenStatus(daten.error);
                return;
            }
            aktualisiereAnsicht(daten);
            setTimeout(function () {
                if (typeof aktualisiereTabelle === "function" && Array.isArray(daten.tabelle)) {
                    aktualisiereTabelle(daten.tabelle, Number(daten.kennzahlen.gesamt));
                }
                if (typeof aktualisiereMarker === "function" && Array.isArray(daten.tabelle)) {
                    aktualisiereMarker(daten.tabelle);
                }
            }, 0);
        } else {
            document.getElementById("statistikHinweis").textContent = "Fehler beim Laden der Statistiken.";
            if (typeof setzeTabellenStatus === "function") setzeTabellenStatus("Fehler beim Laden der Unfalldaten.");
            console.error("Request failed. Returned status of " + xhrStatistiken.status);
        }
    };
    xhrStatistiken.onerror = function () {
        document.getElementById("statistikHinweis").textContent = "Fehler beim Laden der Statistiken.";
        if (typeof setzeTabellenStatus === "function") setzeTabellenStatus("Fehler beim Laden der Unfalldaten.");
    };
    xhrStatistiken.send();
}

// US-12 Kennzahlen setzen und beide Diagramme aktualisieren
function aktualisiereAnsicht(daten) {
    const gesamt = Number(daten.kennzahlen.gesamt);
    document.getElementById("kpiGesamt").textContent = gesamt;
    document.getElementById("kpiRad").textContent = Number(daten.kennzahlen.mitRad);
    document.getElementById("kpiSchwerverletzte").textContent = Number(daten.kennzahlen.mitSchwerverletzten);
    document.getElementById("statistikHinweis").textContent =
        gesamt === 0 ? "Keine Unfälle für die aktuelle Auswahl gefunden." : "";

    updateZeitDiagramm(daten.monate);
    updateKategorieDiagramm(daten.kategorien);
}

// US-13 Monatsverlauf chronologisch (inkl. 0-Monate) ins Liniendiagramm übertragen
function updateZeitDiagramm(monatsDaten) {
    const labels = [];
    const werte = [];

    if (monatsDaten.length > 0) {
        const werteMap = {};
        for (let i = 0; i < monatsDaten.length; i++) {
            werteMap[Number(monatsDaten[i].UJAHR) + "-" + Number(monatsDaten[i].UMONAT)] = Number(monatsDaten[i].anzahl);
        }
        let jahr = Number(monatsDaten[0].UJAHR);
        let monat = Number(monatsDaten[0].UMONAT);
        const endJahr = Number(monatsDaten[monatsDaten.length - 1].UJAHR);
        const endMonat = Number(monatsDaten[monatsDaten.length - 1].UMONAT);

        while (jahr < endJahr || (jahr === endJahr && monat <= endMonat)) {
            labels.push(MONATSNAMEN[monat - 1] + " " + jahr);
            werte.push(werteMap[jahr + "-" + monat] || 0);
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

// US-14 Kategoriebalken aktualisieren und aktiven Balken hervorheben
function updateKategorieDiagramm(kategorieDaten) {
    const werte = [0, 0, 0];
    for (let i = 0; i < kategorieDaten.length; i++) {
        const index = Number(kategorieDaten[i].UKATEGORIE) - 1;
        if (index >= 0 && index < 3) {
            werte[index] = Number(kategorieDaten[i].anzahl);
        }
    }

    const farben = [];
    for (let i = 0; i < FARBEN.length; i++) {
        farben.push(aktiverKategorieFilter === null || i === aktiverKategorieFilter - 1 ? FARBEN[i] : FARBEN_INAKTIV[i]);
    }

    kategorieChart.data.datasets[0].data = werte;
    kategorieChart.data.datasets[0].backgroundColor = farben;
    kategorieChart.update();
}

// US-15 Klick auf Balken filtert nach Unfallkategorie (erneuter Klick hebt Filter auf)
function setzeKategorieFilter(kategorieCode) {
    if (aktiverKategorieFilter === kategorieCode) {
        resetKategorieFilter();
        return;
    }
    aktiverKategorieFilter = kategorieCode;
    document.getElementById("diagrammFilterInfo").textContent = "Aktiver Kategoriefilter: " + KATEGORIEN[kategorieCode - 1];
    document.getElementById("resetDiagrammFilterBtn").disabled = false;
    zeigeAktiveFilter();
    ladeStatistiken();
    if (typeof window.onDiagrammKategorieChange === "function") {
        window.onDiagrammKategorieChange(aktiverKategorieFilter);
    }
}

// US-15 Kategoriefilter zurücksetzen
function resetKategorieFilter() {
    aktiverKategorieFilter = null;
    document.getElementById("diagrammFilterInfo").textContent = "Aktiver Kategoriefilter: keiner";
    document.getElementById("resetDiagrammFilterBtn").disabled = true;
    zeigeAktiveFilter();
    ladeStatistiken();
    if (typeof window.onDiagrammKategorieChange === "function") {
        window.onDiagrammKategorieChange(null);
    }
}
