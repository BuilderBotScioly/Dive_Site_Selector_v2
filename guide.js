const GUIDE_MAP_BOUNDS = [
  [11.93, -68.41],
  [12.34, -68.18]
];
const DELFINS_RESORT = {
  name: "Delfins Beach Resort",
  lat: 12.1176,
  lng: -68.2844
};
const KLEIN_PICKUP = {
  name: "Central Kralendijk boat pickup",
  lat: 12.1516,
  lng: -68.2762
};

const guideState = {
  selectedSiteId: null,
  islandFilter: "all",
  accessFilter: "all",
  searchTerm: ""
};

const guideElements = {
  accessFilter: document.querySelector("#accessFilter"),
  beginnerSiteCount: document.querySelector("#beginnerSiteCount"),
  detailAccess: document.querySelector("#detailAccess"),
  detailBestFor: document.querySelector("#detailBestFor"),
  detailCurrent: document.querySelector("#detailCurrent"),
  detailDepth: document.querySelector("#detailDepth"),
  detailDifficulty: document.querySelector("#detailDifficulty"),
  detailEntry: document.querySelector("#detailEntry"),
  detailHighlights: document.querySelector("#detailHighlights"),
  detailIsland: document.querySelector("#detailIsland"),
  detailName: document.querySelector("#detailName"),
  detailNote: document.querySelector("#detailNote"),
  detailSummary: document.querySelector("#detailSummary"),
  detailTravel: document.querySelector("#detailTravel"),
  featuredSiteCount: document.querySelector("#featuredSiteCount"),
  guideSearch: document.querySelector("#guideSearch"),
  guideSiteList: document.querySelector("#guideSiteList"),
  islandFilter: document.querySelector("#islandFilter"),
  kleinSiteCount: document.querySelector("#kleinSiteCount"),
  mapHint: document.querySelector("#mapHint"),
  visibleGuideSiteCount: document.querySelector("#visibleGuideSiteCount")
};

const guideMap = L.map("guideMap", {
  zoomControl: false,
  minZoom: 11
});

L.control.zoom({ position: "bottomright" }).addTo(guideMap);
guideMap.fitBounds(GUIDE_MAP_BOUNDS);
guideMap.setMaxBounds(GUIDE_MAP_BOUNDS);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(guideMap);

L.marker([DELFINS_RESORT.lat, DELFINS_RESORT.lng], {
  icon: L.divIcon({
    className: "",
    html: '<div class="resort-marker"></div>',
    iconSize: [18, 18]
  })
})
  .addTo(guideMap)
  .bindPopup("<strong>Delfins Beach Resort</strong><br />Planning starting point");

const guideMarkers = new Map();

initializeGuide();

function initializeGuide() {
  renderGuideStats();
  bindGuideEvents();
  renderGuideMarkers();
  renderGuideSiteList();
  renderGuideDetails();
}

function bindGuideEvents() {
  guideElements.guideSearch.addEventListener("input", (event) => {
    guideState.searchTerm = event.target.value.trim().toLowerCase();
    renderGuideSiteList();
    renderGuideMarkers();
  });

  guideElements.islandFilter.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) {
      return;
    }

    guideState.islandFilter = button.dataset.filter;
    updateActiveChips(guideElements.islandFilter, "[data-filter]", guideState.islandFilter);
    renderGuideSiteList();
    renderGuideMarkers();
  });

  guideElements.accessFilter.addEventListener("click", (event) => {
    const button = event.target.closest("[data-access]");
    if (!button) {
      return;
    }

    guideState.accessFilter = button.dataset.access;
    updateActiveChips(guideElements.accessFilter, "[data-access]", guideState.accessFilter);
    renderGuideSiteList();
    renderGuideMarkers();
  });
}

function renderGuideStats() {
  const sites = window.BONAIRE_GUIDE_SITES;
  guideElements.featuredSiteCount.textContent = String(sites.length);
  guideElements.kleinSiteCount.textContent = String(
    sites.filter((site) => site.island === "Klein Bonaire").length
  );
  guideElements.beginnerSiteCount.textContent = String(
    sites.filter((site) => site.difficulty === "Beginner").length
  );
}

function renderGuideMarkers() {
  const visibleIds = new Set(getVisibleSites().map((site) => site.id));

  guideMarkers.forEach((marker, siteId) => {
    if (!visibleIds.has(siteId)) {
      guideMap.removeLayer(marker);
      guideMarkers.delete(siteId);
    }
  });

  getVisibleSites().forEach((site) => {
    const existing = guideMarkers.get(site.id);

    if (!existing) {
      const marker = L.marker([site.lat, site.lng], {
        icon: buildGuideMarkerIcon(site, site.id === guideState.selectedSiteId)
      })
        .addTo(guideMap)
        .on("click", () => selectGuideSite(site.id));

      marker.bindPopup(buildGuidePopup(site));
      guideMarkers.set(site.id, marker);
      return;
    }

    existing.setIcon(buildGuideMarkerIcon(site, site.id === guideState.selectedSiteId));
    existing.setPopupContent(buildGuidePopup(site));
  });
}

function renderGuideSiteList() {
  const visibleSites = getVisibleSites();

  guideElements.visibleGuideSiteCount.textContent = `${visibleSites.length} shown`;
  guideElements.guideSiteList.innerHTML = "";

  if (!visibleSites.length) {
    guideElements.guideSiteList.appendChild(
      buildGuideEmptyState("No sites match those filters yet.")
    );
    return;
  }

  visibleSites.forEach((site) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "site-list-button";

    if (site.id === guideState.selectedSiteId) {
      button.classList.add("is-selected");
    }

    button.innerHTML = `
      <div class="site-title-row">
        <strong>${escapeHtml(site.name)}</strong>
        <span class="site-badge ${site.difficulty.toLowerCase()}">${escapeHtml(site.difficulty)}</span>
      </div>
      <div class="site-meta-row">
        <span>${escapeHtml(site.island)} · ${escapeHtml(site.area)}</span>
        <span>${escapeHtml(site.access)}</span>
      </div>
    `;

    button.addEventListener("click", () => {
      selectGuideSite(site.id);
      guideMap.flyTo([site.lat, site.lng], 14, { duration: 0.6 });
    });

    item.appendChild(button);
    guideElements.guideSiteList.appendChild(item);
  });
}

function renderGuideDetails() {
  const site = getSelectedGuideSite();

  if (!site) {
    guideElements.detailName.textContent = "Choose a site";
    guideElements.detailDifficulty.textContent = "Planning";
    guideElements.detailDifficulty.className = "difficulty-pill";
    guideElements.detailSummary.textContent =
      "Click a marker on the map to see site name, difficulty, travel notes, and other quick planning details.";
    guideElements.detailIsland.textContent = "-";
    guideElements.detailAccess.textContent = "-";
    guideElements.detailDepth.textContent = "-";
    guideElements.detailCurrent.textContent = "-";
    guideElements.detailHighlights.textContent = "-";
    guideElements.detailBestFor.textContent = "-";
    guideElements.detailEntry.textContent = "-";
    guideElements.detailTravel.textContent = "-";
    guideElements.detailNote.textContent = "-";
    guideElements.mapHint.textContent = "Select a marker to compare logistics.";
    return;
  }

  guideElements.detailName.textContent = site.name;
  guideElements.detailDifficulty.textContent = site.difficulty;
  guideElements.detailDifficulty.className = `difficulty-pill ${site.difficulty.toLowerCase()}`;
  guideElements.detailSummary.textContent = `${site.island} · ${site.area} · ${site.access} access`;
  guideElements.detailIsland.textContent = site.island;
  guideElements.detailAccess.textContent = site.access;
  guideElements.detailDepth.textContent = site.depth;
  guideElements.detailCurrent.textContent = site.current;
  guideElements.detailHighlights.textContent = site.highlights;
  guideElements.detailBestFor.textContent = site.bestFor;
  guideElements.detailEntry.textContent = site.entry;
  guideElements.detailTravel.textContent = buildTravelCopy(site);
  guideElements.detailNote.textContent = site.note;
  guideElements.mapHint.textContent = buildMapHint(site);
}

function selectGuideSite(siteId) {
  guideState.selectedSiteId = siteId;
  renderGuideMarkers();
  renderGuideSiteList();
  renderGuideDetails();

  const marker = guideMarkers.get(siteId);
  if (marker) {
    marker.openPopup();
  }
}

function getVisibleSites() {
  return window.BONAIRE_GUIDE_SITES.filter((site) => {
    if (
      guideState.islandFilter !== "all" &&
      site.island.toLowerCase() !== guideState.islandFilter
    ) {
      return false;
    }

    if (
      guideState.accessFilter !== "all" &&
      site.access.toLowerCase() !== guideState.accessFilter
    ) {
      return false;
    }

    if (!guideState.searchTerm) {
      return true;
    }

    return [
      site.name,
      site.island,
      site.area,
      site.access,
      site.difficulty,
      site.highlights
    ]
      .join(" ")
      .toLowerCase()
      .includes(guideState.searchTerm);
  });
}

function getSelectedGuideSite() {
  return window.BONAIRE_GUIDE_SITES.find((site) => site.id === guideState.selectedSiteId) || null;
}

function updateActiveChips(container, selector, activeValue) {
  container.querySelectorAll(selector).forEach((button) => {
    const buttonValue = button.dataset.filter || button.dataset.access;
    button.classList.toggle("is-active", buttonValue === activeValue);
  });
}

function buildGuideMarkerIcon(site, isSelected) {
  const selectedClass = isSelected ? "is-selected" : "";
  return L.divIcon({
    className: "",
    html: `<div class="guide-marker ${site.difficulty.toLowerCase()} ${selectedClass}"></div>`,
    iconSize: [22, 22],
    popupAnchor: [0, -12]
  });
}

function buildGuidePopup(site) {
  return `
    <div>
      <p class="popup-title">${escapeHtml(site.name)}</p>
      <p class="popup-copy">${escapeHtml(site.difficulty)} · ${escapeHtml(site.access)} · ${escapeHtml(site.island)}</p>
    </div>
  `;
}

function buildGuideEmptyState(message) {
  const item = document.createElement("li");
  item.className = "empty-state";
  item.textContent = message;
  return item;
}

function buildTravelCopy(site) {
  const driveTarget = site.access === "Boat" ? KLEIN_PICKUP : site;
  const driveKm = estimateDriveDistanceKm(DELFINS_RESORT, driveTarget);
  const driveMinutes = estimateDriveMinutes(driveKm, site.access);

  if (site.access === "Boat") {
    const boatKm = haversineKm(KLEIN_PICKUP, site);
    const boatMinutes = Math.max(10, Math.round(boatKm * 6));
    return `About ${formatNumber(driveKm)} km and ${driveMinutes} minutes by car from Delfins to the central Kralendijk pickup area, then roughly ${boatMinutes} minutes by boat to the site.`;
  }

  return `About ${formatNumber(driveKm)} km and ${driveMinutes} minutes by car from Delfins Beach Resort, depending on traffic, tank stops, and your shore-entry setup pace.`;
}

function buildMapHint(site) {
  if (site.access === "Boat") {
    return `Boat site: compare Delfins-to-town transfer, then the short ride over to Klein Bonaire.`;
  }

  return `Shore site: the map is centered so you can compare north versus south driving time from Delfins.`;
}

function estimateDriveDistanceKm(from, to) {
  const direct = haversineKm(from, to);
  const detourFactor = to.lat > 12.2 ? 1.28 : to.lat < 12.07 ? 1.16 : 1.08;
  return Math.max(2.2, direct * detourFactor);
}

function estimateDriveMinutes(distanceKm, accessType) {
  const averageSpeed = accessType === "Boat" ? 34 : 38;
  return Math.max(6, Math.round((distanceKm / averageSpeed) * 60 + 3));
}

function haversineKm(from, to) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

function formatNumber(value) {
  return value.toFixed(1).replace(".0", "");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
