# Taste DNA MVP

A lean MVP website where users:
- search songs
- select multiple songs they like
- get a mathematical "why you like this" breakdown
- get recommendations based on common taste profile

No model training is required.

## Stack

- Backend: Express (`server.js`)
- Frontend: Vanilla HTML/CSS/JS (`public/`)
- Data: in-memory song catalog (replaceable with Spotify/Last.fm/etc.)

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## How the Math Works

Each song has a feature vector normalized to `[0,1]`, split into 5 interpretable dimensions:

1. Emotional Arc
2. Energy Shape
3. Texture & Production
4. Vocal Character
5. Lyrical Psychology

### 1) Multi-song common profile

If user selects songs `S = {s1, s2, ..., sn}`, for each feature `f`:

- **Centroid (taste center)**  
  `mu_f = (1/n) * sum_i s_i[f]`
- **Consistency**  
  `sigma_f = std(s_i[f])`
  `consistency_f = max(0, 1 - sigma_f / 0.35)`

Low variance means the user repeatedly picks similar values for that feature.

### 2) Preference strength vs catalog baseline

For each feature:

- `z_f = (mu_f - baseline_mean_f) / baseline_std_f`

Large absolute z-score means the user deviates from average catalog behavior.

### 3) Dimension confidence

For each dimension `D` with feature set `F_D`:

- `consistency_D = mean(consistency_f for f in F_D)`
- `strength_D = mean(abs(z_f) for f in F_D)`
- `confidence_D = min(1, 0.65 * consistency_D + 0.35 * min(strength_D / 2, 1))`

So confidence is high when preference is both stable and meaningfully distinctive.

### 4) Recommendation score

For a candidate song `c`, compute cosine similarity per dimension:

- `sim_D = cosine(centroid_D, c_D)`

Weighted score:

- `score(c) = sum_D (w_D * sim_D) + genre_boost`

Dimension weights in MVP:
- Emotional Arc: 0.24
- Energy Shape: 0.24
- Texture & Production: 0.20
- Vocal Character: 0.16
- Lyrical Psychology: 0.16

Recommendations are sorted by this score.

## API

- `GET /api/songs?q=...`
  - Search songs
- `POST /api/analyze-common`
  - Body: `{ "songIds": ["s1", "s3", ...] }`
  - Returns Taste DNA breakdown + confidence + explanations
- `POST /api/recommend-from-group`
  - Body: `{ "songIds": ["s1", "s3"], "topK": 6 }`
  - Returns ranked recommendations + top matching dimensions
- `POST /api/import-spotify-playlist`
  - Body: `{ "playlistUrl": "https://open.spotify.com/playlist/..." }`
  - Returns extracted playlist tracks + local catalog matches
- `POST /api/import-spotify-saved`
  - Body (optional): `{ "maxTracks": 200 }` (`20-500`)
  - Returns the connected user's saved tracks + local matches
- `GET /api/spotify/user-libraries`
  - Returns connected user's Spotify libraries (`Liked Songs` + playlists)
- `POST /api/import-spotify-libraries`
  - Body: `{ "libraryIds": ["saved", "playlist:..."], "maxTracksPerLibrary": 300 }`
  - Imports tracks from multiple selected Spotify libraries into one analysis-ready set

## Spotify playlist import setup

To enable importing public Spotify playlists, set:

```bash
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
```

Without these env vars, the playlist import endpoint will return an explicit configuration error.

## Replacing local dataset with online tools

For MVP without training your own models:

- Spotify API: search + metadata + artists/genres
- Last.fm API: tags + similar tracks
- Hosted embedding APIs (OpenAI/Cohere): lyrics/theme embeddings
- Optional music intelligence APIs (Cyanite/AIMS): richer production/emotion tags

Map their outputs into the existing `features` schema in `server.js`, and the same math/ranking logic will keep working.
