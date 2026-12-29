// Scholar Sorter — content script for Google Scholar result pages.
(() => {
  "use strict";

  const container = document.getElementById("gs_res_ccl_mid");
  if (!container || document.getElementById("ss-toolbar")) return;

  const store = typeof chrome !== "undefined" && chrome.storage ? chrome.storage.local : null;

  // ---------- Publisher detection ----------
  // Venue text is checked first (where it was published), then the hosting domain.
  const PUBLISHERS = [
    ["CVF (CVPR/ICCV)", /thecvf|\bcvpr\b|\biccv\b|computer vision and pattern recognition/i],
    ["IEEE", /\bieee\b|ieeexplore/i],
    ["ACM", /\bacm\b|dl\.acm\.org/i],
    ["Springer", /springer|\blncs\b/i],
    ["Elsevier", /elsevier|sciencedirect|cell\.com|\bthe lancet\b/i],
    ["Wiley", /wiley/i],
    ["MDPI", /mdpi/i],
    ["Nature", /^nature\b|nature\.com|scientific reports/i],
    ["Science (AAAS)", /science\.org|^science$/i],
    ["Taylor & Francis", /tandfonline|taylor\s*&?\s*francis/i],
    ["SAGE", /sagepub/i],
    ["Oxford Univ. Press", /academic\.oup|oup\.com|oxford university press/i],
    ["Cambridge Univ. Press", /cambridge\.org|cambridge university press/i],
    ["IOP", /iopscience/i],
    ["PLOS", /\bplos\b/i],
    ["Frontiers", /frontiersin|^frontiers in\b/i],
    ["Hindawi", /hindawi/i],
    ["Emerald", /emerald/i],
    ["De Gruyter", /degruyter|de gruyter/i],
    ["World Scientific", /worldscientific|world scientific/i],
    ["AAAI", /\baaai\b/i],
    ["NeurIPS", /neurips|nips\.cc|neural information processing systems/i],
    ["PMLR / JMLR", /pmlr|proceedings\.mlr|mlr\.press|jmlr|machine learning research|international conference on machine learning/i],
    ["OpenReview", /openreview/i],
    ["ACL Anthology", /aclanthology|aclweb|computational linguistics/i],
    ["arXiv", /arxiv/i],
    ["bioRxiv / medRxiv", /biorxiv|medrxiv/i],
    ["SSRN", /ssrn/i],
    ["PubMed / NCBI", /ncbi\.nlm|pubmed|europepmc/i],
    ["ResearchGate", /researchgate/i],
  ];

  function detectPublisher(venue, domain) {
    for (const [name, re] of PUBLISHERS) if (venue && re.test(venue)) return name;
    for (const [name, re] of PUBLISHERS) if (domain && re.test(domain)) return name;
    if (domain && /\./.test(domain)) return domain.replace(/^www\./, "");
    return "Other / Unknown";
  }

  const normTitle = (t) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

  // ---------- Read-paper store ----------
  // readPapers: { key: {title, year, publisher, venue, url, at} }
  // key = "cid:<scholar cluster id>" when available, else "t:<normalised title>"
  let readPapers = {};
  let readTitles = new Set();
  function rebuildTitleIndex() {
    readTitles = new Set(Object.values(readPapers).map((r) => normTitle(r.title || "")).filter(Boolean));
  }
  const isRead = (it) => !!readPapers[it.key] || (it.tkey && readTitles.has(it.tkey));

  function setRead(it, on) {
    if (on) {
      readPapers[it.key] = {
        title: it.title, year: it.year, publisher: it.publisher, venue: it.venue,
        url: it.url, at: Date.now(),
      };
    } else {
      delete readPapers[it.key];
      // also remove any record that matches by title (e.g. saved from another search)
      for (const [k, r] of Object.entries(readPapers)) if (normTitle(r.title || "") === it.tkey) delete readPapers[k];
    }
    rebuildTitleIndex();
    store?.set({ ssRead: readPapers });
    refreshReadButtons();
    apply();
  }

  // ---------- Parsing one result ----------
  let seq = 0;
  const items = [];
  const seen = new Set();

  function parseResult(el) {
    if (el.dataset.ssDone) return null;
    const ri = el.querySelector(".gs_ri");
    if (!ri) return null;

    const titleEl = ri.querySelector(".gs_rt");
    const title = titleEl ? titleEl.textContent.replace(/\[[^\]]+\]/g, "").replace(/\s+/g, " ").trim() : "";
    const tkey = normTitle(title);
    const cid = el.getAttribute("data-cid") || "";
    const key = cid ? "cid:" + cid : "t:" + tkey;
    if (seen.has(key)) { el.remove(); return null; } // duplicate from "load next page"
    seen.add(key);
    el.dataset.ssDone = "1";

    // "Authors - Venue, Year - domain"
    const meta = (ri.querySelector(".gs_a")?.textContent || "").replace(/ /g, " ");
    const parts = meta.split(/\s[-–]\s/);
    const domain = parts.length >= 3 ? parts[parts.length - 1].trim() : "";
    const venueYear = parts.length >= 2 ? parts[1].trim() : "";
    const years = venueYear.match(/\b(19|20)\d{2}\b/g) || meta.match(/\b(19|20)\d{2}\b/g);
    const year = years ? parseInt(years[years.length - 1], 10) : 0;
    const venue = venueYear.replace(/,?\s*\b(19|20)\d{2}\b\s*$/, "").replace(/^…\s*/, "").trim();

    let cites = 0;
    const citeLink = ri.querySelector('.gs_fl a[href*="cites="]');
    if (citeLink) cites = parseInt(citeLink.textContent.replace(/\D/g, ""), 10) || 0;

    // Free full text = the side link Scholar shows ([PDF] / [HTML])
    const freeLink = el.querySelector(".gs_or_ggsm a, .gs_ggs a");
    const titleLink = titleEl?.querySelector("a");

    const item = {
      el, idx: seq++, key, tkey, title, year, cites, venue, domain,
      url: titleLink ? titleLink.href : "",
      free: !!freeLink,
      freeHref: freeLink ? freeLink.href : "",
      freeLabel: freeLink ? freeLink.textContent.replace(/\s+/g, " ").trim() : "",
      publisher: detectPublisher(venue, domain),
    };
    addBadges(item, ri);

    // Auto-mark as read when a paper link is opened (if enabled)
    const onOpen = (e) => {
      if (e.type === "auxclick" && e.button !== 1) return;
      if (state.autoRead && !isRead(item)) setRead(item, true);
    };
    for (const a of [titleLink, freeLink]) if (a) { a.addEventListener("click", onOpen); a.addEventListener("auxclick", onOpen); }
    return item;
  }

  function addBadges(it, ri) {
    const bar = document.createElement("div");
    bar.className = "ss-badges";

    const b = (cls, text, href, tip) => {
      const tag = document.createElement(href ? "a" : "span");
      tag.className = "ss-badge " + cls;
      tag.textContent = text;
      if (href) { tag.href = href; tag.target = "_blank"; tag.rel = "noopener"; }
      if (tip) tag.title = tip;
      bar.appendChild(tag);
      return tag;
    };

    const readBtn = document.createElement("button");
    readBtn.type = "button";
    readBtn.className = "ss-readbtn";
    readBtn.addEventListener("click", () => setRead(it, !isRead(it)));
    bar.appendChild(readBtn);
    it.readBtn = readBtn;

    if (it.free) b("ss-free", "✓ Free: " + (it.freeLabel || "full text"), it.freeHref, "Publicly available copy");
    else {
      b("ss-paid", "✕ No free copy listed", null, "Scholar shows no open PDF/HTML for this result");
      if (it.title) b("ss-find", "Search free copy ↗",
        "https://www.semanticscholar.org/search?q=" + encodeURIComponent(it.title),
        "Look for an open-access version on Semantic Scholar");
    }
    b("ss-pub", it.publisher, null, it.venue ? "Venue: " + it.venue : "");
    b("ss-cite", "Cited " + it.cites.toLocaleString());
    if (it.year) b("ss-year", String(it.year));
    ri.appendChild(bar);
  }

  function refreshReadButtons() {
    for (const it of items) {
      const r = isRead(it);
      it.readBtn.textContent = r ? "✓ Read · undo" : "Mark as read";
      it.readBtn.classList.toggle("ss-isread", r);
      it.el.classList.toggle("ss-read", r);
    }
  }

  // ---------- State ----------
  const state = {
    sort: "default", freeOnly: false, minYear: "", minCites: "",
    readView: "hide", autoRead: false, publishers: new Set(),
  };
  const save = () => store?.set({ ssSort: state.sort, ssFreeOnly: state.freeOnly, ssReadView: state.readView, ssAutoRead: state.autoRead });

  // ---------- Toolbar ----------
  const bar = document.createElement("div");
  bar.id = "ss-toolbar";
  bar.innerHTML = `
    <div class="ss-row">
      <strong class="ss-brand">Scholar Sorter</strong>
      <label>Sort
        <select id="ss-sort">
          <option value="default">Scholar order</option>
          <option value="cites-desc">Most cited first</option>
          <option value="cites-asc">Least cited first</option>
          <option value="year-desc">Newest first</option>
          <option value="year-asc">Oldest first</option>
          <option value="cpy-desc">Citations per year</option>
          <option value="title-asc">Title A–Z</option>
        </select>
      </label>
      <label class="ss-check"><input type="checkbox" id="ss-free"> Free to read only</label>
      <label>From year <input type="number" id="ss-minyear" placeholder="any" min="1900" max="2100"></label>
      <label>Min citations <input type="number" id="ss-mincites" placeholder="0" min="0"></label>
      <div class="ss-dd">
        <button type="button" id="ss-pubbtn" aria-haspopup="true">Publisher: All ▾</button>
        <div id="ss-publist" hidden></div>
      </div>
    </div>
    <div class="ss-row">
      <label>Papers I've read
        <select id="ss-readview">
          <option value="hide">Hide them</option>
          <option value="dim">Show, greyed out</option>
          <option value="show">Show normally</option>
          <option value="only">Show only read</option>
        </select>
      </label>
      <label class="ss-check" title="Opening a paper's title or PDF link marks it as read"><input type="checkbox" id="ss-autoread"> Auto-mark when I open a paper</label>
      <button type="button" id="ss-more" title="Fetch the next page of results and add it here, so sorting covers more papers">+ Load next page</button>
      <button type="button" id="ss-reset">Reset filters</button>
    </div>
    <div class="ss-status" id="ss-status"></div>`;
  container.parentNode.insertBefore(bar, container);

  const $ = (id) => document.getElementById(id);
  const sortSel = $("ss-sort"), freeChk = $("ss-free"), minYear = $("ss-minyear"),
        minCites = $("ss-mincites"), pubBtn = $("ss-pubbtn"), pubList = $("ss-publist"),
        readView = $("ss-readview"), autoRead = $("ss-autoread"),
        moreBtn = $("ss-more"), statusEl = $("ss-status");

  sortSel.onchange = () => { state.sort = sortSel.value; save(); apply(); };
  freeChk.onchange = () => { state.freeOnly = freeChk.checked; save(); apply(); };
  minYear.oninput = () => { state.minYear = minYear.value; apply(); };
  minCites.oninput = () => { state.minCites = minCites.value; apply(); };
  readView.onchange = () => { state.readView = readView.value; save(); apply(); };
  autoRead.onchange = () => { state.autoRead = autoRead.checked; save(); };
  pubBtn.onclick = () => { pubList.hidden = !pubList.hidden; };
  // Close the publisher list on outside click. composedPath() keeps working even
  // when the clicked element was re-rendered (e.g. "Select all").
  document.addEventListener("click", (e) => {
    const path = e.composedPath();
    if (!path.includes(pubList) && !path.includes(pubBtn)) pubList.hidden = true;
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") pubList.hidden = true; });
  $("ss-reset").onclick = () => {
    state.sort = "default"; state.freeOnly = false; state.minYear = ""; state.minCites = "";
    state.publishers.clear();
    sortSel.value = "default"; freeChk.checked = false; minYear.value = ""; minCites.value = "";
    save(); buildPublisherList(); apply();
  };
  moreBtn.onclick = loadNextPage;

  function buildPublisherList() {
    const counts = new Map();
    for (const it of items) counts.set(it.publisher, (counts.get(it.publisher) || 0) + 1);
    const names = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
    for (const p of [...state.publishers]) if (!counts.has(p)) state.publishers.delete(p);
    pubList.innerHTML = "";

    const head = document.createElement("div");
    head.className = "ss-pubhead";
    const mk = (text, fn) => { const a = document.createElement("button"); a.type = "button"; a.className = "ss-link"; a.textContent = text; a.onclick = fn; return a; };
    head.append(
      mk("Select all", () => { names.forEach((n) => state.publishers.add(n)); buildPublisherList(); apply(); }),
      mk("Clear", () => { state.publishers.clear(); buildPublisherList(); apply(); }),
    );
    pubList.appendChild(head);

    for (const n of names) {
      const lab = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = state.publishers.has(n);
      cb.onchange = () => { cb.checked ? state.publishers.add(n) : state.publishers.delete(n); updatePubBtn(); apply(); };
      lab.append(cb, ` ${n} (${counts.get(n)})`);
      pubList.appendChild(lab);
    }
    updatePubBtn();
  }

  function updatePubBtn() {
    const n = state.publishers.size;
    pubBtn.textContent = n === 0 ? "Publisher: All ▾" : n === 1 ? `Publisher: ${[...state.publishers][0]} ▾` : `Publishers: ${n} selected ▾`;
    pubBtn.classList.toggle("ss-active", n > 0);
  }

  // ---------- Sort + filter ----------
  const thisYear = new Date().getFullYear();
  const cpy = (it) => (it.year ? it.cites / Math.max(1, thisYear - it.year + 1) : 0);
  const SORTS = {
    "default": (a, b) => a.idx - b.idx,
    "cites-desc": (a, b) => b.cites - a.cites || a.idx - b.idx,
    "cites-asc": (a, b) => a.cites - b.cites || a.idx - b.idx,
    "year-desc": (a, b) => b.year - a.year || a.idx - b.idx,
    "year-asc": (a, b) => (a.year || 9999) - (b.year || 9999) || a.idx - b.idx,
    "cpy-desc": (a, b) => cpy(b) - cpy(a) || a.idx - b.idx,
    "title-asc": (a, b) => a.title.localeCompare(b.title) || a.idx - b.idx,
  };

  function apply() {
    const sorted = [...items].sort(SORTS[state.sort] || SORTS.default);
    const my = parseInt(state.minYear, 10), mc = parseInt(state.minCites, 10);
    let shown = 0, readCount = 0, readHidden = 0;
    const frag = document.createDocumentFragment();
    for (const it of sorted) {
      const r = isRead(it);
      if (r) readCount++;
      const passFilters =
        (!state.freeOnly || it.free) &&
        (state.publishers.size === 0 || state.publishers.has(it.publisher)) &&
        (!my || it.year >= my) &&
        (!mc || it.cites >= mc);
      const passRead = state.readView === "hide" ? !r : state.readView === "only" ? r : true;
      if (passFilters && !passRead && r) readHidden++;
      const ok = passFilters && passRead;
      it.el.classList.toggle("ss-hidden", !ok);
      it.el.classList.toggle("ss-dim", r && state.readView === "dim");
      if (ok) shown++;
      frag.appendChild(it.el);
    }
    container.appendChild(frag); // re-order in one DOM operation

    const free = items.filter((i) => i.free).length;
    let msg = `Showing ${shown} of ${items.length} results · ${free} free to read · ${readCount} already read`;
    if (readHidden) msg += ` (${readHidden} hidden)`;
    if (items.length <= 10 && !moreBtn.disabled) msg += " · tip: “Load next page” to sort across more results";
    statusEl.textContent = msg;
    if (shown === 0 && items.length) statusEl.textContent += " — nothing matches; loosen a filter or load the next page.";
  }

  // ---------- Load more pages ----------
  let nextStart = parseInt(new URL(location.href).searchParams.get("start") || "0", 10);

  async function loadNextPage() {
    moreBtn.disabled = true;
    moreBtn.textContent = "Loading…";
    let done = false;
    try {
      const u = new URL(location.href);
      u.searchParams.set("start", String(nextStart));
      const res = await fetch(u.toString(), { credentials: "include" });
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, "text/html");
      if (doc.getElementById("gs_captcha_ccl") || doc.querySelector("#captcha-form, form[action*='sorry']")) {
        statusEl.textContent = "Google Scholar asked for a CAPTCHA. Open Scholar's next page normally, solve it, then try again.";
        return;
      }
      const nodes = doc.querySelectorAll("#gs_res_ccl_mid > .gs_r.gs_or");
      if (!nodes.length) { done = true; return; }
      for (const n of nodes) {
        const el = document.importNode(n, true);
        container.appendChild(el);
        const it = parseResult(el);
        if (it) items.push(it);
      }
      nextStart += nodes.length;
      refreshReadButtons();
      buildPublisherList();
      apply();
    } catch (err) {
      statusEl.textContent = "Could not load the next page: " + err.message;
    } finally {
      if (done) { moreBtn.textContent = "No more results"; apply(); return; }
      moreBtn.textContent = "+ Load next page";
      // short cool-down to avoid tripping Scholar's rate limit
      setTimeout(() => { moreBtn.disabled = false; }, 2500);
    }
  }

  // ---------- Init ----------
  const initial = [...container.querySelectorAll(":scope > .gs_r.gs_or")];
  nextStart += initial.length;
  for (const el of initial) {
    const it = parseResult(el);
    if (it) items.push(it);
  }
  buildPublisherList();

  const start = (saved) => {
    saved = saved || {};
    state.sort = saved.ssSort || "default";
    state.freeOnly = !!saved.ssFreeOnly;
    state.readView = saved.ssReadView || "hide";
    state.autoRead = !!saved.ssAutoRead;
    readPapers = saved.ssRead || {};
    rebuildTitleIndex();
    sortSel.value = state.sort; freeChk.checked = state.freeOnly;
    readView.value = state.readView; autoRead.checked = state.autoRead;
    refreshReadButtons();
    apply();
  };
  if (store) store.get(["ssSort", "ssFreeOnly", "ssReadView", "ssAutoRead", "ssRead"], start);
  else start(null);

  // Keep several open Scholar tabs (and the popup) in sync
  if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.ssRead) return;
      readPapers = changes.ssRead.newValue || {};
      rebuildTitleIndex();
      refreshReadButtons();
      apply();
    });
  }
})();
