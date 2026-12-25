/* =========================================================
   SAKUGA STUDIO — Manga Panel Composer (漫画コマ割り)
   Interactive B4 polygon panel layouts, B&W halftone ink filter,
   speech bubbles, Japanese vertical text, SFX & 2× HD PNG export
   ========================================================= */

(function () {
  "use strict";

  const { state, createCanvas } = window.SakugaState;
  const { drawSpeedLines } = window.SakugaBrushes;
  const { renderThumbnailDataUrl } = window.SakugaRenderer;
  const Samples = window.SakugaSamples;

  const PAGE_W = 800;
  const PAGE_H = 1131; // Standard Japanese B4 / A4 manga page ratio (1 : 1.414)
  const MARGIN = { top: 56, right: 54, bottom: 58, left: 54 };

  const LAYOUT_TEMPLATES = [
    {
      id: "action",
      name: "Shounen Action",
      jp: "王道アクション",
      panels: [
        // Wide establishing top panel
        { pts: [[0, 0], [1, 0], [1, 0.34], [0, 0.34]] },
        // Dynamic slanted diagonal split pair
        { pts: [[0.52, 0.365], [1, 0.365], [1, 0.675], [0.43, 0.675]] },
        { pts: [[0, 0.365], [0.49, 0.365], [0.40, 0.675], [0, 0.675]] },
        // Climax wide bottom panel
        { pts: [[0, 0.70], [1, 0.70], [1, 1], [0, 1]] }
      ]
    },
    {
      id: "splash",
      name: "Hero Splash",
      jp: "大ゴマ",
      panels: [
        { pts: [[0, 0], [1, 0], [1, 0.68], [0, 0.64]] },
        { pts: [[0.51, 0.70], [1, 0.705], [1, 1], [0.51, 1]] },
        { pts: [[0, 0.665], [0.485, 0.695], [0.485, 1], [0, 1]] }
      ]
    },
    {
      id: "yonkoma",
      name: "4-Koma Strip",
      jp: "4コマ",
      panels: [
        { pts: [[0.14, 0], [0.86, 0], [0.86, 0.232], [0.14, 0.232]] },
        { pts: [[0.14, 0.256], [0.86, 0.256], [0.86, 0.488], [0.14, 0.488]] },
        { pts: [[0.14, 0.512], [0.86, 0.512], [0.86, 0.744], [0.14, 0.744]] },
        { pts: [[0.14, 0.768], [0.86, 0.768], [0.86, 1], [0.14, 1]] }
      ]
    },
    {
      id: "dialogue",
      name: "Conversation",
      jp: "会話5コマ",
      panels: [
        { pts: [[0.515, 0], [1, 0], [1, 0.30], [0.515, 0.30]] },
        { pts: [[0, 0], [0.485, 0], [0.485, 0.30], [0, 0.30]] },
        { pts: [[0, 0.325], [1, 0.325], [1, 0.64], [0, 0.64]] },
        { pts: [[0.42, 0.665], [1, 0.665], [1, 1], [0.42, 1]] },
        { pts: [[0, 0.665], [0.39, 0.665], [0.39, 1], [0, 1]] }
      ]
    },
    {
      id: "diagonal",
      name: "Blade Slash",
      jp: "斜め割り",
      panels: [
        { pts: [[0, 0], [1, 0], [1, 0.28], [0, 0.39]] },
        { pts: [[0, 0.415], [1, 0.305], [1, 0.61], [0, 0.72]] },
        { pts: [[0, 0.745], [1, 0.635], [1, 1], [0, 1]] }
      ]
    },
    {
      id: "cinema3",
      name: "3-Beat Cinema",
      jp: "三段",
      panels: [
        { pts: [[0, 0], [1, 0], [1, 0.312], [0, 0.312]] },
        { pts: [[0, 0.344], [1, 0.344], [1, 0.656], [0, 0.656]] },
        { pts: [[0, 0.688], [1, 0.688], [1, 1], [0, 1]] }
      ]
    }
  ];

  const SFX_PRESETS = ["ゴゴゴ…", "ドーン!!", "シャキーン!", "ドキドキ", "バンッ!", "ザッ…", "一閃!!", "FLASH!"];

  const imageCache = new Map();
  const filteredCache = new Map();
  let initialized = false;
  let dragState = null;

  // Local manga UI state
  const mangaState = {
    pages: [],
    activePageIndex: 0,
    selectedPanelIndex: 0,
    selectedBubbleId: null,
    showGuides: true,
    readingOrder: "rtl", // rtl (authentic Japanese) or ltr
    paperTone: "white"   // white | cream | shonen
  };

  function makeId(prefix = "M") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function clonePoints(pts) {
    return pts.map(([x, y]) => [x, y]);
  }

  function createBlankPanel(pts) {
    return {
      id: makeId("P"),
      pts: clonePoints(pts),
      imgDataUrl: null,
      cutKey: null,
      fitZoom: 1.0,
      offsetX: 0,
      offsetY: 0,
      filter: "color",    // color | bw | halftone | sepia
      overlayFx: "none",  // none | radial | diagonal | horizontal | gradtone | dots
      borderStyle: "solid", // solid | double | none
      bgColor: "#ffffff"
    };
  }

  function createBubble(kind = "speech", opts = {}) {
    return {
      id: makeId("B"),
      kind, // speech | shout | thought | whisper | caption | sfx
      x: typeof opts.x === "number" ? opts.x : 0.5,
      y: typeof opts.y === "number" ? opts.y : 0.25,
      w: typeof opts.w === "number" ? opts.w : (kind === "sfx" ? 0.28 : (kind === "caption" ? 0.28 : 0.22)),
      h: typeof opts.h === "number" ? opts.h : (kind === "sfx" ? 0.10 : (kind === "caption" ? 0.10 : 0.14)),
      text: opts.text !== undefined ? opts.text : (kind === "sfx" ? "ドーン!!" : (kind === "caption" ? "Twilight · 17:42" : "Here it comes!")),
      fontSize: opts.fontSize || (kind === "sfx" ? 44 : 18),
      vertical: !!opts.vertical,
      invert: !!opts.invert,
      tailAngle: typeof opts.tailAngle === "number" ? opts.tailAngle : 115, // degrees
      tailLen: typeof opts.tailLen === "number" ? opts.tailLen : 34,
      rotation: opts.rotation || 0
    };
  }

  function getActivePage() {
    return mangaState.pages[mangaState.activePageIndex] || mangaState.pages[0];
  }

  function getCanvasEl() {
    return document.getElementById("mangaCanvas");
  }

  function applyLayoutToPage(page, templateId, preserveArt = true) {
    const tpl = LAYOUT_TEMPLATES.find(t => t.id === templateId) || LAYOUT_TEMPLATES[0];
    if (preserveArt) {
      if (!Array.isArray(page.panelPool)) page.panelPool = [];
      page.panels.forEach((p, idx) => {
        page.panelPool[idx] = {
          imgDataUrl: p.imgDataUrl,
          cutKey: p.cutKey || null,
          fitZoom: p.fitZoom,
          offsetX: p.offsetX,
          offsetY: p.offsetY,
          filter: p.filter,
          overlayFx: p.overlayFx,
          borderStyle: p.borderStyle,
          bgColor: p.bgColor
        };
      });
    } else {
      page.panelPool = [];
    }
    const pool = page.panelPool;
    page.layoutId = tpl.id;
    page.panels = tpl.panels.map((p, idx) => {
      const np = createBlankPanel(p.pts);
      const prev = pool[idx];
      if (prev) {
        np.imgDataUrl = prev.imgDataUrl;
        np.cutKey = prev.cutKey || null;
        np.fitZoom = prev.fitZoom;
        np.offsetX = prev.offsetX;
        np.offsetY = prev.offsetY;
        np.filter = prev.filter;
        np.overlayFx = prev.overlayFx;
        np.borderStyle = prev.borderStyle;
        np.bgColor = prev.bgColor;
      }
      return np;
    });
    mangaState.selectedPanelIndex = Math.min(mangaState.selectedPanelIndex, Math.max(0, page.panels.length - 1));
  }

  /**
   * Captures a sample cut frame cleanly without mutating the user's current desk state.
   */
  function captureSampleSnapshot(sampleKey, frameIdx = 4) {
    const snap = {
      project: { ...state.project },
      fx: { ...state.fx },
      activeLayerId: state.activeLayerId,
      currentFrame: state.currentFrame
    };
    const tempCut = Samples.build(sampleKey);
    state.project = { ...state.project, ...tempCut };
    state.fx = { ...state.fx, ...tempCut.fx };
    const url = renderThumbnailDataUrl(Math.min(frameIdx, tempCut.frameCount - 1), 960, 540);
    state.project = snap.project;
    state.fx = snap.fx;
    state.activeLayerId = snap.activeLayerId;
    state.currentFrame = snap.currentFrame;
    return url;
  }

  function createDemoPage() {
    const tpl = LAYOUT_TEMPLATES[0]; // Shounen Action 4-panel
    const page = {
      id: makeId("PG"),
      title: "Ch.01 — Page 1",
      layoutId: tpl.id,
      borderWidth: 4,
      panels: tpl.panels.map(p => createBlankPanel(p.pts)),
      bubbles: []
    };

    try {
      // Panel 0: Rooftop Wind establishing shot
      page.panels[0].imgDataUrl = captureSampleSnapshot("rooftop", 2);
      page.panels[0].cutKey = "rooftop";
      page.panels[0].filter = "color";
      page.panels[0].fitZoom = 1.05;
      page.panels[0].offsetY = -0.02;

      // Panel 1 (Top Right in RTL): Mecha Ignition visor flare
      page.panels[1].imgDataUrl = captureSampleSnapshot("mecha", 9);
      page.panels[1].cutKey = "mecha";
      page.panels[1].filter = "bw";
      page.panels[1].overlayFx = "dots";
      page.panels[1].fitZoom = 1.25;

      // Panel 2 (Left): Blade Flash anticipation with crisp speed lines
      page.panels[2].imgDataUrl = captureSampleSnapshot("blade", 0);
      page.panels[2].cutKey = "blade-intro";
      page.panels[2].filter = "color";
      page.panels[2].overlayFx = "diagonal";
      page.panels[2].fitZoom = 1.18;
      page.panels[2].offsetX = 0.08;

      // Panel 3 (Bottom wide climax): Full Blade Flash strike!
      page.panels[3].imgDataUrl = captureSampleSnapshot("blade", 5);
      page.panels[3].cutKey = "blade";
      page.panels[3].filter = "color";
      page.panels[3].overlayFx = "radial";
      page.panels[3].fitZoom = 1.06;
    } catch (_) {}

    page.bubbles = [
      createBubble("caption", {
        x: 0.24, y: 0.135, w: 0.30, h: 0.056,
        text: "TOKYO SECTOR 07 · 17:42", fontSize: 12.5, invert: false
      }),
      createBubble("speech", {
        x: 0.80, y: 0.20, w: 0.19, h: 0.125,
        text: "The wind is\nchanging…", fontSize: 15.5, tailAngle: 150, tailLen: 26
      }),
      createBubble("shout", {
        x: 0.77, y: 0.445, w: 0.22, h: 0.115,
        text: "OPTICS\nONLINE!!", fontSize: 15.5, invert: false, tailAngle: 140, tailLen: 24
      }),
      createBubble("sfx", {
        x: 0.24, y: 0.44, w: 0.24, h: 0.09,
        text: "ゴゴゴ…", fontSize: 42, rotation: -8
      }),
      createBubble("sfx", {
        x: 0.72, y: 0.78, w: 0.28, h: 0.11,
        text: "一閃!!", fontSize: 58, rotation: -11
      }),
      createBubble("whisper", {
        x: 0.22, y: 0.88, w: 0.22, h: 0.09,
        text: "Don't blink.", fontSize: 15, invert: true, tailAngle: 15, tailLen: 18
      })
    ];

    return page;
  }

  /* ---------------- Image Loading & Manga Ink/Halftone Filters ---------------- */

  function getLoadedImage(url) {
    if (!url) return null;
    if (imageCache.has(url)) {
      const entry = imageCache.get(url);
      return entry.complete ? entry : null;
    }
    const img = new Image();
    img.onload = () => renderMangaPage();
    img.src = url;
    imageCache.set(url, img);
    return img.complete ? img : null;
  }

  function getFilteredImageCanvas(url, filter) {
    if (filter === "color") return getLoadedImage(url);
    const cacheKey = `${filter}_${url.slice(0, 64)}_${url.length}`;
    if (filteredCache.has(cacheKey)) return filteredCache.get(cacheKey);

    const img = getLoadedImage(url);
    if (!img) return null;

    const w = Math.min(720, img.naturalWidth || 720);
    const h = Math.round(w * ((img.naturalHeight || 405) / Math.max(1, img.naturalWidth || 720)));
    const c = createCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    if (filter === "sepia") {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189 + 14);
        d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168 + 6);
        d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (filter === "bw") {
      // High-contrast crisp Japanese manga ink + mid-tone paper gray
      for (let i = 0; i < d.length; i += 4) {
        const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        let out = 250;
        if (lum < 78) out = 18;
        else if (lum < 142) out = 128;
        else if (lum < 198) out = 212;
        d[i] = d[i + 1] = d[i + 2] = out;
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (filter === "halftone") {
      // Authentic ordered screentone dot halftone!
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
          const cellX = (x % 6) - 2.5;
          const cellY = (y % 6) - 2.5;
          const dist = Math.hypot(cellX, cellY) / 3.6;
          let out = 252;
          if (lum < 0.24) out = 16;
          else if (lum < 0.85 && dist < (1 - lum) * 0.92) out = 24;
          d[i] = d[i + 1] = d[i + 2] = out;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    if (filteredCache.size > 24) {
      const firstKey = filteredCache.keys().next().value;
      filteredCache.delete(firstKey);
    }
    filteredCache.set(cacheKey, c);
    return c;
  }

  /* ---------------- Polygon Geometry Helpers ---------------- */

  function toPagePx(pt) {
    const innerW = PAGE_W - MARGIN.left - MARGIN.right;
    const innerH = PAGE_H - MARGIN.top - MARGIN.bottom;
    return [MARGIN.left + pt[0] * innerW, MARGIN.top + pt[1] * innerH];
  }

  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function getPolyBounds(poly) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  function drawPanelOverlayFx(ctx, bounds, fxKind) {
    if (!fxKind || fxKind === "none") return;
    ctx.save();
    ctx.translate(bounds.x, bounds.y);
    if (fxKind === "radial") {
      drawSpeedLines(ctx, bounds.w, bounds.h, bounds.w / 2, bounds.h / 2, "radial", "rgba(18,16,24,0.68)");
    } else if (fxKind === "diagonal") {
      drawSpeedLines(ctx, bounds.w, bounds.h, bounds.w / 2, bounds.h / 2, "diagonal", "rgba(18,16,24,0.52)");
    } else if (fxKind === "horizontal") {
      drawSpeedLines(ctx, bounds.w, bounds.h, bounds.w / 2, bounds.h / 2, "horizontal", "rgba(18,16,24,0.52)");
    } else if (fxKind === "gradtone") {
      // Top-to-bottom screentone dot gradient
      ctx.fillStyle = "rgba(18,18,26,0.65)";
      for (let y = 4; y < bounds.h * 0.65; y += 8) {
        const ratio = Math.max(0, 1 - y / (bounds.h * 0.65));
        const r = ratio * 2.5;
        if (r < 0.45) continue;
        for (let x = ((y / 8) % 2) * 4; x < bounds.w; x += 8) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (fxKind === "dots") {
      ctx.fillStyle = "rgba(24,24,32,0.22)";
      for (let y = 4; y < bounds.h; y += 10) {
        for (let x = ((y / 10) % 2) * 5; x < bounds.w; x += 10) {
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /* ---------------- Speech Bubbles & Japanese Vertical Text ---------------- */

  function wrapHorizontalLines(ctx, text, maxW) {
    const out = [];
    String(text || "").split("\n").forEach(para => {
      const words = para.split(" ");
      let line = "";
      for (const wd of words) {
        const test = line ? `${line} ${wd}` : wd;
        if (ctx.measureText(test).width > maxW && line) {
          out.push(line);
          line = wd;
        } else {
          line = test;
        }
      }
      out.push(line);
    });
    return out;
  }

  function drawBubbleText(ctx, b, cx, cy) {
    const fg = b.invert ? "#ffffff" : "#15151d";
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (b.kind === "sfx") {
      ctx.font = `900 ${b.fontSize}px "Segoe UI", "Yu Gothic UI", "Hiragino Kaku Gothic ProN", sans-serif`;
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(5, b.fontSize * 0.22);
      ctx.strokeStyle = b.invert ? "#111118" : "#ffffff";
      ctx.strokeText(b.text, cx, cy);
      ctx.fillStyle = b.invert ? "#ff4862" : "#111118";
      ctx.fillText(b.text, cx, cy);
      ctx.restore();
      return;
    }

    ctx.font = `800 ${b.fontSize}px "Segoe UI", "Yu Gothic UI", "Hiragino Kaku Gothic ProN", sans-serif`;
    ctx.fillStyle = fg;

    if (b.vertical) {
      // Authentic Japanese vertical manga typesetting (縦書き)
      const cols = String(b.text || "").split("\n");
      const colGap = b.fontSize * 1.18;
      const startX = cx + ((cols.length - 1) * colGap) / 2;
      cols.forEach((col, ci) => {
        const chars = Array.from(col);
        const charGap = b.fontSize * 1.05;
        const startY = cy - ((chars.length - 1) * charGap) / 2;
        chars.forEach((ch, ri) => {
          ctx.fillText(ch, startX - ci * colGap, startY + ri * charGap);
        });
      });
    } else {
      const maxW = b.w * PAGE_W * 0.78;
      const lines = wrapHorizontalLines(ctx, b.text, maxW);
      const lineH = b.fontSize * 1.2;
      const startY = cy - ((lines.length - 1) * lineH) / 2;
      lines.forEach((ln, i) => {
        ctx.fillText(ln, cx, startY + i * lineH);
      });
    }
    ctx.restore();
  }

  function drawBubble(ctx, b, isSelected) {
    const cx = b.x * PAGE_W;
    const cy = b.y * PAGE_H;
    const rx = (b.w * PAGE_W) / 2;
    const ry = (b.h * PAGE_H) / 2;
    const bg = b.invert ? "#14141c" : "#ffffff";
    const stroke = b.invert ? "#ffffff" : "#14141c";

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((b.rotation * Math.PI) / 180);

    if (b.kind === "caption") {
      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
      ctx.strokeRect(-rx, -ry, rx * 2, ry * 2);
    } else if (b.kind === "speech" || b.kind === "whisper") {
      const ang = (b.tailAngle * Math.PI) / 180;
      const tx = Math.cos(ang) * (rx + b.tailLen);
      const ty = Math.sin(ang) * (ry + b.tailLen);

      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = b.kind === "whisper" ? 2.4 : 3.2;
      if (b.kind === "whisper") ctx.setLineDash([7, 5]);

      // Draw crisp speech oval + tail unified shape
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (b.tailLen > 2) {
        ctx.setLineDash([]);
        const baseA = Math.atan2(ty, tx);
        const bx1 = Math.cos(baseA - 0.24) * rx * 0.85;
        const by1 = Math.sin(baseA - 0.24) * ry * 0.85;
        const bx2 = Math.cos(baseA + 0.24) * rx * 0.85;
        const by2 = Math.sin(baseA + 0.24) * ry * 0.85;
        ctx.beginPath();
        ctx.moveTo(bx1, by1);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx2, by2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx1, by1);
        ctx.lineTo(tx, ty);
        ctx.lineTo(bx2, by2);
        ctx.stroke();
      }
    } else if (b.kind === "shout") {
      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.2;
      const spikes = 18;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const scale = i % 2 === 0 ? 1.18 : 0.82;
        const px = Math.cos(a) * rx * scale;
        const py = Math.sin(a) * ry * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (b.kind === "thought") {
      ctx.fillStyle = bg;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.8;
      const puffs = 12;
      ctx.beginPath();
      for (let i = 0; i < puffs; i++) {
        const a = (i / puffs) * Math.PI * 2;
        const px = Math.cos(a) * rx * 0.72;
        const py = Math.sin(a) * ry * 0.72;
        ctx.moveTo(px + Math.min(rx, ry) * 0.42, py);
        ctx.arc(px, py, Math.min(rx, ry) * 0.42, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.96, ry * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Trailing thought dots
      const ang = (b.tailAngle * Math.PI) / 180;
      [0.18, 0.42].forEach((t, idx) => {
        const dx = Math.cos(ang) * (rx + b.tailLen * t * 1.4);
        const dy = Math.sin(ang) * (ry + b.tailLen * t * 1.4);
        const r = idx === 0 ? 7 : 4.5;
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    drawBubbleText(ctx, b, 0, 0);

    if (isSelected) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#f0485e";
      ctx.lineWidth = 2;
      ctx.strokeRect(-rx - 6, -ry - 6, (rx + 6) * 2, (ry + 6) * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  /* ---------------- Core Page Renderer ---------------- */

  function drawMangaPageToContext(ctx, page, opts = {}) {
    const showGuides = !!opts.showGuides;
    const isExport = !!opts.isExport;
    const bgHex = mangaState.paperTone === "cream"
      ? "#faf4e6"
      : (mangaState.paperTone === "shonen" ? "#f2ece1" : "#ffffff");

    ctx.save();
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Non-print cyan manga bleed & inner safe guidelines
    if (showGuides && !isExport) {
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(22, 22, PAGE_W - 44, PAGE_H - 44);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.setLineDash([]);
      ctx.strokeRect(MARGIN.left, MARGIN.top, PAGE_W - MARGIN.left - MARGIN.right, PAGE_H - MARGIN.top - MARGIN.bottom);
      ctx.restore();
    }

    // Draw each panel clipped to its polygon
    page.panels.forEach((panel, idx) => {
      const poly = panel.pts.map(toPagePx);
      const bounds = getPolyBounds(poly);
      const isSelected = !isExport && idx === mangaState.selectedPanelIndex && !mangaState.selectedBubbleId;

      ctx.save();
      ctx.beginPath();
      poly.forEach(([x, y], pi) => {
        if (pi === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();

      ctx.fillStyle = panel.bgColor || "#ffffff";
      ctx.fill();
      ctx.clip();

      // Draw placed artwork scaled to cover polygon bounds
      const art = panel.imgDataUrl ? getFilteredImageCanvas(panel.imgDataUrl, panel.filter) : null;
      if (art) {
        const iw = art.naturalWidth || art.width;
        const ih = art.naturalHeight || art.height;
        const coverScale = Math.max(bounds.w / Math.max(1, iw), bounds.h / Math.max(1, ih)) * (panel.fitZoom || 1);
        const dw = iw * coverScale;
        const dh = ih * coverScale;
        const dx = bounds.cx - dw / 2 + (panel.offsetX || 0) * bounds.w;
        const dy = bounds.cy - dh / 2 + (panel.offsetY || 0) * bounds.h;
        ctx.drawImage(art, dx, dy, dw, dh);
      } else if (!isExport) {
        // Subtle placeholder hint for empty panels
        ctx.fillStyle = "#f1f3f8";
        ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
        ctx.fillStyle = "#8a94ad";
        ctx.font = "bold 15px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`PANEL ${idx + 1} · Click "Grab Cut Frame" or upload art`, bounds.cx, bounds.cy);
      }

      // Panel FX overlay (Focus lines, diagonal speed, halftone gradient)
      drawPanelOverlayFx(ctx, bounds, panel.overlayFx);

      // Reading-order badge (non-print editor guide)
      if (showGuides && !isExport) {
        ctx.fillStyle = "rgba(240, 72, 94, 0.85)";
        ctx.fillRect(bounds.x + 8, bounds.y + 8, 22, 20);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 12px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(idx + 1), bounds.x + 19, bounds.y + 18);
      }
      ctx.restore();

      // Panel border ink strokes
      if (panel.borderStyle !== "none") {
        ctx.save();
        ctx.beginPath();
        poly.forEach(([x, y], pi) => {
          if (pi === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = "#121218";
        ctx.lineWidth = page.borderWidth || 4;
        ctx.lineJoin = "miter";
        ctx.stroke();

        if (panel.borderStyle === "double") {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(1.5, (page.borderWidth || 4) * 0.45);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Active panel selection highlight
      if (isSelected) {
        ctx.save();
        ctx.beginPath();
        poly.forEach(([x, y], pi) => {
          if (pi === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = "#f0485e";
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.stroke();
        ctx.restore();
      }
    });

    // Draw Speech Bubbles & SFX on top (can break cleanly across panel gutters!)
    page.bubbles.forEach(b => {
      const isSel = !isExport && b.id === mangaState.selectedBubbleId;
      drawBubble(ctx, b, isSel);
    });

    // Subtle page folio footer number
    ctx.fillStyle = "rgba(40, 44, 58, 0.52)";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`— ${mangaState.activePageIndex + 1} —`, PAGE_W / 2, PAGE_H - 22);

    ctx.restore();
  }

  function renderMangaPage() {
    const canvas = getCanvasEl();
    if (!canvas) return;
    const page = getActivePage();
    if (!page) return;
    const ctx = canvas.getContext("2d");
    drawMangaPageToContext(ctx, page, { showGuides: mangaState.showGuides, isExport: false });
  }

  /* ---------------- UI Sync & Controls ---------------- */

  function renderPagePills() {
    const host = document.getElementById("mangaPageList");
    if (!host) return;
    host.innerHTML = mangaState.pages.map((p, i) => `
      <button class="mg-page-pill ${i === mangaState.activePageIndex ? "active" : ""}" data-pi="${i}">
        P${i + 1}
      </button>
    `).join("");
    host.querySelectorAll(".mg-page-pill").forEach(btn => {
      btn.onclick = () => {
        mangaState.activePageIndex = Number(btn.dataset.pi);
        mangaState.selectedPanelIndex = 0;
        mangaState.selectedBubbleId = null;
        renderAllMangaUI();
      };
    });
  }

  function renderLayoutGrid() {
    const host = document.getElementById("mangaLayoutGrid");
    if (!host) return;
    const activePage = getActivePage();
    host.innerHTML = LAYOUT_TEMPLATES.map(tpl => {
      const polys = tpl.panels.map(p =>
        `<polygon points="${p.pts.map(([x, y]) => `${(x * 46 + 4).toFixed(1)},${(y * 62 + 4).toFixed(1)}`).join(" ")}" fill="rgba(255,255,255,0.08)" stroke="currentColor" stroke-width="1.6"/>`
      ).join("");
      return `
        <button class="mg-layout-btn ${activePage.layoutId === tpl.id ? "active" : ""}" data-tpl="${tpl.id}" title="${tpl.name} (${tpl.jp})">
          <svg viewBox="0 0 54 70" width="38" height="49">${polys}</svg>
          <span>${tpl.name}</span>
        </button>
      `;
    }).join("");

    host.querySelectorAll(".mg-layout-btn").forEach(btn => {
      btn.onclick = () => {
        applyLayoutToPage(getActivePage(), btn.dataset.tpl, true);
        renderAllMangaUI();
      };
    });
  }

  function renderPanelInspector() {
    const page = getActivePage();
    const panel = page.panels[mangaState.selectedPanelIndex];
    const panelBox = document.getElementById("mgPanelInspector");
    const bubbleBox = document.getElementById("mgBubbleInspector");
    const bubble = page.bubbles.find(b => b.id === mangaState.selectedBubbleId);

    if (bubble) {
      panelBox.classList.add("hidden");
      bubbleBox.classList.remove("hidden");
      document.getElementById("mgBubbleText").value = bubble.text;
      document.getElementById("mgBubbleKind").value = bubble.kind;
      document.getElementById("mgBubbleFontSize").value = bubble.fontSize;
      document.getElementById("mgBubbleFontSizeVal").textContent = `${bubble.fontSize}px`;
      document.getElementById("mgBubbleWidth").value = Math.round(bubble.w * 100);
      document.getElementById("mgBubbleHeight").value = Math.round(bubble.h * 100);
      document.getElementById("mgBubbleTail").value = bubble.tailAngle;
      document.getElementById("mgBubbleRot").value = bubble.rotation;
      document.getElementById("mgBubbleVert").checked = bubble.vertical;
      document.getElementById("mgBubbleInvert").checked = bubble.invert;
      return;
    }

    bubbleBox.classList.add("hidden");
    panelBox.classList.remove("hidden");
    if (!panel) return;

    document.getElementById("mgSelectedPanelBadge").textContent = `PANEL ${mangaState.selectedPanelIndex + 1}`;
    document.getElementById("mgPanelFilter").value = panel.filter;
    document.getElementById("mgPanelFx").value = panel.overlayFx;
    document.getElementById("mgPanelBorder").value = panel.borderStyle;
    document.getElementById("mgPanelZoom").value = Math.round((panel.fitZoom || 1) * 100);
    document.getElementById("mgPanelZoomVal").textContent = `${Math.round((panel.fitZoom || 1) * 100)}%`;
    document.getElementById("mgBorderWidth").value = page.borderWidth || 4;
    document.getElementById("mgBorderWidthVal").textContent = `${page.borderWidth || 4}px`;
  }

  function renderAllMangaUI() {
    renderPagePills();
    renderLayoutGrid();
    renderPanelInspector();
    renderMangaPage();
    const guidesBtn = document.getElementById("mgBtnGuides");
    if (guidesBtn) guidesBtn.classList.toggle("active", mangaState.showGuides);
    const toneSel = document.getElementById("mgPaperTone");
    if (toneSel) toneSel.value = mangaState.paperTone;
  }

  /* ---------------- Pointer Hit-Testing & Direct Manipulation ---------------- */

  function clientToPageCoords(clientX, clientY) {
    const canvas = getCanvasEl();
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * PAGE_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * PAGE_H
    };
  }

  function hitTestBubble(px, py, page) {
    for (let i = page.bubbles.length - 1; i >= 0; i--) {
      const b = page.bubbles[i];
      const cx = b.x * PAGE_W;
      const cy = b.y * PAGE_H;
      const rx = (b.w * PAGE_W) / 2 + 8;
      const ry = (b.h * PAGE_H) / 2 + 8;
      if (Math.abs(px - cx) <= rx && Math.abs(py - cy) <= ry) return b;
    }
    return null;
  }

  function hitTestPanel(px, py, page) {
    for (let i = 0; i < page.panels.length; i++) {
      const poly = page.panels[i].pts.map(toPagePx);
      if (pointInPolygon(px, py, poly)) return i;
    }
    return -1;
  }

  function bindCanvasInteractions() {
    const canvas = getCanvasEl();
    if (!canvas) return;

    canvas.addEventListener("pointerdown", (e) => {
      const page = getActivePage();
      const pt = clientToPageCoords(e.clientX, e.clientY);

      const hitB = hitTestBubble(pt.x, pt.y, page);
      if (hitB) {
        mangaState.selectedBubbleId = hitB.id;
        dragState = {
          kind: "bubble",
          bubble: hitB,
          startX: pt.x,
          startY: pt.y,
          origX: hitB.x,
          origY: hitB.y
        };
        canvas.setPointerCapture(e.pointerId);
        renderAllMangaUI();
        return;
      }

      const hitP = hitTestPanel(pt.x, pt.y, page);
      if (hitP !== -1) {
        mangaState.selectedBubbleId = null;
        mangaState.selectedPanelIndex = hitP;
        const panel = page.panels[hitP];
        const poly = panel.pts.map(toPagePx);
        const bounds = getPolyBounds(poly);
        dragState = {
          kind: "panel",
          panel,
          bounds,
          startX: pt.x,
          startY: pt.y,
          origOffX: panel.offsetX || 0,
          origOffY: panel.offsetY || 0
        };
        canvas.setPointerCapture(e.pointerId);
        renderAllMangaUI();
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragState) return;
      const pt = clientToPageCoords(e.clientX, e.clientY);
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      if (dragState.kind === "bubble") {
        dragState.bubble.x = Math.max(0.05, Math.min(0.95, dragState.origX + dx / PAGE_W));
        dragState.bubble.y = Math.max(0.04, Math.min(0.96, dragState.origY + dy / PAGE_H));
      } else if (dragState.kind === "panel" && dragState.panel.imgDataUrl) {
        dragState.panel.offsetX = Math.max(-0.8, Math.min(0.8, dragState.origOffX + dx / Math.max(40, dragState.bounds.w)));
        dragState.panel.offsetY = Math.max(-0.8, Math.min(0.8, dragState.origOffY + dy / Math.max(40, dragState.bounds.h)));
      }
      renderMangaPage();
    });

    window.addEventListener("pointerup", () => { dragState = null; });
  }

  /* ---------------- Export High-Res 2× Manga Page PNG ---------------- */

  function exportMangaPagePng() {
    const page = getActivePage();
    const scale = 2; // Crisp 1600×2262 print-grade PNG
    const out = createCanvas(PAGE_W * scale, PAGE_H * scale);
    const ctx = out.getContext("2d");
    ctx.scale(scale, scale);
    drawMangaPageToContext(ctx, page, { showGuides: false, isExport: true });

    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = `sakuga-manga-page-${mangaState.activePageIndex + 1}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /* ---------------- Bind Panel & Toolbar Controls ---------------- */

  function bindControls() {
    const $ = (id) => document.getElementById(id);

    $("mgBtnAddPage").onclick = () => {
      const p = {
        id: makeId("PG"),
        title: `Page ${mangaState.pages.length + 1}`,
        layoutId: "cinema3",
        borderWidth: 4,
        panels: [],
        bubbles: []
      };
      applyLayoutToPage(p, "cinema3", false);
      mangaState.pages.push(p);
      mangaState.activePageIndex = mangaState.pages.length - 1;
      mangaState.selectedPanelIndex = 0;
      mangaState.selectedBubbleId = null;
      renderAllMangaUI();
    };

    $("mgBtnDupPage").onclick = () => {
      const src = getActivePage();
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = makeId("PG");
      mangaState.pages.push(copy);
      mangaState.activePageIndex = mangaState.pages.length - 1;
      renderAllMangaUI();
    };

    $("mgBtnDelPage").onclick = () => {
      if (mangaState.pages.length <= 1) return;
      mangaState.pages.splice(mangaState.activePageIndex, 1);
      mangaState.activePageIndex = Math.max(0, mangaState.activePageIndex - 1);
      mangaState.selectedPanelIndex = 0;
      mangaState.selectedBubbleId = null;
      renderAllMangaUI();
    };

    $("mgBtnGuides").onclick = () => {
      mangaState.showGuides = !mangaState.showGuides;
      renderAllMangaUI();
    };

    $("mgPaperTone").onchange = (e) => {
      mangaState.paperTone = e.target.value;
      renderMangaPage();
    };

    $("mgBtnExportPng").onclick = exportMangaPagePng;

    // Bubble / SFX add buttons
    document.querySelectorAll("[data-add-bubble]").forEach(btn => {
      btn.onclick = () => {
        const page = getActivePage();
        const b = createBubble(btn.dataset.addBubble, { x: 0.5, y: 0.48 });
        page.bubbles.push(b);
        mangaState.selectedBubbleId = b.id;
        renderAllMangaUI();
      };
    });

    // Quick JP SFX chips
    const sfxHost = $("mgSfxPresetGrid");
    if (sfxHost) {
      sfxHost.innerHTML = SFX_PRESETS.map(s => `<button class="mini-btn" data-sfx="${s}">${s}</button>`).join("");
      sfxHost.querySelectorAll("[data-sfx]").forEach(btn => {
        btn.onclick = () => {
          const page = getActivePage();
          const b = createBubble("sfx", { x: 0.52, y: 0.46, text: btn.dataset.sfx, rotation: -8, fontSize: 44 });
          page.bubbles.push(b);
          mangaState.selectedBubbleId = b.id;
          renderAllMangaUI();
        };
      });
    }

    // Panel inspector actions
    $("mgGrabDeskFrame").onclick = () => {
      const panel = getActivePage().panels[mangaState.selectedPanelIndex];
      if (!panel) return;
      panel.imgDataUrl = renderThumbnailDataUrl(state.currentFrame, 960, 540);
      panel.cutKey = "desk";
      panel.offsetX = 0;
      panel.offsetY = 0;
      panel.fitZoom = 1.05;
      animFrameCache.clear();
      renderAllMangaUI();
    };

    $("mgUploadPanelImg").onclick = () => $("mgPanelFileInput").click();
    $("mgPanelFileInput").onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const panel = getActivePage().panels[mangaState.selectedPanelIndex];
        if (panel) {
          panel.imgDataUrl = String(reader.result);
          panel.cutKey = null;
          panel.offsetX = 0;
          panel.offsetY = 0;
          panel.fitZoom = 1.0;
          renderAllMangaUI();
        }
      };
      reader.readAsDataURL(file);
    };

    $("mgClearPanelImg").onclick = () => {
      const panel = getActivePage().panels[mangaState.selectedPanelIndex];
      if (panel) {
        panel.imgDataUrl = null;
        panel.cutKey = null;
        renderMangaPage();
      }
    };

    $("mgPanelFilter").onchange = (e) => {
      const p = getActivePage().panels[mangaState.selectedPanelIndex];
      if (p) { p.filter = e.target.value; renderMangaPage(); }
    };
    $("mgPanelFx").onchange = (e) => {
      const p = getActivePage().panels[mangaState.selectedPanelIndex];
      if (p) { p.overlayFx = e.target.value; renderMangaPage(); }
    };
    $("mgPanelBorder").onchange = (e) => {
      const p = getActivePage().panels[mangaState.selectedPanelIndex];
      if (p) { p.borderStyle = e.target.value; renderMangaPage(); }
    };
    $("mgPanelZoom").oninput = (e) => {
      const p = getActivePage().panels[mangaState.selectedPanelIndex];
      if (p) {
        p.fitZoom = Number(e.target.value) / 100;
        $("mgPanelZoomVal").textContent = `${e.target.value}%`;
        renderMangaPage();
      }
    };
    $("mgResetPan").onclick = () => {
      const p = getActivePage().panels[mangaState.selectedPanelIndex];
      if (p) { p.offsetX = 0; p.offsetY = 0; renderMangaPage(); }
    };
    $("mgBorderWidth").oninput = (e) => {
      const page = getActivePage();
      page.borderWidth = Number(e.target.value);
      $("mgBorderWidthVal").textContent = `${e.target.value}px`;
      renderMangaPage();
    };

    // Bubble inspector actions
    const updateBubble = (fn) => {
      const page = getActivePage();
      const b = page.bubbles.find(x => x.id === mangaState.selectedBubbleId);
      if (!b) return;
      fn(b);
      renderMangaPage();
    };
    $("mgBubbleText").oninput = (e) => updateBubble(b => { b.text = e.target.value; });
    $("mgBubbleKind").onchange = (e) => updateBubble(b => { b.kind = e.target.value; });
    $("mgBubbleFontSize").oninput = (e) => updateBubble(b => {
      b.fontSize = Number(e.target.value);
      $("mgBubbleFontSizeVal").textContent = `${b.fontSize}px`;
    });
    $("mgBubbleWidth").oninput = (e) => updateBubble(b => { b.w = Number(e.target.value) / 100; });
    $("mgBubbleHeight").oninput = (e) => updateBubble(b => { b.h = Number(e.target.value) / 100; });
    $("mgBubbleTail").oninput = (e) => updateBubble(b => { b.tailAngle = Number(e.target.value); });
    $("mgBubbleRot").oninput = (e) => updateBubble(b => { b.rotation = Number(e.target.value); });
    $("mgBubbleVert").onchange = (e) => updateBubble(b => {
      const nextVert = e.target.checked;
      if (nextVert !== b.vertical) {
        const oldW = b.w;
        const oldH = b.h;
        if (nextVert) {
          b.w = Math.max(0.11, Math.min(0.24, oldH * 0.95));
          b.h = Math.max(0.22, Math.min(0.36, oldW * 1.18));
        } else {
          b.w = Math.max(0.18, Math.min(0.42, oldH * 0.95));
          b.h = Math.max(0.09, Math.min(0.22, oldW * 0.95));
        }
        $("mgBubbleWidth").value = Math.round(b.w * 100);
        $("mgBubbleHeight").value = Math.round(b.h * 100);
      }
      b.vertical = nextVert;
    });
    $("mgBubbleInvert").onchange = (e) => updateBubble(b => { b.invert = e.target.checked; });
    $("mgBubbleDone").onclick = () => {
      mangaState.selectedBubbleId = null;
      renderAllMangaUI();
    };
    $("mgBubbleDelete").onclick = () => {
      const page = getActivePage();
      page.bubbles = page.bubbles.filter(b => b.id !== mangaState.selectedBubbleId);
      mangaState.selectedBubbleId = null;
      renderAllMangaUI();
    };

    // Motion-Comic Animator controls
    $("mgBtnAnimate").onclick = () => openAnimator("tour", false);
    $("mgBtnExportVideo").onclick = () => openAnimator("page", true);
    $("mgAnimClose").onclick = closeAnimator;
    $("mgAnimOverlay").addEventListener("click", (e) => {
      if (e.target === $("mgAnimOverlay")) closeAnimator();
    });
    $("mgAnimPlayPause").onclick = () => {
      if (anim.recording) return;
      if (anim.playing) {
        anim.playing = false;
        $("mgAnimPlayPause").textContent = "▶";
      } else {
        if (anim.time >= anim.totalDuration) {
          anim.time = 0;
          anim.triggeredPanels.clear();
          anim.triggeredBubbles.clear();
        }
        anim.playing = true;
        anim.lastNow = performance.now();
        $("mgAnimPlayPause").textContent = "⏸";
        anim.rafId = requestAnimationFrame(animTick);
      }
    };
    $("mgAnimReplay").onclick = () => {
      if (anim.recording) return;
      anim.time = 0;
      anim.triggeredPanels.clear();
      anim.triggeredBubbles.clear();
      anim.playing = true;
      anim.lastNow = performance.now();
      $("mgAnimPlayPause").textContent = "⏸";
      cancelAnimationFrame(anim.rafId);
      anim.rafId = requestAnimationFrame(animTick);
    };
    $("mgAnimScrub").oninput = (e) => {
      if (anim.recording) return;
      anim.time = (Number(e.target.value) / 1000) * anim.totalDuration;
      renderAnimFrame(anim.time, false);
    };
    const setAnimMode = (mode) => {
      if (anim.recording) return;
      anim.mode = mode;
      $("mgModeTour").classList.toggle("active", mode === "tour");
      $("mgModePage").classList.toggle("active", mode === "page");
      $("mgModeAll").classList.toggle("active", mode === "all");
      recomputeAnimSchedule();
      anim.time = 0;
      anim.triggeredPanels.clear();
      anim.triggeredBubbles.clear();
      renderAnimFrame(0, false);
    };
    $("mgModeTour").onclick = () => setAnimMode("tour");
    $("mgModePage").onclick = () => setAnimMode("page");
    $("mgModeAll").onclick = () => setAnimMode("all");
    $("mgAnimSpeed").onchange = (e) => {
      anim.speed = Number(e.target.value) || 1;
      recomputeAnimSchedule();
      renderAnimFrame(Math.min(anim.time, anim.totalDuration), false);
    };
    $("mgAnimSeToggle").onclick = () => {
      anim.soundOn = !anim.soundOn;
      $("mgAnimSeToggle").classList.toggle("active", anim.soundOn);
      $("mgAnimSeToggle").textContent = anim.soundOn ? "♪ SE ON" : "♪ SE OFF";
    };
    $("mgAnimExportWebm").onclick = () => openVideoExportConfirm();
    $("mgRecCancel").onclick = () => cancelRecording();

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("mgAnimOverlay").classList.contains("hidden")) {
        closeAnimator();
      }
    });
  }

  /* =========================================================
     Animated Manga Page PV / Motion-Comic Engine (動漫画)
     Plays linked anime cuts inside clipped manga panels with
     sequential panel reveals, vibrating speedlines, kinetic SFX
     slams, Web Audio SE cues, Camera Tour PV & WebM export!
     ========================================================= */

  const animFrameCache = new Map();
  const anim = {
    open: false,
    playing: false,
    mode: "tour", // "tour" | "page" | "all"
    speed: 1,
    soundOn: true,
    time: 0,
    totalDuration: 8.8,
    panelSlotSec: 1.85,
    pageSegments: [],
    lastNow: 0,
    rafId: null,
    bubbleOwner: new Map(),
    triggeredPanels: new Set(),
    triggeredBubbles: new Set(),
    recording: false,
    activeRecorder: null,
    recCancelled: false
  };

  function easeOutCubic(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); }
  function easeInOutCubic(t) {
    t = Math.max(0, Math.min(1, t));
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function easeOutBack(t) {
    t = Math.max(0, Math.min(1, t));
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function applyFilterToCanvas(srcCanvas, filter) {
    if (filter === "color") return srcCanvas;
    const w = srcCanvas.width, h = srcCanvas.height;
    const c = createCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(srcCanvas, 0, 0);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    if (filter === "sepia") {
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        d[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189 + 14);
        d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168 + 6);
        d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
      }
    } else if (filter === "bw") {
      for (let i = 0; i < d.length; i += 4) {
        const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        const out = lum < 78 ? 18 : (lum < 142 ? 128 : (lum < 198 ? 212 : 250));
        d[i] = d[i + 1] = d[i + 2] = out;
      }
    } else if (filter === "halftone") {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
          const dist = Math.hypot((x % 6) - 2.5, (y % 6) - 2.5) / 3.6;
          const out = lum < 0.24 ? 16 : (lum < 0.85 && dist < (1 - lum) * 0.92 ? 24 : 252);
          d[i] = d[i + 1] = d[i + 2] = out;
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
  }

  function getCutAnimFrames(cutKey, filter) {
    const cacheKey = `${cutKey}_${filter}`;
    if (animFrameCache.has(cacheKey)) return animFrameCache.get(cacheKey);

    const frames = [];
    const tw = 480, th = 270;

    if (cutKey === "desk") {
      const n = Math.min(12, state.project.frameCount);
      const step = Math.max(1, Math.floor(state.project.frameCount / n));
      for (let f = 0; f < state.project.frameCount; f += step) {
        const full = createCanvas(state.project.width, state.project.height);
        window.SakugaRenderer.compositeFrame(full.getContext("2d"), f, {
          transparent: false,
          showOnion: false,
          applyFx: state.fx.enabled,
          applyCamera: false
        });
        const scaled = createCanvas(tw, th);
        scaled.getContext("2d").drawImage(full, 0, 0, tw, th);
        frames.push({ canvas: applyFilterToCanvas(scaled, filter) });
      }
      animFrameCache.set(cacheKey, frames);
      return frames;
    }

    const baseKey = cutKey === "blade-intro" ? "blade" : cutKey;
    const snap = {
      project: { ...state.project },
      fx: { ...state.fx },
      activeLayerId: state.activeLayerId,
      currentFrame: state.currentFrame
    };
    const tempCut = Samples.build(baseKey);
    state.project = { ...state.project, ...tempCut };
    state.fx = { ...state.fx, ...tempCut.fx };

    const startF = cutKey === "blade-intro" ? 0 : (cutKey === "blade" ? 3 : 0);
    const endF = cutKey === "blade-intro" ? Math.min(4, tempCut.frameCount - 1) : tempCut.frameCount - 1;
    const step = cutKey === "rooftop" ? 2 : 1;

    for (let f = startF; f <= endF; f += step) {
      const full = createCanvas(tempCut.width, tempCut.height);
      window.SakugaRenderer.compositeFrame(full.getContext("2d"), f, {
        transparent: false,
        showOnion: false,
        applyFx: tempCut.fx.enabled,
        applyCamera: false
      });
      const scaled = createCanvas(tw, th);
      scaled.getContext("2d").drawImage(full, 0, 0, tw, th);
      frames.push({ canvas: applyFilterToCanvas(scaled, filter) });
    }

    state.project = snap.project;
    state.fx = snap.fx;
    state.activeLayerId = snap.activeLayerId;
    state.currentFrame = snap.currentFrame;

    animFrameCache.set(cacheKey, frames);
    return frames;
  }

  function computeBubbleOwnerMap(page) {
    const map = new Map();
    const boundsList = page.panels.map(p => getPolyBounds(p.pts.map(toPagePx)));
    page.bubbles.forEach(b => {
      const bx = b.x * PAGE_W, by = b.y * PAGE_H;
      let bestIdx = 0, bestDist = Infinity;
      boundsList.forEach((bd, idx) => {
        const d = Math.hypot(bx - bd.cx, by - bd.cy);
        if (d < bestDist) { bestDist = d; bestIdx = idx; }
      });
      map.set(b.id, bestIdx);
    });
    return map;
  }

  function recomputeAnimSchedule() {
    const slot = 1.85 / Math.max(0.4, anim.speed || 1);
    anim.panelSlotSec = slot;
    const finaleHold = 2.2 / Math.max(0.4, anim.speed || 1);

    const pageList = anim.mode === "all"
      ? mangaState.pages.map((_, i) => i)
      : [mangaState.activePageIndex];

    let cursor = 0;
    anim.pageSegments = pageList.map(pageIdx => {
      const page = mangaState.pages[pageIdx];
      const dur = Math.max(1.5, page.panels.length * slot + finaleHold);
      const seg = { pageIdx, start: cursor, duration: dur, ownerMap: computeBubbleOwnerMap(page) };
      cursor += dur;
      return seg;
    });
    anim.totalDuration = Math.max(1.5, cursor);
  }

  function prepareAnimFramesForPage(page) {
    const pagesToPrep = anim.mode === "all" ? mangaState.pages : [page];
    pagesToPrep.forEach(pg => {
      pg.panels.forEach(p => {
        if (p.cutKey) getCutAnimFrames(p.cutKey, p.filter);
      });
    });
    anim.bubbleOwner = computeBubbleOwnerMap(page);
    recomputeAnimSchedule();
  }

  function renderAnimFrame(globalT, playAudio = true) {
    const canvas = document.getElementById("mgAnimCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!anim.pageSegments.length) recomputeAnimSchedule();

    globalT = Math.max(0, Math.min(anim.totalDuration, globalT));
    const seg = anim.pageSegments.find(s => globalT >= s.start && globalT <= s.start + s.duration)
      || anim.pageSegments[anim.pageSegments.length - 1];
    const page = mangaState.pages[seg.pageIdx] || getActivePage();
    if (!page) return;
    const t = Math.max(0, globalT - seg.start);
    const localOwner = seg.ownerMap;

    const bgHex = mangaState.paperTone === "cream"
      ? "#faf4e6"
      : (mangaState.paperTone === "shonen" ? "#f2ece1" : "#ffffff");
    const nPanels = page.panels.length;
    const slot = anim.panelSlotSec;
    const revealEnd = nPanels * slot;
    const activePanelIdx = t < revealEnd ? Math.max(0, Math.min(nPanels - 1, Math.floor(t / slot))) : -1;

    if (playAudio && anim.soundOn && (anim.playing || anim.recording)) {
      if (activePanelIdx >= 0) {
        const pKey = `${seg.pageIdx}_${activePanelIdx}`;
        if (!anim.triggeredPanels.has(pKey)) {
          anim.triggeredPanels.add(pKey);
          const p = page.panels[activePanelIdx];
          if (p.cutKey === "mecha") state.audio.playCue("powerup");
          else if (p.cutKey === "blade") state.audio.playCue("slash");
          else state.audio.playCue("whoosh");
        }
      }
      page.bubbles.forEach(b => {
        const owner = localOwner.get(b.id) || 0;
        const bStart = owner * slot + (b.kind === "sfx" ? 0.35 : 0.48) / Math.max(0.4, anim.speed);
        const bKey = `${seg.pageIdx}_${b.id}`;
        if (t >= bStart && !anim.triggeredBubbles.has(bKey)) {
          anim.triggeredBubbles.add(bKey);
          if (b.kind === "sfx") state.audio.playCue("impact");
          else if (b.kind === "shout") state.audio.playCue("click");
        }
      });
    }

    const labelEl = document.getElementById("mgAnimLabel");
    if (labelEl) {
      const prefix = anim.mode === "all" ? `P${seg.pageIdx + 1} · ` : "";
      labelEl.textContent = activePanelIdx >= 0 ? `${prefix}PANEL ${activePanelIdx + 1} / ${nPanels}` : `${prefix}FULL PAGE FINALE`;
    }
    const scrub = document.getElementById("mgAnimScrub");
    if (scrub) scrub.value = String(Math.round((globalT / Math.max(0.1, anim.totalDuration)) * 1000));
    const timeEl = document.getElementById("mgAnimTime");
    if (timeEl) timeEl.textContent = `${globalT.toFixed(1)}s / ${anim.totalDuration.toFixed(1)}s`;

    ctx.save();
    ctx.fillStyle = "#0b0c12";
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    let camScale = 1, camX = PAGE_W / 2, camY = PAGE_H / 2;
    if (anim.mode === "tour" && nPanels > 0) {
      const boundsList = page.panels.map(p => getPolyBounds(p.pts.map(toPagePx)));
      const targetCam = (idx) => {
        const bd = boundsList[idx];
        const s = Math.min(2.1, Math.min(PAGE_W / Math.max(180, bd.w * 1.12), PAGE_H / Math.max(180, bd.h * 1.35)));
        return { scale: Math.max(1.12, s), x: bd.cx, y: bd.cy };
      };

      if (t < revealEnd) {
        const cur = targetCam(activePanelIdx);
        const localT = (t - activePanelIdx * slot) / slot;
        const prev = activePanelIdx === 0
          ? { scale: 1.0, x: PAGE_W / 2, y: PAGE_H / 2 }
          : targetCam(activePanelIdx - 1);
        const blend = easeInOutCubic(Math.min(1, localT / 0.34));
        const push = Math.sin(localT * Math.PI) * 0.05;
        camScale = prev.scale + (cur.scale - prev.scale) * blend + push;
        camX = prev.x + (cur.x - prev.x) * blend;
        camY = prev.y + (cur.y - prev.y) * blend;

        if (page.panels[activePanelIdx].cutKey === "blade" && localT > 0.16 && localT < 0.55) {
          const decay = 1 - (localT - 0.16) / 0.39;
          camX += Math.sin(t * 72) * 14 * decay;
          camY += Math.cos(t * 88) * 10 * decay;
        }
      } else {
        const last = targetCam(nPanels - 1);
        const outP = easeOutCubic(Math.min(1, (t - revealEnd) / (0.85 / Math.max(0.4, anim.speed))));
        camScale = last.scale + (1 - last.scale) * outP;
        camX = last.x + (PAGE_W / 2 - last.x) * outP;
        camY = last.y + (PAGE_H / 2 - last.y) * outP;
      }
    }

    ctx.translate(PAGE_W / 2, PAGE_H / 2);
    ctx.scale(camScale, camScale);
    ctx.translate(-camX, -camY);

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    page.panels.forEach((panel, idx) => {
      const pStart = idx * slot;
      const pAge = t - pStart;
      if (pAge < 0 && anim.mode !== "tour") return;
      const appear = anim.mode === "tour" && pAge < 0 ? 0.12 : easeOutCubic(Math.min(1, Math.max(0, pAge / 0.32)));

      const poly = panel.pts.map(toPagePx);
      const bounds = getPolyBounds(poly);

      ctx.save();
      ctx.globalAlpha = appear;
      ctx.beginPath();
      poly.forEach(([x, y], pi) => {
        if (pi === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = panel.bgColor || "#ffffff";
      ctx.fill();
      ctx.clip();

      let drawSrc = null;
      if (panel.cutKey) {
        const frames = getCutAnimFrames(panel.cutKey, panel.filter);
        if (frames && frames.length > 0) {
          const fps = (panel.cutKey === "rooftop" ? 6 : 9) * Math.max(0.4, anim.speed);
          const fi = Math.floor(Math.max(0, globalT) * fps) % frames.length;
          drawSrc = frames[fi].canvas || frames[fi].img;
        }
      }
      if (!drawSrc && panel.imgDataUrl) {
        drawSrc = getFilteredImageCanvas(panel.imgDataUrl, panel.filter);
      }

      if (drawSrc) {
        const iw = drawSrc.naturalWidth || drawSrc.width || 1;
        const ih = drawSrc.naturalHeight || drawSrc.height || 1;
        const drift = 1 + Math.sin(globalT * 0.75 + idx) * 0.035 + Math.max(0, Math.min(0.08, pAge * 0.025));
        const coverScale = Math.max(bounds.w / iw, bounds.h / ih) * (panel.fitZoom || 1) * drift;
        const dw = iw * coverScale;
        const dh = ih * coverScale;
        const dx = bounds.cx - dw / 2 + (panel.offsetX || 0) * bounds.w;
        const dy = bounds.cy - dh / 2 + (panel.offsetY || 0) * bounds.h;
        ctx.drawImage(drawSrc, dx, dy, dw, dh);
      }

      if (panel.overlayFx && panel.overlayFx !== "none") {
        ctx.save();
        if (["radial", "diagonal", "horizontal"].includes(panel.overlayFx)) {
          const jStep = Math.floor(globalT * 10);
          ctx.translate(
            Math.sin(jStep * 41.3 + idx) * 5,
            Math.cos(jStep * 29.7 + idx) * 4
          );
        }
        drawPanelOverlayFx(ctx, bounds, panel.overlayFx);
        ctx.restore();
      }
      ctx.restore();

      if (panel.borderStyle !== "none") {
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.beginPath();
        poly.forEach(([x, y], pi) => {
          if (pi === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = "#121218";
        ctx.lineWidth = page.borderWidth || 4;
        ctx.stroke();
        if (panel.borderStyle === "double") {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(1.5, (page.borderWidth || 4) * 0.45);
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    page.bubbles.forEach(b => {
      const owner = localOwner.get(b.id) || 0;
      const bStart = owner * slot + (b.kind === "sfx" ? 0.34 : 0.46) / Math.max(0.4, anim.speed);
      const bAge = t - bStart;
      if (bAge < 0) return;

      const pop = b.kind === "sfx"
        ? easeOutBack(Math.min(1, bAge / 0.24))
        : easeOutBack(Math.min(1, bAge / 0.30));
      const scale = b.kind === "sfx" ? (1.5 - 0.5 * Math.min(1, pop)) : pop;
      const shakeAmt = b.kind === "sfx" ? (bAge < 0.7 ? 5 * (1 - bAge / 0.7) : 1.5) : 0;
      const sx = shakeAmt ? Math.sin(globalT * 68 + b.x * 20) * shakeAmt : 0;
      const sy = shakeAmt ? Math.cos(globalT * 74 + b.y * 20) * shakeAmt : 0;

      ctx.save();
      const bx = b.x * PAGE_W, by = b.y * PAGE_H;
      ctx.translate(bx + sx, by + sy);
      ctx.scale(scale, scale);
      ctx.translate(-bx, -by);
      drawBubble(ctx, b, false);
      ctx.restore();
    });

    ctx.fillStyle = "rgba(40,44,58,0.5)";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`— ${seg.pageIdx + 1} —`, PAGE_W / 2, PAGE_H - 22);

    ctx.restore();

    if (anim.mode === "all" && anim.pageSegments.length > 1) {
      const fadeIn = t < 0.25 ? (1 - t / 0.25) : 0;
      const fadeOut = (seg.duration - t) < 0.28 ? (1 - (seg.duration - t) / 0.28) : 0;
      const alpha = Math.max(fadeIn, fadeOut);
      if (alpha > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, alpha * 0.92)})`;
        ctx.fillRect(0, 0, PAGE_W, PAGE_H);
        ctx.restore();
      }
    }
  }

  function animTick(now) {
    if (!anim.open || !anim.playing) return;
    const dt = Math.max(0, Math.min(0.08, (now - anim.lastNow) / 1000));
    anim.lastNow = now;
    anim.time += dt;
    if (anim.time >= anim.totalDuration) {
      if (anim.recording) {
        anim.time = anim.totalDuration;
        renderAnimFrame(anim.time, false);
        return;
      }
      anim.time = 0;
      anim.triggeredPanels.clear();
      anim.triggeredBubbles.clear();
    }
    renderAnimFrame(anim.time, true);
    anim.rafId = requestAnimationFrame(animTick);
  }

  function openAnimator(initialMode = "tour", autoExportPrompt = false) {
    const overlay = document.getElementById("mgAnimOverlay");
    overlay.classList.remove("hidden");
    const status = document.getElementById("mgAnimStatus");
    status.textContent = "Caching live frames…";
    anim.open = true;
    anim.mode = initialMode || anim.mode || "tour";
    document.getElementById("mgModeTour").classList.toggle("active", anim.mode === "tour");
    document.getElementById("mgModePage").classList.toggle("active", anim.mode === "page");
    document.getElementById("mgModeAll").classList.toggle("active", anim.mode === "all");

    setTimeout(() => {
      if (!anim.open) return;
      prepareAnimFramesForPage(getActivePage());
      status.textContent = "LIVE · 60 FPS";
      anim.time = 0;
      anim.triggeredPanels.clear();
      anim.triggeredBubbles.clear();
      anim.playing = !autoExportPrompt;
      anim.lastNow = performance.now();
      document.getElementById("mgAnimPlayPause").textContent = anim.playing ? "⏸" : "▶";
      cancelAnimationFrame(anim.rafId);
      renderAnimFrame(0, false);
      if (anim.playing) {
        anim.rafId = requestAnimationFrame(animTick);
      } else if (autoExportPrompt) {
        openVideoExportConfirm();
      }
    }, 30);
  }

  function closeAnimator() {
    if (anim.recording) cancelRecording();
    anim.open = false;
    anim.playing = false;
    cancelAnimationFrame(anim.rafId);
    document.getElementById("mgAnimOverlay").classList.add("hidden");
    document.getElementById("mgRecOverlay").classList.add("hidden");
  }

  function cancelRecording() {
    anim.recCancelled = true;
    anim.recording = false;
    state.audio.setRecordDestination(null);
    if (anim.activeRecorder && anim.activeRecorder.state !== "inactive") {
      try { anim.activeRecorder.stop(); } catch (_) {}
    }
    anim.activeRecorder = null;
    document.getElementById("mgRecOverlay").classList.add("hidden");
    document.getElementById("mgAnimExportWebm").disabled = false;
    document.getElementById("mgAnimStatus").textContent = "Export canceled";
  }

  function openVideoExportConfirm() {
    if (anim.recording) return;
    anim.playing = false;
    cancelAnimationFrame(anim.rafId);
    document.getElementById("mgAnimPlayPause").textContent = "▶";

    const modalOverlay = document.getElementById("modalOverlay");
    const modalTitle = document.getElementById("modalTitle");
    const modalBody = document.getElementById("modalBody");
    const pageCount = mangaState.pages.length;

    modalTitle.textContent = "Export Manga Page as Single Video (.webm)";
    modalBody.innerHTML = `
      <p style="margin:0;color:var(--text-muted);font-size:11.5px">Renders your entire animated manga page (live panels, vibrating speedlines, popping bubbles &amp; SFX) into one downloadable <strong>.webm</strong> video file.</p>
      <div class="form-grid">
        <label class="form-field"><span>Video Mode</span>
          <select id="mgExpMode">
            <option value="page" ${anim.mode === "page" ? "selected" : ""}>Whole Page Live (Full Frame)</option>
            <option value="tour" ${anim.mode === "tour" ? "selected" : ""}>Camera Tour PV (Zoom &amp; Pan)</option>
            <option value="all" ${anim.mode === "all" ? "selected" : ""}>All Pages Reel (${pageCount} Page${pageCount > 1 ? "s" : ""} → 1 Video)</option>
          </select>
        </label>
        <label class="form-field"><span>Playback Speed</span>
          <select id="mgExpSpeed">
            <option value="0.75" ${anim.speed === 0.75 ? "selected" : ""}>Dramatic (0.75×)</option>
            <option value="1" ${anim.speed === 1 ? "selected" : ""}>Normal (1×)</option>
            <option value="1.4" ${anim.speed === 1.4 ? "selected" : ""}>Snappy (1.4×)</option>
          </select>
        </label>
      </div>
      <label class="check-row"><input type="checkbox" id="mgExpAudio" ${anim.soundOn ? "checked" : ""}><span>Bake synthesized SE sound effects into video audio track</span></label>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
        <button class="top-btn" id="mgExpCancel">Cancel</button>
        <button class="top-btn btn-video" id="mgExpStart">🎬 Render Single Video</button>
      </div>
    `;
    modalOverlay.classList.remove("hidden");

    document.getElementById("mgExpCancel").onclick = () => modalOverlay.classList.add("hidden");
    document.getElementById("mgExpStart").onclick = () => {
      const mode = document.getElementById("mgExpMode").value;
      const speed = Number(document.getElementById("mgExpSpeed").value) || 1;
      const withAudio = document.getElementById("mgExpAudio").checked;
      modalOverlay.classList.add("hidden");
      anim.mode = mode;
      anim.speed = speed;
      anim.soundOn = withAudio;
      document.getElementById("mgModeTour").classList.toggle("active", mode === "tour");
      document.getElementById("mgModePage").classList.toggle("active", mode === "page");
      document.getElementById("mgModeAll").classList.toggle("active", mode === "all");
      document.getElementById("mgAnimSpeed").value = String(speed);
      document.getElementById("mgAnimSeToggle").classList.toggle("active", withAudio);
      document.getElementById("mgAnimSeToggle").textContent = withAudio ? "♪ SE ON" : "♪ SE OFF";
      exportAnimatedMangaWebM(withAudio);
    };
  }

  function exportAnimatedMangaWebM(includeAudio = true) {
    const canvas = document.getElementById("mgAnimCanvas");
    const btn = document.getElementById("mgAnimExportWebm");
    const status = document.getElementById("mgAnimStatus");
    const recOverlay = document.getElementById("mgRecOverlay");
    const recText = document.getElementById("mgRecText");
    const recFill = document.getElementById("mgRecFill");

    if (!canvas || typeof MediaRecorder === "undefined") {
      status.textContent = "WebM unsupported in this browser";
      return;
    }

    prepareAnimFramesForPage(getActivePage());
    btn.disabled = true;
    recOverlay.classList.remove("hidden");
    recFill.style.width = "0%";
    recText.textContent = "Preparing video stream… 0%";
    status.textContent = "Recording…";

    const videoStream = canvas.captureStream(30);
    const tracks = [...videoStream.getVideoTracks()];

    let audioDest = null;
    if (includeAudio) {
      try {
        const actx = state.audio.ensureContext();
        if (actx && typeof actx.createMediaStreamDestination === "function") {
          audioDest = actx.createMediaStreamDestination();
          state.audio.setRecordDestination(audioDest);
          tracks.push(...audioDest.stream.getAudioTracks());
        }
      } catch (_) {}
    }

    const combinedStream = new MediaStream(tracks);
    const mimeCandidates = audioDest
      ? ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mime = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || "";

    let recorder;
    try {
      recorder = new MediaRecorder(combinedStream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
    } catch (err) {
      state.audio.setRecordDestination(null);
      btn.disabled = false;
      recOverlay.classList.add("hidden");
      status.textContent = "Recorder error: " + String(err);
      return;
    }

    const chunks = [];
    anim.activeRecorder = recorder;
    anim.recCancelled = false;
    anim.recording = true;
    anim.playing = false;
    anim.time = 0;
    anim.triggeredPanels.clear();
    anim.triggeredBubbles.clear();

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      state.audio.setRecordDestination(null);
      anim.activeRecorder = null;
      anim.recording = false;
      btn.disabled = false;
      recOverlay.classList.add("hidden");

      if (anim.recCancelled || chunks.length === 0) {
        status.textContent = "Export canceled";
        return;
      }

      const blob = new Blob(chunks, { type: mime || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = anim.mode === "all"
        ? `all-${mangaState.pages.length}-pages`
        : `page-${mangaState.activePageIndex + 1}-${anim.mode}`;
      a.download = `sakuga-manga-${suffix}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      status.textContent = "✓ Video Downloaded!";
    };

    recorder.start();
    const recStart = performance.now();
    const recStep = (now) => {
      if (anim.recCancelled || !anim.open) return;
      const elapsed = Math.max(0, (now - recStart) / 1000);
      anim.time = Math.min(anim.totalDuration, elapsed);
      renderAnimFrame(anim.time, includeAudio);
      const pct = Math.min(100, Math.round((anim.time / anim.totalDuration) * 100));
      recFill.style.width = `${pct}%`;
      const modeLbl = anim.mode === "all" ? "All-Pages Video" : (anim.mode === "page" ? "Whole Page Video" : "Camera Tour PV");
      recText.textContent = `Recording ${modeLbl}… ${pct}%`;
      status.textContent = `REC ${pct}%`;
      if (elapsed < anim.totalDuration) {
        requestAnimationFrame(recStep);
      } else {
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 160);
      }
    };
    requestAnimationFrame(recStep);
  }

  function init() {
    if (initialized) return;
    initialized = true;
    mangaState.pages = [createDemoPage()];
    bindCanvasInteractions();
    bindControls();
    renderAllMangaUI();
  }

  window.SakugaManga = {
    init,
    onShow() {
      init();
      renderAllMangaUI();
    },
    serialize() {
      return {
        pages: mangaState.pages,
        activePageIndex: mangaState.activePageIndex,
        paperTone: mangaState.paperTone,
        readingOrder: mangaState.readingOrder
      };
    },
    hydrate(data) {
      if (data && Array.isArray(data.pages) && data.pages.length) {
        mangaState.pages = data.pages;
        mangaState.activePageIndex = Math.min(data.activePageIndex || 0, data.pages.length - 1);
        if (data.paperTone) mangaState.paperTone = data.paperTone;
        mangaState.selectedPanelIndex = 0;
        mangaState.selectedBubbleId = null;
        if (initialized) renderAllMangaUI();
      }
    }
  };
})();
