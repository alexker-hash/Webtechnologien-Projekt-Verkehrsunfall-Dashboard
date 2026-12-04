let markerLayer = null;  // global definierter Layer
let map = null;


function initMap() {
    // Leaflet erwartet [Breitengrad (Y), Längengrad (X)].
    
    map = L.map('Map', {
        center: [49.9929, 8.2473], 
        zoom: 12
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);
        markerLayer = new L.MarkerClusterGroup().addTo(map);

    initMarkers();
    
    return map;
}
var blueMarker;
var greenMarker;
var yellowMarker;
var redMarker;

var features = [];


function initMarkers() {



    greenMarker = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });

    yellowMarker = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });

    redMarker = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
    });

}
async function fitBounds() {
    if (!map || !markerLayer) return;

    // Der Cluster-Layer enthält alle aktuell hinzugefügten Marker.
    const bounds = markerLayer.getBounds();
    if (bounds.isValid()) {
        map.fitBounds(bounds);
    }
}
function showMarker(ergebnis, map) {

    

    var markerType = yellowMarker; // Default
// TODO: Hier die richtigen Feldnamen aus der Datenbank einfügen
    if (ergebnis.markerFarbe === 'greenMarker') markerType = greenMarker;
    if (ergebnis.markerFarbe === 'redMarker') markerType = redMarker;
    if (ergebnis.markerFarbe === 'yellowMarker') markerType = yellowMarker;

    var marker = new L.marker([ergebnis.latitude, ergebnis.longitude], {
        clickable: true,
        icon: markerType
    }).bindPopup(
        // TODO: Hier die richtigen Feldnamen aus der Datenbank einfügen
        '<p><b>Unfall:</b><br>' +
        'Kategorie: ' + ergebnis.UKATEGORIE + '<br>' +
        'Unfallart: ' + ergebnis.UART + '<br>' +
        'Unfalltyp: ' + ergebnis.UTYP1 + '</p>'
    ).addTo(markerLayer);

    features.push(marker);
    // Den aktuellen Kartenausschnitt beim Hinzufügen von Markern beibehalten.
}
async function loadTestMarker() {
    try {
        const response = await fetch('testUnfaelle.php');
        if (!response.ok) {
            throw new Error('Testunfälle konnten nicht geladen werden.');
        }

        const unfaelle = await response.json();
        for (const unfall of unfaelle) {
            const ergebnis = ordneUnfallwerteZu(unfall);
            if (ergebnis.latitude !== null && ergebnis.longitude !== null) {
                showMarker(ergebnis, map);
            }
        }
    } catch (error) {
        console.error('Fehler beim Laden der Testunfälle:', error);
    }
}
