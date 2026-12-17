# 601 Washington Street — Mixed-Use Massing & Financial Pro Forma Simulator

An interactive, self-contained HTML5 web simulation for evaluating five-story mixed-use building massing, Whitemarsh Township TDO-1 zoning compliance, apartment unit mix, riverfront view premiums, stormwater runoff impact, and real estate financing feasibility for **601 Washington Street** (Conshohocken / Whitemarsh Township, PA).

Built to support **Drexel University SD CAEE-6** students in exploring quantitative trade-offs based on the Fall Term senior design proposal by **HG6 Consultants**.

> **Academic Disclaimer:** This is an undergraduate student project simulation — **not** an official development plan or real-world proposal. Zero Personally Identifiable Information (PII) was supplied or used.

---

## Key Features

- **4 Massing Alternatives:**
  - **Design #1 — Single U-Shaped Building:** Lower CapEx/sf, 38% river views, **exceeds** Whitemarsh TDO-1 30,000 sf max single-building footprint.
  - **Design #2 — Single Open-Courtyard Building:** 55% river views, **exceeds** 30,000 sf limit, single central lobby.
  - **Design #3 — Two Identical L-Shaped Buildings (HG6 Baseline):** Two 24,431 sf footprints (**passes** TDO-1), 112 units, 10,500 sf retail, 150 stalls, $69.8M CapEx, ~1.06× DSCR.
  - **Design #4 — Transit-Optimized Value-Engineered Twin:** River-angled twin buildings (2 × 23,800 sf, 74% river views) with value-engineered core (-6.5% CapEx) and reduced impervious footprint.
- **Interactive Tweaks & Visualizations:**
  - **2D Plan / 3D Axonometric View Toggle:** Switch between scaled 2D site plan and extruded 3D isometric 5-story (~58 ft) massing showing the 14' retail podium, 4 residential floors, riverfront glazing, rooftop penthouses, and height scale.
  - **1.0 km × 1.0 km Topographic Site Map** on the Welcome page (`index.html`) showing 0.5 km on each side of 601 Washington Street (`40.0726°N, 75.2980°W`) with NAVD88 elevation contours, Schuylkill River, I-76, SEPTA Regional Rail, toggleable FEMA Zone AE floodplain, and 0.5 km radius ring.
  - Live **15-Year Cumulative Equity Cash Flow** chart against the 5–10 year client payback target.
  - Adjust 1BR/2BR/3BR unit mix, 1st-floor retail area, residential/commercial occupancy, riverfront rent premium, paid parking/amenity revenue, construction cost adjustment, 30-year debt interest rate, LTV, and O&M ratio.
- **All-Design Benchmark Matrix & CSV Export:**
  - Side-by-side comparison of all 4 designs on Zoning Compliance, Unit Count, CapEx, NOI, DSCR (≥1.25× bankability), Simple & Equity Payback, Cash-on-Cash Return, PADEP PCSM Stormwater Volume, and Stakeholder-Weighted Score.

---

## Deploying on GitHub Pages

This project has **zero external dependencies** and requires no build step:

1. Push the contents of this folder (`index.html`, `simulator.html`, `styles.css`, `sim.js`, `methodology.html`, `credits.html`, `README.md`, `LICENSE`) to your GitHub repository.
2. In GitHub, open **Settings → Pages**, select the branch (e.g., `main`) and root folder (`/`), and save. Visitors land on the Welcome page (`index.html`) before launching `simulator.html`.
3. Alternatively, open `index.html` directly in any modern browser for offline use.

---

## Credits & AI Provenance

- **Concept & Faculty Direction:** Drexel University SD CAEE-6 (*Faculty Consultant*)
- **Simulation Modeling, UI Design & Coding:** Google Antigravity (`Gemini 4 Neon`)
- **Source Engineering Problem:** *601 Washington Street Mixed-Use Development* Fall Senior Design Proposal by HG6 Consultants
- **Third-Party Libraries:** None (pure HTML5 Canvas, CSS3, and vanilla ES6 JavaScript)
- **Documentation & Other Feasible Simulations:** See [methodology.html](methodology.html) and [credits.html](credits.html)
- **GitHub Repository:** Pending
- **License:** MIT License (`© 2026 Drexel University SD CAEE-6`) — see [LICENSE](LICENSE)
