# CHRONOS

> The past is never truly past.

An interactive historical exploration platform. This is the first locally runnable release, not a completed production deployment.

## Run locally

Requirements: Node.js 24 or later. No external package installation is needed for this release.

```sh
npm run build
npm test
npm start
```

Open http://localhost:3000. Set PORT and DATABASE_PATH using the optional .env file. SQLite stores user accounts and archives in data/chronos.sqlite; this directory is excluded from source control.

## Features

- Cinematic responsive landing page with attributed historical photography and offline map fallback.
- Chronological event explorer (BCE/CE, year ranges, era, regional and category filters, zoom).
- Schematic world atlas with pan, zoom, year filters, event and civilization markers.
- Searchable directories and entry pages: 61 events, 22 civilizations, 20 personalities, 10 eras.
- Civilization comparison, contextual entity connections and dataset charts.
- Ten-question knowledge quiz and score history.
- Registration, login, logout, persistent cookie sessions, bookmarks and collection CRUD.
- Global search, accessible keyboard search shortcut, sources and methodology.

## Architecture

Browser (native ES modules, HTML/CSS and Canvas) -> Node HTTP server -> SQLite account database.
The historical catalog is a curated read-only module shared by the client and server. Account passwords are salted scrypt hashes; persistent sessions use opaque tokens hashed in the database. Session cookies are HttpOnly and SameSite=Strict. Production cookies require HTTPS.

The requested React/TypeScript/Vite/Express/MongoDB stack could not be installed in this environment because DNS access to npm was unavailable. This functional dependency-free foundation is an explicit temporary substitution, not a claim that the requested stack is complete.

## API

GET /api/health
GET /api/catalog
GET /api/events?from=-3500&to=2025&region=South%20Asia&category=Politics
GET /api/civilizations
GET /api/personalities
GET /api/eras
GET /api/entity/:id
GET /api/search?q=ashoka&type=event
GET /api/quiz
POST /api/quiz {answers:[number,...]}
POST /api/auth/register {name,email,password}
POST /api/auth/login {email,password}
POST /api/auth/logout
GET /api/auth/me
GET /api/dashboard (authenticated)
POST /api/bookmarks {id} (authenticated toggle)
POST /api/collections {name}
PATCH /api/collections/:id {name, entityId, remove}
DELETE /api/collections/:id

## Deployment

Public repository: https://github.com/Ra2y4n/chronos (created, source upload pending). A Render blueprint is included. Local repository initialization was denied, GitHub CLI DNS/authentication was unavailable, and Chrome file upload permission was disabled. Public deployment is not yet available. A production SQLite deployment requires a persistent volume; free ephemeral storage is unsuitable for durable user archives. MongoDB Atlas migration remains planned.

## Historical and visual methodology

The catalog is selective, introductory and not independently source-verified entry by entry. Britannica search links are suggested further reading rather than precise citations. Historical dates may be interpretive; event locations are approximate. The atlas uses original simple geographic outlines, not actual historical territorial boundaries. Related entities are regional/time proximity matches, not demonstrated causal links.

Image sources:
- Colosseum.rome.arp.jpg — Adrian Pingstone, public domain: https://commons.wikimedia.org/wiki/File:Colosseum.rome.arp.jpg
- Pyramids.jpg — Rhikal, CC BY-SA 3.0: https://commons.wikimedia.org/wiki/File:Pyramids.jpg

Photos are visually graded with CSS. Images depend on Wikimedia connectivity. The provided reference ZIP could not be materialized in this workspace, so its visual references have not been applied.

## Roadmap

- Apply provided visual reference pack; download and attribute locally hosted imagery.
- Migrate to the requested React/Vite/TypeScript, Express and MongoDB stack when dependencies are available.
- Expand and individually verify historical data.
- Replace schematic maps with licensed geodata and sourced historical territorial snapshots.
- Add sophisticated graph visualization, reading history, and further educational activities.
- Upload to the created GitHub repository; configure public hosting and make meaningful commits as work progresses.
- Complete production security, pagination, accessibility and integration review.

