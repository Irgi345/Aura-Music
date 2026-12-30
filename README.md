# Aura Music

Pemutar musik premium SPA berbasis vanilla HTML, CSS, dan ES Modules tanpa framework runtime. Dirancang dengan antarmuka dark-luxury, fokus pada kurasi long-form & ambient 5+ menit, dukungan PWA installable, serta pengalaman responsif mobile dan desktop.

## Pemetaan 12 Gambar Referensi

| Kode | Perangkat | Halaman / Tampilan |
| --- | --- | --- |
| Gambar 1 | Mobile | Home |
| Gambar 2 | Mobile | Cari / Search |
| Gambar 3 | Mobile | Koleksi Kamu |
| Gambar 4 | Mobile | Profile |
| Gambar 5 | Mobile | Pengaturan |
| Gambar 6 | Mobile | Fullscreen Player |
| Gambar 7 | Desktop | Home |
| Gambar 8 | Desktop | Fullscreen Player |
| Gambar 9 | Desktop | Cari / Search |
| Gambar 10 | Desktop | Koleksi Kamu |
| Gambar 11 | Desktop | Profile |
| Gambar 12 | Desktop | Pengaturan |

## Struktur Folder Lengkap (64 File)

```text
aura-music/
├── index.html
├── manifest.json
├── service-worker.js
├── favicon.svg
├── robots.txt
├── README.md
├── styles/
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   ├── animations.css
│   ├── responsive.css
│   ├── mini-player.css
│   ├── search.css
│   ├── koleksi.css
│   ├── profile.css
│   ├── setting.css
│   ├── fullscreen-player.css
│   ├── queue-drawer.css
│   └── popover.css
├── html/
│   ├── sidebar.html
│   ├── bottom-nav.html
│   ├── mini-player.html
│   ├── bottom-player.html
│   ├── fullscreen-player.html
│   ├── queue-drawer.html
│   ├── popover.html
│   ├── modal.html
│   ├── view-home.html
│   ├── view-search.html
│   ├── view-koleksi.html
│   ├── view-profile.html
│   └── view-setting.html
├── provider/
│   ├── index.js
│   ├── registry.js
│   ├── http.js
│   ├── cache.js
│   ├── audius.js
│   ├── archive.js
│   ├── soundfreekly.js
│   ├── curated.js
│   └── fallback.js
└── js/
    ├── main.js
    ├── router.js
    ├── state.js
    ├── store.js
    ├── data.js
    ├── ui.js
    ├── icons.js
    ├── utils.js
    ├── dom.js
    ├── audio.js
    ├── player.js
    ├── queue.js
    ├── mediasession.js
    ├── keyboard.js
    ├── pwa.js
    ├── home.js
    ├── search.js
    ├── koleksi.js
    ├── profile.js
    ├── setting.js
    ├── fullscreen.js
    └── toast.js