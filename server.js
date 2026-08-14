import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import compression from "compression";
import path from "path";
import { promises as fs } from "fs";

dotenv.config();

const isProd = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT) || 3000;
const TRUST_PROXY = String(process.env.TRUST_PROXY || "").toLowerCase() === "true";

function parseAllowedOrigins(value) {
  return String(value || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins(process.env.CORS_ALLOWED_ORIGINS);
if (isProd && allowedOrigins.length === 0) {
  console.warn("CORS_ALLOWED_ORIGINS is empty; allowing all origins in production.");
}

const app = express();
app.disable("x-powered-by");
if (TRUST_PROXY) app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: false
}));
app.use(compression());
app.use(cors(
  allowedOrigins.length
    ? {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("CORS origin denied."));
      }
    }
    : undefined
));
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public", {
  maxAge: isProd ? "1d" : 0,
  setHeaders(res, servedPath) {
    if (servedPath.endsWith(".html")) {
      res.setHeader("Cache-Control", "no-cache");
    }
  }
}));

const FEATURE_GROUPS = {
  emotionalArc: ["verse_introspection", "chorus_lift", "dynamic_range"],
  energyShape: ["tempo", "energy", "danceability", "drop_intensity"],
  textureProduction: ["warmth", "reverb_space", "distortion_grit"],
  vocalCharacter: ["vocal_intimacy", "vocal_breathiness", "vocal_power"],
  lyricalPsychology: ["lyric_introspection", "lyric_nostalgia", "lyric_ambiguity"]
};

const FEATURE_WEIGHTS = {
  emotionalArc: 0.24,
  energyShape: 0.24,
  textureProduction: 0.2,
  vocalCharacter: 0.16,
  lyricalPsychology: 0.16
};

const SONGS = [
  {
    id: "s1",
    title: "Blinding Lights",
    artist: "The Weeknd",
    genres: ["synthpop", "pop", "electropop"],
    tags: ["nostalgic", "night drive", "80s vibe"],
    features: {
      tempo: 0.54, energy: 0.58, danceability: 0.62, drop_intensity: 0.48,
      verse_introspection: 0.79, chorus_lift: 0.64, dynamic_range: 0.66,
      warmth: 0.74, reverb_space: 0.71, distortion_grit: 0.2,
      vocal_intimacy: 0.77, vocal_breathiness: 0.69, vocal_power: 0.43,
      lyric_introspection: 0.83, lyric_nostalgia: 0.81, lyric_ambiguity: 0.68
    }
  },
  {
    id: "s2",
    title: "Starboy",
    artist: "The Weeknd",
    genres: ["pop", "r&b", "electropop"],
    tags: ["dark pop", "late night", "brooding"],
    features: {
      tempo: 0.61, energy: 0.65, danceability: 0.67, drop_intensity: 0.52,
      verse_introspection: 0.71, chorus_lift: 0.7, dynamic_range: 0.62,
      warmth: 0.62, reverb_space: 0.58, distortion_grit: 0.35,
      vocal_intimacy: 0.66, vocal_breathiness: 0.56, vocal_power: 0.51,
      lyric_introspection: 0.74, lyric_nostalgia: 0.63, lyric_ambiguity: 0.57
    }
  },
  {
    id: "s3",
    title: "Someone Like You",
    artist: "Adele",
    genres: ["pop", "soul", "adult contemporary"],
    tags: ["heartbreak", "emotional", "ballad"],
    features: {
      tempo: 0.49, energy: 0.52, danceability: 0.57, drop_intensity: 0.38,
      verse_introspection: 0.82, chorus_lift: 0.59, dynamic_range: 0.71,
      warmth: 0.77, reverb_space: 0.75, distortion_grit: 0.13,
      vocal_intimacy: 0.84, vocal_breathiness: 0.74, vocal_power: 0.33,
      lyric_introspection: 0.88, lyric_nostalgia: 0.79, lyric_ambiguity: 0.75
    }
  },
  {
    id: "s4",
    title: "Rolling in the Deep",
    artist: "Adele",
    genres: ["pop", "soul", "blues"],
    tags: ["powerful", "anthemic", "emotional"],
    features: {
      tempo: 0.68, energy: 0.72, danceability: 0.64, drop_intensity: 0.69,
      verse_introspection: 0.51, chorus_lift: 0.79, dynamic_range: 0.57,
      warmth: 0.59, reverb_space: 0.68, distortion_grit: 0.41,
      vocal_intimacy: 0.42, vocal_breathiness: 0.37, vocal_power: 0.72,
      lyric_introspection: 0.44, lyric_nostalgia: 0.58, lyric_ambiguity: 0.4
    }
  },
  {
    id: "s5",
    title: "Shape of You",
    artist: "Ed Sheeran",
    genres: ["pop", "dancehall", "tropical house"],
    tags: ["upbeat", "hooky", "danceable"],
    features: {
      tempo: 0.63, energy: 0.76, danceability: 0.53, drop_intensity: 0.61,
      verse_introspection: 0.66, chorus_lift: 0.81, dynamic_range: 0.72,
      warmth: 0.68, reverb_space: 0.6, distortion_grit: 0.47,
      vocal_intimacy: 0.62, vocal_breathiness: 0.49, vocal_power: 0.78,
      lyric_introspection: 0.69, lyric_nostalgia: 0.64, lyric_ambiguity: 0.52
    }
  },
  {
    id: "s6",
    title: "Thinking Out Loud",
    artist: "Ed Sheeran",
    genres: ["pop", "soul", "acoustic"],
    tags: ["romantic", "warm", "slow dance"],
    features: {
      tempo: 0.36, energy: 0.31, danceability: 0.34, drop_intensity: 0.21,
      verse_introspection: 0.91, chorus_lift: 0.43, dynamic_range: 0.63,
      warmth: 0.81, reverb_space: 0.88, distortion_grit: 0.09,
      vocal_intimacy: 0.89, vocal_breathiness: 0.82, vocal_power: 0.22,
      lyric_introspection: 0.9, lyric_nostalgia: 0.71, lyric_ambiguity: 0.8
    }
  },
  {
    id: "s7",
    title: "bad guy",
    artist: "Billie Eilish",
    genres: ["pop", "electropop", "alternative pop"],
    tags: ["minimal", "moody", "dark pop"],
    features: {
      tempo: 0.78, energy: 0.84, danceability: 0.86, drop_intensity: 0.75,
      verse_introspection: 0.32, chorus_lift: 0.88, dynamic_range: 0.49,
      warmth: 0.45, reverb_space: 0.44, distortion_grit: 0.36,
      vocal_intimacy: 0.38, vocal_breathiness: 0.29, vocal_power: 0.8,
      lyric_introspection: 0.25, lyric_nostalgia: 0.33, lyric_ambiguity: 0.22
    }
  },
  {
    id: "s8",
    title: "drivers license",
    artist: "Olivia Rodrigo",
    genres: ["pop", "bedroom pop", "ballad"],
    tags: ["heartbreak", "nostalgic", "emotional"],
    features: {
      tempo: 0.57, energy: 0.61, danceability: 0.59, drop_intensity: 0.55,
      verse_introspection: 0.74, chorus_lift: 0.67, dynamic_range: 0.69,
      warmth: 0.72, reverb_space: 0.66, distortion_grit: 0.27,
      vocal_intimacy: 0.73, vocal_breathiness: 0.63, vocal_power: 0.46,
      lyric_introspection: 0.79, lyric_nostalgia: 0.68, lyric_ambiguity: 0.64
    }
  }
];

const BASELINE = computeBaseline(SONGS);
const localSongArtCache = new Map();
const trackImageCache = new Map();
let spotifyTokenCache = { token: null, expiresAt: 0 };
let spotifyUserAuth = { accessToken: null, refreshToken: null, expiresAt: 0, scope: "" };
let spotifyAuthState = null;
const SPOTIFY_AUTH_CACHE_FILE = path.join(process.cwd(), ".spotify-user-auth.json");

async function loadSpotifyUserAuthFromDisk() {
  try {
    const raw = await fs.readFile(SPOTIFY_AUTH_CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return;
    spotifyUserAuth = {
      accessToken: parsed.accessToken || null,
      refreshToken: parsed.refreshToken || null,
      expiresAt: Number(parsed.expiresAt || 0),
      scope: parsed.scope || ""
    };
  } catch {
    // Ignore missing cache file on first run.
  }
}

async function saveSpotifyUserAuthToDisk() {
  try {
    await fs.writeFile(
      SPOTIFY_AUTH_CACHE_FILE,
      JSON.stringify(
        {
          accessToken: spotifyUserAuth.accessToken,
          refreshToken: spotifyUserAuth.refreshToken,
          expiresAt: spotifyUserAuth.expiresAt,
          scope: spotifyUserAuth.scope
        },
        null,
        2
      )
    );
  } catch {
    // Non-fatal; auth still works in-memory.
  }
}

function computeBaseline(songs) {
  const keys = Object.keys(songs[0].features);
  const baseline = {};
  for (const key of keys) {
    const vals = songs.map((s) => s.features[key]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / vals.length;
    baseline[key] = { mean, std: Math.sqrt(variance) || 1e-6 };
  }
  return baseline;
}

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  const keys = Object.keys(a);
  for (const key of keys) {
    dot += a[key] * b[key];
    normA += a[key] * a[key];
    normB += b[key] * b[key];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-9);
}

function mean(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr, m) {
  return Math.sqrt(arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / arr.length);
}

function avgFeature(stats, keys) {
  return mean(keys.map((key) => stats[key].mean));
}

function avgConsistency(stats, keys) {
  return mean(keys.map((key) => stats[key].consistency));
}

function scoreToPct(v) {
  return Math.round(Math.max(0, Math.min(1, v)) * 100);
}

function inferListenerProfile(featureStats, dimensions, dominantGenres, selectedCount) {
  const reflectionNeed = avgFeature(featureStats, [
    "verse_introspection",
    "lyric_introspection",
    "lyric_ambiguity"
  ]);
  const stimulationNeed = avgFeature(featureStats, [
    "energy",
    "drop_intensity",
    "vocal_power"
  ]);
  const textureSensitivity = mean([
    featureStats.warmth.mean,
    featureStats.reverb_space.mean,
    1 - featureStats.distortion_grit.mean
  ]);
  const predictabilityNeed = avgConsistency(featureStats, Object.keys(featureStats));
  const noveltyTolerance = avgFeature(featureStats, [
    "dynamic_range",
    "lyric_ambiguity",
    "distortion_grit"
  ]);
  const socialDrive = avgFeature(featureStats, [
    "danceability",
    "chorus_lift",
    "energy"
  ]);
  const cognitiveStyle = reflectionNeed * 0.45 + predictabilityNeed * 0.35 + noveltyTolerance * 0.2;
  const emotionalProcessing = reflectionNeed * 0.4 + textureSensitivity * 0.35 + (1 - stimulationNeed) * 0.25;
  const socialOrientation = socialDrive * 0.55 + stimulationNeed * 0.25 + (1 - reflectionNeed) * 0.2;
  const changeStrategy = noveltyTolerance * 0.5 + (1 - predictabilityNeed) * 0.3 + stimulationNeed * 0.2;

  const archetypeScores = [
    {
      id: "narrative-pattern-seeker",
      label: "Narrative Pattern Seeker",
      score: reflectionNeed * 0.52 + textureSensitivity * 0.22 + predictabilityNeed * 0.26,
      rationale: "You use music as a cognitive narrative space, preferring songs that unfold in interpretable layers."
    },
    {
      id: "controlled-adrenaline-curator",
      label: "Controlled Adrenaline Curator",
      score: stimulationNeed * 0.48 + predictabilityNeed * 0.34 + socialDrive * 0.18,
      rationale: "You seek energetic tracks, but with disciplined structure that keeps intensity useful instead of chaotic."
    },
    {
      id: "atmosphere-architect",
      label: "Atmosphere Architect",
      score: textureSensitivity * 0.56 + reflectionNeed * 0.2 + predictabilityNeed * 0.24,
      rationale: "You optimize for sonic environment: timbre, space, and vocal closeness matter as much as melody."
    },
    {
      id: "contrast-integrator",
      label: "Contrast Integrator",
      score: noveltyTolerance * 0.46 + reflectionNeed * 0.24 + stimulationNeed * 0.3,
      rationale: "You enjoy tension between opposites, selecting tracks that blend introspection with impact."
    }
  ].sort((a, b) => b.score - a.score);

  const primary = archetypeScores[0];
  const secondary = archetypeScores[1];
  const topDimension = dimensions[0]?.dimension || "emotionalArc";
  const topDimensionLabel = topDimension === "emotionalArc"
    ? "Emotional Arc"
    : topDimension === "energyShape"
      ? "Energy Shape"
      : topDimension === "textureProduction"
        ? "Texture & Production"
        : topDimension === "vocalCharacter"
          ? "Vocal Character"
          : "Lyrical Psychology";

  const personGlimpse = [
    `You are structure-seeking under uncertainty: ${topDimensionLabel} stays consistently strong, which suggests you prefer coherent systems over random novelty.`,
    `You likely self-regulate attention through sound. Your stimulation calibration (${scoreToPct(stimulationNeed)}%) paired with consistency (${scoreToPct(predictabilityNeed)}%) points to intentional energy management.`,
    `You appear detail-attentive and context-sensitive. Texture sensitivity (${scoreToPct(textureSensitivity)}%) implies you notice atmosphere, spatial depth, and timbral nuance as identity-level cues.`
  ];
  const portraitSummary = `Your fingerprint suggests a ${primary.label.toLowerCase()} profile: someone who uses music to stabilize focus, process complexity, and reinforce identity patterns through repeatable sonic structures.`;
  const portraitAxes = [
    {
      id: "cognitive-style",
      label: "Cognitive Style",
      humanLabel: "Systems Thinker",
      value: scoreToPct(cognitiveStyle),
      reading: "Higher means reflective, pattern-first thinking over purely novelty-seeking exploration."
    },
    {
      id: "emotional-processing",
      label: "Emotional Processing",
      humanLabel: "Affective Integrator",
      value: scoreToPct(emotionalProcessing),
      reading: "Higher means you process emotions through layered nuance and context, not only high arousal."
    },
    {
      id: "social-orientation",
      label: "Social Orientation",
      humanLabel: "Social Expressivity",
      value: scoreToPct(socialOrientation),
      reading: "Higher means your listening profile favors outward, shareable, group-energy expression."
    },
    {
      id: "change-strategy",
      label: "Change Strategy",
      humanLabel: "Exploration Bias",
      value: scoreToPct(changeStrategy),
      reading: "Higher means adaptive exploration; lower means deliberate continuity and stability."
    }
  ];
  const sortedAxes = [...portraitAxes].sort((a, b) => b.value - a.value);
  const personTagline = `${sortedAxes[0].humanLabel} · ${sortedAxes[1].humanLabel}`;

  return {
    archetype: primary.label,
    secondaryArchetype: secondary.label,
    headline: `${primary.label} with ${secondary.label} tendencies`,
    rationale: primary.rationale,
    antiSuperficialNote: "This profile is inferred from repeatable structural preferences (consistency, feature weighting, and contrast handling), not from single-emotion assumptions.",
    portraitSummary,
    personTagline,
    personGlimpse,
    portraitAxes,
    evidence: [
      {
        label: "Narrative depth preference",
        value: scoreToPct(reflectionNeed),
        detail: `High verse/lyric introspection with ambiguity tolerance across ${selectedCount} analyzed songs.`
      },
      {
        label: "Stimulation calibration",
        value: scoreToPct(stimulationNeed),
        detail: `Energy and drop intensity are present, but balanced by consistency to avoid random volatility.`
      },
      {
        label: "Texture sensitivity",
        value: scoreToPct(textureSensitivity),
        detail: "Warmth + spatial reverb + low grit indicate preference for coherent sonic environments."
      },
      {
        label: "Novelty tolerance",
        value: scoreToPct(noveltyTolerance),
        detail: "Dynamic variation and lyrical ambiguity indicate curiosity without abandoning coherence."
      }
    ],
    dominantGenres,
    whyYouLike: personGlimpse
  };
}

function analyzeSelectedSongs(selected) {
  if (selected.length < 2) {
    throw new Error("Select at least 2 songs for commonality analysis.");
  }

  const featureKeys = Object.keys(selected[0].features);
  const centroid = {};
  const featureStats = {};

  for (const key of featureKeys) {
    const vals = selected.map((s) => s.features[key]);
    const m = mean(vals);
    const s = std(vals, m);
    centroid[key] = m;
    featureStats[key] = { mean: m, std: s, consistency: Math.max(0, 1 - s / 0.35) };
  }

  const allGenres = selected.flatMap((s) => s.genres);
  const genreCounts = Object.fromEntries(
    Object.entries(
      allGenres.reduce((acc, g) => {
        acc[g] = (acc[g] || 0) + 1;
        return acc;
      }, {})
    ).sort((a, b) => b[1] - a[1])
  );
  const dominantGenres = Object.entries(genreCounts)
    .filter(([, count]) => count >= Math.ceil(selected.length / 2))
    .map(([genre]) => genre);

  const dimensions = Object.entries(FEATURE_GROUPS).map(([dimension, keys]) => {
    const consistency = mean(keys.map((k) => featureStats[k].consistency));
    const zStrength = mean(
      keys.map((k) => Math.abs((featureStats[k].mean - BASELINE[k].mean) / BASELINE[k].std))
    );
    const confidence = Math.min(1, 0.65 * consistency + 0.35 * Math.min(zStrength / 2, 1));
    return {
      dimension,
      consistency: Number(consistency.toFixed(3)),
      preferenceStrength: Number(zStrength.toFixed(3)),
      confidence: Number(confidence.toFixed(3)),
      explanation: dimensionExplanation(dimension, featureStats)
    };
  });
  const sortedDimensions = dimensions.sort((a, b) => b.confidence - a.confidence);
  const listenerProfile = inferListenerProfile(
    featureStats,
    sortedDimensions,
    dominantGenres,
    selected.length
  );

  return {
    selectedSongs: selected.map((s) => ({ id: s.id, title: s.title, artist: s.artist })),
    dominantGenres,
    centroid,
    featureStats,
    tasteDNA: sortedDimensions,
    listenerProfile
  };
}

function analyzeTaste(songIds) {
  const selected = SONGS.filter((s) => songIds.includes(s.id)).map((song) => ({
    ...song,
    features: ensureProfileFeatures(song.features)
  }));
  return analyzeSelectedSongs(selected);
}

function analyzeTasteMixed(songIds, externalTracks) {
  const selectedLocal = SONGS.filter((s) => songIds.includes(s.id)).map((song) => ({
    id: song.id,
    title: song.title,
    artist: song.artist,
    genres: song.genres || [],
    features: ensureProfileFeatures(song.features)
  }));
  const normalizedExternal = (externalTracks || [])
    .filter((track) => track && typeof track === "object")
    .map((track) => ({
      id: String(track.id || ""),
      title: String(track.title || "Unknown title"),
      artist: String(track.artist || "Unknown artist"),
      genres: Array.isArray(track.genres) ? track.genres.filter(Boolean) : [],
      features: ensureProfileFeatures(track.features)
    }))
    .filter((track) => track.id && Object.values(track.features).some((value) => value > 0));

  const selectedMap = new Map();
  [...selectedLocal, ...normalizedExternal].forEach((track) => {
    selectedMap.set(track.id, track);
  });

  return analyzeSelectedSongs(Array.from(selectedMap.values()));
}

function dimensionExplanation(dimension, stats) {
  if (dimension === "emotionalArc") {
    return `You lean toward songs with verse introspection ${pct(stats.verse_introspection.mean)} and chorus lift ${pct(stats.chorus_lift.mean)}, meaning you prefer reflective starts that open up emotionally.`;
  }
  if (dimension === "energyShape") {
    return `Your picks center around tempo ${pct(stats.tempo.mean)} and controlled drop intensity ${pct(stats.drop_intensity.mean)}, showing a preference for momentum without chaotic peaks.`;
  }
  if (dimension === "textureProduction") {
    return `Production-wise, you favor warmth ${pct(stats.warmth.mean)} and reverb space ${pct(stats.reverb_space.mean)} with low grit, indicating polished atmospheric textures.`;
  }
  if (dimension === "vocalCharacter") {
    return `You consistently select intimate vocals ${pct(stats.vocal_intimacy.mean)} with breathiness ${pct(stats.vocal_breathiness.mean)} over power belting.`;
  }
  return `Lyrically, your songs cluster around introspection ${pct(stats.lyric_introspection.mean)} and nostalgia ${pct(stats.lyric_nostalgia.mean)}, suggesting reflective storytelling with emotional ambiguity.`;
}

function pct(v) {
  return `${Math.round(v * 100)}%`;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function normalizeText(input) {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hashString(input) {
  const str = String(input || "");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function seededUnit(input) {
  return (hashString(input) % 1000) / 1000;
}

function ensureProfileFeatures(features) {
  const requiredKeys = Object.keys(SONGS[0].features);
  const normalized = {};
  for (const key of requiredKeys) {
    normalized[key] = clamp01(features?.[key]);
  }
  return normalized;
}

function dedupeList(values = []) {
  return Array.from(new Set(values.filter(Boolean)));
}

function inferGenrePriors(genres = []) {
  const joined = genres.join(" ").toLowerCase();
  const priors = {
    introspectionBoost: 0,
    warmthBoost: 0,
    energyBoost: 0,
    gritBoost: 0
  };

  if (/(indie|acoustic|singer-songwriter|folk|ambient|chill|soul|r&b|bedroom pop)/.test(joined)) {
    priors.introspectionBoost += 0.05;
    priors.warmthBoost += 0.04;
  }
  if (/(edm|dance|house|techno|electro|hyperpop|drum and bass|trap|rap|hip hop)/.test(joined)) {
    priors.energyBoost += 0.06;
    priors.gritBoost += 0.03;
  }
  if (/(rock|metal|punk|grunge|garage)/.test(joined)) {
    priors.energyBoost += 0.04;
    priors.gritBoost += 0.06;
  }
  if (/(classical|instrumental|jazz|lofi|lo-fi|cinematic)/.test(joined)) {
    priors.introspectionBoost += 0.04;
    priors.warmthBoost += 0.03;
    priors.energyBoost -= 0.03;
  }

  return priors;
}

function adjustWithGenrePriors(features, genres = []) {
  const priors = inferGenrePriors(genres);
  return ensureProfileFeatures({
    ...features,
    energy: clamp01(features.energy + priors.energyBoost),
    drop_intensity: clamp01(features.drop_intensity + priors.energyBoost * 0.8),
    verse_introspection: clamp01(features.verse_introspection + priors.introspectionBoost),
    lyric_introspection: clamp01(features.lyric_introspection + priors.introspectionBoost),
    lyric_nostalgia: clamp01(features.lyric_nostalgia + priors.warmthBoost * 0.45),
    warmth: clamp01(features.warmth + priors.warmthBoost),
    distortion_grit: clamp01(features.distortion_grit + priors.gritBoost)
  });
}

function normalizeTempoBpm(tempo) {
  if (!Number.isFinite(tempo)) return 0.5;
  return clamp01((tempo - 55) / 145);
}

function synthesizeAudioProxy(track) {
  const signature = seededUnit(`${track.title}|${track.artists?.join(",") || track.artist || ""}`);
  const popularity = clamp01((track.popularity || 50) / 100);
  const durationNorm = clamp01(((track.durationMs || 210000) - 120000) / 220000);
  const proxyEnergy = clamp01(0.35 + popularity * 0.45 + signature * 0.2);
  const proxyDance = clamp01(0.3 + popularity * 0.4 + (1 - durationNorm) * 0.2 + signature * 0.1);
  const proxyValence = clamp01(0.32 + signature * 0.46 + popularity * 0.16);
  return {
    tempo: 80 + durationNorm * 85 + signature * 24,
    energy: proxyEnergy,
    danceability: proxyDance,
    valence: proxyValence,
    acousticness: clamp01(0.25 + (1 - proxyEnergy) * 0.55 + (1 - popularity) * 0.2),
    speechiness: clamp01(0.05 + signature * 0.18 + (track.explicit ? 0.08 : 0)),
    instrumentalness: clamp01(0.04 + (1 - proxyValence) * 0.16 + (1 - popularity) * 0.14),
    liveness: clamp01(0.1 + signature * 0.2 + popularity * 0.1),
    loudness: -18 + proxyEnergy * 12
  };
}

function mapSpotifyFeaturesToProfileFeatures(track, audioFeatures) {
  const proxy = audioFeatures || synthesizeAudioProxy(track);
  const signature = seededUnit(`${track.title}|${track.artists?.join(",") || track.artist || ""}|profile`);
  const energy = clamp01(proxy.energy);
  const danceability = clamp01(proxy.danceability);
  const valence = clamp01(proxy.valence);
  const acousticness = clamp01(proxy.acousticness);
  const speechiness = clamp01(proxy.speechiness);
  const liveness = clamp01(proxy.liveness);
  const instrumentalness = clamp01(proxy.instrumentalness);
  const loudnessNorm = clamp01(((proxy.loudness ?? -12) + 30) / 30);
  const tempoNorm = normalizeTempoBpm(proxy.tempo);

  const baseFeatures = ensureProfileFeatures({
    tempo: tempoNorm,
    energy,
    danceability,
    drop_intensity: clamp01(energy * 0.5 + danceability * 0.25 + loudnessNorm * 0.25),
    verse_introspection: clamp01((1 - energy) * 0.38 + acousticness * 0.26 + (1 - valence) * 0.22 + speechiness * 0.14),
    chorus_lift: clamp01(energy * 0.46 + valence * 0.34 + danceability * 0.2),
    dynamic_range: clamp01((1 - speechiness) * 0.3 + liveness * 0.24 + Math.abs(valence - 0.5) * 0.26 + (1 - instrumentalness) * 0.2),
    warmth: clamp01(acousticness * 0.5 + (1 - energy) * 0.25 + signature * 0.25),
    reverb_space: clamp01(liveness * 0.42 + acousticness * 0.2 + (1 - speechiness) * 0.18 + signature * 0.2),
    distortion_grit: clamp01(energy * 0.48 + (1 - acousticness) * 0.32 + loudnessNorm * 0.2),
    vocal_intimacy: clamp01((1 - energy) * 0.26 + speechiness * 0.2 + acousticness * 0.22 + (1 - liveness) * 0.18 + signature * 0.14),
    vocal_breathiness: clamp01((1 - loudnessNorm) * 0.3 + acousticness * 0.28 + (1 - danceability) * 0.22 + signature * 0.2),
    vocal_power: clamp01(energy * 0.46 + loudnessNorm * 0.34 + danceability * 0.2),
    lyric_introspection: clamp01((1 - valence) * 0.34 + speechiness * 0.24 + (1 - danceability) * 0.22 + signature * 0.2),
    lyric_nostalgia: clamp01((1 - tempoNorm) * 0.28 + acousticness * 0.22 + (1 - valence) * 0.3 + signature * 0.2),
    lyric_ambiguity: clamp01((1 - speechiness) * 0.36 + instrumentalness * 0.24 + (1 - valence) * 0.16 + signature * 0.24)
  });
  return adjustWithGenrePriors(baseFeatures, track.genres || []);
}

async function fetchSpotifyArtistsGenresByIds(token, artistIds) {
  const genreMap = new Map();
  const uniqueIds = Array.from(new Set((artistIds || []).filter(Boolean)));
  if (!uniqueIds.length) return genreMap;

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const batch = uniqueIds.slice(i, i + 50);
    try {
      const response = await fetch(
        `https://api.spotify.com/v1/artists?ids=${encodeURIComponent(batch.join(","))}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) continue;
      const payload = await response.json();
      for (const artist of payload.artists || []) {
        if (!artist?.id) continue;
        genreMap.set(artist.id, artist.genres || []);
      }
    } catch {
      continue;
    }
  }

  return genreMap;
}

function deriveTrackGenres(artists = [], artistGenreMap = new Map()) {
  const collected = [];
  for (const artist of artists) {
    if (!artist?.id) continue;
    const genres = artistGenreMap.get(artist.id) || [];
    collected.push(...genres);
  }
  return dedupeList(collected).slice(0, 6);
}

async function fetchSpotifyAudioFeaturesByIds(token, spotifyIds) {
  const resultMap = new Map();
  const uniqueIds = Array.from(new Set((spotifyIds || []).filter(Boolean)));
  if (!uniqueIds.length) return resultMap;

  for (let i = 0; i < uniqueIds.length; i += 100) {
    const batch = uniqueIds.slice(i, i + 100);
    try {
      const response = await fetch(
        `https://api.spotify.com/v1/audio-features?ids=${encodeURIComponent(batch.join(","))}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) continue;
      const payload = await response.json();
      for (const feature of payload.audio_features || []) {
        if (!feature?.id) continue;
        resultMap.set(feature.id, feature);
      }
    } catch {
      continue;
    }
  }

  return resultMap;
}

function decodeHtmlEntities(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function scrapeSpotifyPlaylistTracks(playlistId) {
  const tracks = [];
  const seen = new Set();
  let offset = 0;
  const pageSize = 100;
  const maxLoops = 50;

  for (let loop = 0; loop < maxLoops; loop += 1) {
    const pageUrl = `https://open.spotify.com/playlist/${playlistId}?nd=1&offset=${offset}`;
    const response = await fetch(pageUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "text/html"
      }
    });
    if (!response.ok) {
      if (loop === 0) throw new Error(`playlist page fetch failed: ${response.status}`);
      break;
    }

    const html = await response.text();
    const beforeCount = tracks.length;
    const rowMatches = html.match(/<div[^>]*data-testid=\"track-row\"[\s\S]*?<\/div><\/div><\/div>/g) || [];

    for (const row of rowMatches) {
      const idMatch = row.match(/aria-labelledby=\"[^\"]*spotify:track:([A-Za-z0-9]+)-\d+\"/);
      const titleMatch = row.match(/aria-label=\"([^\"]+)\"/);
      if (!idMatch || !titleMatch) continue;
      const spotifyId = idMatch[1];
      if (seen.has(spotifyId)) continue;
      seen.add(spotifyId);
      const artists = [
        ...new Set(
          [...row.matchAll(/href=\"\/artist\/[^\"]+\"[^>]*>([^<]+)<\/a>/g)]
            .map((match) => decodeHtmlEntities(match[1]).trim())
            .filter(Boolean)
        )
      ];
      tracks.push({
        spotifyId,
        title: decodeHtmlEntities(titleMatch[1]).trim(),
        artists,
        album: "",
        durationMs: 0,
        popularity: 0,
        explicit: false,
        releaseDate: null,
        previewUrl: null,
        externalUrl: `https://open.spotify.com/track/${spotifyId}`,
        imageUrl: (row.match(/https:\/\/i\.scdn\.co\/image\/[^"'\\s]+/) || [])[0] || null,
        scraped: true
      });
    }

    try {
      const embedHtml = await (
        await fetch(`https://open.spotify.com/embed/playlist/${playlistId}?offset=${offset}`, {
          headers: {
            "User-Agent": "Mozilla/5.0",
            Accept: "text/html"
          }
        })
      ).text();
      const nextDataMatch = embedHtml.match(
        /<script id=\"__NEXT_DATA__\" type=\"application\/json\">([\s\S]*?)<\/script>/
      );
      if (nextDataMatch?.[1]) {
        const nextData = JSON.parse(nextDataMatch[1]);
        const embedTracks = nextData?.props?.pageProps?.state?.data?.entity?.trackList;
        if (Array.isArray(embedTracks)) {
          for (const track of embedTracks) {
            const spotifyId = String(track?.uri || "").replace("spotify:track:", "");
            if (!spotifyId || seen.has(spotifyId)) continue;
            seen.add(spotifyId);
            const artists = [String(track?.subtitle || "").trim()].filter(Boolean);
            tracks.push({
              spotifyId,
              title: decodeHtmlEntities(track?.title || "").trim(),
              artists,
              album: "",
              durationMs: Number(track?.duration || 0),
              popularity: 0,
              explicit: Boolean(track?.isExplicit),
              releaseDate: null,
              previewUrl: track?.audioPreview?.url || null,
              externalUrl: `https://open.spotify.com/track/${spotifyId}`,
              imageUrl: null,
              scraped: true
            });
          }
        }
      }
    } catch {
      // Keep row-based results if embed parsing fails.
    }

    const addedInLoop = tracks.length - beforeCount;
    if (addedInLoop <= 0 || addedInLoop < pageSize) break;
    offset += pageSize;
  }

  if (!tracks.length) {
    throw new Error("no track rows found in playlist HTML");
  }

  return tracks;
}

function normalizeSongDedupeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function songDedupeKey(item) {
  return `${normalizeSongDedupeText(item.title)}::${normalizeSongDedupeText(item.artist)}`;
}

function dedupeSongsByTitleArtist(items) {
  const seenKeys = new Set();
  const seenSpotifyIds = new Set();
  const deduped = [];

  for (const item of items) {
    const spotifyId = item.spotifyId || String(item.id || "").replace(/^spotify:/, "");
    if (spotifyId) {
      if (seenSpotifyIds.has(spotifyId)) continue;
      seenSpotifyIds.add(spotifyId);
    }

    const key = songDedupeKey(item);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    deduped.push(item);
  }

  return deduped;
}

async function searchSpotifyTracks(query, limit = 25) {
  const token = await getSpotifyAccessToken();
  const parsedLimit = Number.parseInt(String(limit), 10);
  // Spotify app-level search currently rejects limits above 10 in this environment.
  const safeLimit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(parsedLimit, 10))
    : 10;
  const response = await fetch(
    `https://api.spotify.com/v1/search?type=track&limit=${safeLimit}&market=US&q=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Spotify search failed: ${response.status} ${text}`);
  }
  const payload = await response.json();
  const rawTracks = (payload.tracks?.items || []).map((track) => ({
    id: track.id,
    title: track.name,
    artist: (track.artists || []).map((a) => a.name).join(", "),
    artists: (track.artists || []).map((a) => ({ id: a.id, name: a.name })),
    genres: [],
    popularity: track.popularity || 0,
    explicit: Boolean(track.explicit),
    durationMs: track.duration_ms || 0,
    releaseDate: track.album?.release_date || null,
    imageUrl: track.album?.images?.[0]?.url || null,
    externalUrl: track.external_urls?.spotify || null
  }));
  const [featureMap, artistGenreMap] = await Promise.all([
    fetchSpotifyAudioFeaturesByIds(
      token,
      rawTracks.map((track) => track.id)
    ),
    fetchSpotifyArtistsGenresByIds(
      token,
      rawTracks.flatMap((track) => track.artists.map((artist) => artist.id))
    )
  ]);

  return dedupeSongsByTitleArtist(
    rawTracks.map((track) => {
    const derivedGenres = deriveTrackGenres(track.artists, artistGenreMap);
    const localMatch = matchSpotifyTrackToLocal({
      title: track.title,
      artists: track.artists.map((artist) => artist.name)
    });
    const audioFeatures = featureMap.get(track.id);
    const enrichedTrack = {
      ...track,
      genres: derivedGenres,
      artists: track.artists.map((artist) => artist.name)
    };
    const featureVector = localMatch
      ? ensureProfileFeatures(localMatch.features)
      : mapSpotifyFeaturesToProfileFeatures(enrichedTrack, audioFeatures);
    return {
      id: `spotify:${track.id}`,
      spotifyId: track.id,
      title: track.title,
      artist: track.artist,
      genres: localMatch?.genres || derivedGenres,
      imageUrl: track.imageUrl || null,
      externalUrl: track.externalUrl,
      source: "spotify",
      localSongId: localMatch ? localMatch.id : null,
      analysisSource: localMatch
        ? "local_match"
        : audioFeatures
          ? "spotify_audio_features"
          : "metadata_estimate",
      featureVector
    };
  })
  );
}

function mapSpotifyPlaylistToLibraryItem(playlist) {
  if (!playlist?.id) return null;
  return {
    id: `playlist:${playlist.id}`,
    type: "playlist",
    playlistId: playlist.id,
    name: playlist.name || "Untitled playlist",
    owner: playlist.owner?.display_name || "Unknown",
    totalTracks: Number(playlist.tracks?.total || 0),
    imageUrl: Array.isArray(playlist.images) && playlist.images.length
      ? playlist.images[0].url
      : null,
    externalUrl: playlist.external_urls?.spotify || `https://open.spotify.com/playlist/${playlist.id}`
  };
}

async function fetchAllSpotifyUserPlaylists(token) {
  const authHeaders = { Authorization: `Bearer ${token}` };
  const playlists = [];
  const limit = 50;
  let offset = 0;
  let total = Number.POSITIVE_INFINITY;

  while (offset < total) {
    const pageRes = await fetch(
      `https://api.spotify.com/v1/me/playlists?limit=${limit}&offset=${offset}`,
      { headers: authHeaders }
    );
    if (!pageRes.ok) {
      const text = await pageRes.text();
      throw new Error(`Spotify playlists fetch failed: ${text}`);
    }

    const page = await pageRes.json();
    if (Number.isFinite(page.total)) {
      total = page.total;
    }
    const items = Array.isArray(page.items) ? page.items : [];
    if (!items.length) break;

    for (const playlist of items) {
      const mapped = mapSpotifyPlaylistToLibraryItem(playlist);
      if (mapped) playlists.push(mapped);
    }

    offset += limit;
    if (items.length < limit) break;
  }

  return playlists;
}

async function fetchSpotifyPlaylistMeta(token, playlistId) {
  const playlistMetaRes = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}?fields=id,name,images,external_urls,owner(display_name),tracks(total)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!playlistMetaRes.ok) {
    const text = await playlistMetaRes.text();
    throw new Error(`Spotify playlist fetch failed: ${text}`);
  }
  return playlistMetaRes.json();
}

async function fetchSpotifyPlaylistTracks(token, playlistId) {
  async function fetchPlaylistTracksViaApi(accessToken) {
    const authHeaders = { Authorization: `Bearer ${accessToken}` };
    const tracks = [];
    const limit = 100;
    let offset = 0;
    let total = Number.POSITIVE_INFINITY;
    const trackFields =
      "track(id,name,duration_ms,popularity,explicit,preview_url,external_urls,album(name,images,release_date),artists(id,name))";

    while (offset < total && tracks.length < 5000) {
      const pageRes = await fetch(
        `https://api.spotify.com/v1/playlists/${encodeURIComponent(playlistId)}/tracks?limit=${limit}&offset=${offset}&fields=total,items(${trackFields})`,
        { headers: authHeaders }
      );
      if (!pageRes.ok) {
        const text = await pageRes.text();
        return { ok: false, status: pageRes.status, errorText: text, tracks };
      }

      const page = await pageRes.json();
      if (Number.isFinite(page.total)) {
        total = page.total;
      }

      const items = Array.isArray(page.items) ? page.items : [];
      if (!items.length) break;

      for (const item of items) {
        const track = item?.track;
        if (!track || !track.id) continue;
        tracks.push({
          spotifyId: track.id,
          title: track.name,
          artists: (track.artists || []).map((a) => a.name),
          artistObjects: (track.artists || []).map((a) => ({ id: a.id, name: a.name })),
          album: track.album?.name || "",
          durationMs: track.duration_ms || 0,
          popularity: track.popularity || 0,
          explicit: Boolean(track.explicit),
          releaseDate: track.album?.release_date || null,
          previewUrl: track.preview_url || null,
          externalUrl: track.external_urls?.spotify || null,
          imageUrl: track.album?.images?.[0]?.url || null
        });
      }

      offset += limit;
      if (items.length < limit) break;
    }

    return { ok: true, tracks };
  }

  const primaryApi = await fetchPlaylistTracksViaApi(token);
  if (primaryApi.ok) {
    return { tracks: primaryApi.tracks, usedScrapeFallback: false };
  }

  if (primaryApi.status === 403) {
    try {
      const appToken = await getSpotifyAccessToken();
      if (appToken && appToken !== token) {
        const appApi = await fetchPlaylistTracksViaApi(appToken);
        if (appApi.ok) {
          return { tracks: appApi.tracks, usedScrapeFallback: false };
        }
      }
    } catch {
      // Fall through to scraping fallback.
    }

    const scrapedTracks = await scrapeSpotifyPlaylistTracks(playlistId);
    return { tracks: scrapedTracks, usedScrapeFallback: true };
  }

  throw new Error(`Spotify tracks fetch failed: ${primaryApi.errorText || "unknown error"}`);
}

async function enrichSpotifyTracksForAnalysis(token, tracks) {
  const [audioFeatureMap, artistGenreMap] = await Promise.all([
    fetchSpotifyAudioFeaturesByIds(
      token,
      tracks.map((track) => track.spotifyId)
    ),
    fetchSpotifyArtistsGenresByIds(
      token,
      tracks.flatMap((track) => (track.artistObjects || []).map((artist) => artist.id))
    )
  ]);

  const matchedSongIds = [];
  const enrichedTracks = tracks.map((track) => {
    const derivedGenres = deriveTrackGenres(track.artistObjects || [], artistGenreMap);
    const enrichedTrack = {
      ...track,
      genres: derivedGenres
    };
    const match = matchSpotifyTrackToLocal(enrichedTrack);
    if (match) matchedSongIds.push(match.id);
    const spotifyFeatures = audioFeatureMap.get(track.spotifyId);
    const featureVector = match
      ? ensureProfileFeatures(match.features)
      : mapSpotifyFeaturesToProfileFeatures(enrichedTrack, spotifyFeatures);
    return {
      id: `spotify:${track.spotifyId}`,
      spotifyId: track.spotifyId,
      title: track.title,
      artist: (track.artists || []).join(", "),
      artists: track.artists,
      album: track.album,
      imageUrl: track.imageUrl || null,
      externalUrl: track.externalUrl || null,
      genres: match?.genres || derivedGenres,
      localSongId: match ? match.id : null,
      analysisSource: match
        ? "local_match"
        : spotifyFeatures
          ? "spotify_audio_features"
          : "metadata_estimate",
      featureVector
    };
  });

  return {
    enrichedTracks,
    matchedSongIds: Array.from(new Set(matchedSongIds))
  };
}

function mapPlaylistTracksForImport(tracks) {
  return tracks.map((track) => ({
    id: `spotify:${track.spotifyId}`,
    spotifyId: track.spotifyId,
    title: track.title,
    artist: (track.artists || []).join(", "),
    artists: track.artists,
    album: track.album,
    imageUrl: track.imageUrl || null,
    externalUrl: track.externalUrl || null,
    genres: [],
    localSongId: null,
    analysisSource: null,
    featureVector: null
  }));
}

async function fetchSpotifySavedTracks(token, maxTracks = 200) {
  const authHeaders = { Authorization: `Bearer ${token}` };
  const tracks = [];
  let offset = 0;

  while (tracks.length < maxTracks) {
    const limit = Math.min(50, maxTracks - tracks.length);
    const pageRes = await fetch(
      `https://api.spotify.com/v1/me/tracks?limit=${limit}&offset=${offset}`,
      { headers: authHeaders }
    );
    if (!pageRes.ok) {
      const text = await pageRes.text();
      throw new Error(`Spotify saved tracks fetch failed: ${text}`);
    }
    const page = await pageRes.json();
    const items = page.items || [];
    if (!items.length) break;
    for (const item of items) {
      const track = item?.track;
      if (!track?.id) continue;
      tracks.push({
        spotifyId: track.id,
        title: track.name,
        artists: (track.artists || []).map((a) => a.name),
        artistObjects: (track.artists || []).map((a) => ({ id: a.id, name: a.name })),
        album: track.album?.name || "",
        durationMs: track.duration_ms || 0,
        popularity: track.popularity || 0,
        explicit: Boolean(track.explicit),
        releaseDate: track.album?.release_date || null,
        previewUrl: track.preview_url || null,
        externalUrl: track.external_urls?.spotify || null,
        imageUrl: track.album?.images?.[0]?.url || null,
        addedAt: item?.added_at || null
      });
    }
    if (!page.next) break;
    offset += items.length;
  }

  return tracks;
}

function parseSpotifyPlaylistId(playlistUrl) {
  const trimmed = String(playlistUrl || "").trim();
  if (!trimmed) return null;

  const uriMatch = trimmed.match(/^spotify:playlist:([a-zA-Z0-9]+)$/);
  if (uriMatch) return uriMatch[1];

  try {
    const url = new URL(trimmed);
    if (!url.hostname.includes("spotify.com")) return null;
    const pathMatch = url.pathname.match(/\/playlist\/([a-zA-Z0-9]+)/);
    return pathMatch ? pathMatch[1] : null;
  } catch {
    return null;
  }
}

async function getSpotifyAccessToken() {
  const now = Date.now();
  if (spotifyTokenCache.token && spotifyTokenCache.expiresAt > now + 10_000) {
    return spotifyTokenCache.token;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Missing SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET.");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Spotify auth failed: ${response.status} ${text}`);
  }

  const data = await response.json();
  spotifyTokenCache = {
    token: data.access_token,
    expiresAt: now + Number(data.expires_in || 3600) * 1000
  };
  return spotifyTokenCache.token;
}

function getSpotifyOAuthConfig() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI || "http://127.0.0.1:3000/api/spotify/callback";
  if (!clientId || !clientSecret) {
    throw new Error("Missing SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET.");
  }
  return { clientId, clientSecret, redirectUri };
}

function createAuthState() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function refreshSpotifyUserToken() {
  const { clientId, clientSecret } = getSpotifyOAuthConfig();
  if (!spotifyUserAuth.refreshToken) throw new Error("Spotify user token not connected.");
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: spotifyUserAuth.refreshToken
    })
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Spotify user token refresh failed: ${response.status} ${text}`);
  }
  const data = await response.json();
  spotifyUserAuth = {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || spotifyUserAuth.refreshToken,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
    scope: data.scope || spotifyUserAuth.scope
  };
  await saveSpotifyUserAuthToDisk();
  return spotifyUserAuth.accessToken;
}

async function getSpotifyUserAccessToken() {
  if (!spotifyUserAuth.accessToken && spotifyUserAuth.refreshToken) {
    return refreshSpotifyUserToken();
  }
  if (!spotifyUserAuth.accessToken) {
    throw new Error("Spotify account not connected. Connect Spotify first.");
  }
  if (spotifyUserAuth.expiresAt > Date.now() + 10_000) {
    return spotifyUserAuth.accessToken;
  }
  return refreshSpotifyUserToken();
}

function matchSpotifyTrackToLocal(track) {
  const title = normalizeText(track.title);
  const artists = track.artists.map(normalizeText);
  return SONGS.find((song) => {
    const songTitle = normalizeText(song.title);
    const songArtist = normalizeText(song.artist);
    if (songTitle !== title) return false;
    return artists.some((artist) => songArtist.includes(artist) || artist.includes(songArtist));
  });
}

function recommendFromTaste(songIds, topK = 5) {
  const analysis = analyzeTaste(songIds);
  const selectedSet = new Set(songIds);

  const scored = SONGS.filter((s) => !selectedSet.has(s.id)).map((song) => {
    let score = 0;
    const reasons = [];

    for (const [dimension, keys] of Object.entries(FEATURE_GROUPS)) {
      const target = Object.fromEntries(keys.map((k) => [k, analysis.centroid[k]]));
      const candidate = Object.fromEntries(keys.map((k) => [k, song.features[k]]));
      const sim = cosineSimilarity(target, candidate);
      score += sim * FEATURE_WEIGHTS[dimension];
      reasons.push({ dimension, similarity: Number(sim.toFixed(3)) });
    }

    const genreBoost = analysis.dominantGenres.some((g) => song.genres.includes(g)) ? 0.04 : 0;
    score += genreBoost;

    return {
      id: song.id,
      title: song.title,
      artist: song.artist,
      genres: song.genres,
      score: Number(score.toFixed(4)),
      why: reasons.sort((a, b) => b.similarity - a.similarity).slice(0, 2)
    };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}

async function enrichLocalCatalogItems(items) {
  return Promise.all(
    items.map(async (song) => {
      const cacheKey = song.id;
      if (localSongArtCache.has(cacheKey)) {
        return { ...song, ...localSongArtCache.get(cacheKey) };
      }
      try {
        const results = await searchSpotifyTracks(`${song.title} ${song.artist}`, 1);
        const top = results[0];
        const art = {
          imageUrl: top?.imageUrl || null,
          externalUrl: top?.externalUrl || null
        };
        localSongArtCache.set(cacheKey, art);
        return { ...song, ...art };
      } catch {
        return { ...song, imageUrl: null, externalUrl: null };
      }
    })
  );
}

function extractSpotifyTrackIdFromItem(item) {
  if (item?.spotifyId) return String(item.spotifyId);
  const id = String(item?.id || "");
  if (id.startsWith("spotify:")) return id.replace(/^spotify:/, "");
  const url = String(item?.externalUrl || "");
  const match = url.match(/track\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

async function fetchSpotifyJsonWithRetry(url, token, retries = 3) {
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (response.status === 429 && attempt < retries - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      continue;
    }
    return response;
  }
  return null;
}

async function resolveTrackImageUrl(token, item) {
  const spotifyId = extractSpotifyTrackIdFromItem(item);
  const artist = item?.artist || (Array.isArray(item?.artists) ? item.artists.join(", ") : "");

  if (spotifyId && trackImageCache.has(spotifyId)) {
    return trackImageCache.get(spotifyId);
  }

  if (spotifyId) {
    const response = await fetchSpotifyJsonWithRetry(
      `https://api.spotify.com/v1/tracks/${encodeURIComponent(spotifyId)}?market=US`,
      token
    );
    if (response?.ok) {
      const track = await response.json();
      const imageUrl = track.album?.images?.[0]?.url || null;
      trackImageCache.set(spotifyId, imageUrl);
      if (imageUrl) return imageUrl;
    }
  }

  const query = `${item?.title || ""} ${artist}`.trim();
  if (!query) {
    if (spotifyId) trackImageCache.set(spotifyId, null);
    return null;
  }
  try {
    const matches = await searchSpotifyTracks(query, 1);
    const imageUrl = matches[0]?.imageUrl || null;
    if (spotifyId) trackImageCache.set(spotifyId, imageUrl);
    return imageUrl;
  } catch {
    if (spotifyId) trackImageCache.set(spotifyId, null);
    return null;
  }
}

async function resolveTrackImagesForItems(items, preferredToken = null) {
  const images = {};
  let token = preferredToken;
  if (!token) {
    try {
      token = await getSpotifyUserAccessToken();
    } catch {
      token = await getSpotifyAccessToken();
    }
  }

  const pending = items.filter((item) => String(item?.id || "") && !item?.imageUrl);
  const batchSize = 5;
  for (let offset = 0; offset < pending.length; offset += batchSize) {
    const batch = pending.slice(offset, offset + batchSize);
    const results = await Promise.all(
      batch.map(async (item) => {
        try {
          const imageUrl = await resolveTrackImageUrl(token, item);
          return [String(item.id), imageUrl];
        } catch {
          return [String(item.id), null];
        }
      })
    );
    for (const [libraryId, imageUrl] of results) {
      if (imageUrl) images[libraryId] = imageUrl;
    }
    if (offset + batchSize < pending.length) {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }

  return images;
}

app.get("/api/songs", async (req, res) => {
  const q = String(req.query.q || "").toLowerCase().trim();
  const useSpotify = String(req.query.source || "").toLowerCase() === "spotify";
  if (useSpotify && q) {
    searchSpotifyTracks(q, 25)
      .then((items) => res.json({ items }))
      .catch((error) => res.status(400).json({ error: error.message || "Spotify search failed." }));
    return;
  }

  const matches = SONGS.filter((s) => {
    if (!q) return true;
    return (
      s.title.toLowerCase().includes(q) ||
      s.artist.toLowerCase().includes(q) ||
      s.genres.some((g) => g.includes(q)) ||
      s.tags.some((t) => t.includes(q))
    );
  }).map(({ features, ...safe }) => safe);

  try {
    const items = dedupeSongsByTitleArtist(await enrichLocalCatalogItems(matches.slice(0, 25)));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to load songs." });
  }
});

app.post("/api/library/track-images", async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    let token = null;
    try {
      token = await getSpotifyUserAccessToken();
    } catch {
      token = await getSpotifyAccessToken();
    }
    const images = await resolveTrackImagesForItems(items, token);
    return res.json({ images });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to resolve track images." });
  }
});

app.get("/api/spotify/status", async (_req, res) => {
  const connected = Boolean(spotifyUserAuth.refreshToken || spotifyUserAuth.accessToken);
  const scopeText = spotifyUserAuth.scope || "";
  const scopes = scopeText.split(/\s+/).filter(Boolean);
  res.json({
    connected,
    expiresAt: spotifyUserAuth.expiresAt || null,
    scope: scopeText,
    hasLibraryScope: scopes.includes("user-library-read"),
    hasPlaylistScope: scopes.includes("playlist-read-private") || scopes.includes("playlist-read-collaborative")
  });
});

app.get("/api/spotify/account", async (_req, res) => {
  try {
    const token = await getSpotifyUserAccessToken();
    const response = await fetch("https://api.spotify.com/v1/me", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      const text = await response.text();
      return res.status(response.status).json({ error: `Spotify account fetch failed: ${text}` });
    }
    const payload = await response.json();
    const scopes = (spotifyUserAuth.scope || "").split(/\s+/).filter(Boolean);
    return res.json({
      id: payload.id || null,
      displayName: payload.display_name || null,
      email: payload.email || null,
      country: payload.country || null,
      product: payload.product || null,
      followers: Number(payload.followers?.total || 0),
      imageUrl: payload.images?.[0]?.url || null,
      externalUrl: payload.external_urls?.spotify || null,
      expiresAt: spotifyUserAuth.expiresAt || null,
      scopes
    });
  } catch (error) {
    if (String(error?.message || "").toLowerCase().includes("not connected")) {
      return res.status(401).json({ error: "Spotify account not connected." });
    }
    return res.status(500).json({ error: error.message || "Failed to load Spotify account." });
  }
});

app.get("/api/spotify/connect", (req, res) => {
  try {
    const { clientId, redirectUri } = getSpotifyOAuthConfig();
    spotifyAuthState = createAuthState();
    const authUrl = new URL("https://accounts.spotify.com/authorize");
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("scope", "playlist-read-private playlist-read-collaborative user-library-read");
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("state", spotifyAuthState);
    if (String(req.query.showDialog || "").toLowerCase() === "true") {
      authUrl.searchParams.set("show_dialog", "true");
    }
    res.redirect(authUrl.toString());
  } catch (error) {
    res.status(400).send(error.message || "Spotify OAuth setup failed.");
  }
});

app.get("/api/spotify/user-libraries", async (_req, res) => {
  try {
    const token = await getSpotifyUserAccessToken();
    const authHeaders = { Authorization: `Bearer ${token}` };
    const libraries = [];

    try {
      const likedRes = await fetch("https://api.spotify.com/v1/me/tracks?limit=1", { headers: authHeaders });
      if (likedRes.ok) {
        const liked = await likedRes.json();
        libraries.push({
          id: "saved",
          type: "saved",
          name: "Liked Songs",
          owner: "You",
          totalTracks: Number(liked.total || 0),
          externalUrl: "https://open.spotify.com/collection/tracks"
        });
      }
    } catch {
      // Non-fatal; continue with playlists.
    }

    const playlistLibraries = await fetchAllSpotifyUserPlaylists(token);
    libraries.push(...playlistLibraries);

    return res.json({
      libraries,
      totals: {
        playlists: libraries.filter((lib) => lib.type === "playlist").length,
        tracks: libraries.reduce((sum, lib) => sum + Number(lib.totalTracks || 0), 0)
      }
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to load Spotify libraries." });
  }
});

app.get("/api/spotify/callback", async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error) {
      return res.redirect(`/account.html?spotify=error&reason=${encodeURIComponent(String(error))}`);
    }
    if (!code || !state || String(state) !== String(spotifyAuthState)) {
      return res.redirect("/account.html?spotify=error&reason=state_mismatch");
    }
    const { clientId, clientSecret, redirectUri } = getSpotifyOAuthConfig();
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: redirectUri
      })
    });
    if (!tokenRes.ok) {
      const text = await tokenRes.text();
      return res.redirect(`/account.html?spotify=error&reason=${encodeURIComponent(`token_${tokenRes.status}`)}&details=${encodeURIComponent(text)}`);
    }
    const tokenData = await tokenRes.json();
    spotifyUserAuth = {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || null,
      expiresAt: Date.now() + Number(tokenData.expires_in || 3600) * 1000,
      scope: tokenData.scope || ""
    };
    await saveSpotifyUserAuthToDisk();
    spotifyAuthState = null;
    return res.redirect("/account.html?spotify=connected");
  } catch (err) {
    return res.redirect(`/account.html?spotify=error&reason=${encodeURIComponent(err.message || "callback_failed")}`);
  }
});

app.post("/api/analyze-common", (req, res) => {
  try {
    const { songIds, tracks } = req.body;
    if (!Array.isArray(songIds) && !Array.isArray(tracks)) {
      return res.status(400).json({ error: "Provide songIds and/or tracks for analysis." });
    }
    const analysis = analyzeTasteMixed(
      Array.isArray(songIds) ? songIds : [],
      Array.isArray(tracks) ? tracks : []
    );
    res.json(analysis);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/recommend-from-group", (req, res) => {
  try {
    const { songIds, topK } = req.body;
    if (!Array.isArray(songIds)) {
      return res.status(400).json({ error: "songIds must be an array" });
    }
    const recommendations = recommendFromTaste(songIds, Number(topK) || 5);
    res.json({ recommendations });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get("/api/spotify/playlist/:playlistId", async (req, res) => {
  try {
    const playlistId = String(req.params.playlistId || "").trim();
    if (!playlistId) {
      return res.status(400).json({ error: "playlistId is required." });
    }

    const token = await getSpotifyUserAccessToken();
    const playlistMeta = await fetchSpotifyPlaylistMeta(token, playlistId);
    const { tracks, usedScrapeFallback } = await fetchSpotifyPlaylistTracks(token, playlistId);
    const importTracks = mapPlaylistTracksForImport(tracks);

    return res.json({
      playlist: {
        id: playlistMeta.id,
        name: playlistMeta.name,
        owner: playlistMeta.owner?.display_name || "Unknown",
        totalTracks: playlistMeta.tracks?.total || importTracks.length,
        imageUrl: Array.isArray(playlistMeta.images) && playlistMeta.images.length
          ? playlistMeta.images[0].url
          : null,
        externalUrl: playlistMeta.external_urls?.spotify || `https://open.spotify.com/playlist/${playlistId}`
      },
      tracks: importTracks,
      importSource: usedScrapeFallback ? "playlist_page_scrape" : "spotify_api",
      importWarning: usedScrapeFallback
        ? "Used web scraping fallback; track list may be incomplete."
        : null
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to load Spotify playlist." });
  }
});

app.post("/api/import-spotify-playlist", async (req, res) => {
  try {
    const playlistUrl = String(req.body?.playlistUrl || "").trim();
    if (!playlistUrl) {
      return res.status(400).json({ error: "playlistUrl is required." });
    }

    const playlistId = parseSpotifyPlaylistId(playlistUrl);
    if (!playlistId) {
      return res.status(400).json({ error: "Invalid Spotify playlist URL or URI." });
    }

    const token = await getSpotifyUserAccessToken();
    const playlistMeta = await fetchSpotifyPlaylistMeta(token, playlistId);
    const { tracks, usedScrapeFallback } = await fetchSpotifyPlaylistTracks(token, playlistId);
    const { enrichedTracks, matchedSongIds } = await enrichSpotifyTracksForAnalysis(token, tracks);

    return res.json({
      playlist: {
        id: playlistMeta.id,
        name: playlistMeta.name,
        owner: playlistMeta.owner?.display_name || "Unknown",
        totalTracks: playlistMeta.tracks?.total || enrichedTracks.length,
        externalUrl: playlistMeta.external_urls?.spotify || playlistUrl
      },
      tracks: enrichedTracks,
      matchedSongIds: Array.from(new Set(matchedSongIds)),
      importSource: usedScrapeFallback ? "playlist_page_scrape" : "spotify_api",
      importWarning: usedScrapeFallback
        ? "Used web scraping fallback with paged attempts; if totals look short, reconnect Spotify and retry."
        : null
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to import Spotify playlist." });
  }
});

app.post("/api/import-spotify-saved", async (req, res) => {
  try {
    const parsedMax = Number.parseInt(String(req.body?.maxTracks || 200), 10);
    const maxTracks = Number.isFinite(parsedMax)
      ? Math.max(20, Math.min(parsedMax, 500))
      : 200;
    const token = await getSpotifyUserAccessToken();
    const tracks = await fetchSpotifySavedTracks(token, maxTracks);
    const { enrichedTracks, matchedSongIds } = await enrichSpotifyTracksForAnalysis(token, tracks);

    return res.json({
      source: "spotify_saved_tracks",
      totalImported: enrichedTracks.length,
      tracks: enrichedTracks,
      matchedSongIds: Array.from(new Set(matchedSongIds))
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to import Spotify saved tracks." });
  }
});

app.post("/api/import-spotify-libraries", async (req, res) => {
  try {
    const libraryIds = Array.isArray(req.body?.libraryIds)
      ? req.body.libraryIds.map((id) => String(id || "").trim()).filter(Boolean)
      : [];
    if (!libraryIds.length) {
      return res.status(400).json({ error: "libraryIds is required." });
    }

    const parsedMax = Number.parseInt(String(req.body?.maxTracksPerLibrary || 200), 10);
    const maxTracksPerLibrary = Number.isFinite(parsedMax)
      ? Math.max(20, Math.min(parsedMax, 500))
      : 200;
    const token = await getSpotifyUserAccessToken();

    const sourceSummaries = [];
    const allTracks = [];
    for (const libraryId of libraryIds) {
      if (libraryId === "saved") {
        const savedTracks = await fetchSpotifySavedTracks(token, maxTracksPerLibrary);
        allTracks.push(...savedTracks);
        sourceSummaries.push({
          id: "saved",
          type: "saved",
          name: "Liked Songs",
          importedTracks: savedTracks.length
        });
        continue;
      }

      if (libraryId.startsWith("playlist:")) {
        const playlistId = libraryId.replace("playlist:", "");
        const meta = await fetchSpotifyPlaylistMeta(token, playlistId);
        const { tracks } = await fetchSpotifyPlaylistTracks(token, playlistId);
        const limited = tracks.slice(0, maxTracksPerLibrary);
        allTracks.push(...limited);
        sourceSummaries.push({
          id: libraryId,
          type: "playlist",
          name: meta.name || "Playlist",
          importedTracks: limited.length
        });
      }
    }

    const dedupedByTrack = Array.from(
      new Map(allTracks.map((track) => [track.spotifyId, track])).values()
    );
    const { enrichedTracks, matchedSongIds } = await enrichSpotifyTracksForAnalysis(token, dedupedByTrack);

    return res.json({
      source: "spotify_libraries",
      selectedLibraries: libraryIds,
      sources: sourceSummaries,
      totalImported: enrichedTracks.length,
      tracks: enrichedTracks,
      matchedSongIds
    });
  } catch (error) {
    return res.status(500).json({ error: error.message || "Failed to import Spotify libraries." });
  }
});

app.get("/healthz", (_req, res) => {
  res.json({
    ok: true,
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

app.get("/readyz", (_req, res) => {
  res.json({ ready: true });
});

app.use((err, req, res, next) => {
  if (err?.message === "CORS origin denied.") {
    return res.status(403).json({ error: "Origin not allowed by CORS policy." });
  }
  if (req.path.startsWith("/api/")) {
    return res.status(500).json({ error: "Internal server error." });
  }
  return next(err);
});

const initPromise = loadSpotifyUserAuthFromDisk();

export default async function handler(req, res) {
  await initPromise;
  return app(req, res);
}

if (!process.env.VERCEL) {
  initPromise.then(() => {
    const server = app.listen(PORT, () => {
      console.log(`Taste DNA MVP running at http://localhost:${PORT}`);
      console.log(`Spotify redirect URI: ${process.env.SPOTIFY_REDIRECT_URI || "http://127.0.0.1:3000/api/spotify/callback"}`);
    });

    function shutdown(signal) {
      console.log(`${signal} received. Closing HTTP server...`);
      server.close((error) => {
        if (error) {
          console.error("Error while closing server:", error);
          process.exit(1);
          return;
        }
        process.exit(0);
      });
      setTimeout(() => {
        console.error("Forced shutdown after timeout.");
        process.exit(1);
      }, 10_000).unref();
    }

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  }).catch((error) => {
    console.error("Startup initialization failed:", error);
    process.exit(1);
  });
}
