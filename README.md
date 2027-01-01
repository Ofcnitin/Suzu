<div align="center">

# 🎵 Suzu

### Music discovery, playback & synced lyrics — in one beautiful web app

[![Live Site](https://img.shields.io/badge/▶_Live_Site-suzu--an8.pages.dev-2ea44f?style=for-the-badge)](https://suzu-an8.pages.dev)
[![Release](https://img.shields.io/github/v/release/Ofcnitin/Suzu?style=for-the-badge&label=RELEASE&color=blue)](https://github.com/Ofcnitin/Suzu/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

**[🌐 Open Suzu](https://suzu-an8.pages.dev)** · [Report a Bug](https://github.com/Ofcnitin/Suzu/issues) · [Request a Feature](https://github.com/Ofcnitin/Suzu/issues)

<img src="web/banner.webp" alt="Suzu banner" width="640">

</div>

---

## ✨ About

**Suzu** is a mobile-first music web app — search, play and sing along without signing in or installing anything. Open the site, pick a song, and the queue keeps itself going with similar tracks.

## 🚀 Features

- 🔍 **Discovery** — search songs, artists, albums and playlists, with artist and album pages
- 🏠 **Home categories** — Popular, Romantic, Rap, Grammy winners, Chill and Party rows that load as you scroll
- ▶️ **Player** — play/pause, previous/next, seeking, shuffle and repeat, with artwork over the video (tap for video)
- 🎶 **Similar songs** — the queue fills itself with radio-style next tracks from the song you picked
- 🎤 **Synced lyrics** — karaoke-style line and word highlighting that follows the player's clock; tap a line to jump to it
- 🔖 **Recently Played & Most Played** — your listening history, kept in your browser (long-press a card to remove it)
- 💾 **Local playlists** — create, save tracks, play all and delete, stored on your device
- 👤 **No account needed** — everything works as a guest; your queue and playlists stay in your browser
- 📱 **Fully responsive** — designed phone-first, works on desktop too

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | JavaScript, HTML, CSS |
| Backend | Python (FastAPI) |
| Playback | Official YouTube embedded player |
| Lyrics | Better Lyrics + LRCLIB |

## 📦 Release

Latest release: **Suzu v0.5.0**

Suzu runs in the browser — there is nothing to install. Open the [live site](https://suzu-an8.pages.dev) and press play.

## 📝 Notes

- Playback uses the official embedded player, so ads, region/age restrictions and embedding rules can affect some songs.
- Lyrics availability and timing depend on the lyrics providers; a source with wrong timestamps can still be off for particular songs.
- Queue, history and playlists are saved only in this browser and do not sync between devices.
- The first open after a break can take up to a minute while the server wakes.
- Suzu is a personal project, provided as-is.

## 🤝 Contributing

Issues and feature requests are welcome through the repository's issue tracker.

## 📄 License

Suzu is released under the **[MIT License](LICENSE)**.

All music, artwork and titles belong to their respective owners.

---

<div align="center">

Made with 🎵 · **[Open Suzu →](https://suzu-an8.pages.dev)**

</div>
