# Synchronize 5

Official website for **Synchronize Season 5**, the annual technical fest of the **School of Computer Science and Engineering (SCSE), XIM University**.

## Tech Stack

- **Framework:** React 19 + Vite 8
- **3D & Shaders:** Three.js, OGL
- **Animations:** GSAP
- **Linting:** oxlint
- **Deployment:** Static SPA configured for Vercel (`vercel.json`)

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm

### Installation & Local Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Tip: Append `?skip` to the root URL (`http://localhost:5173/?skip`) during development to bypass the initial loading screen.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server with HMR. |
| `npm run build` | Bundles the production build into `dist/`. |
| `npm run preview` | Serves the `dist/` production build locally. |
| `npm run lint` | Runs `oxlint` across `src/` with React hooks and export checks. |

## Routes

- `/` — Main landing page (`Hero`, `About`, `Events`, `Schedule`, `Sponsors`, and `SiteFooter`).
- `/events` and `/events/:category` — Full events catalog and category views.
- `/schedule-3d` (alias `/schedule/3d`) — Interactive 3D Three.js schedule timeline.
- `/teams` (alias `/team`) — Interactive 3D teams showcase.

## Folder Structure

```text
Synchronize5/
├── index.html                  # Document shell, SEO metadata, Open Graph & JSON-LD
├── package.json                # Dependencies and npm scripts
├── vite.config.js              # Vite config + virtual asset/song/jumpscare manifests
├── vercel.json                 # SPA rewrites and cache headers for Vercel
├── .oxlintrc.json              # oxlint configuration
├── public/                     # Static files served at root "/"
│   ├── robots.txt
│   ├── sitemap.xml
│   ├── audio/
│   │   ├── ambient/            # Background ambient audio
│   │   ├── sfx/                # UI, portal, and transition sound effects
│   │   └── songs/              # MP3 tracks auto-discovered by virtual:public-songs
│   ├── cursors/                # Custom .cur pointer files
│   ├── fonts/                  # Display font assets
│   ├── images/
│   │   ├── about/              # About section & photo orbit visuals (.webp / .jpg)
│   │   ├── backgrounds/        # Hero and section backdrop images (.webp)
│   │   ├── brand/              # Main fest logo (.webp)
│   │   ├── events/             # Telemetry stands, rock banner (.webp), and event cards/
│   │   ├── hero/               # Portal, CRT TV, floating bricks (.webp)
│   │   ├── jumpscare-frames/   # 120 WebP animation frames for portal sequence
│   │   ├── teams/              # Team member portraits
│   │   └── textures/           # 3D scene surface textures
│   └── videos/                 # Archive video playback assets
└── src/
    ├── main.jsx                # React entry point
    ├── App.jsx                 # Client-side router, lazy pages, and loading gate
    ├── styles/                 # Global styles (App.css, index.css)
    ├── components/
    │   ├── effects/            # Visual & WebGL effects (DepthText, WarpText, GlitchCursor, LoadingScreen)
    │   └── layout/             # Shared chrome (NetflixNavbar, SectionStepper, SectionsBackdrop, BackButton, SiteFooter)
    ├── data/                   # Structured content (eventsData, eventsPageData, scheduleData, sponsorsData, teamsData, loaderMessages)
    ├── pages/                  # Route-level views and 3D scene modules
    │   ├── MainPage.jsx
    │   ├── EventsPage.jsx
    │   ├── Schedule3DPage.jsx  # + schedule3d/ Three.js scene logic
    │   ├── TeamsPage.jsx       # + teams/ Three.js scene, shaders, and portrait cards
    │   └── TrackPage.jsx
    ├── sections/               # Landing page sections with co-located CSS
    │   ├── hero/               # Hero stage, floating bricks, CRT TV, portal effects & jumpscare
    │   ├── about/              # About section, photo orbit modal, and video HUD
    │   ├── events/             # Events showcase, sticky stands, and event modals
    │   ├── schedule/           # Schedule timeline section
    │   └── sponsors/           # Sponsors showcase section
    └── utils/                  # Audio engine, preloaders, device performance & settings helpers
```

> **Note:** `vite.config.js` exposes three virtual modules (`virtual:public-songs`, `virtual:site-assets`, and `virtual:jumpscare-frames`) that automatically discover MP3s in `public/audio/songs/`, jumpscare frames in `public/images/jumpscare-frames/`, and `/images/...`, `/audio/...`, `/fonts/...` references across `index.html` and `src/` for preloading.

## Contribution Guidelines

### Workflow

1. **Create a feature branch** from `main` using a clear prefix:
   - `feat/<short-description>` for new features
   - `fix/<short-description>` for bug fixes
   - `chore/<short-description>` or `docs/<short-description>` for maintenance or documentation
2. **Keep changes focused.** Avoid mixing unrelated formatting or asset changes into feature PRs.
3. **Write clear commit messages** summarizing what changed and why.

### Code & Styling Conventions

- Follow React Hooks rules enforced by `oxlint` (`.oxlintrc.json`). Do not introduce new `npm run lint` errors or warnings.
- Keep components organized by role:
  - Route-level containers in `src/pages/`
  - Landing page bands in `src/sections/<section>/`
  - Reusable UI, navigation, and WebGL/canvas effects in `src/components/layout/` and `src/components/effects/`
  - Static content (events, schedule, sponsors, teams) in `src/data/`
- Co-locate component and section stylesheets alongside their `.jsx` files.
- Respect user performance and accessibility preferences exposed by `src/utils/siteSettings.js` and `src/utils/devicePerf.js` (`liteAnimations`, `liteEffects`, `lite3d`, and `prefers-reduced-motion`).

### Asset Guidelines

- **Use WebP** for UI, background, and sprite images under `public/images/` to keep bundle/preload sizes small without compromising visual quality.
- **Keep unused or raw source assets out of `public/`.** Place archival/unused files in `unused-assets/` (gitignored) so they are not shipped in production builds.
- **Use root-relative paths** (e.g., `/images/...`, `/audio/...`) when referencing `public/` files in `src/` or `index.html` so `virtual:site-assets` can index and preload them automatically.
- **Update metadata when changing key assets or routes:** keep `index.html` (Open Graph / JSON-LD) and `public/sitemap.xml` in sync if you rename hero/brand images or add public routes.

### Pre-PR Checklist

Before opening a pull request, verify all of the following locally:

1. `npm run lint` passes with `0` errors.
2. `npm run build` succeeds cleanly.
3. Spot-check `npm run preview` across `/`, `/events`, `/schedule-3d`, and `/teams`, confirming there are no console errors or 404 asset requests.

## Author

AJ
