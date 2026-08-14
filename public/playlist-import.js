const LIBRARY_KEY = "kleos_library_songs";
const TRACK_PAGE_SIZE = 10;

const state = {
  playlist: null,
  tracks: [],
  libraryItems: [],
  selected: new Set(),
  tracksRenderedCount: TRACK_PAGE_SIZE
};

let trackScrollObserver = null;
let imageFetchTimer = null;
let loadingMoreTracks = false;
const imagesFetching = new Set();
const imageFetchAttempts = new Map();
const MAX_IMAGE_FETCH_ATTEMPTS = 4;

const els = {
  root: document.getElementById("playlistImportRoot"),
  toastRoot: document.getElementById("toastRoot"),
  homeWaveCanvas: document.getElementById("homeWaveCanvas"),
  decorativeOrbs: Array.from(document.querySelectorAll(".orb"))
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPlaylistIdFromUrl() {
  return new URL(window.location.href).searchParams.get("id")?.trim() || "";
}

function loadLibraryItems() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function refreshLibraryItems() {
  state.libraryItems = loadLibraryItems();
}

function getSongSpotifyId(song) {
  if (song.spotifyId) return String(song.spotifyId);
  const id = String(song.id || "");
  if (id.startsWith("spotify:")) return id.replace(/^spotify:/, "");
  return null;
}

function normalizeMatchKey(title, artist) {
  return `${String(title || "").trim().toLowerCase().replace(/\s+/g, " ")}::${String(artist || "").trim().toLowerCase().replace(/\s+/g, " ")}`;
}

function findLibraryItemForSong(song) {
  const libraryId = toLibraryId(song);
  let item = state.libraryItems.find((entry) => entry.id === libraryId);
  if (item) return item;

  const spotifyId = getSongSpotifyId(song);
  if (spotifyId) {
    item = state.libraryItems.find((entry) => entry.id === `spotify:${spotifyId}`);
    if (item) return item;
  }

  const matchKey = normalizeMatchKey(song.title, song.artist);
  return (
    state.libraryItems.find((entry) => normalizeMatchKey(entry.title, entry.artist) === matchKey) ||
    null
  );
}

function isSongInLibrary(song) {
  return Boolean(findLibraryItemForSong(song));
}

function toLibraryId(song) {
  if (song.source === "spotify" || song.spotifyId || String(song.id || "").startsWith("spotify:")) {
    return `spotify:${song.spotifyId || String(song.id).replace(/^spotify:/, "")}`;
  }
  return `local:${song.id}`;
}

function trackToLibrarySong(track) {
  return {
    id: track.id || `spotify:${track.spotifyId}`,
    spotifyId: track.spotifyId || String(track.id || "").replace(/^spotify:/, ""),
    title: track.title,
    artist: track.artist || (track.artists || []).join(", "),
    source: "spotify",
    localSongId: track.localSongId || null,
    featureVector: track.featureVector || null,
    analysisSource: track.analysisSource || null,
    externalUrl: track.externalUrl || null,
    imageUrl: track.imageUrl || null,
    genres: Array.isArray(track.genres) ? track.genres : []
  };
}

function addSongToLibrary(song, options = {}) {
  if (isSongInLibrary(song)) {
    if (!options.skipToast) showToast(`"${song.title}" is already in Library.`);
    return false;
  }

  const item = {
    id: toLibraryId(song),
    title: song.title,
    artist: song.artist,
    source: "spotify",
    localSongId: song.localSongId || null,
    featureVector: song.featureVector || null,
    analysisSource: song.analysisSource || null,
    externalUrl: song.externalUrl || null,
    imageUrl: song.imageUrl || null,
    genres: Array.isArray(song.genres) ? song.genres : [],
    createdAt: new Date().toISOString()
  };

  upsertLibraryItems([item]);
  refreshLibraryItems();
  if (!options.skipToast) showToast(`Added "${song.title}" to Library.`);
  return true;
}

function removeSongFromLibrary(song, options = {}) {
  const item = findLibraryItemForSong(song);
  if (!item) return false;

  saveLibraryItems(state.libraryItems.filter((entry) => entry.id !== item.id));
  refreshLibraryItems();
  if (!options.skipToast) showToast(`Removed "${song.title}" from Library.`);
  return true;
}

function renderSongAddButton(alreadyAdded) {
  return `
    <button
      type="button"
      class="song-add-btn${alreadyAdded ? " is-added" : ""}"
      aria-label="${alreadyAdded ? "Remove from library" : "Add to library"}"
    >
      <span class="song-add-icon song-add-icon-plus" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18">
          <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
        </svg>
      </span>
      <span class="song-add-icon song-add-icon-check" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18">
          <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    </button>
  `;
}

function bindSongAddButton(button, song, row) {
  button.addEventListener("click", async (event) => {
    event.stopPropagation();
    if (button.classList.contains("is-animating")) return;

    const trackId = getSongSpotifyId(song);
    const inLibrary = isSongInLibrary(song);
    const bulkSelected = Boolean(trackId && state.selected.has(trackId));
    const showingTick = button.classList.contains("is-added");
    button.classList.add("is-animating");
    await new Promise((resolve) => setTimeout(resolve, 260));

    if (showingTick) {
      if (inLibrary) {
        const removed = removeSongFromLibrary(song, { skipToast: true });
        button.classList.remove("is-animating", "is-added");
        button.setAttribute("aria-label", "Add to library");
        row.classList.remove("selected");
        if (trackId) state.selected.delete(trackId);
        if (removed) showToast(`Removed "${song.title}" from Library.`);
        updateSelectionUi();
      } else if (bulkSelected && trackId) {
        state.selected.delete(trackId);
        button.classList.remove("is-animating", "is-added");
        button.setAttribute("aria-label", "Add to library");
        row.classList.remove("bulk-selected");
        updateSelectionUi();
      } else {
        button.classList.remove("is-animating");
      }
      return;
    }

    const added = addSongToLibrary(song, { skipToast: true });
    button.classList.remove("is-animating");
    if (added) {
      button.classList.add("is-added");
      button.setAttribute("aria-label", "Remove from library");
      row.classList.add("selected");
      row.classList.remove("bulk-selected");
      if (trackId) state.selected.delete(trackId);
      updateSelectionUi();
      showToast(`Added "${song.title}" to Library.`);
    }
  });
}

function saveLibraryItems(items) {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(items));
}

function upsertLibraryItems(items) {
  const map = new Map(loadLibraryItems().map((item) => [item.id, item]));
  for (const item of items) {
    if (!item || !item.id) continue;
    const existing = map.get(item.id);
    map.set(
      item.id,
      existing
        ? { ...existing, ...item, imageUrl: item.imageUrl || existing.imageUrl || null }
        : item
    );
  }
  saveLibraryItems(Array.from(map.values()));
}

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");
}

function getTrackDomId(track) {
  return track.spotifyId || String(track.id || "").replace(/^spotify:/, "");
}

function renderTrackCover(track) {
  const coverInitial = escapeHtml((track.title || "♪").charAt(0).toUpperCase());
  if (track.imageUrl) {
    return `<img class="playlist-track-cover" src="${escapeAttr(track.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  return `<div class="playlist-track-cover playlist-track-cover-fallback" aria-hidden="true">${coverInitial}</div>`;
}

function applyTrackCover(row, imageUrl) {
  if (!row || !imageUrl) return;
  const cover = row.querySelector(".playlist-track-cover");
  if (!cover) return;
  if (cover.tagName === "IMG") {
    cover.src = imageUrl;
    return;
  }
  cover.outerHTML = `<img class="playlist-track-cover" src="${escapeAttr(imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`;
}

function scheduleImageFetch() {
  clearTimeout(imageFetchTimer);
  imageFetchTimer = setTimeout(() => {
    const renderedIds = new Set(
      [...document.querySelectorAll(".playlist-track-row")].map((row) => row.getAttribute("data-track-id"))
    );
    const tracksNeedingImages = state.tracks.filter((track) => {
      const trackId = getTrackDomId(track);
      return trackId && renderedIds.has(trackId) && !track.imageUrl && !imagesFetching.has(trackId);
    });
    if (tracksNeedingImages.length) fetchImagesForTracks(tracksNeedingImages);
  }, 80);
}

async function fetchImagesForTracks(tracks) {
  const pending = tracks.filter((track) => {
    const trackId = getTrackDomId(track);
    const attempts = imageFetchAttempts.get(trackId) || 0;
    return trackId && !track.imageUrl && !imagesFetching.has(trackId) && attempts < MAX_IMAGE_FETCH_ATTEMPTS;
  });
  if (!pending.length) return;

  const batch = pending.slice(0, 12);
  batch.forEach((track) => imagesFetching.add(getTrackDomId(track)));

  try {
    const res = await fetch("/api/library/track-images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: batch.map((track) => ({
          id: track.id || `spotify:${track.spotifyId}`,
          spotifyId: getTrackDomId(track),
          title: track.title,
          artist: track.artist || (track.artists || []).join(", "),
          externalUrl: track.externalUrl
        }))
      })
    });
    const data = await res.json();

    if (res.ok) {
      const images = data.images || {};
      for (const track of batch) {
        const trackId = getTrackDomId(track);
        const key = track.id || `spotify:${track.spotifyId}`;
        const imageUrl =
          images[key] ||
          images[`spotify:${track.spotifyId}`] ||
          images[trackId] ||
          null;

        imageFetchAttempts.set(trackId, (imageFetchAttempts.get(trackId) || 0) + 1);

        if (!imageUrl) continue;

        track.imageUrl = imageUrl;
        const stateTrack = state.tracks.find((entry) => getTrackDomId(entry) === trackId);
        if (stateTrack) stateTrack.imageUrl = imageUrl;

        const row = document.querySelector(`.playlist-track-row[data-track-id="${trackId}"]`);
        applyTrackCover(row, imageUrl);
      }
    } else {
      batch.forEach((track) => {
        const trackId = getTrackDomId(track);
        imageFetchAttempts.set(trackId, (imageFetchAttempts.get(trackId) || 0) + 1);
      });
    }
  } catch {
    batch.forEach((track) => {
      const trackId = getTrackDomId(track);
      imageFetchAttempts.set(trackId, (imageFetchAttempts.get(trackId) || 0) + 1);
    });
  } finally {
    batch.forEach((track) => imagesFetching.delete(getTrackDomId(track)));
  }

  const renderedIds = new Set(
    [...document.querySelectorAll(".playlist-track-row")].map((row) => row.getAttribute("data-track-id"))
  );
  const stillMissing = state.tracks.some((track) => {
    const trackId = getTrackDomId(track);
    const attempts = imageFetchAttempts.get(trackId) || 0;
    return trackId && renderedIds.has(trackId) && !track.imageUrl && attempts < MAX_IMAGE_FETCH_ATTEMPTS;
  });
  if (stillMissing) {
    setTimeout(() => scheduleImageFetch(), 1200);
  }
}

function showToast(message) {
  if (!els.toastRoot || !message) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  els.toastRoot.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}

function renderLoading() {
  if (!els.root) return;
  els.root.innerHTML = `
    <div class="loading-state" aria-label="Loading playlist" role="status">
      <div class="loading-spinner" aria-hidden="true"></div>
    </div>
  `;
}

function syncRowAddButton(row, track) {
  const trackId = getTrackDomId(track);
  const song = trackToLibrarySong(track);
  const inLibrary = isSongInLibrary(song);
  const bulkSelected = Boolean(trackId && state.selected.has(trackId));
  const showTick = inLibrary || bulkSelected;

  row.classList.toggle("selected", inLibrary);
  row.classList.toggle("bulk-selected", bulkSelected && !inLibrary);

  const button = row.querySelector(".song-add-btn");
  if (!button) return;
  button.classList.remove("is-animating");
  button.classList.toggle("is-added", showTick);
  if (inLibrary) {
    button.setAttribute("aria-label", "Remove from library");
  } else if (bulkSelected) {
    button.setAttribute("aria-label", "Deselect track");
  } else {
    button.setAttribute("aria-label", "Add to library");
  }
}

function updateSelectionUi() {
  const addBtn = document.getElementById("addSelectedBtn");
  const selectedCount = state.selected.size;
  if (addBtn) {
    addBtn.disabled = selectedCount === 0;
    addBtn.setAttribute(
      "aria-label",
      selectedCount === 0
        ? "Add to library"
        : `Add ${selectedCount} song${selectedCount === 1 ? "" : "s"} to library`
    );
    addBtn.classList.toggle("is-active", selectedCount > 0);
  }

  const selectToggleBtn = document.getElementById("selectToggleBtn");
  if (selectToggleBtn && !selectToggleBtn.classList.contains("is-animating")) {
    const hasSelection = selectedCount > 0;
    selectToggleBtn.classList.toggle("is-clear", hasSelection);
    selectToggleBtn.setAttribute("aria-label", hasSelection ? "Clear selection" : "Select all");
  }

  document.querySelectorAll(".playlist-track-row").forEach((row) => {
    const trackId = row.getAttribute("data-track-id");
    const track = state.tracks.find(
      (entry) =>
        (entry.spotifyId || String(entry.id || "").replace(/^spotify:/, "")) === trackId
    );
    if (track) syncRowAddButton(row, track);
  });
}

function addSelectedToLibrary() {
  const selectedTracks = state.tracks.filter((track) => {
    const trackId = track.spotifyId || String(track.id || "").replace(/^spotify:/, "");
    return state.selected.has(trackId);
  });

  if (!selectedTracks.length) return;

  const libraryItems = selectedTracks.map((track) => ({
    id: track.id || `spotify:${track.spotifyId}`,
    title: track.title,
    artist: track.artist || (track.artists || []).join(", "),
    source: "spotify",
    localSongId: track.localSongId || null,
    featureVector: track.featureVector || null,
    analysisSource: track.analysisSource || null,
    externalUrl: track.externalUrl || null,
    imageUrl: track.imageUrl || null,
    genres: Array.isArray(track.genres) ? track.genres : [],
    createdAt: new Date().toISOString()
  }));

  upsertLibraryItems(libraryItems);
  refreshLibraryItems();
  showToast(`Added ${libraryItems.length} song${libraryItems.length === 1 ? "" : "s"} to Library.`);

  selectedTracks.forEach((track) => {
    const trackId = track.spotifyId || String(track.id || "").replace(/^spotify:/, "");
    const row = document.querySelector(`.playlist-track-row[data-track-id="${trackId}"]`);
    if (row) syncRowAddButton(row, track);
  });

  state.selected.clear();
  updateSelectionUi();
}

function bindSelectToggleButton(button) {
  button.addEventListener("click", async () => {
    if (button.classList.contains("is-animating")) return;

    const willClear = state.selected.size > 0;
    button.classList.add("is-animating");
    await new Promise((resolve) => setTimeout(resolve, 260));

    if (willClear) {
      state.selected.clear();
    } else {
      state.selected = new Set(
        state.tracks
          .map((track) => track.spotifyId || String(track.id || "").replace(/^spotify:/, ""))
          .filter(Boolean)
      );
    }

    button.classList.remove("is-animating");
    updateSelectionUi();
  });
}

function disconnectTrackScrollObserver() {
  if (trackScrollObserver) {
    trackScrollObserver.disconnect();
    trackScrollObserver = null;
  }
}

function setupTrackInfiniteScroll(trackList) {
  disconnectTrackScrollObserver();

  const sentinel = trackList.querySelector(".list-scroll-sentinel");
  if (!sentinel || state.tracksRenderedCount >= state.tracks.length) return;

  trackScrollObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      appendMoreTracks();
    },
    { root: trackList, rootMargin: "200px", threshold: 0 }
  );
  trackScrollObserver.observe(sentinel);
}

function renderTrackRowHtml(track) {
  const trackId = escapeHtml(getTrackDomId(track));
  const title = escapeHtml(track.title || "Untitled");
  const artist = escapeHtml(track.artist || (track.artists || []).join(", ") || "Unknown artist");
  const song = trackToLibrarySong(track);
  const alreadyAdded = isSongInLibrary(song);
  return `
    <div class="playlist-track-row${alreadyAdded ? " selected" : ""}" data-track-id="${trackId}">
      ${renderTrackCover(track)}
      <span class="playlist-track-text">
        <strong>${title}</strong>
        <span class="meta">${artist}</span>
      </span>
      ${renderSongAddButton(alreadyAdded)}
    </div>
  `;
}

function bindTrackRow(row, track) {
  const button = row.querySelector(".song-add-btn");
  if (button) bindSongAddButton(button, trackToLibrarySong(track), row);
}

function bindTrackRows(rows, tracks) {
  rows.forEach((row, index) => {
    if (tracks[index]) bindTrackRow(row, tracks[index]);
  });
}

function appendTrackListSentinel(trackList) {
  if (state.tracksRenderedCount >= state.tracks.length) return;
  trackList.insertAdjacentHTML(
    "beforeend",
    `<div class="list-scroll-sentinel" aria-hidden="true"></div>`
  );
}

function resetTrackPagination() {
  state.tracksRenderedCount = Math.min(TRACK_PAGE_SIZE, state.tracks.length);
}

function renderTrackList() {
  const trackList = document.getElementById("trackList");
  if (!trackList) return;

  disconnectTrackScrollObserver();

  if (!state.tracks.length) {
    trackList.innerHTML = `<div class="empty-state">No tracks found in this playlist.</div>`;
    return;
  }

  resetTrackPagination();
  const pageTracks = state.tracks.slice(0, state.tracksRenderedCount);
  trackList.innerHTML = pageTracks.map((track) => renderTrackRowHtml(track)).join("");
  bindTrackRows([...trackList.querySelectorAll(".playlist-track-row")], pageTracks);
  appendTrackListSentinel(trackList);
  setupTrackInfiniteScroll(trackList);
  scheduleImageFetch();
  updateSelectionUi();
}

function appendMoreTracks() {
  const trackList = document.getElementById("trackList");
  if (!trackList || loadingMoreTracks || state.tracksRenderedCount >= state.tracks.length) return;

  loadingMoreTracks = true;
  disconnectTrackScrollObserver();
  trackList.querySelector(".list-scroll-sentinel")?.remove();

  const start = state.tracksRenderedCount;
  state.tracksRenderedCount = Math.min(
    state.tracksRenderedCount + TRACK_PAGE_SIZE,
    state.tracks.length
  );
  const newTracks = state.tracks.slice(start, state.tracksRenderedCount);
  if (!newTracks.length) {
    loadingMoreTracks = false;
    return;
  }

  trackList.insertAdjacentHTML("beforeend", newTracks.map((track) => renderTrackRowHtml(track)).join(""));
  const allRows = [...trackList.querySelectorAll(".playlist-track-row")];
  bindTrackRows(allRows.slice(start), newTracks);
  appendTrackListSentinel(trackList);
  setupTrackInfiniteScroll(trackList);
  scheduleImageFetch();
  updateSelectionUi();
  loadingMoreTracks = false;
}

function renderError(message) {
  if (!els.root) return;
  els.root.innerHTML = `
    <div class="playlist-import-error">
      <p>${escapeHtml(message)}</p>
      <a class="button-link ghost" href="/account.html">Back to Account</a>
    </div>
  `;
}

function renderPlaylistPage() {
  if (!els.root || !state.playlist) return;

  refreshLibraryItems();

  const playlist = state.playlist;
  const name = escapeHtml(playlist.name || "Playlist");
  const owner = escapeHtml(playlist.owner || "Unknown");
  const imageUrl = playlist.imageUrl ? escapeAttr(playlist.imageUrl) : "";
  const initial = escapeHtml((playlist.name || "P").charAt(0).toUpperCase());

  els.root.innerHTML = `
    <div class="playlist-import-header">
      <a class="icon-btn playlist-import-back" href="/account.html" aria-label="Back to Account">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </a>
      <div class="playlist-import-meta-row">
        <div class="playlist-import-meta">
          ${
            imageUrl
              ? `<img class="playlist-import-cover" src="${imageUrl}" alt="${name}" loading="lazy" referrerpolicy="no-referrer" />`
              : `<div class="playlist-import-cover playlist-import-cover-fallback" aria-hidden="true">${initial}</div>`
          }
          <div>
            <h1>${name}</h1>
            <p class="meta">${owner} · ${state.tracks.length} tracks</p>
          </div>
        </div>
        <div class="playlist-import-actions library-toolbar">
          <button id="selectToggleBtn" type="button" class="icon-btn select-toggle-btn" aria-label="Select all">
            <span class="select-toggle-icon select-toggle-icon-all" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path d="M7 4h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2z" fill="none" stroke="currentColor" stroke-width="1.75"/>
                <path d="M8.5 12.5l2 2 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
            <span class="select-toggle-icon select-toggle-icon-clear" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
              </svg>
            </span>
          </button>
          <button id="addSelectedBtn" type="button" class="icon-btn icon-btn-primary" aria-label="Add to library" disabled>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div id="trackList" class="playlist-track-list"></div>
  `;

  const selectToggleBtn = document.getElementById("selectToggleBtn");
  if (selectToggleBtn) bindSelectToggleButton(selectToggleBtn);

  document.getElementById("addSelectedBtn")?.addEventListener("click", addSelectedToLibrary);

  renderTrackList();
}

async function loadPlaylist() {
  const playlistId = getPlaylistIdFromUrl();
  if (!playlistId) {
    renderError("No playlist selected.");
    return;
  }

  renderLoading();

  try {
    const res = await fetch(`/api/spotify/playlist/${encodeURIComponent(playlistId)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load playlist.");

    state.playlist = data.playlist;
    state.tracks = Array.isArray(data.tracks) ? data.tracks : [];
    state.selected.clear();
    imageFetchAttempts.clear();
    renderPlaylistPage();
  } catch (error) {
    renderError(error.message || "Failed to load playlist.");
  }
}

function setupParallaxBackground() {
  if (!els.decorativeOrbs.length) return;
  const parallaxStrength = [14, 20, 11];
  window.addEventListener("mousemove", (event) => {
    const x = event.clientX / window.innerWidth - 0.5;
    const y = event.clientY / window.innerHeight - 0.5;
    els.decorativeOrbs.forEach((orb, index) => {
      const strength = parallaxStrength[index] || 10;
      orb.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`;
    });
  });
}

function setupHomeWaveBackground() {
  if (!els.homeWaveCanvas) return;
  const ctx = els.homeWaveCanvas.getContext("2d");
  if (!ctx) return;

  function resize() {
    els.homeWaveCanvas.width = window.innerWidth;
    els.homeWaveCanvas.height = window.innerHeight;
  }

  function drawWave({ centerY, amplitude, carrierFrequency, modFrequency, phase, alpha, thickness }) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = thickness;
    for (let x = 0; x <= els.homeWaveCanvas.width; x += 1.2) {
      const carrier = Math.sin(x * carrierFrequency + phase);
      const envelope = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(x * modFrequency + phase * 0.2), 1.75);
      const y = centerY + carrier * amplitude * envelope;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function render() {
    const t = performance.now() * 0.0012;
    ctx.clearRect(0, 0, els.homeWaveCanvas.width, els.homeWaveCanvas.height);
    drawWave({
      centerY: els.homeWaveCanvas.height * 0.3,
      amplitude: 56,
      carrierFrequency: 0.108,
      modFrequency: 0.012,
      phase: t,
      alpha: 0.27,
      thickness: 2.2
    });
    drawWave({
      centerY: els.homeWaveCanvas.height * 0.42,
      amplitude: 44,
      carrierFrequency: 0.102,
      modFrequency: 0.011,
      phase: t * 1.12 + 2.1,
      alpha: 0.19,
      thickness: 1.8
    });
    requestAnimationFrame(render);
  }

  resize();
  render();
  window.addEventListener("resize", resize);
}

function init() {
  setupParallaxBackground();
  setupHomeWaveBackground();
  loadPlaylist();
}

init();
