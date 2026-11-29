// The "drawn" date in each sheet's title block: today, as an architect would write it.
const d = new Date();
for (const t of document.querySelectorAll('time.drawn')) { t.dateTime = d.toISOString().slice(0, 10); t.textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; }
