document.getElementById("uploadForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById("fileInput");
    if (fileInput.files.length === 0) return;
    const formData = new FormData();
    formData.append('csv_datei',fileInput.files[0]);
    try { const response = await fetch('export.php', {
        method: 'POST',
        body: formData
    });
    const result = await response.text();
    console.log(result);
    } catch (error) { console.error('Error:', error); }

});

    
