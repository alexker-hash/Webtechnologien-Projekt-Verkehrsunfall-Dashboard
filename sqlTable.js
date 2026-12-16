"use strict";

let tabellenAnfrage = null;

document.addEventListener("DOMContentLoaded", function () {
    document.querySelector(".filter").addEventListener("change", ladeTabellenDaten);
    ladeTabellenDaten();
});

// Die Diagramme bieten diesen Hook bereits an; ihre Datei bleibt unverändert.
const bisherigerKategorieHook = window.onDiagrammKategorieChange;
window.onDiagrammKategorieChange = function (kategorie) {
    if (typeof bisherigerKategorieHook === "function") {
        bisherigerKategorieHook(kategorie);
    }
    ladeTabellenDaten();
};

function ladeTabellenDaten() {
    // Vorhandene Filterauswertung nur aufrufen, nicht verändern.
    const query = baueFilterQuery();
    if (tabellenAnfrage) tabellenAnfrage.abort();
    const xhr = new XMLHttpRequest();
    tabellenAnfrage = xhr;
    setzeTabellenStatus("Lade Unfalldaten …");
    aktualisiereMarker([]);
    xhr.open("GET", "statistics.php" + (query ? "?" + query : ""), true);
    xhr.timeout = 30000;
    xhr.onload = function () {
        if (xhr !== tabellenAnfrage) return;
        try {
            if (xhr.status !== 200) throw new Error("HTTP " + xhr.status);
            const daten = JSON.parse(xhr.responseText);
            if (daten.error || !Array.isArray(daten.tabelle)) {
                throw new Error(daten.error || "Ungültige Serverantwort");
            }
            aktualisiereTabelle(daten.tabelle, Number(daten.kennzahlen.gesamt));
            aktualisiereMarker(daten.tabelle);
        } catch (error) {
            setzeTabellenStatus("Fehler beim Laden der Unfalldaten.");
            console.error(error);
        }
    };
    xhr.onerror = xhr.ontimeout = function () {
        if (xhr === tabellenAnfrage) {
            setzeTabellenStatus("Unfalldaten konnten nicht geladen werden. Bitte erneut versuchen.");
        }
    };
    xhr.send();
}

const TABELLEN_SPALTEN = {
    FID: "FID", OBJECTID: "Objekt-ID", ULAND: "Bundesland",
    UREGBEZ: "Regierungsbezirk", UKREIS: "Kreis", UGEMEINDE: "Gemeinde",
    UJAHR: "Jahr", UMONAT: "Monat", USTUNDE: "Stunde", UWOCHENTAG: "Wochentag",
    UKATEGORIE: "Unfallkategorie", UART: "Unfallart", UTYP1: "Unfalltyp",
    ULICHTVERH: "Lichtverhältnisse", IstStrasse: "Straßenzustand",
    IstRad: "Fahrrad beteiligt", IstPKW: "PKW beteiligt", IstFuss: "Fußgänger beteiligt",
    IstKrad: "Kraftrad beteiligt", IstGkfz: "Güterkraftfahrzeug beteiligt",
    IstSonstig: "Sonstige Beteiligung", LINREFX: "Referenzkoordinate X",
    LINREFY: "Referenzkoordinate Y", XGCSWGS84: "Längengrad", YGCSWGS84: "Breitengrad"
};

function setzeTabellenStatus(text) {
    document.getElementById("tabelleHinweis").textContent = text;
    document.querySelector("#unfallTabelle tbody").replaceChildren();
}

function tabellenWert(spalte, wert, unfall) {
    if (wert === null || wert === undefined || wert === "") return "–";
    const code = Number(wert);
    let checkboxId;
    if (spalte === "ULAND") checkboxId = "uland_" + String(code).padStart(2, "0");
    if (spalte === "UMONAT") checkboxId = "monat_" + String(code).padStart(2, "0");
    if (spalte === "UKATEGORIE") checkboxId = "ukategorie_" + code;
    if (spalte === "UART") checkboxId = "uart_" + (code === 0 ? 10 : code);
    if (spalte === "UTYP1") checkboxId = "utyp_" + code;
    if (checkboxId) {
        const checkbox = document.getElementById(checkboxId);
        if (checkbox) return checkbox.closest("label").textContent.trim();
    }
    if (spalte === "USTUNDE") return String(wert).padStart(2, "0") + ":00 Uhr";
    if (spalte === "UWOCHENTAG") {
        return ["", "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][code] || String(wert);
    }
    if (spalte === "ULICHTVERH" || spalte === "IstStrasse") {
        return ordneUnfallwerteZu(unfall)[spalte];
    }
    if (["IstRad", "IstPKW", "IstFuss", "IstKrad", "IstGkfz", "IstSonstig"].includes(spalte)) {
        return code === 1 ? "Ja" : code === 0 ? "Nein" : String(wert);
    }
    return String(wert);
}

function aktualisiereTabelle(daten, gesamt) {
    const zeilen = daten.slice(0, 5000);
    const tabelle = document.getElementById("unfallTabelle");
    // Auch zusätzliche Datenbankspalten anzeigen; bei leerem Ergebnis die Standardspalten.
    const spalten = zeilen.length ? Object.keys(zeilen[0]) : Object.keys(TABELLEN_SPALTEN);
    const kopf = document.createElement("tr");
    for (const spalte of spalten) {
        const zelle = document.createElement("th");
        zelle.scope = "col";
        zelle.textContent = TABELLEN_SPALTEN[spalte] || spalte;
        kopf.appendChild(zelle);
    }
    tabelle.querySelector("thead").replaceChildren(kopf);
    const fragment = document.createDocumentFragment();
    for (const unfall of zeilen) {
        const zeile = document.createElement("tr");
        for (const spalte of spalten) {
            const zelle = document.createElement("td");
            zelle.textContent = tabellenWert(spalte, unfall[spalte], unfall);
            zeile.appendChild(zelle);
        }
        fragment.appendChild(zeile);
    }
    tabelle.querySelector("tbody").replaceChildren(fragment);
    document.getElementById("tabelleHinweis").textContent = gesamt === 0
        ? "Keine Unfälle für die aktuelle Filterauswahl gefunden."
        : gesamt > 5000
            ? "5.000 von " + gesamt.toLocaleString("de-DE") + " Treffern angezeigt. Das Limit beträgt 5.000 Datensätze. Bitte die Filter weiter eingrenzen."
            : zeilen.length.toLocaleString("de-DE") + " Datensätze angezeigt.";
}
