# Aura Music — Obsidian Emerald Edition

Website pemutar musik modern bernuansa *ultra-dark monochrome* (`#09090B` & `#121214`) dengan satu aksen eksklusif **Crisp Emerald (`#1ED760`)** yang dibangun tanpa AI-slop, mengikuti 4 referensi layar penuh (Desktop & Mobile).

## Fitur Lengkap
- **Navigasi SPA Penuh**: Home, Cari, Koleksi Kamu, Profile, Pengaturan, dan Layar Penuh Now Playing tanpa reload.
- **Layar Penuh Pemutar Musik (Desktop Split-Screen & Mobile Vertikal)**:
  - Minimize / Collapse Button (`chevron-down`)
  - Back & Forward History (`< >`)
  - Context Header (`Now Playing`)
  - Three-Dots Menu (`Tambah ke Antrean`, `Lihat Artis`, `Lihat Album`, `Info Trek`)
  - Queue / Up Next Drawer dengan `Autoplay Similar Tracks` toggle
  - Share Button dengan salin tautan & Toast bersih
  - Device Picker Popover (`This Web Browser`, `Aura Studio DAC`, `Living Room Speaker`)
  - Sleep Timer Popover (`5m`, `15m`, `30m`, `60m`, `Akhir Lagu` dengan fade-out halus)
  - Repeat 3-mode (`Off`, `Repeat All`, `Repeat One` + indikator angka `1` & titik hijau)
  - Shuffle dengan titik indikator hijau
  - Previous (>3 detik kembali ke awal) & Next Track
  - Volume Mute/Unmute dengan 4 ikon dinamis + slider interaktif
  - Synced Lyrics ala Apple Music: baris aktif `#FFFFFF` membesar, baris lain `#52525B`, klik baris lirik untuk melompat ke detiknya, auto-scroll tengah + deteksi gulir manual.
  - Seek Bar dengan Hover Time Preview Tooltip, Buffered Track, Progress Fill `#1ED760`, dan Scrubber drag-and-drop.
- **Integrasi Provider Musik Nyata**: Audius Discovery Provider (`/tracks/trending`, `/tracks/search`, `/stream`) & Internet Archive Open Audio.

## Struktur Website
aura-music/
├── index.html
├── manifest.json
├── README.md
├── css/
│   ├── variables.css
│   ├── layout.css
│   ├── player.css
│   └── components.css
└── js/
    ├── api.js
    ├── lyrics.js
    ├── player.js
    ├── ui.js
    └── app.js

## Menjalankan Proyek
1. Letakkan seluruh file sesuai struktur direktori.
2. Jalankan melalui server lokal (mis. `npx serve .` atau `python3 -m http.server 8080`).
3. Buka `http://localhost:8080` di browser Desktop atau Mobile.