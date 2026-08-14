const HIDDEN_PLAYLISTS_KEY = "kleos_hidden_playlists";

const state = {
  profile: null,
  playlists: [],
  pendingRemovePlaylistId: null
};

const els = {
  accountDetails: document.getElementById("accountDetails"),
  accountModal: document.getElementById("accountModal"),
  accountModalMessage: document.getElementById("accountModalMessage"),
  accountModalCancel: document.getElementById("accountModalCancel"),
  accountModalConfirm: document.getElementById("accountModalConfirm"),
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

function loadHiddenPlaylistIds() {
  try {
    const raw = localStorage.getItem(HIDDEN_PLAYLISTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

function saveHiddenPlaylistIds(ids) {
  localStorage.setItem(HIDDEN_PLAYLISTS_KEY, JSON.stringify(Array.from(ids)));
}

function hidePlaylistFromAccount(playlistId) {
  const hidden = loadHiddenPlaylistIds();
  hidden.add(String(playlistId));
  saveHiddenPlaylistIds(hidden);
}

function getVisiblePlaylists(playlists) {
  const hidden = loadHiddenPlaylistIds();
  return playlists.filter((playlist) => !hidden.has(String(playlist.playlistId || "")));
}

function openRemovePlaylistModal(playlist) {
  if (!els.accountModal || !els.accountModalMessage) return;
  state.pendingRemovePlaylistId = playlist.playlistId;
  const name = playlist.name || "this playlist";
  els.accountModalMessage.textContent = `Remove "${name}" from Kleos?`;
  els.accountModal.classList.remove("hidden");
}

function closeRemovePlaylistModal() {
  state.pendingRemovePlaylistId = null;
  if (els.accountModal) els.accountModal.classList.add("hidden");
}

function confirmRemovePlaylist() {
  if (!state.pendingRemovePlaylistId) return;
  hidePlaylistFromAccount(state.pendingRemovePlaylistId);
  closeRemovePlaylistModal();
  if (state.profile) {
    renderAccountPage(state.profile, state.playlists);
  }
}

function renderConnectPrompt() {
  if (!els.accountDetails) return;
  els.accountDetails.innerHTML = `
    <div class="account-connect">
      <button id="connectSpotifyBtn" type="button">Connect Spotify</button>
    </div>
  `;
  const connectBtn = document.getElementById("connectSpotifyBtn");
  if (connectBtn) {
    connectBtn.addEventListener("click", () => {
      window.location.href = "/api/spotify/connect?showDialog=true";
    });
  }
}

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");
}

function renderPlaylistCover(playlist, name) {
  const imageUrl = playlist.imageUrl ? escapeAttr(playlist.imageUrl) : "";
  const initial = escapeHtml((playlist.name || "P").charAt(0).toUpperCase());
  if (imageUrl) {
    return `<img class="account-playlist-cover" src="${imageUrl}" alt="${name}" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  return `<div class="account-playlist-cover account-playlist-cover-fallback" aria-hidden="true">${initial}</div>`;
}

function renderPlaylistCards(playlists) {
  if (!playlists.length) {
    return `<div class="account-playlists-empty meta">No playlists to show.</div>`;
  }

  return `
    <div class="account-playlist-grid">
      ${playlists
        .map((playlist) => {
          const name = escapeHtml(playlist.name || "Untitled playlist");
          const playlistId = escapeHtml(playlist.playlistId || "");
          return `
            <article class="account-playlist-card">
              <div class="account-playlist-cover-wrap">
                <button
                  type="button"
                  class="account-playlist-remove"
                  data-playlist-id="${playlistId}"
                  data-playlist-name="${name}"
                  aria-label="Remove ${name}"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                  </svg>
                </button>
                ${renderPlaylistCover(playlist, name)}
              </div>
              <strong>${name}</strong>
              <a class="account-playlist-add" href="/playlist-import.html?id=${playlistId}">Add</a>
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

function bindPlaylistRemoveButtons() {
  if (!els.accountDetails) return;
  els.accountDetails.querySelectorAll(".account-playlist-remove").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const playlistId = button.getAttribute("data-playlist-id");
      const playlistName = button.getAttribute("data-playlist-name");
      if (!playlistId) return;
      openRemovePlaylistModal({ playlistId, name: playlistName });
    });
  });
}

function renderAccountPage(profile, playlists) {
  if (!els.accountDetails) return;
  if (!profile) {
    renderConnectPrompt();
    return;
  }

  const displayName = escapeHtml(profile.displayName || "Spotify user");
  const avatarUrl = profile.imageUrl ? escapeAttr(profile.imageUrl) : "";
  const initial = escapeHtml((profile.displayName || "S").charAt(0).toUpperCase());
  const visiblePlaylists = getVisiblePlaylists(playlists);

  els.accountDetails.innerHTML = `
    <div class="account-profile">
      <div class="account-profile-header">
        ${
          avatarUrl
            ? `<img class="account-avatar" src="${avatarUrl}" alt="${displayName}" referrerpolicy="no-referrer" />`
            : `<div class="account-avatar account-avatar-fallback" aria-hidden="true">${initial}</div>`
        }
        <h1 class="account-name">${displayName}</h1>
      </div>
      ${renderPlaylistCards(visiblePlaylists)}
    </div>
  `;
  bindPlaylistRemoveButtons();
}

async function refreshAccount() {
  if (!els.accountDetails) return;

  els.accountDetails.innerHTML = `<div class="loading-state" aria-label="Loading account" role="status"><div class="loading-spinner" aria-hidden="true"></div></div>`;

  try {
    const statusRes = await fetch("/api/spotify/status");
    const statusData = await statusRes.json();
    if (!statusRes.ok || !statusData.connected) {
      state.profile = null;
      state.playlists = [];
      renderConnectPrompt();
      return;
    }

    const detailsRes = await fetch("/api/spotify/account");
    const detailsData = await detailsRes.json();
    if (!detailsRes.ok) {
      if (detailsRes.status === 401) {
        state.profile = null;
        state.playlists = [];
        renderConnectPrompt();
        return;
      }
      throw new Error(detailsData.error || "Unable to load Spotify account details.");
    }

    state.profile = detailsData;
    state.playlists = [];

    try {
      const librariesRes = await fetch("/api/spotify/user-libraries");
      const librariesData = await librariesRes.json();
      if (librariesRes.ok) {
        state.playlists = (librariesData.libraries || []).filter((item) => item.type === "playlist");
      }
    } catch {
      // Keep profile visible even if playlists fail to load.
    }

    renderAccountPage(state.profile, state.playlists);
  } catch {
    state.profile = null;
    state.playlists = [];
    renderConnectPrompt();
  }
}

function setupRemovePlaylistModal() {
  els.accountModalCancel?.addEventListener("click", closeRemovePlaylistModal);
  els.accountModalConfirm?.addEventListener("click", confirmRemovePlaylist);
  els.accountModal?.addEventListener("click", (event) => {
    if (event.target === els.accountModal) closeRemovePlaylistModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && els.accountModal && !els.accountModal.classList.contains("hidden")) {
      closeRemovePlaylistModal();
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
  setupRemovePlaylistModal();
  setupParallaxBackground();
  setupHomeWaveBackground();
  refreshAccount();
}

init();
