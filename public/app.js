const LIBRARY_KEY = "kleos_library_songs";

const state = {
  songs: [],
  libraryItems: []
};

const els = {
  searchInput: document.getElementById("searchInput"),
  searchBtn: document.getElementById("searchBtn"),
  songResults: document.getElementById("songResults"),
  toastRoot: document.getElementById("toastRoot"),
  homeWaveCanvas: document.getElementById("homeWaveCanvas"),
  decorativeOrbs: Array.from(document.querySelectorAll(".orb"))
};

let liveSearchDebounce = null;

function loadLibrary() {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    state.libraryItems = Array.isArray(parsed) ? parsed : [];
  } catch {
    state.libraryItems = [];
  }
}

function saveLibrary() {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(state.libraryItems));
}

function upsertLibraryItems(items) {
  const map = new Map(state.libraryItems.map((item) => [item.id, item]));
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
  state.libraryItems = Array.from(map.values());
  saveLibrary();
}

async function fetchSongs(query = "") {
  const source = query ? "spotify" : "local";
  const res = await fetch(`/api/songs?q=${encodeURIComponent(query)}&source=${source}`);
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || "Search failed.");
    state.songs = [];
    renderSongs();
    return state.songs;
  }
  state.songs = dedupeSongsByTitleArtist(data.items || []);
  renderSongs();
  return state.songs;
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

function dedupeSongsByTitleArtist(items) {
  const seenKeys = new Set();
  const seenSpotifyIds = new Set();
  const deduped = [];

  for (const item of items) {
    const spotifyId = getSongSpotifyId(item);
    if (spotifyId) {
      if (seenSpotifyIds.has(spotifyId)) continue;
      seenSpotifyIds.add(spotifyId);
    }

    const key = normalizeMatchKey(item.title, item.artist);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(item);
  }

  return deduped;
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

  const rawId = String(song.id || "").replace(/^local:/, "");
  item = state.libraryItems.find(
    (entry) => entry.localSongId === rawId || entry.id === `local:${rawId}`
  );
  if (item) return item;

  const matchKey = normalizeMatchKey(song.title, song.artist);
  return state.libraryItems.find(
    (entry) => normalizeMatchKey(entry.title, entry.artist) === matchKey
  ) || null;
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

function addSongToLibrary(song, options = {}) {
  if (isSongInLibrary(song)) {
    if (!options.skipToast) showToast(`"${song.title}" is already in Library.`);
    return false;
  }
  const libraryId = toLibraryId(song);
  const inferredSource = song.source === "spotify" || String(libraryId).startsWith("spotify:")
    ? "spotify"
    : "search";
  const item = {
    id: libraryId,
    title: song.title,
    artist: song.artist,
    source: inferredSource,
    localSongId: song.localSongId || (inferredSource === "search" ? song.id : null),
    featureVector: song.featureVector || null,
    analysisSource: song.analysisSource || null,
    externalUrl: song.externalUrl || null,
    imageUrl: song.imageUrl || null,
    genres: Array.isArray(song.genres) ? song.genres : [],
    createdAt: new Date().toISOString()
  };
  upsertLibraryItems([item]);
  if (!options.skipRender) renderSongs();
  if (!options.skipToast) showToast(`Added "${song.title}" to Library.`);
  return true;
}

function removeSongFromLibrary(song, options = {}) {
  const item = findLibraryItemForSong(song);
  if (!item) return false;
  state.libraryItems = state.libraryItems.filter((entry) => entry.id !== item.id);
  saveLibrary();
  if (!options.skipRender) renderSongs();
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

function bindSongAddButton(button, song, card) {
  button.addEventListener("click", async () => {
    if (button.classList.contains("is-animating")) return;

    const isAdded = button.classList.contains("is-added");
    button.classList.add("is-animating");
    await new Promise((resolve) => setTimeout(resolve, 260));

    if (isAdded) {
      const removed = removeSongFromLibrary(song, { skipRender: true, skipToast: true });
      button.classList.remove("is-animating", "is-added");
      button.setAttribute("aria-label", "Add to library");
      card.classList.remove("selected");
      if (removed) showToast(`Removed "${song.title}" from Library.`);
    } else {
      const added = addSongToLibrary(song, { skipRender: true, skipToast: true });
      button.classList.remove("is-animating");
      if (added) {
        button.classList.add("is-added");
        button.setAttribute("aria-label", "Remove from library");
        card.classList.add("selected");
        showToast(`Added "${song.title}" to Library.`);
      }
    }
  });
}

function renderSongs() {
  if (!els.songResults) return;
  loadLibrary();
  els.songResults.innerHTML = "";
  state.songs.forEach((song, idx) => {
    const alreadyAdded = isSongInLibrary(song);
    const div = document.createElement("div");
    div.className = alreadyAdded ? "song selected" : "song";
    div.style.animation = `fade-in 0.45s ease ${idx * 45}ms both`;
    const cover = song.imageUrl
      ? `<img class="song-cover" src="${song.imageUrl}" alt="${song.title} cover" loading="lazy" />`
      : `<div class="song-cover song-cover-fallback" aria-hidden="true">♪</div>`;
    div.innerHTML = `
      ${cover}
      <div class="song-text">
        <strong>${song.title}</strong>
        <small>${song.artist}${song.genres.length ? ` · ${song.genres.join(", ")}` : ""}</small>
      </div>
      ${renderSongAddButton(alreadyAdded)}
    `;
    const btn = div.querySelector(".song-add-btn");
    if (btn) bindSongAddButton(btn, song, div);
    els.songResults.appendChild(div);
  });
}

function queueLiveSearch() {
  if (!els.searchInput) return;
  if (liveSearchDebounce) clearTimeout(liveSearchDebounce);
  const query = els.searchInput.value.trim();
  liveSearchDebounce = setTimeout(() => {
    fetchSongs(query);
  }, 220);
}

function showToast(message) {
  if (!els.toastRoot || !message) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  els.toastRoot.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 2600);
}

function setupSearchInteractions() {
  if (!els.searchBtn || !els.searchInput) return;

  els.searchBtn.addEventListener("click", () => {
    fetchSongs(els.searchInput.value.trim());
  });

  els.searchInput.addEventListener("input", queueLiveSearch);
  els.searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      fetchSongs(els.searchInput.value.trim());
    }
  });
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
  if (!els.searchInput || !els.songResults) return;
  loadLibrary();
  setupSearchInteractions();
  setupParallaxBackground();
  setupHomeWaveBackground();
  fetchSongs("");
}

init();
