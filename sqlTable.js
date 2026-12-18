"use strict";

const ZEILEN_PRO_LADUNG = 100;
let alleTabellenZeilen = [];
let angezeigteZeilen = 0;
let tabellenSpalten = [];
const labelCache = {};

const WOCHENTAG_NAMEN = ["", "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const LICHT_NAMEN = ["Tageslicht", "Dämmerung", "Dunkelheit"];
const STRASSE_NAMEN = ["Trocken", "Nass, feucht oder schlüpfrig", "Winterglatt"];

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

document.addEventListener("DOMContentLoaded", function () {
    const scrollBereich = document.querySelector(".sql-tabellen-scroll");
    if (scrollBereich) {
        scrollBereich.addEventListener("scroll", function () {
            if (scrollBereich.scrollTop + scrollBereich.clientHeight >= scrollBereich.scrollHeight - 100) {
                zeigeNaechsteZeilen();
            }
        });
    }
});

function setzeTabellenStatus(text) {
    document.getElementById("tabelleHinweis").textContent = text;
    document.querySelector("#unfallTabelle tbody").replaceChildren();
    alleTabellenZeilen = [];
    angezeigteZeilen = 0;
}

function tabellenWert(spalte, wert) {
    if (wert === null || wert === undefined || wert === "") return "–";
    const code = Number(wert);
    let checkboxId = "";
    if (spalte === "ULAND") checkboxId = "uland_" + String(code).padStart(2, "0");
    else if (spalte === "UMONAT") checkboxId = "monat_" + String(code).padStart(2, "0");
    else if (spalte === "UKATEGORIE") checkboxId = "ukategorie_" + code;
    else if (spalte === "UART") checkboxId = "uart_" + (code === 0 ? 10 : code);
    else if (spalte === "UTYP1") checkboxId = "utyp_" + code;

    if (checkboxId) {
        if (labelCache[checkboxId] === undefined) {
            const box = document.getElementById(checkboxId);
            labelCache[checkboxId] = box ? box.closest("label").textContent.trim() : "";
        }
        if (labelCache[checkboxId]) return labelCache[checkboxId];
    }
    if (spalte === "USTUNDE") return String(wert).padStart(2, "0") + ":00 Uhr";
    if (spalte === "UWOCHENTAG") return WOCHENTAG_NAMEN[code] || String(wert);
    if (spalte === "ULICHTVERH") return LICHT_NAMEN[code] || "Unbekannt";
    if (spalte === "IstStrasse") return STRASSE_NAMEN[code] || "Unbekannt";
    if (spalte.startsWith("Ist")) return code === 1 ? "Ja" : (code === 0 ? "Nein" : String(wert));
    return String(wert);
}

// Hängt beim Start und beim Scrollen jeweils 100 Zeilen an die Tabelle an
function zeigeNaechsteZeilen() {
    if (angezeigteZeilen >= alleTabellenZeilen.length) return;
    const ende = Math.min(angezeigteZeilen + ZEILEN_PRO_LADUNG, alleTabellenZeilen.length);
    const fragment = document.createDocumentFragment();

    for (let i = angezeigteZeilen; i < ende; i++) {
        const unfall = alleTabellenZeilen[i];
        const zeile = document.createElement("tr");
        for (let j = 0; j < tabellenSpalten.length; j++) {
            const zelle = document.createElement("td");
            zelle.textContent = tabellenWert(tabellenSpalten[j], unfall[tabellenSpalten[j]]);
            zeile.appendChild(zelle);
        }
        fragment.appendChild(zeile);
    }

    document.querySelector("#unfallTabelle tbody").appendChild(fragment);
    angezeigteZeilen = ende;
}

function aktualisiereTabelle(daten, gesamt) {
    alleTabellenZeilen = daten.slice(0, 5000);
    angezeigteZeilen = 0;
    tabellenSpalten = alleTabellenZeilen.length > 0 ? Object.keys(alleTabellenZeilen[0]) : Object.keys(TABELLEN_SPALTEN);

    const kopf = document.createElement("tr");
    for (let i = 0; i < tabellenSpalten.length; i++) {
        const zelle = document.createElement("th");
        zelle.scope = "col";
        zelle.textContent = TABELLEN_SPALTEN[tabellenSpalten[i]] || tabellenSpalten[i];
        kopf.appendChild(zelle);
    }
    const tabelle = document.getElementById("unfallTabelle");
    tabelle.querySelector("thead").replaceChildren(kopf);
    tabelle.querySelector("tbody").replaceChildren();

    const scrollBereich = document.querySelector(".sql-tabellen-scroll");
    if (scrollBereich) scrollBereich.scrollTop = 0;
    zeigeNaechsteZeilen();

    document.getElementById("tabelleHinweis").textContent = gesamt === 0
        ? "Keine Unfälle für die aktuelle Filterauswahl gefunden."
        : gesamt > 5000
            ? "5.000 von " + gesamt.toLocaleString("de-DE") + " Treffern angezeigt. Das Limit beträgt 5.000 Datensätze. Bitte die Filter weiter eingrenzen."
            : alleTabellenZeilen.length.toLocaleString("de-DE") + " Datensätze angezeigt.";
}
