# Suzu — no-key music web app prototype (v0.4.0)

Suzu is a mobile-first music discovery/player prototype built around public YouTube Music catalogue data, the official YouTube embedded player, and independent lyrics providers. It does not ask the user to sign in to Google or import a personal YouTube Music library.

## Included in v0.2

- Public YouTube Music search for songs, artists, albums and playlists.
- Artist pages with top songs and album browsing; album pages with track lists; public playlist browsing.
- YouTube IFrame embedded playback with play/pause, previous/next, seeking and volume.
- Queue add/play/remove/reorder, shuffle and repeat controls. Queue state is saved in this browser.
- Lyrics panel with automatic lookup, timed line highlighting and word/syllable highlighting when TTML timing is available.
- Lyrics provider order: Better Lyrics TTML, Better Lyrics Kugou line-synced fallback, then LRCLIB synced/plain fallback.
- Local playlists: create, save tracks, open, play all and delete. They are stored in browser local storage and are not synced between devices.
- Soft Canopy visual system supplied for this project.

## Stack

- FastAPI + `ytmusicapi` for anonymous public catalogue search and browsing.
- Better Lyrics + LRCLIB for lyrics (no Google API key).
- Official YouTube IFrame Player API for playback.
- Plain HTML/CSS/JS frontend (no frontend build step).

## Deploy

One container serves both the app and the API from the same address, so no CORS setup is needed.

```bash
docker build -t suzu .
docker run --rm -p 8787:8787 suzu
```

Open `http://localhost:8787`. On a container host, deploy the repository with its `Dockerfile`, set the health check path to `/health`, and use HTTPS. The container listens on `PORT` (default 8787). Run one instance, because the cache and rate limit are held in memory.

| Variable | Default | Purpose |
|---|---|---|
| `SUZU_RATE_LIMIT` | `60` | Requests per minute per visitor; 0 disables |
| `SUZU_PROXY_HOPS` | `0` | Number of trusted proxies in front of the app. Most hosts need `1`; with a wrong value, visitors share a limit or can spoof their IP |
| `SUZU_ALLOWED_ORIGINS` | local dev | Only needed if the frontend is hosted separately |

### After the first deploy

1. Open `/health`.
2. Search for a song. A 502 means the catalogue request failed; the host log has the reason. YouTube may block some data-centre IPs.
3. Play it, open lyrics and the queue, and try on a phone.
4. If several people hit "Too many requests" at once, check `SUZU_PROXY_HOPS`.

## Run locally

```bash
cd server
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8787
```

In another terminal:

```bash
python -m http.server 8080 --directory web
```

Open `http://127.0.0.1:8080` (or `http://127.0.0.1:8787`, which serves the app too). If you host the frontend separately, set `window.SUZU_API_BASE` in `web/index.html` to the backend HTTPS address and set `SUZU_ALLOWED_ORIGINS` to the frontend origin.

## API

- `GET /health`
- `GET /api/search?q=...&kind=songs|artists|albums|playlists&limit=24`
- `GET /api/artist?id=<browseId>`
- `GET /api/album?id=<browseId>`
- `GET /api/playlist?id=<playlistId>`
- `GET /api/lyrics?track_name=...&artist_name=...&album_name=...&duration=...&video_id=...`

## Important limitations

- `ytmusicapi` is an unofficial client of YouTube Music's internal interface. YouTube can change or block it; catalogue search/browsing is not guaranteed to remain available.
- Playback uses YouTube's official embedded player, not direct audio extraction. Ads, region/age restrictions, disabled embedding, autoplay restrictions and YouTube player rules can affect playback. This is not an audio-only/background player.
- Better Lyrics TTML is cache-first; uncached requests may require a provider API key that is not generally being issued. Suzu falls back to Better Lyrics Kugou and LRCLIB. Lyrics availability and timing depend on those providers.
- The Android InkMusic YouTube Music InnerTube timed-lyrics path is not ported: it relies on undocumented Android/InnerTube request details and is not exposed by the official browser embed.
- Local playlists and queue are saved only in this browser's local storage. They are not YouTube account playlists and are not synced across devices.
- Rate limiting (60 requests per minute per client IP, set `SUZU_RATE_LIMIT`, 0 disables) and a 10-minute response cache are in memory, so each server process keeps its own. Behind a proxy, set `SUZU_PROXY_HOPS`.
- Before public launch, add monitoring.

## Tests

Run from the project root:

```bash
PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tests -v
node --check web/app.js
```

The tests cover API contracts and lyric timestamp parsing. They do not validate live YouTube Music or lyrics-provider availability.
