const STORAGE_KEY = "bonaire-dive-log-v1";
const MAP_BOUNDS = [
  [11.93, -68.41],
  [12.34, -68.18]
];

const state = {
  sites: [],
  divesBySite: {},
  trips: [],
  selectedSiteId: null,
  isAddSiteMode: false,
  newestFirst: true,
  activeTripId: "all",
  hideVisitedSites: false
};

const elements = {
  addSiteModeButton: document.querySelector("#addSiteModeButton"),
  addSitePanel: document.querySelector("#addSitePanel"),
  activeTripBadge: document.querySelector("#activeTripBadge"),
  activeTripSelect: document.querySelector("#activeTripSelect"),
  activeTripSummary: document.querySelector("#activeTripSummary"),
  customSiteCount: document.querySelector("#customSiteCount"),
  diveDate: document.querySelector("#diveDate"),
  diveForm: document.querySelector("#diveForm"),
  diveHistory: document.querySelector("#diveHistory"),
  diveNotes: document.querySelector("#diveNotes"),
  exportButton: document.querySelector("#exportButton"),
  historySortButton: document.querySelector("#historySortButton"),
  hideVisitedButton: document.querySelector("#hideVisitedButton"),
  importInput: document.querySelector("#importInput"),
  mapStatus: document.querySelector("#mapStatus"),
  newSiteArea: document.querySelector("#newSiteArea"),
  newSiteName: document.querySelector("#newSiteName"),
  recenterButton: document.querySelector("#recenterButton"),
  resetButton: document.querySelector("#resetButton"),
  saveDiveButton: document.querySelector("#saveDiveButton"),
  selectedSiteCount: document.querySelector("#selectedSiteCount"),
  selectedSiteMeta: document.querySelector("#selectedSiteMeta"),
  selectedSiteName: document.querySelector("#selectedSiteName"),
  siteList: document.querySelector("#siteList"),
  siteSearch: document.querySelector("#siteSearch"),
  totalDives: document.querySelector("#totalDives"),
  tripCount: document.querySelector("#tripCount"),
  tripEnd: document.querySelector("#tripEnd"),
  tripForm: document.querySelector("#tripForm"),
  tripName: document.querySelector("#tripName"),
  tripStart: document.querySelector("#tripStart"),
  visibleSiteCount: document.querySelector("#visibleSiteCount"),
  visitedSites: document.querySelector("#visitedSites")
};

const map = L.map("map", {
  zoomControl: false,
  minZoom: 11
});

L.control.zoom({ position: "bottomright" }).addTo(map);

map.fitBounds(MAP_BOUNDS);
map.setMaxBounds(MAP_BOUNDS);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

const markersBySiteId = new Map();

initialize();

function initialize() {
  hydrateState();
  renderAll();
  bindEvents();
  elements.diveDate.value = todayAsInputValue();
}

function hydrateState() {
  const storedState = loadState();
  const starterSites = window.BONAIRE_SITES.map((site) => ({
    ...site,
    isCustom: false
  }));

  const customSites = Array.isArray(storedState.customSites)
    ? storedState.customSites.map((site) => ({ ...site, isCustom: true }))
    : [];

  state.sites = [...starterSites, ...customSites].sort((left, right) =>
    left.name.localeCompare(right.name)
  );
  state.divesBySite = storedState.divesBySite || {};
  state.trips = Array.isArray(storedState.trips) ? storedState.trips : [];
  state.activeTripId = resolveActiveTripId(storedState.activeTripId);
  state.hideVisitedSites = Boolean(storedState.hideVisitedSites);
}

function bindEvents() {
  elements.diveForm.addEventListener("submit", handleDiveSubmit);
  elements.siteSearch.addEventListener("input", renderSiteList);
  elements.recenterButton.addEventListener("click", () => map.fitBounds(MAP_BOUNDS));
  elements.addSiteModeButton.addEventListener("click", toggleAddSiteMode);
  elements.exportButton.addEventListener("click", exportData);
  elements.importInput.addEventListener("change", importData);
  elements.resetButton.addEventListener("click", resetData);
  elements.historySortButton.addEventListener("click", toggleHistorySort);
  elements.hideVisitedButton.addEventListener("click", toggleHideVisitedSites);
  elements.tripForm.addEventListener("submit", handleTripSubmit);
  elements.activeTripSelect.addEventListener("change", handleActiveTripChange);
  map.on("click", handleMapClickForCustomSite);
}

function renderAll() {
  clearSelectedSiteIfHidden();
  renderTripControls();
  renderMarkers();
  renderSelectedSite();
  renderSiteList();
  renderHistory();
  renderStats();
  renderModeState();
}

function renderMarkers() {
  const visibleSites = getVisibleSites();
  const activeSiteIds = new Set(visibleSites.map((site) => site.id));

  markersBySiteId.forEach((marker, siteId) => {
    if (!activeSiteIds.has(siteId)) {
      map.removeLayer(marker);
      markersBySiteId.delete(siteId);
    }
  });

  visibleSites.forEach((site) => {
    const marker = markersBySiteId.get(site.id);
    const diveCount = getDiveCount(site.id);

    if (!marker) {
      const createdMarker = L.marker([site.lat, site.lng], {
        icon: buildMarkerIcon(site.id === state.selectedSiteId, diveCount)
      })
        .addTo(map)
        .on("click", () => selectSite(site.id));

      createdMarker.bindPopup(buildPopupHtml(site, diveCount));
      markersBySiteId.set(site.id, createdMarker);
      return;
    }

    marker.setIcon(buildMarkerIcon(site.id === state.selectedSiteId, diveCount));
    marker.setPopupContent(buildPopupHtml(site, diveCount));
  });
}

function renderSiteList() {
  const visibleSites = getVisibleSites();

  elements.visibleSiteCount.textContent = `${visibleSites.length} shown`;
  elements.siteList.innerHTML = "";

  if (!visibleSites.length) {
    const message = state.hideVisitedSites
      ? `No sites left to dive in ${getActiveTripLabel().toLowerCase()}.`
      : "No dive sites match that search.";
    elements.siteList.appendChild(buildEmptyState(message));
    return;
  }

  visibleSites.forEach((site) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const count = getDiveCount(site.id);

    button.type = "button";
    button.className = "site-item-button";
    if (site.id === state.selectedSiteId) {
      button.classList.add("is-selected");
    }

    button.innerHTML = `
      <div class="site-name-row">
        <strong>${escapeHtml(site.name)}</strong>
        <span class="site-item-badge">${count} dive${count === 1 ? "" : "s"}</span>
      </div>
      <div class="site-meta-row">
        <span>${escapeHtml(site.area || "Custom site")}</span>
        <span>${site.isCustom ? "Custom" : "Starter list"}</span>
      </div>
    `;

    button.addEventListener("click", () => {
      selectSite(site.id);
      map.flyTo([site.lat, site.lng], 14, { duration: 0.6 });
    });

    item.appendChild(button);
    elements.siteList.appendChild(item);
  });
}

function renderSelectedSite() {
  const site = getSelectedSite();

  if (!site) {
    elements.selectedSiteName.textContent = "Choose a dive site";
    elements.selectedSiteCount.textContent = "0 dives";
    elements.selectedSiteMeta.textContent = `Select a marker on the map to start logging dive dates for ${getActiveTripLabel().toLowerCase()}.`;
    elements.saveDiveButton.disabled = true;
    return;
  }

  const count = getDiveCount(site.id);
  elements.selectedSiteName.textContent = site.name;
  elements.selectedSiteCount.textContent = `${count} dive${count === 1 ? "" : "s"}`;
  elements.selectedSiteMeta.textContent =
    `${site.area || "Custom site"}${site.isCustom ? " · Added by you" : ""} · Logging to ${getActiveTripLabel()}`;
  elements.saveDiveButton.disabled = false;
}

function renderHistory() {
  const site = getSelectedSite();
  elements.diveHistory.innerHTML = "";
  elements.historySortButton.textContent = state.newestFirst ? "Newest first" : "Oldest first";

  if (!site) {
    elements.diveHistory.appendChild(
      buildEmptyState("Choose a site to see the dive dates you have logged there.")
    );
    return;
  }

  const entries = [...getDiveEntries(site.id)].sort((left, right) =>
    state.newestFirst
      ? right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt)
      : left.date.localeCompare(right.date) || left.createdAt.localeCompare(right.createdAt)
  );

  if (!entries.length) {
    elements.diveHistory.appendChild(
      buildEmptyState("No dives logged for this site yet. Add the first one above.")
    );
    return;
  }

  entries.forEach((entry) => {
    const item = document.createElement("li");
    item.className = "history-item";
    item.innerHTML = `
      <div class="history-item-top">
        <div>
          <strong>${formatDate(entry.date)}</strong>
          <div class="history-meta">Logged for ${escapeHtml(site.name)} · ${escapeHtml(getTripName(entry.tripId))}</div>
        </div>
        <button class="delete-entry-button" type="button">Delete</button>
      </div>
      ${entry.notes ? `<p class="history-notes">${escapeHtml(entry.notes)}</p>` : ""}
    `;

    item.querySelector(".delete-entry-button").addEventListener("click", () => {
      removeDiveEntry(site.id, entry.id);
    });

    elements.diveHistory.appendChild(item);
  });
}

function renderStats() {
  const allEntries = getAllScopedEntries();
  const visitedSites = state.sites.filter((site) => getDiveCount(site.id) > 0).length;
  const customSites = state.sites.filter((site) => site.isCustom).length;

  elements.totalDives.textContent = String(allEntries.length);
  elements.visitedSites.textContent = String(visitedSites);
  elements.customSiteCount.textContent = String(customSites);
  elements.tripCount.textContent = String(state.trips.length);
}

function renderModeState() {
  elements.addSitePanel.classList.toggle("hidden", !state.isAddSiteMode);
  elements.addSiteModeButton.textContent = state.isAddSiteMode ? "Exit add-site mode" : "Add custom site";
  elements.hideVisitedButton.textContent = state.hideVisitedSites ? "Show dove sites" : "Hide dove sites";
  elements.mapStatus.textContent = buildMapStatusMessage();
}

function selectSite(siteId) {
  state.selectedSiteId = siteId;
  renderMarkers();
  renderSiteList();
  renderSelectedSite();
  renderHistory();

  const marker = markersBySiteId.get(siteId);
  if (marker) {
    marker.openPopup();
  }
}

function handleDiveSubmit(event) {
  event.preventDefault();

  const site = getSelectedSite();
  const date = elements.diveDate.value;
  const notes = elements.diveNotes.value.trim();

  if (!site || !date) {
    return;
  }

  const entry = {
    id: createEntryId(),
    date,
    notes,
    createdAt: new Date().toISOString(),
    tripId: state.activeTripId === "all" ? null : state.activeTripId
  };

  const existingEntries = state.divesBySite[site.id] || [];
  state.divesBySite[site.id] = [...existingEntries, entry];
  persistState();

  elements.diveNotes.value = "";
  renderAll();
}

function toggleAddSiteMode() {
  state.isAddSiteMode = !state.isAddSiteMode;
  renderModeState();
}

function handleMapClickForCustomSite(event) {
  if (!state.isAddSiteMode) {
    return;
  }

  const name = elements.newSiteName.value.trim();
  const area = elements.newSiteArea.value.trim();

  if (!name) {
    elements.mapStatus.textContent = "Add a site name first, then click the map.";
    elements.newSiteName.focus();
    return;
  }

  const customSite = {
    id: `custom-${slugify(name)}-${Date.now()}`,
    name,
    area: area || "Custom site",
    lat: Number(event.latlng.lat.toFixed(5)),
    lng: Number(event.latlng.lng.toFixed(5)),
    isCustom: true
  };

  state.sites = [...state.sites, customSite].sort((left, right) =>
    left.name.localeCompare(right.name)
  );
  persistState();

  state.isAddSiteMode = false;
  elements.newSiteName.value = "";
  elements.newSiteArea.value = "";
  selectSite(customSite.id);
  renderAll();
  map.flyTo([customSite.lat, customSite.lng], 14, { duration: 0.6 });
}

function toggleHistorySort() {
  state.newestFirst = !state.newestFirst;
  elements.historySortButton.textContent = state.newestFirst ? "Newest first" : "Oldest first";
  renderHistory();
}

function toggleHideVisitedSites() {
  state.hideVisitedSites = !state.hideVisitedSites;
  persistState();
  renderAll();
}

function handleTripSubmit(event) {
  event.preventDefault();

  const name = elements.tripName.value.trim();
  const startDate = elements.tripStart.value;
  const endDate = elements.tripEnd.value;

  if (!name) {
    return;
  }

  const trip = {
    id: `trip-${slugify(name)}-${Date.now()}`,
    name,
    startDate: startDate || "",
    endDate: endDate || "",
    createdAt: new Date().toISOString()
  };

  state.trips = [...state.trips, trip].sort((left, right) =>
    (right.startDate || right.createdAt).localeCompare(left.startDate || left.createdAt)
  );
  state.activeTripId = trip.id;
  persistState();

  elements.tripForm.reset();
  renderAll();
}

function handleActiveTripChange(event) {
  state.activeTripId = resolveActiveTripId(event.target.value);
  persistState();
  renderAll();
}

function removeDiveEntry(siteId, entryId) {
  state.divesBySite[siteId] = (state.divesBySite[siteId] || []).filter(
    (entry) => entry.id !== entryId
  );
  persistState();
  renderAll();
}

function exportData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    customSites: state.sites.filter((site) => site.isCustom),
    divesBySite: state.divesBySite,
    trips: state.trips,
    activeTripId: state.activeTripId,
    hideVisitedSites: state.hideVisitedSites
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bonaire-dive-log-${todayAsInputValue()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files?.[0];
  if (!file) {
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const customSites = Array.isArray(parsed.customSites) ? parsed.customSites : [];
      const divesBySite = parsed.divesBySite && typeof parsed.divesBySite === "object"
        ? parsed.divesBySite
        : {};
      const trips = Array.isArray(parsed.trips) ? parsed.trips : [];

      const starterSites = window.BONAIRE_SITES.map((site) => ({
        ...site,
        isCustom: false
      }));

      state.sites = [...starterSites, ...customSites.map((site) => ({ ...site, isCustom: true }))].sort(
        (left, right) => left.name.localeCompare(right.name)
      );
      state.divesBySite = divesBySite;
      state.trips = trips;
      state.activeTripId = resolveActiveTripId(parsed.activeTripId);
      state.hideVisitedSites = Boolean(parsed.hideVisitedSites);
      state.selectedSiteId = null;
      persistState();
      renderAll();
    } catch (error) {
      window.alert("That file could not be imported. Please use a Bonaire Dive Log export.");
    } finally {
      event.target.value = "";
    }
  };

  reader.readAsText(file);
}

function resetData() {
  const confirmed = window.confirm(
    "Reset all logged dive days and custom sites? This cannot be undone."
  );

  if (!confirmed) {
    return;
  }

  localStorage.removeItem(STORAGE_KEY);
  state.selectedSiteId = null;
  state.isAddSiteMode = false;
  hydrateState();
  renderAll();
}

function persistState() {
  const payload = {
    customSites: state.sites.filter((site) => site.isCustom),
    divesBySite: state.divesBySite,
    trips: state.trips,
    activeTripId: state.activeTripId,
    hideVisitedSites: state.hideVisitedSites
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    return {};
  }
}

function getSelectedSite() {
  return state.sites.find((site) => site.id === state.selectedSiteId) || null;
}

function getDiveCount(siteId) {
  return getDiveEntries(siteId).length;
}

function getDiveEntries(siteId) {
  const entries = state.divesBySite[siteId] || [];

  if (state.activeTripId === "all") {
    return entries;
  }

  return entries.filter((entry) => entry.tripId === state.activeTripId);
}

function getAllScopedEntries() {
  return Object.keys(state.divesBySite).flatMap((siteId) => getDiveEntries(siteId));
}

function getVisibleSites() {
  const searchTerm = elements.siteSearch.value.trim().toLowerCase();

  return state.sites.filter((site) => {
    if (searchTerm && ![site.name, site.area].join(" ").toLowerCase().includes(searchTerm)) {
      return false;
    }

    if (state.hideVisitedSites && getDiveCount(site.id) > 0) {
      return false;
    }

    return true;
  });
}

function renderTripControls() {
  elements.activeTripSelect.innerHTML = "";

  const allTripsOption = document.createElement("option");
  allTripsOption.value = "all";
  allTripsOption.textContent = "All trips";
  elements.activeTripSelect.appendChild(allTripsOption);

  state.trips.forEach((trip) => {
    const option = document.createElement("option");
    option.value = trip.id;
    option.textContent = buildTripOptionLabel(trip);
    elements.activeTripSelect.appendChild(option);
  });

  elements.activeTripSelect.value = resolveActiveTripId(state.activeTripId);
  elements.activeTripBadge.textContent = getActiveTripLabel();
  elements.activeTripSummary.textContent =
    state.activeTripId === "all"
      ? "Viewing every logged dive across all trips."
      : `Viewing and logging only ${getActiveTripLabel()}. Hide/show site filtering uses this trip view too.`;
}

function clearSelectedSiteIfHidden() {
  if (!state.selectedSiteId) {
    return;
  }

  const selectedSiteIsVisible = getVisibleSites().some((site) => site.id === state.selectedSiteId);
  if (!selectedSiteIsVisible) {
    state.selectedSiteId = null;
  }
}

function buildMapStatusMessage() {
  if (state.isAddSiteMode) {
    return "Custom site mode is on. Fill in the name, then click the map.";
  }

  if (state.hideVisitedSites) {
    return `Showing only sites you still have not logged in ${getActiveTripLabel().toLowerCase()}.`;
  }

  return `Showing all sites for ${getActiveTripLabel().toLowerCase()}.`;
}

function resolveActiveTripId(candidateId) {
  if (candidateId === "all") {
    return "all";
  }

  return state.trips.some((trip) => trip.id === candidateId) ? candidateId : "all";
}

function getActiveTripLabel() {
  if (state.activeTripId === "all") {
    return "All trips";
  }

  return getTripName(state.activeTripId);
}

function getTripName(tripId) {
  if (!tripId) {
    return "No trip";
  }

  const trip = state.trips.find((item) => item.id === tripId);
  return trip ? trip.name : "Unknown trip";
}

function buildTripOptionLabel(trip) {
  const dates = [trip.startDate, trip.endDate].filter(Boolean);
  return dates.length ? `${trip.name} (${dates.join(" to ")})` : trip.name;
}

function buildPopupHtml(site, count) {
  return `
    <div>
      <p class="popup-site-name">${escapeHtml(site.name)}</p>
      <p class="popup-site-meta">${escapeHtml(site.area || "Custom site")} · ${count} dive${count === 1 ? "" : "s"} in ${escapeHtml(getActiveTripLabel())}</p>
    </div>
  `;
}

function buildMarkerIcon(isSelected, count) {
  const visitedClass = count > 0 ? "is-visited" : "";
  const selectedClass = isSelected ? "is-selected" : "";
  const countMarkup = count > 0 ? `<span class="site-marker-count">${count}</span>` : "";

  return L.divIcon({
    className: "",
    html: `<div class="site-marker ${visitedClass} ${selectedClass}">${countMarkup}</div>`,
    iconSize: [28, 28],
    popupAnchor: [0, -14]
  });
}

function buildEmptyState(message) {
  const item = document.createElement("li");
  item.className = "empty-state";
  item.textContent = message;
  return item;
}

function todayAsInputValue() {
  const now = new Date();
  const timezoneAdjusted = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return timezoneAdjusted.toISOString().slice(0, 10);
}

function formatDate(dateString) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function createEntryId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `entry-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
