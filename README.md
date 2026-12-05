# Neon Music

Neon Music is a responsive music discovery and simulated player portfolio project built with React, TypeScript, Vite, and CSS custom properties.

## Run locally

```sh
npm install
npm run dev
```

Use `npm run lint` to check the source and `npm run build` to type-check and build it.

## Current features

- Welcome, login, and registration screens with client-side validation and guest access.
- Home dashboard and Discover browse and search views. Discover searches the local catalog, groups results by type, combines text search with genre filters, and offers curated playlists.
- Album and playlist details with track lists, collection queues, and shared favorites.
- Desktop sidebar, mobile navigation, Now Playing, and a shared mini-player and playback queue. Playback and volume controls only change the simulation.
- Library brings together user-created playlists, saved albums, artists from saved music, and liked songs. Create and manage personal playlists from the Playlists tab.
- Hash routes such as `/#/discover`, `/#/albums/after-hours`, and `/#/playlists/focus-flow`. Album and playlist details use stable IDs. The legacy `/#/playlists` link opens Library on its Playlists tab.

Library search, sorting, and grid/list choices are remembered separately for each tab until you leave Library. Creating a playlist keeps the active tab and its controls. Recently added uses the saved order within each collection type. The Artists tab has no collection controls because artist following is unavailable.

## Guest library storage

Neon Music saves user-created playlists, track IDs, and favorites in this browser's localStorage. This guest-only prototype has no account storage, and the library does not synchronize across browsers or devices. Clearing site data removes saved library items. No passwords or authentication data are stored with the library.

## Demo catalog

The catalog in `src/data/` contains a subset of tracks and uses typography-based artwork. Album track counts describe the tracks available in the demo. The Discover genre assignments are sample filter labels for the local tracks. Trending, playlists, and editorial picks are curated demo content.

## Source layout

| Folder | Purpose |
| --- | --- |
| `src/app/` | Route definitions, screen selection, and shared player and favorite state |
| `src/components/` | Responsive shell, navigation, page headings, and shared UI |
| `src/data/` | Catalog metadata and discovery filters |
| `src/features/auth/` | Welcome and account pages |
| `src/features/home/` | Dashboard, shared artwork and controls, and preview player |
| `src/features/discover/` | Browse and search views |
| `src/features/library/` | Library screens, playlist dialogs, and local storage |
| `src/features/player/` | Now Playing, queue, and shared playback controls |
| `src/features/collections/` | Album and playlist details and reusable track list |
| `src/types/` | Music data interfaces |

Account services, catalog integration, and settings remain planned.

## Browser regression tests

Run `npm run test:browser` with Chromium installed. Set `CHROMIUM_BIN` if the browser executable has a different name or location. The tests build the app, start a loopback preview, and use a temporary browser profile so your existing Library data is unaffected.
