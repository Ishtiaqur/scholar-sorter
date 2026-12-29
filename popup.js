// Popup: manage the list of papers marked as read.
const listEl = document.getElementById("list");
const countEl = document.getElementById("count");
const qEl = document.getElementById("q");
const msgEl = document.getElementById("msg");
const clearBtn = document.getElementById("clear");
let readPapers = {};
let clearArmed = false;

function load() {
  chrome.storage.local.get("ssRead", (d) => { readPapers = d.ssRead || {}; render(); });
}

function save() { chrome.storage.local.set({ ssRead: readPapers }); }

function flash(text) { msgEl.textContent = text; setTimeout(() => { msgEl.textContent = ""; }, 3000); }

function render() {
  const q = qEl.value.trim().toLowerCase();
  const entries = Object.entries(readPapers)
    .filter(([, r]) => !q || `${r.title} ${r.publisher} ${r.venue}`.toLowerCase().includes(q))
    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const total = Object.keys(readPapers).length;
  countEl.textContent = `${total} paper${total === 1 ? "" : "s"} marked as read — hidden from Scholar results`;
  listEl.innerHTML = "";
  if (!entries.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = total ? "No matches." : "Nothing yet. Click “Mark as read” on a Google Scholar result.";
    listEl.appendChild(li);
    return;
  }
  for (const [key, r] of entries) {
    const li = document.createElement("li");
    const t = document.createElement("div"); t.className = "t";
    const a = document.createElement(r.url ? "a" : "span");
    a.textContent = r.title || "(untitled)";
    if (r.url) { a.href = r.url; a.target = "_blank"; }
    const m = document.createElement("div"); m.className = "m";
    const when = r.at ? new Date(r.at).toLocaleDateString() : "";
    m.textContent = [r.publisher, r.year || "", when && "read " + when].filter(Boolean).join(" · ");
    t.append(a, m);
    const b = document.createElement("button");
    b.textContent = "Unmark";
    b.title = "Show this paper in results again";
    b.onclick = () => { delete readPapers[key]; save(); render(); };
    li.append(t, b);
    listEl.appendChild(li);
  }
}

qEl.oninput = render;

document.getElementById("export").onclick = () => {
  const blob = new Blob([JSON.stringify(readPapers, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "scholar-read-papers.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

document.getElementById("import").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("not a read-list file");
    let added = 0;
    for (const [k, r] of Object.entries(data)) {
      if (r && typeof r.title === "string" && !readPapers[k]) { readPapers[k] = r; added++; }
    }
    save(); render(); flash(`Imported ${added} paper${added === 1 ? "" : "s"}.`);
  } catch (err) {
    flash("Could not import: " + err.message);
  }
  e.target.value = "";
};

// Two-click confirm instead of confirm() so it can't be triggered by accident.
clearBtn.onclick = () => {
  if (!clearArmed) {
    clearArmed = true;
    clearBtn.textContent = "Click again to clear";
    setTimeout(() => { clearArmed = false; clearBtn.textContent = "Clear all"; }, 3000);
    return;
  }
  readPapers = {}; save(); render();
  clearArmed = false; clearBtn.textContent = "Clear all";
  flash("Read list cleared.");
};

chrome.storage.onChanged.addListener((c, area) => {
  if (area === "local" && c.ssRead) { readPapers = c.ssRead.newValue || {}; render(); }
});

load();
