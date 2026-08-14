const STORAGE_KEYS = {
  librarySongs: "kleos_library_songs",
  analyses: "kleos_library_analyses"
};

const LIBRARY_PAGE_SIZE = 10;

let libraryItems = [];
let librarySearchQuery = "";
let libraryRenderedCount = LIBRARY_PAGE_SIZE;
let libraryScrollObserver = null;

function loadLibrarySongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.librarySongs);
    const parsed = raw ? JSON.parse(raw) : [];
    libraryItems = Array.isArray(parsed) ? parsed : [];
  } catch {
    libraryItems = [];
  }
}

function saveLibrarySongs() {
  localStorage.setItem(STORAGE_KEYS.librarySongs, JSON.stringify(libraryItems));
}

function loadAnalyses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.analyses);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAnalysis(snapshot) {
  const existing = loadAnalyses();
  localStorage.setItem(
    STORAGE_KEYS.analyses,
    JSON.stringify([{ ...snapshot, createdAt: new Date().toISOString() }, ...existing].slice(0, 30))
  );
}

function normalize(text) {
  return String(text || "").trim().toLowerCase();
}

function getVisibleLibraryItems() {
  const query = normalize(librarySearchQuery);
  if (!query) return libraryItems;
  return libraryItems.filter((item) => {
    return [item.title, item.artist]
      .map(normalize)
      .some((value) => value.includes(query));
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return String(value ?? "").replace(/"/g, "&quot;");
}

async function enrichLibraryImages() {
  const missing = libraryItems.filter((item) => !item.imageUrl);
  if (!missing.length) return;

  try {
    const res = await fetch("/api/library/track-images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: missing.map(({ id, title, artist, externalUrl }) => ({
          id,
          title,
          artist,
          externalUrl
        }))
      })
    });
    const data = await res.json();
    if (!res.ok) return;

    const images = data.images || {};
    let changed = false;
    libraryItems = libraryItems.map((item) => {
      const imageUrl = images[item.id];
      if (!item.imageUrl && imageUrl) {
        changed = true;
        return { ...item, imageUrl };
      }
      return item;
    });
    if (changed) saveLibrarySongs();
  } catch {
    // Non-fatal; render without images.
  }
}

function resetLibraryPagination() {
  libraryRenderedCount = LIBRARY_PAGE_SIZE;
}

function getScrollRoot(element, shellSelector) {
  const shell = element.closest(shellSelector);
  if (!shell) return null;
  const style = window.getComputedStyle(shell);
  if (style.overflowY === "auto" || style.overflowY === "scroll") {
    return shell;
  }
  return null;
}

function setupInfiniteScroll({ container, scrollRoot, totalCount, onLoadMore }) {
  if (libraryScrollObserver) {
    libraryScrollObserver.disconnect();
    libraryScrollObserver = null;
  }

  const sentinel = container.querySelector(".list-scroll-sentinel");
  if (!sentinel || totalCount <= libraryRenderedCount) return;

  libraryScrollObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      onLoadMore();
    },
    { root: scrollRoot, rootMargin: "160px", threshold: 0 }
  );
  libraryScrollObserver.observe(sentinel);
}

function renderLibraryItemHtml(item) {
  const title = escapeHtml(item.title || "Untitled");
  const artist = escapeHtml(item.artist || "Unknown artist");
  return `
    <article class="library-item">
      ${renderLibraryCover(item, title)}
      <div class="library-item-text">
        <strong>${title}</strong>
        <div class="meta">${artist}</div>
      </div>
      <button
        type="button"
        class="library-item-delete"
        data-remove-id="${escapeHtml(item.id)}"
        aria-label="Delete ${title}"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
        </svg>
      </button>
    </article>
  `;
}

function bindLibraryDeleteButtons(container) {
  container.querySelectorAll(".library-item-delete").forEach((button) => {
    button.addEventListener("click", () => {
      const removeId = button.getAttribute("data-remove-id");
      libraryItems = libraryItems.filter((item) => item.id !== removeId);
      saveLibrarySongs();
      renderLibrarySongs();
    });
  });
}
function renderLibraryCover(item, title) {
  const imageUrl = item.imageUrl ? escapeAttr(item.imageUrl) : "";
  const coverInitial = escapeHtml((item.title || "♪").charAt(0).toUpperCase());
  if (imageUrl) {
    return `<img class="library-item-cover" src="${imageUrl}" alt="${title} cover" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  return `<div class="library-item-cover library-item-cover-fallback" aria-hidden="true">${coverInitial}</div>`;
}

function renderLibrarySongs() {
  const container = document.getElementById("libraryList");
  if (!container) return;

  if (libraryScrollObserver) {
    libraryScrollObserver.disconnect();
    libraryScrollObserver = null;
  }

  if (!libraryItems.length) {
    container.innerHTML = `<div class="empty-state">No songs in library yet. Add songs from Account playlists or Search.</div>`;
    return;
  }

  const visibleItems = getVisibleLibraryItems();
  if (!visibleItems.length) {
    container.innerHTML = `<div class="empty-state">No matching songs found for "${librarySearchQuery}".</div>`;
    return;
  }

  libraryRenderedCount = Math.min(libraryRenderedCount, visibleItems.length);
  if (libraryRenderedCount < LIBRARY_PAGE_SIZE) {
    libraryRenderedCount = Math.min(LIBRARY_PAGE_SIZE, visibleItems.length);
  }

  const pageItems = visibleItems.slice(0, libraryRenderedCount);
  const hasMore = visibleItems.length > libraryRenderedCount;

  container.innerHTML =
    pageItems.map((item) => renderLibraryItemHtml(item)).join("") +
    (hasMore ? `<div class="list-scroll-sentinel" aria-hidden="true"></div>` : "");

  bindLibraryDeleteButtons(container);

  if (hasMore) {
    setupInfiniteScroll({
      container,
      scrollRoot: getScrollRoot(container, ".library-list-shell"),
      totalCount: visibleItems.length,
      onLoadMore: () => {
        const total = getVisibleLibraryItems().length;
        libraryRenderedCount = Math.min(libraryRenderedCount + LIBRARY_PAGE_SIZE, total);
        renderLibrarySongs();
      }
    });
  }
}

async function analyzeLibrary() {
  const statusNode = document.getElementById("libraryStatus");
  const analyzeButton = document.getElementById("analyzeLibraryBtn");
  const localSongIds = Array.from(
    new Set(libraryItems.map((item) => item.localSongId).filter(Boolean))
  );
  const vectorTracks = libraryItems
    .filter((item) => !item.localSongId && item.featureVector && typeof item.featureVector === "object")
    .map((item) => ({
      id: item.id,
      title: item.title,
      artist: item.artist,
      genres: Array.isArray(item.genres) ? item.genres : [],
      features: item.featureVector
    }));
  const analyzableCount = new Set([
    ...localSongIds.map((id) => `local:${id}`),
    ...vectorTracks.map((track) => `vector:${track.id}`)
  ]).size;

  if (analyzableCount < 2) {
    if (statusNode) statusNode.textContent = "Need at least 2 analyzable songs in library to run analysis.";
    return;
  }

  if (analyzeButton) analyzeButton.disabled = true;
  if (statusNode) statusNode.textContent = "Analyzing your library...";

  try {
    const analysisRes = await fetch("/api/analyze-common", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ songIds: localSongIds, tracks: vectorTracks })
    });
    const analysisData = await analysisRes.json();
    if (!analysisRes.ok) {
      if (statusNode) statusNode.textContent = analysisData.error || "Failed to analyze library.";
      return;
    }

    saveAnalysis({
      localSongIds,
      analysis: analysisData
    });
    window.location.href = "/sonic-profile.html?intro=1";
  } catch (error) {
    if (statusNode) statusNode.textContent = error.message || "Failed to analyze library.";
  } finally {
    if (analyzeButton) analyzeButton.disabled = false;
  }
}

function setupButtons() {
  const clearButton = document.getElementById("clearLibraryBtn");
  if (clearButton) {
    clearButton.addEventListener("click", () => {
      libraryItems = [];
      saveLibrarySongs();
      localStorage.setItem(STORAGE_KEYS.analyses, JSON.stringify([]));
      resetLibraryPagination();
      renderLibrarySongs();
    });
  }

  const analyzeButton = document.getElementById("analyzeLibraryBtn");
  if (analyzeButton) {
    analyzeButton.addEventListener("click", analyzeLibrary);
  }
}

function setupLibrarySearch() {
  const searchInput = document.getElementById("librarySearchInput");
  const searchToggle = document.getElementById("librarySearchToggle");
  const searchPanel = document.getElementById("librarySearchPanel");
  if (!searchInput || !searchToggle || !searchPanel) return;

  const applySearch = () => {
    librarySearchQuery = searchInput.value.trim();
    resetLibraryPagination();
    renderLibrarySongs();
  };

  const openSearch = () => {
    searchPanel.classList.add("is-open");
    searchToggle.classList.add("is-active");
    searchToggle.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => searchInput.focus());
  };

  const closeSearch = () => {
    searchPanel.classList.remove("is-open");
    searchToggle.classList.remove("is-active");
    searchToggle.setAttribute("aria-expanded", "false");
    if (librarySearchQuery) {
      librarySearchQuery = "";
      searchInput.value = "";
      resetLibraryPagination();
      renderLibrarySongs();
    }
  };

  searchToggle.addEventListener("click", () => {
    if (searchPanel.classList.contains("is-open")) closeSearch();
    else openSearch();
  });

  searchInput.addEventListener("input", applySearch);
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeSearch();
    }
  });
}

function init() {
  loadLibrarySongs();
  enrichLibraryImages().finally(() => {
    renderLibrarySongs();
  });
  setupButtons();
  setupLibrarySearch();
}

init();
