/* ============================================================================
 * 601 Washington Street — Mixed-Use Massing & Financial Pro Forma Simulator
 * Conshohocken / Whitemarsh Township, PA (6.62 Acres, TDO-1, FEMA Zone AE)
 * Concept & Faculty Direction: Drexel University SD CAEE-6 (Faculty Consultant)
 * Simulation Modeling, UI & Code: Google Antigravity (Gemini 4 Neon)
 * License: MIT License (2026)
 * ============================================================================ */

(() => {
  'use strict';

  // ---- Baseline Constants from HG6 Consultants Fall Term Proposal ----
  const SITE_ACRES = 6.62;
  const SITE_SQFT = Math.round(SITE_ACRES * 43560); // 288,367 sq ft
  const MAX_SINGLE_FOOTPRINT = 30000; // Whitemarsh TDO-1 max single building footprint (sq ft)
  const FLOORS = 5;
  const RES_FLOORS = 4;

  // Standard Conshohocken monthly rents (Section E3.7)
  const BASE_RENT = {
    br1: 2780, // 900 sf
    br2: 3675, // 1,200 sf
    br3: 4410, // 1,500 sf
  };
  const UNIT_SF = { br1: 900, br2: 1200, br3: 1500 };
  const RETAIL_RENT_PER_SF_YR = 38; // Conshohocken waterfront retail gross/NNN blended ($/sf/yr)

  // Four Massing Alternatives (3 from Table E3.4-1 / Fig. E3.4-1 + 1 Transit-Optimized Twin)
  const DESIGNS = {
    D1: {
      id: 'D1',
      name: 'Design #1 — Single U-Shaped Building',
      shortName: 'Design #1 (Single U)',
      desc: 'Single 48,200 sf footprint · EXCEEDS 30,000 sf TDO-1 limit · Simple structure · 38% riverfront views',
      buildings: 1,
      singleFootprintSf: 48200,
      totalFootprintSf: 48200,
      gbaSf: 232000,
      netResSf: 138000,
      riverViewFrac: 0.38,
      costMultiplier: 0.94, // Simpler single core & repetitive structure
      suppliedStalls: 162,
      impervAcres: 5.38,
      prompt: 'Design #1 has lower construction cost per sq ft, but FAILS Whitemarsh TDO-1 (48,200 sf > 30,000 sf max single footprint) and captures fewer riverfront view premiums (38%).',
    },
    D2: {
      id: 'D2',
      name: 'Design #2 — Single Open-Courtyard Building',
      shortName: 'Design #2 (Open Courtyard)',
      desc: 'Single 46,500 sf footprint · EXCEEDS 30,000 sf TDO-1 limit · 55% river views · Single central lobby',
      buildings: 1,
      singleFootprintSf: 46500,
      totalFootprintSf: 46500,
      gbaSf: 228000,
      netResSf: 136000,
      riverViewFrac: 0.55,
      costMultiplier: 0.97,
      suppliedStalls: 156,
      impervAcres: 5.28,
      prompt: 'Design #2 improves riverfront views to 55% with an open south courtyard, but still violates Whitemarsh TDO-1’s 30,000 sf single-building cap and complicates truck circulation.',
    },
    D3: {
      id: 'D3',
      name: 'Design #3 — Two Identical L-Shaped Buildings (HG6 Baseline)',
      shortName: 'Design #3 (Twin L — HG6)',
      desc: '2 × 24,431 sf footprints · PASSES 30,000 sf TDO-1 limit · 112 baseline units · 64% riverfront views',
      buildings: 2,
      singleFootprintSf: 24431,
      totalFootprintSf: 48862,
      gbaSf: 224310,
      netResSf: 134400, // 24×900 + 64×1200 + 24×1500 = 134,400 sf
      riverViewFrac: 0.64,
      costMultiplier: 1.00, // Calibrated directly to HG6 $69.8M Table E5.1-1
      suppliedStalls: 150,
      impervAcres: 5.18, // Exact Fig. D-3 PADEP PCSM impervious area (34,744 cf)
      prompt: 'HG6’s baseline Design #3 clears TDO-1 zoning but sits at a razor-thin ~1.06× DSCR. Try adding Paid Parking/Amenities ($125/u/mo) or shifting unit mix toward 1BR/2BR commuters to reach ≥1.25×.',
    },
    D4: {
      id: 'D4',
      name: 'Design #4 — Transit-Optimized Value-Engineered Twin',
      shortName: 'Design #4 (Transit-Opt Twin)',
      desc: '2 × 23,800 sf river-angled footprints · PASSES TDO-1 · 74% riverfront views · Stacked MEP core (-6% CapEx)',
      buildings: 2,
      singleFootprintSf: 23800,
      totalFootprintSf: 47600,
      gbaSf: 221000,
      netResSf: 136800, // Higher efficiency corridor/core ratio
      riverViewFrac: 0.74,
      costMultiplier: 0.935, // Value-engineered repetitive 20' bay grid & stacked MEP
      suppliedStalls: 152,
      impervAcres: 4.86, // Tighter loop + permeable parking stalls
      prompt: 'Design #4 keeps both footprints under 30,000 sf while angling wings toward the Schuylkill River (74% views) and trimming structural/MEP CapEx by 6.5% to strengthen DSCR.',
    },
  };

  // ---- Application State ----
  const DEFAULT_STATE = {
    designId: 'D3',
    viewMode: 'plan', // 'plan' | 'axon'
    pct1BR: 21,
    pct2BR: 58,
    retailSf: 10500,
    resOccPct: 91.5,
    commOccPct: 87.5,
    riverPremPct: 10,
    amenityFee: 0, // $/unit/mo
    capexAdjPct: 0,
    ratePct: 6.25,
    ltvPct: 65,
    omPct: 37.5,
    weights: {
      finance: 8,
      zoning: 9,
      views: 6,
      green: 5,
    },
  };

  const state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  let lastEvalAll = null;

  // ---- Core Engineering & Financial Pro Forma Engine ----
  function evaluateDesign(designId, cfg) {
    const d = DESIGNS[designId];

    // Normalize unit mix percentages
    const p1 = cfg.pct1BR / 100;
    const p2 = cfg.pct2BR / 100;
    const p3 = Math.max(0.05, 1 - p1 - p2);
    const pSum = p1 + p2 + p3;
    const f1 = p1 / pSum;
    const f2 = p2 / pSum;
    const f3 = p3 / pSum;

    // Average unit area & unit counts derived from net residential sq ft
    const avgUnitSf = f1 * UNIT_SF.br1 + f2 * UNIT_SF.br2 + f3 * UNIT_SF.br3;
    const totalUnits = Math.round(d.netResSf / avgUnitSf);
    const n1 = Math.round(totalUnits * f1);
    const n2 = Math.round(totalUnits * f2);
    const n3 = Math.max(0, totalUnits - n1 - n2);
    const totalBedrooms = n1 * 1 + n2 * 2 + n3 * 3;

    // Riverfront view units
    const riverUnits = Math.round(totalUnits * d.riverViewFrac);

    // Whitemarsh Township Zoning Compliance (§116-320 & TDO-1)
    const footprintPass = d.singleFootprintSf <= MAX_SINGLE_FOOTPRINT;
    const minParking = totalUnits * 1 + Math.ceil((cfg.retailSf / 1000) * 3);
    const maxParking = Math.floor(minParking * 1.10);
    // Supplied stalls adjust slightly if retail/units vary; clamp to physical site allowance
    const suppliedStalls = Math.min(180, Math.max(d.suppliedStalls, minParking + 4));
    const parkingPass = suppliedStalls >= minParking && suppliedStalls <= maxParking;

    // Revenue Model (Annual $)
    const premMult = 1 + d.riverViewFrac * (cfg.riverPremPct / 100);
    const grossResRev = (n1 * BASE_RENT.br1 + n2 * BASE_RENT.br2 + n3 * BASE_RENT.br3) * 12 * premMult;
    const grossCommRev = cfg.retailSf * RETAIL_RENT_PER_SF_YR;
    const grossAmenityRev = totalUnits * cfg.amenityFee * 12;

    const effResRev = grossResRev * (cfg.resOccPct / 100);
    const effCommRev = grossCommRev * (cfg.commOccPct / 100);
    const effAmenityRev = grossAmenityRev * (cfg.resOccPct / 100);

    const egi = effResRev + effCommRev + effAmenityRev;
    const omCost = egi * (cfg.omPct / 100);
    const noi = egi - omCost;

    // Capital Cost Model (Calibrated to HG6 Table E5.1-1: $69.8M for Design #3 baseline)
    const baseCapexM = 69.8 * d.costMultiplier * (1 + cfg.capexAdjPct / 100);
    // Minor retail fit-out delta if retailSqFt differs from 10,500
    const retailDeltaM = ((cfg.retailSf - 10500) * 110) / 1e6;
    const totalCapex = (baseCapexM + retailDeltaM) * 1e6;

    const debtAmt = totalCapex * (cfg.ltvPct / 100);
    const equityAmt = totalCapex - debtAmt;

    // 30-Year Fixed-Rate Annual Debt Service (standard monthly amortization × 12)
    const rMo = (cfg.ratePct / 100) / 12;
    const nMo = 360;
    const monthlyPmt = debtAmt * (rMo * Math.pow(1 + rMo, nMo)) / (Math.pow(1 + rMo, nMo) - 1);
    const annualDebtService = monthlyPmt * 12;

    const dscr = annualDebtService > 0 ? noi / annualDebtService : 9.99;
    const annualCashFlow = noi - annualDebtService;
    const cocPct = equityAmt > 0 ? (annualCashFlow / equityAmt) * 100 : 0;

    // Payback Metrics
    const simplePaybackYr = noi > 0 ? totalCapex / noi : 99;
    // Equity payback accounts for positive cash flow + average annual principal paydown (~1.8% of debt/yr in yrs 1-10)
    const avgAnnualEquityBuild = annualCashFlow + debtAmt * 0.0185;
    const equityPaybackYr = avgAnnualEquityBuild > 0 ? equityAmt / avgAnnualEquityBuild : 99;

    // 15-Year Cumulative Equity Cash Flow Curve (assuming 2.2% annual rent/NOI growth, fixed debt service)
    const cfCurve = [-equityAmt / 1e6]; // Year 0 = -Equity invested ($M)
    let cum = -equityAmt;
    for (let yr = 1; yr <= 15; yr++) {
      const yrNoi = noi * Math.pow(1.022, yr - 1);
      const yrCf = yrNoi - annualDebtService;
      cum += yrCf;
      cfCurve.push(cum / 1e6);
    }

    // Stormwater Volume to Manage (Scaled to Fig. D-3 PADEP PCSM: 5.18 ac imperv -> 34,744 cf)
    // Pre-dev runoff = 27,397 cf; impervious runoff = 11,061 cf/ac; meadow = 3,363 cf/ac
    const impervAc = Math.min(6.2, Math.max(3.8, d.impervAcres + (suppliedStalls - d.suppliedStalls) * 0.0065));
    const greenAc = Math.max(0.4, SITE_ACRES - impervAc);
    const postRunoffCf = impervAc * 11061 + greenAc * 3363;
    const netStormCf = Math.max(5000, Math.round(postRunoffCf - 27397));

    // Normalized Subscores (0–100) for Stakeholder Weighted Total
    const finScore = Math.max(5, Math.min(100, Math.round((dscr - 0.85) * 165)));
    const zonScore = (footprintPass ? 65 : 15) + (parkingPass ? 35 : 10);
    const viewScore = Math.max(10, Math.min(100, Math.round(d.riverViewFrac * 100 + (totalUnits - 100) * 0.6)));
    const greenScore = Math.max(15, Math.min(100, Math.round((greenAc / 2.2) * 100)));

    const w = cfg.weights;
    const wSum = Math.max(1, w.finance + w.zoning + w.views + w.green);
    const overallScore = Math.round(
      (finScore * w.finance + zonScore * w.zoning + viewScore * w.views + greenScore * w.green) / wSum
    );

    return {
      d,
      n1, n2, n3,
      totalUnits,
      totalBedrooms,
      riverUnits,
      footprintPass,
      minParking,
      maxParking,
      suppliedStalls,
      parkingPass,
      egi,
      omCost,
      noi,
      totalCapex,
      debtAmt,
      equityAmt,
      annualDebtService,
      dscr,
      annualCashFlow,
      cocPct,
      simplePaybackYr,
      equityPaybackYr,
      cfCurve,
      impervAc,
      greenAc,
      netStormCf,
      overallScore,
    };
  }

  // ---- Site & Building Massing Canvas Renderer ----
  const siteCanvas = document.getElementById('siteCanvas');
  const sctx = siteCanvas.getContext('2d');

  function renderSite(res) {
    if (state.viewMode === 'axon') {
      renderAxonometric(res);
      return;
    }
    const W = siteCanvas.width;
    const H = siteCanvas.height;
    sctx.clearRect(0, 0, W, H);

    // Background
    sctx.fillStyle = '#0b1320';
    sctx.fillRect(0, 0, W, H);

    // Washington Street (North edge)
    sctx.fillStyle = '#1e293b';
    sctx.fillRect(30, 14, W - 60, 32);
    sctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    sctx.setLineDash([12, 10]);
    sctx.beginPath();
    sctx.moveTo(35, 30); sctx.lineTo(W - 35, 30);
    sctx.stroke();
    sctx.setLineDash([]);
    sctx.fillStyle = '#cbd5e1';
    sctx.font = 'bold 11px system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('WASHINGTON STREET (PRIMARY SITE ACCESS)   ·   → SPRING MILL SEPTA STATION (~2,000 FT)', W / 2, 26);

    // Schuylkill River (South edge)
    const riverY = H - 56;
    const grad = sctx.createLinearGradient(0, riverY, 0, H);
    grad.addColorStop(0, '#0369a1');
    grad.addColorStop(1, '#0c4a6e');
    sctx.fillStyle = grad;
    sctx.fillRect(0, riverY, W, 56);
    sctx.fillStyle = '#e0f2fe';
    sctx.font = 'bold 12px system-ui, sans-serif';
    sctx.fillText('SCHUYLKILL RIVER  (FEMA FLOOD ZONE AE · SOUTH RIVERFRONT VIEWS +10% RENT)', W / 2, riverY + 34);

    // Schuylkill River Trail (between parcel and river)
    sctx.fillStyle = '#475569';
    sctx.fillRect(30, riverY - 12, W - 60, 12);
    sctx.fillStyle = '#f8fafc';
    sctx.font = 'bold 9.5px system-ui, sans-serif';
    sctx.fillText('SCHUYLKILL RIVER TRAIL & WATERFRONT PROMENADE', W / 2, riverY - 3);

    // 6.62-acre Parcel Polygon
    const px = 70, py = 54, pw = W - 140, ph = riverY - 72;
    // Green / Stormwater Buffer base
    sctx.fillStyle = '#14532d';
    sctx.fillRect(px, py, pw, ph);
    sctx.strokeStyle = '#64748b';
    sctx.lineWidth = 1.5;
    sctx.strokeRect(px, py, pw, ph);

    // Parking & Internal Loop Pavement Area (scaled by impervAc)
    const pad = res.d.id === 'D4' ? 28 : 18;
    sctx.fillStyle = '#263244';
    sctx.fillRect(px + pad, py + 12, pw - pad * 2, ph - 26);

    // Draw Parking Stall Strips around perimeter loop
    sctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    sctx.lineWidth = 1;
    for (let sx = px + pad + 30; sx < px + pw - pad - 30; sx += 11) {
      sctx.strokeRect(sx, py + 16, 9, 16);
      sctx.strokeRect(sx, py + ph - 32, 9, 16);
    }
    for (let sy = py + 45; sy < py + ph - 45; sy += 11) {
      sctx.strokeRect(px + pad + 4, sy, 16, 9);
      sctx.strokeRect(px + pw - pad - 20, sy, 16, 9);
    }

    // Driveways from Washington Street
    sctx.fillStyle = '#334155';
    sctx.fillRect(px + 95, 44, 28, 22);
    sctx.fillRect(px + pw - 145, 44, 28, 22);

    // Helper to draw a building wing with river-view edge highlighted
    function drawWing(x, y, w, h, riverSouth, label) {
      sctx.fillStyle = '#475569';
      sctx.fillRect(x, y, w, h);
      // 1st-floor retail ribbon on north/courtyard side
      sctx.fillStyle = '#d97706';
      sctx.fillRect(x + 4, y + 4, w - 8, 7);
      // Riverfront-facing unit strip (south/waterfront side)
      if (riverSouth) {
        sctx.fillStyle = '#38bdf8';
        sctx.fillRect(x, y + h - 14, w, 14);
      }
      sctx.strokeStyle = res.footprintPass ? '#93c5fd' : '#ef4444';
      sctx.lineWidth = 2;
      sctx.strokeRect(x, y, w, h);
      if (label) {
        sctx.fillStyle = '#f8fafc';
        sctx.font = 'bold 11.5px system-ui, sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText(label, x + w / 2, y + h / 2 + 2);
      }
    }

    const cx = px + pw / 2;
    const cy = py + ph / 2;

    if (res.d.id === 'D1') {
      // Single U-Shaped Building (Exceeds 30k sf)
      drawWing(cx - 210, cy + 16, 420, 62, true, 'DESIGN #1 — SINGLE U-BUILDING (48,200 SF)');
      drawWing(cx - 210, cy - 86, 78, 102, false, 'West Wing');
      drawWing(cx + 132, cy - 86, 78, 102, false, 'East Wing');
    } else if (res.d.id === 'D2') {
      // Single Open-Courtyard V/U Building (Exceeds 30k sf)
      drawWing(cx - 225, cy + 20, 450, 58, true, 'DESIGN #2 — SINGLE OPEN-COURTYARD (46,500 SF)');
      drawWing(cx - 225, cy - 80, 68, 100, false, 'West');
      drawWing(cx + 157, cy - 80, 68, 100, false, 'East');
      sctx.fillStyle = '#15803d';
      sctx.fillRect(cx - 140, cy - 70, 280, 76);
      sctx.fillStyle = '#dcfce7';
      sctx.font = 'bold 10px system-ui, sans-serif';
      sctx.fillText('CENTRAL OPEN COURTYARD (SINGLE LOBBY)', cx, cy - 28);
    } else if (res.d.id === 'D3') {
      // Two Identical L-Shaped Buildings (HG6 Baseline — 24,431 sf each)
      // Building 1 (West)
      drawWing(cx - 245, cy - 72, 200, 52, false, 'BUILDING 1 (24,431 SF)');
      drawWing(cx - 245, cy - 20, 62, 102, true, 'Bldg 1');
      // Building 2 (East)
      drawWing(cx + 45, cy + 30, 200, 52, true, 'BUILDING 2 (24,431 SF)');
      drawWing(cx + 183, cy - 72, 62, 102, false, 'Bldg 2');
      // Central loading & green court
      sctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
      sctx.strokeStyle = '#f59e0b';
      sctx.setLineDash([5, 4]);
      sctx.strokeRect(cx - 32, cy - 42, 64, 58);
      sctx.setLineDash([]);
      sctx.fillStyle = '#fde68a';
      sctx.font = 'bold 9px system-ui, sans-serif';
      sctx.fillText('LOADING', cx, cy - 10);
    } else {
      // Design #4: Transit-Optimized River-Angled Twin (2 × 23,800 sf)
      drawWing(cx - 250, cy - 12, 220, 82, true, 'BLDG 1 (23,800 SF · RIVER-ANGLED)');
      drawWing(cx + 30, cy - 12, 220, 82, true, 'BLDG 2 (23,800 SF · RIVER-ANGLED)');
      // Central waterfront green & stormwater park
      sctx.fillStyle = '#15803d';
      sctx.fillRect(cx - 26, cy - 68, 52, 146);
      sctx.fillStyle = '#dcfce7';
      sctx.font = 'bold 8.5px system-ui, sans-serif';
      sctx.fillText('GREEN', cx, cy - 4);
      sctx.fillText('SPINE', cx, cy + 8);
    }

    // Site stats pill in corner
    sctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    sctx.fillRect(px + 10, py + ph - 58, 215, 42);
    sctx.strokeStyle = '#334155';
    sctx.strokeRect(px + 10, py + ph - 58, 215, 42);
    sctx.fillStyle = '#e2e8f0';
    sctx.font = 'bold 10px monospace';
    sctx.textAlign = 'left';
    sctx.fillText(`Site: 6.62 ac · Imperv: ${res.impervAc.toFixed(2)} ac`, px + 18, py + ph - 41);
    sctx.fillText(`Stalls: ${res.suppliedStalls} (Req ${res.minParking}–${res.maxParking})`, px + 18, py + ph - 25);
  }

  // ---- 3D Axonometric (Isometric) Massing Renderer ----
  function renderAxonometric(res) {
    const W = siteCanvas.width;
    const H = siteCanvas.height;
    sctx.clearRect(0, 0, W, H);

    // Sky-to-horizon backdrop
    const bg = sctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0a1426');
    bg.addColorStop(1, '#111d33');
    sctx.fillStyle = bg;
    sctx.fillRect(0, 0, W, H);

    // Isometric projection: u (0..620 West->East), v (0..440 North->South), z (ft height)
    const iso = (u, v, z = 0) => {
      const cx = u - 310;
      const cy = v - 220;
      return {
        x: 445 + (cx - cy) * 0.62,
        y: 238 + (cx + cy) * 0.29 - z * 1.42,
      };
    };

    function fillPoly(pts, fill, stroke = null, lw = 1) {
      sctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? sctx.moveTo(p.x, p.y) : sctx.lineTo(p.x, p.y)));
      sctx.closePath();
      if (fill) {
        sctx.fillStyle = fill;
        sctx.fill();
      }
      if (stroke) {
        sctx.strokeStyle = stroke;
        sctx.lineWidth = lw;
        sctx.stroke();
      }
    }

    // 1. Washington Street (North edge: v = -48..0)
    fillPoly([iso(-20, -48), iso(640, -48), iso(640, 0), iso(-20, 0)], '#1e293b', '#334155', 1);
    // Schuylkill River Trail (v = 440..462)
    fillPoly([iso(-20, 440), iso(640, 440), iso(640, 462), iso(-20, 462)], '#475569', '#64748b', 1);
    // Schuylkill River (v = 462..545)
    fillPoly([iso(-40, 462), iso(660, 462), iso(660, 545), iso(-40, 545)], '#0369a1', '#0284c7', 1);

    // 2. 6.62-acre Parcel Base (Green / Floodplain Buffer)
    fillPoly([iso(0, 0), iso(620, 0), iso(620, 440), iso(0, 440)], '#14532d', '#64748b', 1.5);

    // 3. Paved Internal Loop & Parking Surface
    const pPad = res.d.id === 'D4' ? 36 : 22;
    fillPoly(
      [iso(pPad, 18), iso(620 - pPad, 18), iso(620 - pPad, 422), iso(pPad, 422)],
      '#263244',
      '#475569',
      1
    );

    // Driveways from Washington Street
    fillPoly([iso(110, -24), iso(142, -24), iso(142, 22), iso(110, 22)], '#334155');
    fillPoly([iso(468, -24), iso(500, -24), iso(500, 22), iso(468, 22)], '#334155');

    // Helper: Draw extruded 5-story mixed-use block (14' retail base + 4×11' residential = 58' total)
    function drawIsoBlock(b) {
      const { u, v, du, dv, hRetail = 14, hTotal = 58, riverSouth = true, label = '' } = b;

      // Ground drop shadow
      fillPoly(
        [iso(u + 18, v - 14), iso(u + du + 18, v - 14), iso(u + du + 18, v + dv - 14), iso(u + 18, v + dv - 14)],
        'rgba(2, 6, 23, 0.38)'
      );

      // South Face (+v side, facing Schuylkill River — visible front-left in iso)
      // Retail Podium (0 -> hRetail)
      fillPoly(
        [iso(u, v + dv, 0), iso(u + du, v + dv, 0), iso(u + du, v + dv, hRetail), iso(u, v + dv, hRetail)],
        '#b45309',
        '#78350f',
        0.8
      );
      // Residential Floors (hRetail -> hTotal)
      const southColor = riverSouth ? '#0284c7' : '#475569';
      fillPoly(
        [iso(u, v + dv, hRetail), iso(u + du, v + dv, hRetail), iso(u + du, v + dv, hTotal), iso(u, v + dv, hTotal)],
        southColor,
        '#0f172a',
        0.8
      );

      // East Face (+u side — visible front-right in iso)
      fillPoly(
        [iso(u + du, v, 0), iso(u + du, v + dv, 0), iso(u + du, v + dv, hRetail), iso(u + du, v, hRetail)],
        '#92400e',
        '#78350f',
        0.8
      );
      fillPoly(
        [iso(u + du, v, hRetail), iso(u + du, v + dv, hRetail), iso(u + du, v + dv, hTotal), iso(u + du, v, hTotal)],
        '#334155',
        '#0f172a',
        0.8
      );

      // Horizontal floor slab lines (Floors 2, 3, 4, 5) to make 5-story height unmistakable
      const floorZs = [14, 25, 36, 47];
      sctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      sctx.lineWidth = 1;
      for (const fz of floorZs) {
        const p1 = iso(u, v + dv, fz);
        const p2 = iso(u + du, v + dv, fz);
        const p3 = iso(u + du, v, fz);
        sctx.beginPath();
        sctx.moveTo(p1.x, p1.y);
        sctx.lineTo(p2.x, p2.y);
        sctx.lineTo(p3.x, p3.y);
        sctx.stroke();
      }

      // Roof Plane (z = hTotal)
      const roofStroke = res.footprintPass ? '#7dd3fc' : '#ef4444';
      fillPoly(
        [iso(u, v, hTotal), iso(u + du, v, hTotal), iso(u + du, v + dv, hTotal), iso(u, v + dv, hTotal)],
        '#64748b',
        roofStroke,
        1.8
      );

      // Small Rooftop Mechanical / Elevator Penthouse (+6 ft)
      const pu = u + du * 0.35, pv = v + dv * 0.35, pdu = Math.min(34, du * 0.3), pdv = Math.min(26, dv * 0.3);
      fillPoly(
        [iso(pu, pv + pdv, hTotal), iso(pu + pdu, pv + pdv, hTotal), iso(pu + pdu, pv + pdv, hTotal + 6), iso(pu, pv + pdv, hTotal + 6)],
        '#475569'
      );
      fillPoly(
        [iso(pu + pdu, pv, hTotal), iso(pu + pdu, pv + pdv, hTotal), iso(pu + pdu, pv + pdv, hTotal + 6), iso(pu + pdu, pv, hTotal + 6)],
        '#334155'
      );
      fillPoly(
        [iso(pu, pv, hTotal + 6), iso(pu + pdu, pv, hTotal + 6), iso(pu + pdu, pv + pdv, hTotal + 6), iso(pu, pv + pdv, hTotal + 6)],
        '#94a3b8'
      );

      if (label) {
        const c = iso(u + du / 2, v + dv / 2, hTotal + 8);
        sctx.fillStyle = '#f8fafc';
        sctx.font = 'bold 10.5px system-ui, sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText(label, c.x, c.y);
      }
    }

    // 4. Define 3D Massing Blocks per Design Alternative (sorted back-to-front by u+v)
    let blocks = [];
    if (res.d.id === 'D1') {
      blocks = [
        { u: 110, v: 90, du: 72, dv: 165, riverSouth: false, label: 'West Wing' },
        { u: 438, v: 90, du: 72, dv: 165, riverSouth: false, label: 'East Wing' },
        { u: 110, v: 255, du: 400, dv: 88, riverSouth: true, label: 'Design #1 · 5 Stories (58 ft) · 48,200 sf' },
      ];
    } else if (res.d.id === 'D2') {
      // Courtyard green patch
      fillPoly([iso(185, 115), iso(435, 115), iso(435, 250), iso(185, 250)], '#15803d');
      blocks = [
        { u: 100, v: 95, du: 68, dv: 160, riverSouth: false, label: 'West' },
        { u: 452, v: 95, du: 68, dv: 160, riverSouth: false, label: 'East' },
        { u: 100, v: 255, du: 420, dv: 82, riverSouth: true, label: 'Design #2 · 5 Stories (58 ft) · 46,500 sf' },
      ];
    } else if (res.d.id === 'D3') {
      blocks = [
        { u: 85, v: 88, du: 195, dv: 68, riverSouth: false, label: 'Bldg 1 (24,431 sf)' },
        { u: 85, v: 156, du: 68, dv: 155, riverSouth: true, label: '' },
        { u: 467, v: 92, du: 68, dv: 155, riverSouth: false, label: '' },
        { u: 340, v: 247, du: 195, dv: 68, riverSouth: true, label: 'Bldg 2 (24,431 sf)' },
      ];
    } else {
      // Central green spine
      fillPoly([iso(286, 80), iso(334, 80), iso(334, 375), iso(286, 375)], '#15803d');
      blocks = [
        { u: 76, v: 168, du: 204, dv: 116, riverSouth: true, label: 'Bldg 1 (23,800 sf)' },
        { u: 340, v: 168, du: 204, dv: 116, riverSouth: true, label: 'Bldg 2 (23,800 sf)' },
      ];
    }

    blocks.sort((a, b) => (a.u + a.du / 2 + a.v + a.dv / 2) - (b.u + b.du / 2 + b.v + b.dv / 2));
    blocks.forEach(drawIsoBlock);

    // 5. Isometric Context Labels
    const lblWash = iso(240, -24, 0);
    sctx.fillStyle = '#cbd5e1';
    sctx.font = 'bold 10px system-ui, sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText('WASHINGTON STREET', lblWash.x, lblWash.y);

    const lblRiv = iso(310, 505, 0);
    sctx.fillStyle = '#e0f2fe';
    sctx.font = 'bold 11px system-ui, sans-serif';
    sctx.fillText('SCHUYLKILL RIVER (FEMA ZONE AE)', lblRiv.x, lblRiv.y);

    // 6. Vertical Height Scale Legend (Right Side)
    const hx = W - 152, hy = 30;
    sctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    sctx.fillRect(hx, hy, 138, 114);
    sctx.strokeStyle = '#334155';
    sctx.strokeRect(hx, hy, 138, 114);
    sctx.fillStyle = '#f8fafc';
    sctx.font = 'bold 10.5px system-ui, sans-serif';
    sctx.textAlign = 'left';
    sctx.fillText('BUILDING HEIGHT', hx + 10, hy + 18);

    // Mini elevation bar
    sctx.fillStyle = '#b45309';
    sctx.fillRect(hx + 12, hy + 82, 14, 18); // 1st floor retail
    sctx.fillStyle = '#0284c7';
    sctx.fillRect(hx + 12, hy + 30, 14, 52); // Floors 2-5 res
    sctx.strokeStyle = '#cbd5e1';
    sctx.strokeRect(hx + 12, hy + 30, 14, 70);

    sctx.fillStyle = '#cbd5e1';
    sctx.font = '10px monospace';
    sctx.fillText('58 ft · Roof (5F)', hx + 33, hy + 38);
    sctx.fillText('Flrs 2–5: Res.', hx + 33, hy + 58);
    sctx.fillText('14 ft · Retail', hx + 33, hy + 86);
    sctx.fillText('0 ft · Grade', hx + 33, hy + 101);

    // Site summary pill (bottom-left)
    sctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    sctx.fillRect(14, H - 52, 230, 38);
    sctx.strokeStyle = '#334155';
    sctx.strokeRect(14, H - 52, 230, 38);
    sctx.fillStyle = '#e2e8f0';
    sctx.font = 'bold 10px monospace';
    sctx.textAlign = 'left';
    sctx.fillText(`3D Axonometric · 5 Stories (~58 ft)`, 22, H - 36);
    sctx.fillText(`TDO-1 Max Height: 5 Stories (PASS)`, 22, H - 21);
  }

  // ---- 15-Year Cumulative Equity Cash Flow Chart Renderer ----
  const chartCanvas = document.getElementById('chartCanvas');
  const cctx = chartCanvas.getContext('2d');

  function renderChart(res) {
    const W = chartCanvas.width;
    const H = chartCanvas.height;
    cctx.clearRect(0, 0, W, H);

    cctx.fillStyle = '#0d1526';
    cctx.fillRect(0, 0, W, H);

    const padL = 62, padR = 24, padT = 18, padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = res.cfCurve;
    const minVal = Math.min(-28, ...vals) * 1.08;
    const maxVal = Math.max(12, ...vals) * 1.15;

    const xFor = yr => padL + (yr / 15) * plotW;
    const yFor = v => padT + ((maxVal - v) / (maxVal - minVal)) * plotH;

    // Highlight 5–10 yr client payback target band
    cctx.fillStyle = 'rgba(34, 197, 94, 0.10)';
    cctx.fillRect(xFor(5), padT, xFor(10) - xFor(5), plotH);
    cctx.fillStyle = '#4ade80';
    cctx.font = 'bold 9.5px system-ui, sans-serif';
    cctx.textAlign = 'center';
    cctx.fillText('CLIENT 5–10 YR TARGET BAND', (xFor(5) + xFor(10)) / 2, padT + 12);

    // Zero line (Breakeven)
    const y0 = yFor(0);
    cctx.strokeStyle = '#94a3b8';
    cctx.lineWidth = 1.2;
    cctx.setLineDash([5, 4]);
    cctx.beginPath();
    cctx.moveTo(padL, y0);
    cctx.lineTo(W - padR, y0);
    cctx.stroke();
    cctx.setLineDash([]);

    // Y-axis ticks
    cctx.fillStyle = '#94a3b8';
    cctx.font = '10px monospace';
    cctx.textAlign = 'right';
    [-25, -15, 0, 10].forEach(t => {
      if (t >= minVal && t <= maxVal) {
        cctx.fillText(`$${t}M`, padL - 8, yFor(t) + 3);
      }
    });

    // X-axis ticks
    cctx.textAlign = 'center';
    for (let yr = 0; yr <= 15; yr += 3) {
      cctx.fillText(`Yr ${yr}`, xFor(yr), H - 10);
    }

    // Plot Cumulative Equity Cash Flow Curve
    cctx.strokeStyle = res.dscr >= 1.25 ? '#22c55e' : res.dscr >= 1.0 ? '#38bdf8' : '#ef4444';
    cctx.lineWidth = 2.8;
    cctx.beginPath();
    vals.forEach((v, yr) => {
      const x = xFor(yr);
      const y = yFor(v);
      if (yr === 0) cctx.moveTo(x, y);
      else cctx.lineTo(x, y);
    });
    cctx.stroke();

    // Points
    vals.forEach((v, yr) => {
      cctx.fillStyle = v >= 0 ? '#4ade80' : '#38bdf8';
      cctx.beginPath();
      cctx.arc(xFor(yr), yFor(v), 3, 0, Math.PI * 2);
      cctx.fill();
    });

    document.getElementById('chartNote').textContent =
      `DSCR: ${res.dscr.toFixed(2)}× · Yr-1 Cash Flow: ${res.annualCashFlow >= 0 ? '+' : ''}$${(res.annualCashFlow / 1e6).toFixed(2)}M`;
  }

  // ---- Update Telemetry UI ----
  function refresh() {
    const res = evaluateDesign(state.designId, state);

    // Labels
    document.getElementById('lblDesignName').textContent = res.d.name;
    document.getElementById('lblDesignDesc').textContent = res.d.desc;
    document.getElementById('studentPrompt').textContent = res.d.prompt;

    const p3 = Math.max(5, 100 - state.pct1BR - state.pct2BR);
    document.getElementById('val1BR').textContent = `${state.pct1BR}%`;
    document.getElementById('val2BR').textContent = `${state.pct2BR}%`;
    document.getElementById('val3BR').textContent = `${p3}%`;

    // Zoning banner
    const flag = document.getElementById('zoningFlag');
    if (!res.footprintPass) {
      flag.textContent = `ZONING VIOLATION: Single Footprint ${res.d.singleFootprintSf.toLocaleString()} sf > 30,000 sf Whitemarsh TDO-1 Limit`;
      flag.classList.remove('hidden');
    } else if (!res.parkingPass) {
      flag.textContent = `PARKING CAP ALERT: ${res.suppliedStalls} stalls outside §116-320 window (${res.minParking}–${res.maxParking})`;
      flag.classList.remove('hidden');
    } else {
      flag.classList.add('hidden');
    }

    // KPI Cards
    const dscrEl = document.getElementById('kpiDscr');
    dscrEl.textContent = `${res.dscr.toFixed(2)}×`;
    dscrEl.style.color = res.dscr >= 1.25 ? '#4ade80' : res.dscr >= 1.0 ? '#fbbf24' : '#f87171';
    document.getElementById('kpiDscrSub').textContent =
      res.dscr >= 1.25 ? 'Bankable (≥1.25×)' : res.dscr >= 1.0 ? 'Tight (<1.25× lender min)' : 'Cash-Flow Deficit';

    document.getElementById('kpiEqPayback').textContent = res.equityPaybackYr < 40 ? `${res.equityPaybackYr.toFixed(1)} yrs` : '>40 yrs';
    document.getElementById('kpiSimplePayback').textContent = `Simple: ${res.simplePaybackYr.toFixed(1)} yrs`;

    document.getElementById('kpiCapex').textContent = `$${(res.totalCapex / 1e6).toFixed(1)}M`;
    document.getElementById('kpiEquity').textContent = `Equity: $${(res.equityAmt / 1e6).toFixed(1)}M`;

    document.getElementById('kpiNoi').textContent = `$${(res.noi / 1e6).toFixed(2)}M`;
    document.getElementById('kpiDebt').textContent = `Debt Svc: $${(res.annualDebtService / 1e6).toFixed(2)}M`;

    const scoreEl = document.getElementById('overallScore');
    scoreEl.textContent = `Score: ${res.overallScore}`;
    scoreEl.style.color = res.overallScore >= 75 ? '#4ade80' : res.overallScore >= 55 ? '#fbbf24' : '#f87171';

    // Detailed Metrics
    const fpEl = document.getElementById('mFootprint');
    fpEl.textContent = res.footprintPass ? `PASS (${res.d.singleFootprintSf.toLocaleString()} sf)` : `FAIL (${res.d.singleFootprintSf.toLocaleString()} sf)`;
    fpEl.className = res.footprintPass ? 'badge-pass' : 'badge-fail';

    const pkEl = document.getElementById('mParking');
    pkEl.textContent = `${res.suppliedStalls} (${res.minParking}–${res.maxParking}) ${res.parkingPass ? 'PASS' : 'FAIL'}`;
    pkEl.className = res.parkingPass ? 'badge-pass' : 'badge-warn';

    document.getElementById('mUnits').textContent = `${res.totalUnits} units / ${res.totalBedrooms} BR`;
    document.getElementById('mRiver').textContent = `${res.riverUnits} (${Math.round(res.d.riverViewFrac * 100)}%)`;
    document.getElementById('mGba').textContent = `${res.d.gbaSf.toLocaleString()} sf`;
    document.getElementById('mEgi').textContent = `$${(res.egi / 1e6).toFixed(2)}M/yr`;
    document.getElementById('mCoc').textContent = `${res.cocPct.toFixed(1)}%`;
    document.getElementById('mStorm').textContent = `${res.netStormCf.toLocaleString()} cf`;

    renderSite(res);
    renderChart(res);
  }

  // ---- Compare All 4 Designs Modal & CSV Export ----
  function openCompareModal() {
    const ids = ['D1', 'D2', 'D3', 'D4'];
    const results = ids.map(id => evaluateDesign(id, state));
    lastEvalAll = results;

    const rows = [
      { label: 'Max Single-Bldg Footprint (≤30,000 sf)', vals: results.map(r => r.d.singleFootprintSf), fmt: (v, r) => `${v.toLocaleString()} sf (${r.footprintPass ? 'PASS' : 'FAIL'})`, higherBest: false },
      { label: 'Total Residential Units', vals: results.map(r => r.totalUnits), fmt: v => `${v} units`, higherBest: true },
      { label: 'Riverfront View Share (%)', vals: results.map(r => Math.round(r.d.riverViewFrac * 100)), fmt: v => `${v}%`, higherBest: true },
      { label: 'Parking Stalls (vs. §116-320 Cap)', vals: results.map(r => r.suppliedStalls), fmt: (v, r) => `${v} (${r.parkingPass ? 'PASS' : 'OUT'})`, textOnly: true },
      { label: 'Total Capital Cost ($M)', vals: results.map(r => +(r.totalCapex / 1e6).toFixed(1)), fmt: v => `$${v.toFixed(1)}M`, higherBest: false },
      { label: 'Effective Gross Income ($M/yr)', vals: results.map(r => +(r.egi / 1e6).toFixed(2)), fmt: v => `$${v.toFixed(2)}M`, higherBest: true },
      { label: 'Annual NOI ($M/yr)', vals: results.map(r => +(r.noi / 1e6).toFixed(2)), fmt: v => `$${v.toFixed(2)}M`, higherBest: true },
      { label: 'Debt Service Coverage Ratio (DSCR)', vals: results.map(r => +r.dscr.toFixed(2)), fmt: v => `${v.toFixed(2)}×`, higherBest: true },
      { label: 'Simple Payback (yrs)', vals: results.map(r => +r.simplePaybackYr.toFixed(1)), fmt: v => `${v.toFixed(1)} yrs`, higherBest: false },
      { label: 'Equity Payback (yrs, Target 5–10)', vals: results.map(r => +Math.min(40, r.equityPaybackYr).toFixed(1)), fmt: v => v >= 40 ? '>40 yrs' : `${v.toFixed(1)} yrs`, higherBest: false },
      { label: 'Year-1 Cash-on-Cash Return (%)', vals: results.map(r => +r.cocPct.toFixed(1)), fmt: v => `${v.toFixed(1)}%`, higherBest: true },
      { label: 'Net Stormwater Volume (PADEP PCSM)', vals: results.map(r => r.netStormCf), fmt: v => `${v.toLocaleString()} cf`, higherBest: false },
      { label: 'Weighted Stakeholder Score (0–100)', vals: results.map(r => r.overallScore), fmt: v => `${v} / 100`, higherBest: true, isTotal: true },
    ];

    const tbody = document.getElementById('compareTbody');
    tbody.innerHTML = '';

    for (const row of rows) {
      const tr = document.createElement('tr');
      if (row.isTotal) tr.className = 'row-total';
      const tdL = document.createElement('td');
      tdL.textContent = row.label;
      tr.appendChild(tdL);

      const best = row.textOnly ? null : (row.higherBest ? Math.max(...row.vals) : Math.min(...row.vals));
      const worst = row.textOnly ? null : (row.higherBest ? Math.min(...row.vals) : Math.max(...row.vals));

      results.forEach((r, i) => {
        const td = document.createElement('td');
        td.textContent = row.fmt(row.vals[i], r);
        if (!row.textOnly) {
          if (row.vals[i] === best) td.classList.add('cell-best');
          else if (row.vals[i] === worst && best !== worst) td.classList.add('cell-worst');
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }

    const winner = results.reduce((a, b) => (b.overallScore > a.overallScore ? b : a), results[0]);
    document.getElementById('compareSummary').innerHTML = `
      <strong>Comparative Takeaway (${state.resOccPct}% Res Occ · ${state.ratePct}% Debt · $${state.amenityFee}/u/mo Ancillary · ${state.capexAdjPct >= 0 ? '+' : ''}${state.capexAdjPct}% CapEx):</strong><br/>
      <strong>${winner.d.name}</strong> ranks highest at <strong>${winner.overallScore}/100</strong>
      (DSCR <strong>${winner.dscr.toFixed(2)}×</strong>, NOI $${(winner.noi / 1e6).toFixed(2)}M/yr,
      ${winner.footprintPass ? 'PASSES' : 'FAILS'} Whitemarsh TDO-1 30,000 sf limit).
      Note that Designs #1 and #2 require a zoning variance to exceed the 30,000 sf single-building cap.
    `;

    document.getElementById('compareModal').classList.remove('hidden');
  }

  function exportCsv() {
    if (!lastEvalAll) return;
    const headers = ['Criterion', 'Design #1 (Single U)', 'Design #2 (Open Courtyard)', 'Design #3 (Twin L - HG6)', 'Design #4 (Transit-Opt Twin)'];
    const lines = [headers.join(',')];
    document.querySelectorAll('#compareTbody tr').forEach(tr => {
      const cells = Array.from(tr.querySelectorAll('td')).map(td => `"${td.textContent.replace(/"/g, '""')}"`);
      lines.push(cells.join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `601-washington-proforma-comparison.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---- Event Wiring ----
  function bindEvents() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        state.designId = btn.dataset.design;
        refresh();
      });
    });

    // 2D Plan / 3D Axonometric view switch
    document.querySelectorAll('#viewSwitch .view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#viewSwitch .view-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.viewMode = btn.dataset.view;
        refresh();
      });
    });

    // Unit mix sliders (keep 1BR + 2BR <= 95% so 3BR >= 5%)
    document.getElementById('rng1BR').addEventListener('input', e => {
      state.pct1BR = Number(e.target.value);
      if (state.pct1BR + state.pct2BR > 95) {
        state.pct2BR = 95 - state.pct1BR;
        document.getElementById('rng2BR').value = state.pct2BR;
      }
      refresh();
    });
    document.getElementById('rng2BR').addEventListener('input', e => {
      state.pct2BR = Number(e.target.value);
      if (state.pct1BR + state.pct2BR > 95) {
        state.pct1BR = 95 - state.pct2BR;
        document.getElementById('rng1BR').value = state.pct1BR;
      }
      refresh();
    });

    const sliderBindings = [
      ['rngRetail', 'valRetail', 'retailSf', v => `${Number(v).toLocaleString()} sf`],
      ['rngResOcc', 'valResOcc', 'resOccPct', v => `${Number(v).toFixed(1)}%`],
      ['rngCommOcc', 'valCommOcc', 'commOccPct', v => `${Number(v).toFixed(1)}%`],
      ['rngRiverPrem', 'valRiverPrem', 'riverPremPct', v => `+${v}%`],
      ['rngAmenity', 'valAmenity', 'amenityFee', v => `$${v}/u/mo`],
      ['rngCapexAdj', 'valCapexAdj', 'capexAdjPct', v => `${Number(v) >= 0 ? '+' : ''}${v}%`],
      ['rngRate', 'valRate', 'ratePct', v => `${Number(v).toFixed(2)}%`],
      ['rngLtv', 'valLtv', 'ltvPct', v => `${v}%`],
      ['rngOm', 'valOm', 'omPct', v => `${Number(v).toFixed(1)}%`],
    ];
    sliderBindings.forEach(([id, valId, key, fmt]) => {
      document.getElementById(id).addEventListener('input', e => {
        state[key] = Number(e.target.value);
        document.getElementById(valId).textContent = fmt(e.target.value);
        refresh();
      });
    });

    const weightBindings = [
      ['wFinance', 'vwFinance', 'finance'],
      ['wZoning', 'vwZoning', 'zoning'],
      ['wViews', 'vwViews', 'views'],
      ['wGreen', 'vwGreen', 'green'],
    ];
    weightBindings.forEach(([id, valId, key]) => {
      document.getElementById(id).addEventListener('input', e => {
        state.weights[key] = Number(e.target.value);
        document.getElementById(valId).textContent = e.target.value;
        refresh();
      });
    });

    document.getElementById('btnReset').addEventListener('click', () => {
      Object.assign(state, JSON.parse(JSON.stringify(DEFAULT_STATE)), { designId: state.designId });
      document.getElementById('rng1BR').value = state.pct1BR;
      document.getElementById('rng2BR').value = state.pct2BR;
      sliderBindings.forEach(([id, valId, key, fmt]) => {
        document.getElementById(id).value = state[key];
        document.getElementById(valId).textContent = fmt(state[key]);
      });
      refresh();
    });

    document.getElementById('btnOpenCompare').addEventListener('click', openCompareModal);
    document.getElementById('btnCloseCompare').addEventListener('click', () => {
      document.getElementById('compareModal').classList.add('hidden');
    });
    document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
    document.getElementById('compareModal').addEventListener('click', e => {
      if (e.target.id === 'compareModal') document.getElementById('compareModal').classList.add('hidden');
    });
  }

  bindEvents();
  refresh();
})();
