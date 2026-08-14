const STORAGE_KEYS = {
  librarySongs: "kleos_library_songs",
  analyses: "kleos_library_analyses"
};

function loadLibrarySongs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.librarySongs);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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

function formatDate(iso) {
  if (!iso) return "None";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "None";
  return date.toLocaleString();
}

function prettyDimension(dimension) {
  if (dimension === "emotionalArc") return "Emotional Arc";
  if (dimension === "energyShape") return "Energy Shape";
  if (dimension === "textureProduction") return "Texture & Production";
  if (dimension === "vocalCharacter") return "Vocal Character";
  return "Lyrical Psychology";
}

function renderHomeStats() {
  const librarySongs = loadLibrarySongs();
  const analyses = loadAnalyses();
  const metricSessions = document.getElementById("metricSessions");
  const metricSongs = document.getElementById("metricSongs");
  const metricLastRun = document.getElementById("metricLastRun");
  const latestSnapshot = document.getElementById("latestSnapshot");

  if (!metricSessions || !metricSongs || !metricLastRun || !latestSnapshot) return;

  metricSessions.textContent = String(librarySongs.length);

  const analyzableSongs = new Set(librarySongs.map((song) => song.localSongId).filter(Boolean));
  metricSongs.textContent = String(analyzableSongs.size);

  const latest = analyses[0];
  metricLastRun.textContent = latest ? formatDate(latest.createdAt) : "None";

  if (!latest?.analysis) {
    latestSnapshot.textContent = "No analysis yet. Add songs in Search and run Analyze Library.";
    return;
  }

  const topDimensions = (latest.analysis.tasteDNA || [])
    .slice(0, 2)
    .map((d) => `${prettyDimension(d.dimension)} (${Math.round((d.confidence || 0) * 100)}%)`)
    .join(" + ");
  const songsUsed = (latest.localSongIds || []).length;

  latestSnapshot.innerHTML = `
    <div class="dna-card">
      <strong>Latest profile focus</strong>
      <div class="meta">${topDimensions || "Not available"}</div>
      <p>Analyzed using ${songsUsed || 0} library songs.</p>
    </div>
  `;
}

renderHomeStats();
