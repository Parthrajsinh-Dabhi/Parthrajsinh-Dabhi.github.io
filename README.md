# Parthrajsinh (Parth) Dabhi · Portfolio

Live: **https://parthrajsinh-dabhi.github.io**

Personal portfolio of an MSc International Information Systems student at FAU Erlangen-Nürnberg, covering data & BI, AI/ML, software engineering, optimisation/energy and entrepreneurship.

## What's on the page

- **Hero:** an interactive Three.js "knowledge graph" with five domain hubs
- **Selected work:** ctxv0 (memory layer for AI agents), Strompreis-Planer (German day-ahead decision engine), German Energy Forecast + Power BI, Aurelia Propel (Claude Impact Lab hackathon), IBM/Proov Legacy Fix, and earlier full-stack builds
- **3D data landscape:** hourly German day-ahead prices (SMARD, Jan 2025 – Feb 2026) as an explorable surface, with 3D, heatmap and price-profile views and a hover tooltip for exact values
- Experience, education, a draggable skill sphere, leadership and community work, contact

## Structure

```
index.html              page content
assets/css/style.css    styles (dark theme, responsive, prefers-reduced-motion)
assets/js/main.js       UI: nav, reveals, counters, tilt, galleries, lightbox, skill sphere
assets/js/scenes.js     Three.js scenes: hero graph + price landscape (ES module, three@0.160 via CDN)
assets/prices.json      424 days × 24 hourly prices, built from German-Energy-Forecast/DATA/data/final_dataset.csv
assets/img/             screenshots from my project repos (WebP)
```

No build step and no npm dependencies. Three.js and the fonts load from CDNs.

## Run locally

`prices.json` is loaded with `fetch`, so open the page through a local server rather than as a file:

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Data credits

Electricity prices: Bundesnetzagentur | SMARD.de, CC BY 4.0.

## License

MIT, see [LICENSE](LICENSE).
