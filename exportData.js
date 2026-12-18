document.getElementById("fileInput").addEventListener("change", function () {
    const info = document.getElementById("dateiName");
    if (this.files.length > 0) {
        info.textContent = this.files[0].name;
        info.classList.add("ausgewaehlt");
    } else {
        info.textContent = "Keine Datei gewählt";
        info.classList.remove("ausgewaehlt");
    }
});

document.getElementById("uploadForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById("fileInput");
    const status = document.getElementById("uploadStatus");
    const button = event.currentTarget.querySelector('button[type="submit"]');
    if (fileInput.files.length === 0) {
        status.textContent = 'Bitte eine CSV-Datei auswählen.';
        return;
    }
    status.textContent = 'Datei wird hochgeladen und importiert …';
    button.disabled = true;
    const formData = new FormData();
    formData.append('csv_datei',fileInput.files[0]);
    try { const response = await fetch('export.php', {
        method: 'POST',
        body: formData
    });
    const result = await response.text();
    status.textContent = response.ok
        ? (result.trim() || 'Der Server hat keine Rückmeldung zum Import geliefert.')
        : 'Import fehlgeschlagen. Möglicherweise wurden bereits Datensätze gespeichert. ' + result;
    } catch (error) {
        status.textContent = 'Keine Rückmeldung vom Server erhalten. Bitte vor einem erneuten Import prüfen, ob Datensätze gespeichert wurden.';
        console.error('Error:', error);
    } finally {
        button.disabled = false;
    }

});

    
