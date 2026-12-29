# Nomogram Finder — Radiology Workstation

Zero-build-step, offline-capable static web app tailored for Indian radiologists. Works both locally (`python -m http.server`) and on GitHub Pages subpaths (`https://<user>.github.io/<repo>/`) using relative paths and `.nojekyll`.

## Key Features
- **Instant Command-Palette Search** (`/`, `Ctrl+K`, or auto-focused bar) with radiology acronym/synonym expansion and bounded typo tolerance.
- **Indian-First Priority Boost** (`🇮🇳 Indian Priority` toggle, enabled by default) surfacing Indian population charts, SFM, IRIA-Samrakshan, and INTERGROWTH-21st references first.
- **Zero-Latency Lookup & SVG Curve Plotter** with exact row highlighting, linear interpolation (clearly labeled), percentile band evaluation, abnormal threshold flags, and crisp SVG curves.
- **Safe Formula Evaluator** (pure recursive-descent math parser — zero `eval` / `new Function`) powering verified regression equations and bedside Quick Calculators.
- **Reporting-Room UX**: Dark slate default + high-contrast light mode, tabular numerals, Copy-for-Report sticky bar, Pinned/Recent rail (`localStorage`), printable reference sheet mode (`@media print`), and offline PWA Service Worker.

## Run Locally
From `nomogram-hub/`:

```powershell
# 1. Merge & validate shard files into site/data/nomograms.json
python scripts/merge_and_validate.py

# 2. Smoke-test validator on synthetic structural fixture (separate output dir)
python scripts/merge_and_validate.py --fixture scripts/test_fixture.json --out-dir $env:TEMP\nomo-fixture-test --strict

# 3. Serve locally (service workers require http://localhost, not file://)
python -m http.server 8080 -d site
```

Open `http://localhost:8080`.

## GitHub Pages Deployment
1. Push the contents of `site/` (including `.nojekyll`, `data/nomograms.json`, `data/meta.json`) to your GitHub Pages branch (`gh-pages` or `docs/`).
2. All paths are strictly relative (`./styles.css`, `./app.js`, `./data/nomograms.json`), so subpath hosting works without configuration.

## Keyboard Shortcuts
- `/` or `Ctrl+K`: Focus search bar
- `↑` / `↓`: Navigate results and preview live
- `Enter`: Jump directly into the active nomogram's lookup input
- `Esc`: Close modal / mobile drawer or clear search
