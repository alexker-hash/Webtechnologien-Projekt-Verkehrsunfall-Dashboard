document.getElementById('filterAnwenden').addEventListener('click', async function () {
    const ausgewaehlteFilter = Array.from(
        document.querySelectorAll('.filter input[type="checkbox"]:checked')
    ).map(cb => cb.id);
    const alleCheckboxen = [
        'alles_jahre',
        'alle_monate',
        'alle_stunden',
        'ukategorie_alle',
        'utyp_alle',
        'uart_alle',
        'uland_alle'
    ];
    const filter = ausgewaehlteFilter.filter(id =>
        !alleCheckboxen.includes(id)
    );
    if (filter.length === 0) {
        alert('Bitte wählen Sie mindestens einen Filter aus.');
        return;
    }
    console.log("Ausgewählte Filter:", filter);
    try {
        await ladeStatistiken();
    } catch (fehler) {
        console.error("Fehler beim Laden der Statistiken:", fehler);
    }
});

