from __future__ import annotations

import logging
import os
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from ytmusicapi import YTMusic

from guard import RateLimiter, TTLCache, client_ip

app = FastAPI(title="Suzu API", version="0.5.0")
_origins = [x.strip() for x in os.getenv("SUZU_ALLOWED_ORIGINS", "http://127.0.0.1:8080,http://localhost:8080").split(",") if x.strip()]
limiter = RateLimiter(int(os.getenv("SUZU_RATE_LIMIT", "60")))
cache = TTLCache(ttl=600)
proxy_hops = int(os.getenv("SUZU_PROXY_HOPS", "0"))
log = logging.getLogger("uvicorn.error")


# Registered before CORS so that CORS wraps it and the browser can read a 429.
@app.middleware("http")
async def guard_requests(request: Request, call_next):
    is_api = request.url.path.startswith("/api/")
    if is_api:
        peer = request.client.host if request.client else "unknown"
        wait = limiter.retry_after(client_ip(peer, ",".join(request.headers.getlist("x-forwarded-for")), proxy_hops))
        if wait:
            return JSONResponse({"detail": f"Too many requests. Try again in {wait} seconds."}, status_code=429, headers={"Retry-After": str(wait)})
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    # YouTube's embedded player needs a referrer, so do not tighten this to no-referrer.
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if not is_api: response.headers["Cache-Control"] = "no-cache"
    return response


app.add_middleware(CORSMiddleware, allow_origins=_origins, allow_credentials=False, allow_methods=["GET"], allow_headers=["*"])
_client: YTMusic | None = None


def client() -> YTMusic:
    global _client
    if _client is None:
        try:
            _client = YTMusic()
        except Exception as exc:
            raise HTTPException(status_code=503, detail=f"YouTube Music client could not initialise: {type(exc).__name__}") from exc
    return _client


def _text(value: Any) -> str:
    if isinstance(value, str): return value
    if isinstance(value, dict): return str(value.get("text") or "")
    if isinstance(value, list): return " ".join(_text(x) for x in value if x)
    return ""


def _thumb(items: Any) -> str | None:
    if not isinstance(items, list): return None
    valid = [x for x in items if isinstance(x, dict) and x.get("url")]
    return valid[-1]["url"] if valid else None


def _artists(item: dict[str, Any]) -> list[dict[str, str]]:
    out = []
    for artist in item.get("artists") or []:
        if isinstance(artist, dict) and artist.get("name"):
            out.append({"name": str(artist["name"]), "id": str(artist.get("id") or artist.get("browseId") or "")})
    return out


def normalise_song(item: dict[str, Any]) -> dict[str, Any] | None:
    video_id = item.get("videoId") or item.get("video_id")
    if not video_id: return None
    artists = _artists(item)
    if not artists and isinstance(item.get("artist"), str) and item.get("artist"):
        artists = [{"name": item["artist"], "id": ""}]
    album = item.get("album") or {}
    if isinstance(album, str): album = {"name": album}
    if not isinstance(album, dict): album = {}
    duration = item.get("duration_seconds")
    if duration is None:
        raw = str(item.get("duration") or "")
        bits = raw.split(":")
        try: duration = sum(int(part) * (60 ** i) for i, part in enumerate(reversed(bits))) if bits else None
        except ValueError: duration = None
    return {
        "id": str(video_id), "videoId": str(video_id), "title": _text(item.get("title")) or "Unknown title",
        "artists": artists, "artist": ", ".join(a["name"] for a in artists) or "Unknown artist",
        "album": _text(album.get("name")), "albumId": str(album.get("id") or ""),
        "duration": str(item.get("duration") or ""), "durationSeconds": duration,
        "thumbnail": _thumb(item.get("thumbnails")), "isExplicit": bool(item.get("isExplicit", False)),
        "url": f"https://www.youtube.com/watch?v={video_id}", "kind": "song"
    }


def normalise_entity(item: dict[str, Any], kind: str) -> dict[str, Any]:
    artists = _artists(item)
    return {
        "id": str(item.get("playlistId") or (str(item.get("browseId") or "")[2:] if kind == "playlist" and str(item.get("browseId") or "").startswith("VL") else item.get("browseId")) or item.get("id") or ""),
        "title": _text(item.get("title") or item.get("name") or item.get("artist")) or "Untitled",
        "artist": ", ".join(a["name"] for a in artists), "artists": artists,
        "thumbnail": _thumb(item.get("thumbnails")), "subtitle": _text(item.get("subtitle") or item.get("description") or item.get("author") or item.get("year")),
        "kind": kind, "count": item.get("trackCount") or item.get("count")
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "catalogue": "ytmusicapi", "lyrics": "Better Lyrics + LRCLIB", "auth": "not-required"}


@app.get("/api/search")
@cache.wrap
def search(q: str = Query(min_length=1, max_length=160), kind: str = Query(default="songs"), limit: int = Query(default=20, ge=1, le=25)) -> dict[str, Any]:
    filters = {"songs": "songs", "artists": "artists", "albums": "albums", "playlists": "playlists"}
    if kind not in filters: raise HTTPException(status_code=400, detail="Unsupported search category")
    try:
        raw = client().search(q, filter=filters[kind], limit=limit)
        if kind == "songs": results = [normalise_song(x) for x in raw if isinstance(x, dict)]
        else: results = [normalise_entity(x, kind[:-1]) for x in raw if isinstance(x, dict)]
        results = [x for x in results if x and x.get("id")][:limit]
        return {"query": q, "kind": kind, "results": results, "count": len(results)}
    except HTTPException: raise
    except Exception as exc:
        log.exception("YouTube Music search failed")
        raise HTTPException(status_code=502, detail=f"YouTube Music search failed: {type(exc).__name__}") from exc


def _parse_time(value: str | None) -> int:
    if not value: return 0
    value = value.strip()
    try:
        for unit, factor in (("ms", 1), ("s", 1000), ("m", 60000), ("h", 3600000)):
            if value.endswith(unit): return round(float(value[:-len(unit)]) * factor)
        total = 0.0
        for part in value.split(":"): total = total * 60 + float(part)
        return round(total * 1000)
    except (ValueError, OverflowError): return 0


def _ttml_words(node: ET.Element, words: list[dict[str, Any]], parts: list[str]) -> None:
    for child in node:
        role = next((v for k, v in child.attrib.items() if k.split("}")[-1] == "role"), "")
        if role not in {"x-translation", "x-roman"}:
            if len(child):
                parts.append(child.text or "")
                _ttml_words(child, words, parts)
            elif child.tag.split("}")[-1] == "span" and child.text:
                parts.append(child.text)
                words.append({"text": child.text, "startMs": _parse_time(child.get("begin")), "endMs": _parse_time(child.get("end"))})
        # The tail holds the spacing between words; dropping it glues words together.
        tail = child.tail or ""
        if tail:
            if not tail.strip() and "\n" in tail: tail = " "
            parts.append(tail)
            if words and not words[-1]["text"].endswith(" ") and tail[:1].isspace(): words[-1]["text"] += " "


def _ttml_lines(ttml: str) -> list[dict[str, Any]]:
    try: root = ET.fromstring(ttml)
    except ET.ParseError: return []
    lines = []
    for node in root.iter():
        if node.tag.split("}")[-1] != "p": continue
        words: list[dict[str, Any]] = []
        parts: list[str] = [node.text or ""]
        _ttml_words(node, words, parts)
        text = " ".join("".join(parts).split())
        if text: lines.append({"startMs": _parse_time(node.get("begin")), "endMs": _parse_time(node.get("end")), "text": text, "words": words})
    return sorted(lines, key=lambda x: x["startMs"])


def _lrc_lines(lrc: str) -> list[dict[str, Any]]:
    lines = []
    stamp = re.compile(r"\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]")
    for raw in lrc.splitlines():
        rest, stamps = raw.strip(), []
        while match := stamp.match(rest):
            stamps.append(match.groups())
            rest = rest[match.end():].lstrip()
        for mins, secs, fraction in stamps:
            frac = int((fraction or "0").ljust(3, "0"))
            lines.append({"startMs": int(mins) * 60000 + int(secs) * 1000 + frac, "endMs": 0, "text": rest.strip(), "words": []})
    lines.sort(key=lambda x: x["startMs"])
    for i, line in enumerate(lines): line["endMs"] = lines[i + 1]["startMs"] if i + 1 < len(lines) else line["startMs"] + 5000
    return lines


def _has_lyrics(record: Any) -> bool:
    return isinstance(record, dict) and bool(record.get("syncedLyrics") or record.get("plainLyrics"))


def _best_match(matches: Any, track: str, artist: str, duration: int | None) -> dict[str, Any] | None:
    if not isinstance(matches, list): return None
    def overlaps(a: Any, b: str) -> bool:
        x, y = str(a or "").casefold().strip(), b.casefold().strip()
        return bool(x and y) and (x in y or y in x)
    good = [m for m in matches if _has_lyrics(m) and overlaps(m.get("trackName"), track) and overlaps(m.get("artistName"), artist)]
    good.sort(key=lambda m: (str(m.get("trackName")).casefold().strip() != track.casefold().strip(), abs((m.get("duration") or 0) - duration) if duration else 0, not m.get("syncedLyrics")))
    return good[0] if good else None


@app.get("/api/radio")
@cache.wrap
def radio(video_id: str = Query(..., min_length=1, max_length=32)):
    """Songs similar to the given one, from the YouTube Music radio."""
    try:
        data = client().get_watch_playlist(videoId=video_id, radio=True, limit=25)
        tracks = [normalise_song({**t, "thumbnails": t.get("thumbnail"), "duration": t.get("length")}) for t in data.get("tracks", []) if isinstance(t, dict) and t.get("videoId") != video_id]
        return {"results": [x for x in tracks if x]}
    except HTTPException: raise
    except Exception as exc:
        log.exception("Radio lookup failed")
        raise HTTPException(status_code=502, detail=f"Radio lookup failed: {type(exc).__name__}") from exc


@app.get("/api/lyrics")
async def lyrics(track_name: str = Query(min_length=1, max_length=200), artist_name: str = Query(min_length=1, max_length=200), album_name: str | None = Query(default=None, max_length=200), duration: int | None = Query(default=None, ge=1, le=3600), video_id: str | None = Query(default=None, max_length=32)) -> dict[str, Any]:
    """InkMusic-inspired provider chain: Better Lyrics TTML, Kugou LRC, then LRCLIB."""
    cache_key = ("lyrics", track_name, artist_name, album_name, duration, video_id)
    if found := cache.get(cache_key): return found
    params: dict[str, str] = {"s": track_name, "a": artist_name, "al": album_name or "", "d": str(duration or 0)}
    if video_id: params["videoId"] = video_id
    headers = {"User-Agent": "Suzu Music/0.5.0 (https://github.com/suzu-music)"}
    async with httpx.AsyncClient(timeout=httpx.Timeout(12, connect=5), headers=headers) as session:
        # Better Lyrics returns syllable/word-timed TTML on cache hits; uncached misses may require a key.
        for endpoint, fmt in [("https://api.betterlyrics.org/getLyrics", "ttml"), ("https://api.betterlyrics.org/kugou/getLyrics", "lrc")]:
            try:
                response = await session.get(endpoint, params=params)
                if response.status_code == 429: continue
                if response.status_code == 200:
                    payload = response.json()
                    if not isinstance(payload, dict): continue
                    raw = payload.get("ttml") if fmt == "ttml" else payload.get("lyrics")
                    parsed = _ttml_lines(raw or "") if fmt == "ttml" else _lrc_lines(raw or "")
                    if parsed:
                        return cache.put(cache_key, {"trackName": track_name, "artistName": artist_name, "albumName": album_name or "", "lines": parsed, "synced": True, "syncLevel": "word" if fmt == "ttml" else "line", "provider": "Better Lyrics"})
            except (httpx.RequestError, ValueError): pass
        # LRCLIB exact signature, then title+artist search fallback.
        lr_params: dict[str, Any] = {"track_name": track_name, "artist_name": artist_name}
        if album_name: lr_params["album_name"] = album_name
        if duration: lr_params["duration"] = duration
        try:
            response = await session.get("https://lrclib.net/api/get", params=lr_params)
            record = response.json() if response.status_code == 200 else None
            if not _has_lyrics(record):
                primary = artist_name.split(",")[0].strip()
                fallback = await session.get("https://lrclib.net/api/search", params={"track_name": track_name, "artist_name": primary})
                if fallback.status_code == 200:
                    record = _best_match(fallback.json(), track_name, primary, duration)
            if isinstance(record, dict):
                synced = _lrc_lines(record.get("syncedLyrics") or "")
                plain = record.get("plainLyrics") or ""
                lines = synced or [{"startMs": 0, "endMs": 0, "text": x.strip(), "words": []} for x in plain.splitlines() if x.strip()]
                if lines:
                    return cache.put(cache_key, {"trackName": record.get("trackName") or track_name, "artistName": record.get("artistName") or artist_name, "albumName": record.get("albumName") or album_name or "", "lines": lines, "synced": bool(synced), "syncLevel": "line" if synced else "plain", "provider": "LRCLIB"})
        except (httpx.RequestError, ValueError): pass
    raise HTTPException(status_code=404, detail="No lyrics were found from Better Lyrics or LRCLIB for this track.")


@app.get("/api/album")
@cache.wrap
def album(id: str = Query(min_length=1, max_length=200)) -> dict[str, Any]:
    try:
        data = client().get_album(id)
        cover = _thumb(data.get("thumbnails"))
        # Album tracks usually carry no artwork or album name of their own.
        tracks = [normalise_song({**x, "thumbnails": x.get("thumbnails") or data.get("thumbnails"), "album": {"name": _text(data.get("title")), "id": id}}) for x in data.get("tracks", []) if isinstance(x, dict)]
        return {"id": id, "title": _text(data.get("title")), "artists": _artists(data), "thumbnail": cover, "tracks": [x for x in tracks if x]}
    except HTTPException: raise
    except Exception as exc:
        log.exception("Album lookup failed")
        raise HTTPException(status_code=502, detail=f"Album lookup failed: {type(exc).__name__}") from exc


@app.get("/api/artist")
@cache.wrap
def artist(id: str = Query(min_length=1, max_length=200)) -> dict[str, Any]:
    try:
        data = client().get_artist(id)
        songs_section = data.get("songs", {}) if isinstance(data.get("songs"), dict) else {}
        albums_section = data.get("albums", {}) if isinstance(data.get("albums"), dict) else {}
        songs = songs_section.get("results", [])
        albums = albums_section.get("results", [])
        if songs_section.get("browseId"):
            try: songs = client().get_playlist(songs_section["browseId"], limit=100).get("tracks", songs)
            except Exception: pass
        if albums_section.get("browseId") and albums_section.get("params"):
            try: albums = client().get_artist_albums(albums_section["browseId"], albums_section["params"], limit=100)
            except Exception: pass
        return {"id": id, "name": _text(data.get("name")), "thumbnail": _thumb(data.get("thumbnails")), "description": _text(data.get("description")), "songs": [x for x in (normalise_song(i) for i in songs if isinstance(i, dict)) if x], "albums": [normalise_entity(i, "album") for i in albums if isinstance(i, dict)]}
    except HTTPException: raise
    except Exception as exc:
        log.exception("Artist lookup failed")
        raise HTTPException(status_code=502, detail=f"Artist lookup failed: {type(exc).__name__}") from exc


@app.get("/api/playlist")
@cache.wrap
def playlist(id: str = Query(min_length=1, max_length=200)) -> dict[str, Any]:
    try:
        data = client().get_playlist(id, limit=100)
        tracks = [normalise_song(x) for x in data.get("tracks", []) if isinstance(x, dict)]
        return {"id": id, "title": _text(data.get("title")), "author": _text(data.get("author")), "thumbnail": _thumb(data.get("thumbnails")), "tracks": [x for x in tracks if x]}
    except HTTPException: raise
    except Exception as exc:
        log.exception("Playlist lookup failed")
        raise HTTPException(status_code=502, detail=f"Playlist lookup failed: {type(exc).__name__}") from exc


# Mounted last so that /health and /api/* take priority.
_web = Path(__file__).resolve().parents[1] / "web"
if _web.is_dir():
    app.mount("/", StaticFiles(directory=_web, html=True), name="web")
