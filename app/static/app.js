const state = {
  seasonStart: null,
  campionati: [],
  selectedCampionatoId: null,
  selectedView: "classifiche",
  selectedFase: "",
  selectedGiornata: "",
  selectedGirone: "",
  dataset: {
    partite: [],
    classifiche: [],
  },
};

const refs = {
  seasonSelect: document.getElementById("seasonSelect"),
  reloadButton: document.getElementById("reloadButton"),
  statusText: document.getElementById("statusText"),
  campionatiCount: document.getElementById("campionatiCount"),
  selectedCampionatoTitle: document.getElementById("selectedCampionatoTitle"),
  selectedCampionatoMeta: document.getElementById("selectedCampionatoMeta"),
  classificheSection: document.getElementById("classificheSection"),
  partiteSection: document.getElementById("partiteSection"),
  classificheContainer: document.getElementById("classificheContainer"),
  risultatiContainer: document.getElementById("risultatiContainer"),
  partiteContainer: document.getElementById("partiteContainer"),
  teamSearchInput: document.getElementById("teamSearchInput"),
  teamSearchButton: document.getElementById("teamSearchButton"),
  teamSearchResults: document.getElementById("teamSearchResults"),
  campionatiTabs: document.getElementById("campionatiTabs"),
  viewTabs: document.getElementById("viewTabs"),
  faseTabs: document.getElementById("faseTabs"),
  giornateTabs: document.getElementById("giornateTabs"),
  gironiTabs: document.getElementById("gironiTabs"),
  campionatiPrev: document.getElementById("campionatiPrev"),
  campionatiNext: document.getElementById("campionatiNext"),
  giornatePrev: document.getElementById("giornatePrev"),
  giornateNext: document.getElementById("giornateNext"),
};

function updateStatus(text) {
  refs.statusText.textContent = text;
}

function safeText(value, fallback = "") {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getCurrentSeasonStart() {
  const now = new Date();
  let year = now.getFullYear();
  if (now.getMonth() < 6) year -= 1;
  return year;
}

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseItalianDateTime(dateText, timeText) {
  const date = safeText(dateText, "");
  const time = safeText(timeText, "00:00");
  const match = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return 0;

  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);

  const tMatch = time.match(/^(\d{1,2}):(\d{2})$/);
  const hour = tMatch ? Number(tMatch[1]) : 0;
  const minute = tMatch ? Number(tMatch[2]) : 0;

  return new Date(year, month, day, hour, minute).getTime();
}

function getNumberFromLabel(label) {
  const match = String(label || "").match(/(\d+)/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  return Number(match[1]);
}

function sortByLabelNumber(items) {
  return [...items].sort((a, b) => {
    const na = getNumberFromLabel(a);
    const nb = getNumberFromLabel(b);
    if (na !== nb) return na - nb;
    return a.localeCompare(b);
  });
}

function renderTeamIdentity(name, logoUrl, compact = false) {
  const teamName = safeText(name, "Squadra");
  const safeName = escapeHtml(teamName);
  const safeLogo = escapeHtml(safeText(logoUrl, ""));
  const initial = escapeHtml(teamName.charAt(0).toUpperCase());

  const compactClass = compact ? "compact" : "";

  if (safeLogo) {
    return `
      <div class="team-identity ${compactClass}">
        <img class="team-logo" src="${safeLogo}" alt="${safeName}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';" />
        <span class="team-logo team-logo-fallback" style="display:none;">${initial}</span>
        <span class="team-name">${safeName}</span>
      </div>
    `;
  }

  return `
    <div class="team-identity ${compactClass}">
      <span class="team-logo team-logo-fallback">${initial}</span>
      <span class="team-name">${safeName}</span>
    </div>
  `;
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function buildSeasonOptions() {
  const current = getCurrentSeasonStart();
  state.seasonStart = current;

  for (let year = current; year >= current - 8; year -= 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = `${year}/${year + 1}`;
    refs.seasonSelect.appendChild(option);
  }

  refs.seasonSelect.value = String(current);
}

function renderMenuTabs(container, items, selectedValue, onClick, className) {
  container.innerHTML = "";

  items.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${className} ${item.value === selectedValue ? "active" : ""}`.trim();
    button.textContent = item.label;
    button.addEventListener("click", () => onClick(item.value));
    container.appendChild(button);
  });
}

function scrollTabs(container, direction = 1) {
  const delta = container.clientWidth * 0.65 * direction;
  container.scrollBy({ left: delta, behavior: "smooth" });
}

function wireScrollButtons() {
  refs.campionatiPrev.addEventListener("click", () => scrollTabs(refs.campionatiTabs, -1));
  refs.campionatiNext.addEventListener("click", () => scrollTabs(refs.campionatiTabs, 1));
  refs.giornatePrev.addEventListener("click", () => scrollTabs(refs.giornateTabs, -1));
  refs.giornateNext.addEventListener("click", () => scrollTabs(refs.giornateTabs, 1));
}

function getAvailableFasi() {
  const set = new Set();
  state.dataset.partite.forEach((p) => set.add(safeText(p.fase, "Fase")));
  state.dataset.classifiche.forEach((c) => set.add(safeText(c.fase, "Fase")));
  return Array.from(set);
}

function getAvailableGiornate(fase) {
  const set = new Set();
  state.dataset.partite
    .filter((p) => !fase || safeText(p.fase, "") === fase)
    .forEach((p) => set.add(safeText(p.giornata, "")));
  return sortByLabelNumber(Array.from(set).filter(Boolean));
}

function getAvailableGironi(fase) {
  const set = new Set();
  state.dataset.partite
    .filter((p) => !fase || safeText(p.fase, "") === fase)
    .forEach((p) => set.add(safeText(p.girone, "")));

  state.dataset.classifiche
    .filter((c) => !fase || safeText(c.fase, "") === fase)
    .forEach((c) => set.add(safeText(c.girone, "")));

  return sortByLabelNumber(Array.from(set).filter(Boolean));
}

function ensureMenuDefaults() {
  const fasi = getAvailableFasi();
  if (!fasi.length) {
    state.selectedFase = "";
    state.selectedGiornata = "";
    state.selectedGirone = "";
    return;
  }

  if (!fasi.includes(state.selectedFase)) {
    state.selectedFase = fasi[0];
  }

  const giornate = getAvailableGiornate(state.selectedFase);
  if (giornate.length) {
    if (!giornate.includes(state.selectedGiornata)) {
      state.selectedGiornata = giornate[giornate.length - 1];
    }
  } else {
    state.selectedGiornata = "";
  }

  const gironi = getAvailableGironi(state.selectedFase);
  if (gironi.length) {
    if (!gironi.includes(state.selectedGirone)) {
      state.selectedGirone = gironi[0];
    }
  } else {
    state.selectedGirone = "";
  }
}

function renderMenus() {
  renderMenuTabs(
    refs.campionatiTabs,
    state.campionati.map((c) => ({ value: c.id, label: c.nome })),
    state.selectedCampionatoId,
    async (value) => {
      if (state.selectedCampionatoId === value) return;
      state.selectedCampionatoId = value;
      await loadCampionatoDetails(value);
    },
    "menu-tab menu-tab-campionato"
  );

  renderMenuTabs(
    refs.viewTabs,
    [
      { value: "partite", label: "Partite" },
      { value: "classifiche", label: "Classifiche" },
    ],
    state.selectedView,
    (value) => {
      state.selectedView = value;
      renderContentSections();
    },
    "menu-tab menu-tab-view"
  );

  const fasi = getAvailableFasi();
  renderMenuTabs(
    refs.faseTabs,
    fasi.map((fase) => ({ value: fase, label: fase.toUpperCase() })),
    state.selectedFase,
    (value) => {
      state.selectedFase = value;
      state.selectedGiornata = "";
      state.selectedGirone = "";
      ensureMenuDefaults();
      renderMenus();
      renderAllData();
    },
    "menu-tab menu-tab-phase"
  );

  const giornate = getAvailableGiornate(state.selectedFase);
  renderMenuTabs(
    refs.giornateTabs,
    giornate.map((giornata) => ({ value: giornata, label: giornata.toUpperCase() })),
    state.selectedGiornata,
    (value) => {
      state.selectedGiornata = value;
      renderMenus();
      renderAllData();
    },
    "menu-tab menu-tab-giornata"
  );

  const gironi = getAvailableGironi(state.selectedFase);
  renderMenuTabs(
    refs.gironiTabs,
    gironi.map((girone) => ({ value: girone, label: girone.toUpperCase() })),
    state.selectedGirone,
    (value) => {
      state.selectedGirone = value;
      renderMenus();
      renderAllData();
    },
    "menu-tab menu-tab-girone"
  );
}

function filterPartite() {
  return state.dataset.partite.filter((p) => {
    if (state.selectedFase && safeText(p.fase, "") !== state.selectedFase) return false;
    if (state.selectedGiornata && safeText(p.giornata, "") !== state.selectedGiornata) return false;
    if (state.selectedGirone && safeText(p.girone, "") !== state.selectedGirone) return false;
    return true;
  });
}

function filterClassifiche() {
  return state.dataset.classifiche.filter((c) => {
    if (state.selectedFase && safeText(c.fase, "") !== state.selectedFase) return false;
    if (state.selectedGirone && safeText(c.girone, "") !== state.selectedGirone) return false;
    return true;
  });
}

function renderClassifiche(classifiche) {
  refs.classificheContainer.innerHTML = "";

  if (!classifiche.length) {
    refs.classificheContainer.innerHTML = '<div class="empty">Classifica non disponibile per i filtri selezionati.</div>';
    return;
  }

  classifiche.forEach((gruppo) => {
    const card = document.createElement("div");
    card.className = "classifica-card card border mb-3";

    card.innerHTML = `
      <div class="classifica-header card-header">${escapeHtml(safeText(gruppo.fase, "Fase"))} - ${escapeHtml(safeText(gruppo.girone, "Girone"))}</div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0 classifica-table fir-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Squadra</th>
              <th>Pt</th>
              <th>PG</th>
              <th>V</th>
              <th>N</th>
              <th>P</th>
              <th>Diff</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    `;

    const tbody = card.querySelector("tbody");

    (gruppo.righe || []).forEach((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${row.posizione ?? ""}</td>
        <td>${renderTeamIdentity(row.squadra, row.logo_url)}</td>
        <td>${row.punteggio ?? 0}</td>
        <td>${row.partite_giocate ?? 0}</td>
        <td>${row.partite_vinte ?? 0}</td>
        <td>${row.partite_pareggiate ?? 0}</td>
        <td>${row.partite_perse ?? 0}</td>
        <td>${row.punti_diff ?? 0}</td>
      `;
      tbody.appendChild(tr);
    });

    refs.classificheContainer.appendChild(card);
  });
}

function renderRisultati(partite) {
  refs.risultatiContainer.innerHTML = "";

  if (!partite.length) {
    refs.risultatiContainer.innerHTML = '<div class="empty">Nessun risultato disponibile con i filtri selezionati.</div>';
    return;
  }

  const rows = partite
    .map((p) => {
      const giornata = escapeHtml(safeText(p.giornata, "-"));
      const dataOra = escapeHtml(`${safeText(p.data, "")}${p.ora ? " " + p.ora : ""}`.trim() || "-");
      const home = escapeHtml(safeText(p.home_nome, "Home"));
      const guest = escapeHtml(safeText(p.guest_nome, "Guest"));
      const score = escapeHtml(safeText(p.punteggio, "-").replace(":", " - "));

      return `
        <tr>
          <td class="text-nowrap">${giornata}</td>
          <td class="text-nowrap">${dataOra}</td>
          <td>${home}</td>
          <td class="text-center fw-bold text-primary">${score}</td>
          <td>${guest}</td>
        </tr>
      `;
    })
    .join("");

  refs.risultatiContainer.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm table-striped align-middle mb-0 fir-table">
        <thead>
          <tr>
            <th>Giornata</th>
            <th>Data/Ora</th>
            <th>Casa</th>
            <th class="text-center">Risultato</th>
            <th>Ospite</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderPartite(partite) {
  refs.partiteContainer.innerHTML = "";

  if (!partite.length) {
    refs.partiteContainer.innerHTML = '<div class="empty">Nessuna partita disponibile con i filtri selezionati.</div>';
    return;
  }

  partite.forEach((p) => {
    const giornata = escapeHtml(safeText(p.giornata, "Giornata"));
    const dataOra = escapeHtml(`${safeText(p.data, "")}${p.ora ? " " + p.ora : ""}`.trim() || "-");
    const score = escapeHtml(safeText(p.punteggio, "-").replace(":", " - "));
    const campo = escapeHtml(safeText(p.campo, "Campo non indicato"));
    const arbitro = escapeHtml(safeText(p.arbitro, "Arbitro non indicato"));
    const esito = escapeHtml(safeText(p.esito, "Programm.") || "Programm.");

    const item = document.createElement("article");
    item.className = "col-xl-6";
    item.innerHTML = `
      <div class="card h-100 match-card border">
        <div class="card-body d-grid gap-2">
          <div class="match-head">
            <span class="badge text-bg-light border">${giornata}</span>
            <span>${dataOra}</span>
          </div>
          <div class="match-body">
            <div class="match-teams">
              ${renderTeamIdentity(p.home_nome, p.home_logo_url, true)}
              ${renderTeamIdentity(p.guest_nome, p.guest_logo_url, true)}
            </div>
            <div class="match-score">${score}</div>
          </div>
          <div class="match-meta"><i class="bi bi-geo-alt me-1"></i>${campo}</div>
          <div class="match-meta"><i class="bi bi-person-badge me-1"></i>${arbitro}</div>
          <div class="match-meta"><i class="bi bi-info-circle me-1"></i>${esito}</div>
        </div>
      </div>
    `;

    refs.partiteContainer.appendChild(item);
  });
}

function renderContentSections() {
  const showClassifiche = state.selectedView === "classifiche";
  refs.classificheSection.style.display = showClassifiche ? "block" : "none";
  refs.partiteSection.style.display = showClassifiche ? "none" : "block";
}

function renderEmptySearchMessage(message) {
  refs.teamSearchResults.innerHTML = `<div class="empty">${escapeHtml(message)}</div>`;
}

function findTeamsInClassifiche(queryText) {
  const q = normalizeText(queryText);
  if (!q) return [];

  const entries = [];
  state.dataset.classifiche.forEach((gruppo) => {
    (gruppo.righe || []).forEach((row) => {
      const name = safeText(row.squadra, "");
      if (!name) return;
      if (!normalizeText(name).includes(q)) return;

      entries.push({
        squadra: name,
        logo_url: row.logo_url,
        fase: safeText(gruppo.fase, "Fase"),
        girone: safeText(gruppo.girone, "Girone"),
        posizione: row.posizione ?? "-",
        punti: row.punteggio ?? "-",
      });
    });
  });

  const uniqueMap = new Map();
  entries.forEach((item) => {
    const key = `${item.squadra}|${item.fase}|${item.girone}`;
    if (!uniqueMap.has(key)) uniqueMap.set(key, item);
  });

  return Array.from(uniqueMap.values());
}

function getRecentMatchesForTeam(teamName, fase, girone, limit = 5) {
  const filtered = state.dataset.partite
    .filter((p) => {
      const home = safeText(p.home_nome, "");
      const guest = safeText(p.guest_nome, "");
      if (home !== teamName && guest !== teamName) return false;
      if (fase && safeText(p.fase, "") !== fase) return false;
      if (girone && safeText(p.girone, "") !== girone) return false;
      return true;
    })
    .sort((a, b) => parseItalianDateTime(b.data, b.ora) - parseItalianDateTime(a.data, a.ora));

  return filtered.slice(0, limit);
}

function renderTeamSearchResults(entries) {
  if (!entries.length) {
    renderEmptySearchMessage("Nessuna squadra trovata in questo campionato.");
    return;
  }

  const cards = entries
    .map((entry) => {
      const teamHeader = renderTeamIdentity(entry.squadra, entry.logo_url, false);
      const recentMatches = getRecentMatchesForTeam(entry.squadra, entry.fase, entry.girone, 5);

      const matchesHtml = recentMatches.length
        ? recentMatches
            .map((m) => {
              const mDate = escapeHtml(`${safeText(m.data, "")}${m.ora ? " " + m.ora : ""}`.trim());
              const score = escapeHtml(safeText(m.punteggio, "-").replace(":", " - "));
              const home = escapeHtml(safeText(m.home_nome, "Home"));
              const guest = escapeHtml(safeText(m.guest_nome, "Guest"));
              return `
                <li class="list-group-item px-0 py-2 border-0 border-bottom">
                  <div class="d-flex justify-content-between gap-2 small text-secondary">
                    <span>${mDate}</span>
                    <span>${escapeHtml(safeText(m.giornata, ""))}</span>
                  </div>
                  <div class="fw-semibold">${home} <span class="text-primary mx-1">${score}</span> ${guest}</div>
                </li>
              `;
            })
            .join("")
        : '<li class="list-group-item px-0 py-2 border-0">Nessuna partita disponibile.</li>';

      return `
        <div class="card border team-search-result mb-3">
          <div class="card-body">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              ${teamHeader}
              <span class="badge text-bg-light border">${escapeHtml(entry.fase)} - ${escapeHtml(entry.girone)}</span>
            </div>

            <div class="row g-2 mb-2">
              <div class="col-md-6">
                <div class="small text-secondary">Posizione nel girone</div>
                <div class="fw-bold fs-5">${escapeHtml(String(entry.posizione))}</div>
              </div>
              <div class="col-md-6">
                <div class="small text-secondary">Punteggio in classifica</div>
                <div class="fw-bold fs-5 text-primary">${escapeHtml(String(entry.punti))}</div>
              </div>
            </div>

            <div class="small fw-semibold mb-1">Ultime partite</div>
            <ul class="list-group list-group-flush">${matchesHtml}</ul>
          </div>
        </div>
      `;
    })
    .join("");

  refs.teamSearchResults.innerHTML = cards;
}

function runTeamSearch() {
  const query = safeText(refs.teamSearchInput.value, "");
  if (!query) {
    renderEmptySearchMessage("Inserisci il nome di una squadra e premi Cerca.");
    return;
  }

  if (!state.dataset.classifiche.length && !state.dataset.partite.length) {
    renderEmptySearchMessage("Carica prima un campionato.");
    return;
  }

  const teams = findTeamsInClassifiche(query);
  renderTeamSearchResults(teams);
}

function renderAllData() {
  const partite = filterPartite();
  const classifiche = filterClassifiche();

  renderClassifiche(classifiche);
  renderRisultati(partite);
  renderPartite(partite);
  renderContentSections();
}

async function loadCampionati() {
  updateStatus("Caricamento campionati...");
  const payload = await fetchJson(`/api/campionati?season_start=${state.seasonStart}`);

  state.campionati = payload.items || [];
  refs.campionatiCount.textContent = String(state.campionati.length);

  if (!state.campionati.length) {
    state.selectedCampionatoId = null;
    refs.selectedCampionatoTitle.textContent = "Nessun campionato disponibile";
    refs.selectedCampionatoMeta.textContent = "";
    refs.classificheContainer.innerHTML = '<div class="empty">Nessuna classifica disponibile.</div>';
    refs.risultatiContainer.innerHTML = '<div class="empty">Nessun risultato disponibile.</div>';
    refs.partiteContainer.innerHTML = '<div class="empty">Nessuna partita disponibile.</div>';
    renderEmptySearchMessage("Nessun campionato disponibile.");
    renderMenus();
    updateStatus("Nessun campionato trovato");
    return;
  }

  if (!state.selectedCampionatoId || !state.campionati.some((c) => c.id === state.selectedCampionatoId)) {
    state.selectedCampionatoId = state.campionati[0].id;
  }

  renderMenus();
  await loadCampionatoDetails(state.selectedCampionatoId);
}

async function loadCampionatoDetails(campionatoId) {
  updateStatus("Caricamento dettagli campionato...");

  const campionato = state.campionati.find((c) => c.id === campionatoId);

  const [classifichePayload, partitePayload] = await Promise.all([
    fetchJson(`/api/campionati/${campionatoId}/classifiche?season_start=${state.seasonStart}`),
    fetchJson(`/api/campionati/${campionatoId}/partite?season_start=${state.seasonStart}`),
  ]);

  state.dataset.partite = partitePayload.items || [];
  state.dataset.classifiche = classifichePayload.items || [];

  ensureMenuDefaults();
  renderMenus();
  renderAllData();

  refs.selectedCampionatoTitle.textContent = campionato ? campionato.nome : `Campionato ${campionatoId}`;
  refs.selectedCampionatoMeta.textContent = `Stagione ${state.seasonStart}/${state.seasonStart + 1} | Partite: ${partitePayload.count} | Gruppi classifica: ${classifichePayload.count}`;

  renderEmptySearchMessage("Inserisci il nome di una squadra e premi Cerca.");

  updateStatus("Dati aggiornati");
}

async function bootstrap() {
  try {
    buildSeasonOptions();
    wireScrollButtons();

    refs.seasonSelect.addEventListener("change", async () => {
      state.seasonStart = Number(refs.seasonSelect.value);
      state.selectedCampionatoId = null;
      state.selectedFase = "";
      state.selectedGiornata = "";
      state.selectedGirone = "";
      await loadCampionati();
    });

    refs.reloadButton.addEventListener("click", async () => {
      await loadCampionati();
    });

    refs.teamSearchButton.addEventListener("click", () => {
      runTeamSearch();
    });

    refs.teamSearchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        runTeamSearch();
      }
    });

    await loadCampionati();
  } catch (error) {
    console.error(error);
    updateStatus(`Errore: ${error.message}`);
    refs.classificheContainer.innerHTML = '<div class="empty">Errore nel caricamento classifiche.</div>';
    refs.risultatiContainer.innerHTML = '<div class="empty">Errore nel caricamento risultati.</div>';
    refs.partiteContainer.innerHTML = '<div class="empty">Errore nel caricamento partite.</div>';
  }
}

bootstrap();
