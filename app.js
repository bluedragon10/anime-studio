/* =========================================================
   SAKUGA STUDIO — Main Controller & Studio Interaction Engine
   ========================================================= */

(function () {
  "use strict";

  const {
    state,
    PALETTES,
    LAYER_COLORS,
    SE_CUES,
    createCanvas,
    cloneCanvas,
    computeCelRamp,
    makeLayer,
    resolveCel,
    ensureEditableCel
  } = window.SakugaState;

  const {
    drawStrokeSegment,
    floodFill,
    drawSpeedLines,
    drawShapePrimitive,
    flipCanvasHorizontal
  } = window.SakugaBrushes;

  const {
    renderMainDisplay,
    renderThumbnailDataUrl,
    buildFillReferenceCanvas,
    drawGuidesOverlay
  } = window.SakugaRenderer;

  const Samples = window.SakugaSamples;
  const Export = window.SakugaExport;

  const $ = (id) => document.getElementById(id);

  // Cached DOM refs
  const els = {
    projectTitleInput: $("projectTitleInput"),
    saveIndicator: $("saveIndicator"),
    viewport: $("canvasViewport"),
    stageWrap: $("stageFrameWrap"),
    canvasSheet: $("canvasSheet"),
    displayCanvas: $("displayCanvas"),
    overlayCanvas: $("overlayCanvas"),
    pegBar: $("pegBar"),
    pegMeta: $("pegMeta"),
    brushCursor: $("brushCursor"),
    liveFxBadge: $("liveFxBadge"),
    activeToolBadge: $("activeToolBadge"),
    ctxDynamicOptions: $("ctxDynamicOptions"),
    layerList: $("layerList"),
    tlTrackHeaders: $("tlTrackHeaders"),
    tlRuler: $("tlRuler"),
    tlTracks: $("tlTracks"),
    tlCueRow: $("tlCueRow"),
    xsheetTable: $("xsheetTable"),
    timecodeDisplay: $("timecodeDisplay"),
    frameHudReadout: $("frameHudReadout"),
    modalOverlay: $("modalOverlay"),
    modalTitle: $("modalTitle"),
    modalBody: $("modalBody"),
    toast: $("toast")
  };

  let isDrawing = false;
  let isPanning = false;
  let isMovingCel = false;
  let spaceHeld = false;
  let lastPointer = { x: 0, y: 0 };
  let smoothPos = { x: 0, y: 0 };
  let shapeStart = null;
  let moveSnapshot = null;
  let panStart = null;
  let activeUndoTaken = false;
  let lastFramePlayedAt = 0;
  let rafId = null;
  let toastTimer = null;
  let activeThumbTimer = null;
  let lastSampleKey = "rooftop";

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2400);
  }

  function markDirty() {
    els.saveIndicator.textContent = "● Unsaved";
    els.saveIndicator.classList.add("dirty");
    clearTimeout(activeThumbTimer);
    activeThumbTimer = setTimeout(() => {
      // Save lightweight preferences & mark saved indicator calmly
      try {
        localStorage.setItem("sakuga_prefs_v1", JSON.stringify({
          palettePreset: state.palettePreset,
          recentColors: state.recentColors,
          colorRoles: state.colorRoles,
          themeLight: document.body.classList.contains("theme-light")
        }));
      } catch (_) {}
      els.saveIndicator.textContent = "● Local Ready";
      els.saveIndicator.classList.remove("dirty");
    }, 900);
  }

  /* ---------------- Viewport Sizing & Coordinate Transform ---------------- */

  function syncCanvasResolution() {
    const w = state.project.width;
    const h = state.project.height;
    els.displayCanvas.width = w;
    els.displayCanvas.height = h;
    els.overlayCanvas.width = w;
    els.overlayCanvas.height = h;
    els.pegMeta.textContent = `${state.project.title.split("—")[0].trim().slice(0, 18)} · ${w}×${h} · ${state.project.fps} FPS`;
    fitCanvasToViewport();
  }

  function fitCanvasToViewport() {
    const rect = els.viewport.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const padX = 48;
    const padY = 78;
    const availW = Math.max(120, rect.width - padX);
    const availH = Math.max(100, rect.height - padY);
    const fitScale = Math.min(availW / state.project.width, availH / state.project.height);
    const baseW = Math.round(state.project.width * fitScale);
    const baseH = Math.round(state.project.height * fitScale);

    els.canvasSheet.style.width = `${baseW}px`;
    els.canvasSheet.style.height = `${baseH}px`;
    applyViewportTransform();
  }

  function applyViewportTransform() {
    const { zoom, panX, panY, rotation, flipH } = state.view;
    const sx = flipH ? -zoom : zoom;
    els.stageWrap.style.transform = `translate(${panX}px, ${panY}px) rotate(${rotation}deg) scale(${sx}, ${zoom})`;
    $("btnZoomReset").textContent = `${Math.round(zoom * 100)}%`;
    $("btnRotateReset").textContent = `${Math.round(rotation)}°`;
    $("btnViewFlip").classList.toggle("active", flipH);
  }

  /**
   * Maps viewport clientX/clientY accurately into native canvas pixels,
   * accounting for zoom, pan, desk rotation, and horizontal view flip!
   */
  function clientToCanvasPoint(clientX, clientY) {
    const rect = els.canvasSheet.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;

    // Undo CSS rotation around center
    const rad = (-state.view.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;

    // Determine rendered pixel scale (base CSS size * zoom)
    const baseW = parseFloat(els.canvasSheet.style.width) || state.project.width;
    const baseH = parseFloat(els.canvasSheet.style.height) || state.project.height;
    const dispW = baseW * state.view.zoom;
    const dispH = baseH * state.view.zoom;

    let lx = rx / (state.view.flipH ? -dispW : dispW) + 0.5;
    let ly = ry / dispH + 0.5;

    return {
      x: lx * state.project.width,
      y: ly * state.project.height
    };
  }

  /* ---------------- Master Render Helpers ---------------- */

  function renderDisplay() {
    renderMainDisplay(els.displayCanvas, els.overlayCanvas);
    els.liveFxBadge.classList.toggle("hidden", !(state.isPlaying && state.fx.enabled));
    els.pegBar.classList.toggle("hidden", !state.guides);
    updateReadouts();
  }

  function updateReadouts() {
    const fNum = String(state.currentFrame + 1).padStart(2, "0");
    const fTot = String(state.project.frameCount).padStart(2, "0");
    const sec = state.currentFrame / Math.max(1, state.project.fps);
    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
    const ss = (sec % 60).toFixed(1).padStart(4, "0");
    els.timecodeDisplay.textContent = `${fNum} · ${mm}:${ss}`;
    els.frameHudReadout.textContent = `F ${fNum} / ${fTot}`;
    $("frameCountInput").value = state.project.frameCount;
    $("fpsSelect").value = String(state.project.fps);
    $("btnUndo").disabled = state.history.undo.length === 0;
    $("btnRedo").disabled = state.history.redo.length === 0;
    $("btnOnionSkin").classList.toggle("active", state.onion.enabled);
    $("onionEnabledCheck").checked = state.onion.enabled;
    $("btnGuides").classList.toggle("active", state.guides);
    $("paperTintSelect").value = state.project.paperTint;
  }

  function renderAllUI() {
    els.projectTitleInput.value = state.project.title;
    $("cutMemoInput").value = state.project.memo || "";
    syncFxControlsFromState();
    renderColorControls();
    renderLayerList();
    renderTimeline();
    renderDisplay();
    if (state.viewMode === "storyboard") renderStoryboardView();
    if (state.viewMode === "colors") renderColorSheetView();
  }

  /* ---------------- Tool & Context Options ---------------- */

  function setTool(tool) {
    state.tool = tool;
    document.querySelectorAll(".tool-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tool === tool);
    });
    const labels = {
      gpen: "G-PEN INK", pencil: "GENGA PENCIL", maru: "MARU-PEN",
      marker: "CEL MARKER", eraser: "ERASER", fill: "CEL BUCKET",
      tone: "SCREENTONE", speedline: "SPEED LINES", line: "LINE",
      rect: "BOX", ellipse: "OVAL", move: "MOVE CEL",
      eyedropper: "EYEDROPPER", hand: "PAN VIEW"
    };
    els.activeToolBadge.textContent = labels[tool] || tool.toUpperCase();
    els.viewport.classList.toggle("tool-hand", tool === "hand");
    els.viewport.classList.toggle("tool-move", tool === "move");
    $("ctxStabilizerWrap").style.display = ["gpen", "pencil", "maru", "eraser", "marker", "tone"].includes(tool) ? "inline-flex" : "none";
    renderDynamicContextOptions();
  }

  function renderDynamicContextOptions() {
    const t = state.tool;
    if (t === "fill") {
      els.ctxDynamicOptions.innerHTML = `
        <label class="ctx-control" title="Color match sensitivity">
          <span>Tol</span>
          <input type="range" id="ctxFillTol" min="4" max="80" value="${state.brush.fillTolerance}">
          <span class="ctx-val">${state.brush.fillTolerance}</span>
        </label>
        <label class="ctx-toggle ${state.brush.fillExpand > 0 ? "active" : ""}" style="cursor:pointer">
          <input type="checkbox" id="ctxFillExpand" ${state.brush.fillExpand > 0 ? "checked" : ""} hidden>
          <span>Anti-Halo</span>
        </label>
        <label class="ctx-toggle ${state.brush.fillRefAll ? "active" : ""}" style="cursor:pointer" title="Fill respecting ink lines on ALL visible layers">
          <input type="checkbox" id="ctxFillRefAll" ${state.brush.fillRefAll ? "checked" : ""} hidden>
          <span>Ref All Layers</span>
        </label>
      `;
      $("ctxFillTol").oninput = (e) => {
        state.brush.fillTolerance = Number(e.target.value);
        e.target.nextElementSibling.textContent = e.target.value;
      };
      $("ctxFillExpand").onchange = (e) => {
        state.brush.fillExpand = e.target.checked ? 1 : 0;
        renderDynamicContextOptions();
      };
      $("ctxFillRefAll").onchange = (e) => {
        state.brush.fillRefAll = e.target.checked;
        renderDynamicContextOptions();
      };
    } else if (t === "tone") {
      els.ctxDynamicOptions.innerHTML = `
        <label class="ctx-control"><span>Tone</span>
          <select id="ctxTonePattern" class="ctx-select">
            <option value="dots-light">Light Dots</option>
            <option value="dots-med">Medium Dots</option>
            <option value="dots-heavy">Heavy Dots</option>
            <option value="hatch">Diagonal Hatch</option>
            <option value="crosshatch">Crosshatch</option>
          </select>
        </label>
      `;
      const sel = $("ctxTonePattern");
      sel.value = state.brush.tonePattern;
      sel.onchange = () => { state.brush.tonePattern = sel.value; };
    } else if (t === "speedline") {
      els.ctxDynamicOptions.innerHTML = `
        <label class="ctx-control"><span>Style</span>
          <select id="ctxSpeedStyle" class="ctx-select">
            <option value="radial">Radial Focus (集中線)</option>
            <option value="horizontal">Horizontal Dash</option>
            <option value="diagonal">Diagonal Action</option>
            <option value="impact">Impact Flash Burst</option>
          </select>
        </label>
        <span style="font-size:10.5px;color:var(--text-dim)">Click canvas to stamp</span>
      `;
      const sel = $("ctxSpeedStyle");
      sel.value = state.brush.speedlineStyle;
      sel.onchange = () => { state.brush.speedlineStyle = sel.value; };
    } else {
      els.ctxDynamicOptions.innerHTML = "";
    }
  }

  /* ---------------- Color Controls ---------------- */

  function setPrimaryColor(hex, recordRecent = true) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    state.color = hex.toUpperCase();
    $("primaryColorWell").style.background = state.color;
    $("swapColorBtn").style.background = state.secondaryColor;
    $("nativeColorInput").value = state.color.toLowerCase();
    $("hexColorInput").value = state.color;

    if (recordRecent) {
      const idx = state.recentColors.indexOf(state.color);
      if (idx !== -1) state.recentColors.splice(idx, 1);
      state.recentColors.unshift(state.color);
      if (state.recentColors.length > 16) state.recentColors.pop();
    }
    renderCelRamp();
    renderPaletteSwatches();
  }

  function renderCelRamp() {
    const ramp = computeCelRamp(state.color);
    const strip = $("celRampStrip");
    strip.innerHTML = ramp.map(chip => `
      <button class="ramp-chip" data-hex="${chip.hex}" title="${chip.jp} (${chip.hex}) — click to equip">
        <div class="ramp-chip-color" style="background:${chip.hex}"></div>
        <span class="ramp-chip-label">${chip.label}</span>
      </button>
    `).join("");
    strip.querySelectorAll(".ramp-chip").forEach(btn => {
      btn.onclick = () => setPrimaryColor(btn.dataset.hex, false);
    });
  }

  function renderPaletteSwatches() {
    const colors = PALETTES[state.palettePreset] || PALETTES.twilight;
    const grid = $("swatchGrid");
    grid.innerHTML = colors.map(hex => `
      <button class="swatch-btn ${hex.toUpperCase() === state.color ? "active" : ""}" data-hex="${hex}" style="background:${hex}" title="${hex}"></button>
    `).join("");
    grid.querySelectorAll(".swatch-btn").forEach(btn => {
      btn.onclick = () => setPrimaryColor(btn.dataset.hex, true);
    });

    const recent = $("recentSwatches");
    recent.innerHTML = state.recentColors.map(hex => `
      <button class="swatch-btn ${hex.toUpperCase() === state.color ? "active" : ""}" data-hex="${hex}" style="background:${hex}" title="${hex}"></button>
    `).join("");
    recent.querySelectorAll(".swatch-btn").forEach(btn => {
      btn.onclick = () => setPrimaryColor(btn.dataset.hex, false);
    });
  }

  function renderColorControls() {
    $("palettePresetSelect").value = state.palettePreset;
    setPrimaryColor(state.color, false);
  }

  /* ---------------- Layer Stack ---------------- */

  function renderLayerList() {
    const layers = state.project.layers;
    const active = state.getActiveLayer();
    if (active) {
      $("layerBlendSelect").value = active.blend || "source-over";
      $("layerOpacityRange").value = Math.round(active.opacity * 100);
      $("layerOpacityVal").textContent = `${Math.round(active.opacity * 100)}%`;
    }

    // Show top-most layer first in UI stack
    const reversed = [...layers].reverse();
    els.layerList.innerHTML = reversed.map((layer, revIdx) => {
      const idx = layers.length - 1 - revIdx;
      const res = resolveCel(layer, state.currentFrame);
      const thumbUrl = res && res.cel && res.cel.canvas ? res.cel.canvas.toDataURL("image/png") : "";
      const statusText = !res ? "Empty" : (res.isHold ? `Hold f${res.sourceFrame + 1}` : (res.cel.type === "inbetween" ? `In-Btw f${res.sourceFrame + 1}` : `Key f${res.sourceFrame + 1}`));
      return `
        <li class="layer-item ${active && active.id === layer.id ? "active" : ""}" data-id="${layer.id}">
          <span class="layer-color-bar" style="background:${layer.color}"></span>
          <button class="layer-vis-btn ${layer.visible ? "" : "off"}" data-act="vis" title="Toggle visibility">${layer.visible ? "👁" : "◌"}</button>
          <div class="layer-thumb">${thumbUrl ? `<img src="${thumbUrl}" alt="">` : ""}</div>
          <div class="layer-meta" title="Double-click to rename layer">
            <span class="layer-name">${layer.name}</span>
            <span class="layer-sub">${statusText} · ${Math.round(layer.opacity * 100)}%</span>
          </div>
          <button class="layer-lock-btn ${layer.locked ? "locked" : ""}" data-act="lock" title="Lock / unlock layer">${layer.locked ? "🔒" : "·"}</button>
          <div class="layer-order-btns">
            <button class="layer-ord-btn" data-act="up" ${idx === layers.length - 1 ? "disabled" : ""} title="Move up">▲</button>
            <button class="layer-ord-btn" data-act="down" ${idx === 0 ? "disabled" : ""} title="Move down">▼</button>
          </div>
        </li>
      `;
    }).join("");

    els.layerList.querySelectorAll(".layer-item").forEach(item => {
      const id = item.dataset.id;
      item.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        const layer = state.project.layers.find(l => l.id === id);
        if (!layer) return;
        if (btn) {
          const act = btn.dataset.act;
          if (act === "vis") {
            layer.visible = !layer.visible;
            renderLayerList();
            renderDisplay();
          } else if (act === "lock") {
            layer.locked = !layer.locked;
            renderLayerList();
          } else if (act === "up" || act === "down") {
            const idx = state.project.layers.indexOf(layer);
            const target = act === "up" ? idx + 1 : idx - 1;
            if (target >= 0 && target < state.project.layers.length) {
              state.project.layers.splice(idx, 1);
              state.project.layers.splice(target, 0, layer);
              renderLayerList();
              renderTimeline();
              renderDisplay();
            }
          }
          return;
        }
        state.activeLayerId = id;
        renderLayerList();
        renderTimeline();
        renderDisplay();
      });

      item.querySelector(".layer-meta").addEventListener("dblclick", () => {
        const layer = state.project.layers.find(l => l.id === id);
        if (!layer) return;
        const nextName = prompt("Rename cel layer:", layer.name);
        if (nextName && nextName.trim()) {
          layer.name = nextName.trim();
          renderLayerList();
          renderTimeline();
          markDirty();
        }
      });
    });
  }

  /* ---------------- Timeline & Japanese X-Sheet ---------------- */

  function renderTimeline() {
    renderHorizontalTimeline();
    renderXSheet();
  }

  function renderHorizontalTimeline() {
    const { project, currentFrame, onion } = state;
    const layers = [...project.layers].reverse();
    const fps = Math.max(1, project.fps);

    // Track headers
    els.tlTrackHeaders.innerHTML = layers.map(l => `
      <div class="tl-header-row ${l.id === state.activeLayerId ? "active" : ""}" data-id="${l.id}" title="${l.name}">
        <span class="tl-dot" style="background:${l.color}"></span>
        <span class="tl-header-name">${l.name}</span>
      </div>
    `).join("") + `<div class="tl-header-row" style="height:22px;font-size:9.5px;color:var(--cyan)"><span>♪</span><span>SE Cues</span></div>`;

    els.tlTrackHeaders.querySelectorAll(".tl-header-row[data-id]").forEach(row => {
      row.onclick = () => {
        state.activeLayerId = row.dataset.id;
        renderLayerList();
        renderTimeline();
        renderDisplay();
      };
    });

    // Ruler
    let rulerHtml = "";
    for (let f = 0; f < project.frameCount; f++) {
      const isSec = f > 0 && f % fps === 0;
      const isCur = f === currentFrame;
      const inPrev = onion.enabled && f < currentFrame && f >= currentFrame - onion.prevCount;
      const inNext = onion.enabled && f > currentFrame && f <= currentFrame + onion.nextCount;
      rulerHtml += `<div class="tl-ruler-cell ${isSec ? "is-second" : ""} ${isCur ? "is-current" : ""} ${inPrev ? "in-onion-prev" : ""} ${inNext ? "in-onion-next" : ""}" data-f="${f}">${f + 1}</div>`;
    }
    els.tlRuler.innerHTML = rulerHtml;
    els.tlRuler.querySelectorAll(".tl-ruler-cell").forEach(cell => {
      cell.onclick = () => goToFrame(Number(cell.dataset.f));
    });

    // Track cells
    els.tlTracks.innerHTML = layers.map(l => {
      let cells = "";
      for (let f = 0; f < project.frameCount; f++) {
        const exact = l.cels[f];
        const res = resolveCel(l, f);
        let cls = "";
        if (exact && exact.type === "blank") cls = "cell-blank";
        else if (exact && exact.type === "inbetween") cls = "cell-inbetween";
        else if (exact) cls = "cell-key";
        else if (res) cls = "cell-hold";
        cells += `<div class="tl-cell ${cls} ${f === currentFrame ? "is-current" : ""}" data-lid="${l.id}" data-f="${f}" title="${l.name} · Frame ${f + 1} (Double-click to toggle Blank)"></div>`;
      }
      return `<div class="tl-track-row ${l.id === state.activeLayerId ? "active" : ""}">${cells}</div>`;
    }).join("");

    els.tlTracks.querySelectorAll(".tl-cell").forEach(cell => {
      cell.onclick = () => {
        state.activeLayerId = cell.dataset.lid;
        goToFrame(Number(cell.dataset.f));
      };
      cell.ondblclick = () => {
        const layer = state.project.layers.find(l => l.id === cell.dataset.lid);
        const f = Number(cell.dataset.f);
        if (!layer || layer.locked) return;
        state.pushUndo(layer.id, f, layer.cels[f]);
        if (layer.cels[f] && layer.cels[f].type === "blank") {
          delete layer.cels[f];
        } else {
          layer.cels[f] = { type: "blank" };
        }
        renderLayerList();
        renderTimeline();
        renderDisplay();
        markDirty();
      };
    });

    // Audio / SE Cue row
    let cuesHtml = "";
    for (let f = 0; f < project.frameCount; f++) {
      const cueId = project.cues[f];
      const meta = SE_CUES.find(c => c.id === cueId);
      cuesHtml += `<div class="tl-cue-cell ${cueId ? "has-cue" : ""}" data-f="${f}" title="${meta ? `SE: ${meta.label} (click to edit/remove)` : "Click to add SE cue"}">${meta ? meta.icon : ""}</div>`;
    }
    els.tlCueRow.innerHTML = cuesHtml;
    els.tlCueRow.querySelectorAll(".tl-cue-cell").forEach(cell => {
      cell.onclick = () => {
        const f = Number(cell.dataset.f);
        openCueModal(f);
      };
    });
  }

  function renderXSheet() {
    const { project, currentFrame } = state;
    const layers = project.layers;
    const fps = Math.max(1, project.fps);

    let head = `<thead><tr><th>#</th>`;
    layers.forEach(l => {
      head += `<th style="border-top:3px solid ${l.color}">${l.name.split("·")[0].trim().slice(0, 10)}</th>`;
    });
    head += `<th>SE</th><th style="text-align:left">Action / Dialogue Note (台詞・指示)</th></tr></thead>`;

    let body = "<tbody>";
    for (let f = 0; f < project.frameCount; f++) {
      const isCur = f === currentFrame;
      const isSec = f > 0 && f % fps === 0;
      body += `<tr class="${isCur ? "is-current" : ""} ${isSec ? "is-sec-line" : ""}">`;
      body += `<td class="xs-frame-num" data-f="${f}">${String(f + 1).padStart(2, "0")}</td>`;

      layers.forEach(l => {
        const exact = l.cels[f];
        const res = resolveCel(l, f);
        let sym = "";
        if (exact && exact.type === "blank") sym = `<span class="xs-sym-blank">×</span>`;
        else if (exact && exact.type === "inbetween") sym = `<span style="color:var(--cyan)">●</span>`;
        else if (exact) sym = `<span class="xs-sym-key">○ ${f + 1}</span>`;
        else if (res) sym = `<span class="xs-sym-hold">│</span>`;
        body += `<td class="xs-cell" data-lid="${l.id}" data-f="${f}">${sym}</td>`;
      });

      const cueId = project.cues[f];
      const cueMeta = SE_CUES.find(c => c.id === cueId);
      body += `<td class="xs-cell" data-cue-f="${f}" style="color:var(--cyan)">${cueMeta ? cueMeta.label : ""}</td>`;
      body += `<td><input class="xs-memo-input" data-memo-f="${f}" value="${(project.frameMemos[f] || "").replace(/"/g, "&quot;")}" placeholder="—"></td>`;
      body += `</tr>`;
    }
    body += "</tbody>";

    els.xsheetTable.innerHTML = head + body;
    els.xsheetTable.querySelectorAll(".xs-frame-num").forEach(td => {
      td.onclick = () => goToFrame(Number(td.dataset.f));
    });
    els.xsheetTable.querySelectorAll(".xs-cell[data-lid]").forEach(td => {
      td.onclick = () => {
        state.activeLayerId = td.dataset.lid;
        goToFrame(Number(td.dataset.f));
      };
    });
    els.xsheetTable.querySelectorAll(".xs-cell[data-cue-f]").forEach(td => {
      td.onclick = () => openCueModal(Number(td.dataset.cueF));
    });
    els.xsheetTable.querySelectorAll(".xs-memo-input").forEach(inp => {
      inp.onchange = () => {
        project.frameMemos[inp.dataset.memoF] = inp.value;
        markDirty();
      };
    });
  }

  /* ---------------- Playback Loop ---------------- */

  function goToFrame(f, fromPlayback = false) {
    const clamped = Math.max(0, Math.min(state.project.frameCount - 1, f));
    state.currentFrame = clamped;

    if (fromPlayback) {
      if (state.sound.click) state.audio.playCue("click");
      if (state.sound.autoFx && state.project.cues[clamped]) {
        state.audio.playCue(state.project.cues[clamped]);
      }
    }

    renderDisplay();
    if (!fromPlayback) {
      renderLayerList();
      renderTimeline();
    } else {
      // Lightweight playhead highlight update during playback for buttery 24fps
      els.tlRuler.querySelectorAll(".tl-ruler-cell.is-current").forEach(el => el.classList.remove("is-current"));
      const curRuler = els.tlRuler.querySelector(`.tl-ruler-cell[data-f="${clamped}"]`);
      if (curRuler) curRuler.classList.add("is-current");
    }
  }

  function startPlayback() {
    if (state.isPlaying) return;
    state.isPlaying = true;
    $("btnPlayPause").textContent = "⏸";
    lastFramePlayedAt = performance.now();
    if (state.audio.customAudio) {
      state.audio.customAudio.currentTime = state.currentFrame / Math.max(1, state.project.fps);
      state.audio.customAudio.play().catch(() => {});
    }
    const tick = (now) => {
      if (!state.isPlaying) return;
      const interval = 1000 / Math.max(1, state.project.fps);
      if (now - lastFramePlayedAt >= interval) {
        lastFramePlayedAt = now - ((now - lastFramePlayedAt) % interval);
        let next = state.currentFrame + 1;
        if (next >= state.project.frameCount) {
          if (state.loop) {
            next = 0;
            if (state.audio.customAudio) {
              state.audio.customAudio.currentTime = 0;
              state.audio.customAudio.play().catch(() => {});
            }
          } else {
            stopPlayback();
            return;
          }
        }
        goToFrame(next, true);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    renderDisplay();
  }

  function stopPlayback() {
    state.isPlaying = false;
    $("btnPlayPause").textContent = "▶";
    cancelAnimationFrame(rafId);
    if (state.audio.customAudio) state.audio.customAudio.pause();
    renderLayerList();
    renderTimeline();
    renderDisplay();
  }

  function togglePlayback() {
    if (state.isPlaying) stopPlayback();
    else startPlayback();
  }

  /* ---------------- Canvas Drawing & Pointer Handlers ---------------- */

  function updateBrushCursor(e) {
    const showRing = !isPanning && !spaceHeld && ["gpen", "pencil", "maru", "marker", "eraser", "tone"].includes(state.tool);
    if (!showRing) {
      els.brushCursor.style.display = "none";
      return;
    }
    const rect = els.canvasSheet.getBoundingClientRect();
    const baseW = parseFloat(els.canvasSheet.style.width) || state.project.width;
    const scale = (baseW * state.view.zoom) / state.project.width;
    const diameter = Math.max(4, state.brush.size * (state.tool === "marker" ? 1.5 : (state.tool === "tone" ? 1.6 : 1)) * scale);
    els.brushCursor.style.display = "block";
    els.brushCursor.style.width = `${diameter}px`;
    els.brushCursor.style.height = `${diameter}px`;
    els.brushCursor.style.left = `${e.clientX}px`;
    els.brushCursor.style.top = `${e.clientY}px`;
    els.brushCursor.style.borderColor = state.tool === "eraser" ? "#ff5c72" : "rgba(255,255,255,0.9)";
  }

  function prepareActiveLayerForEdit() {
    const layer = state.getActiveLayer();
    if (!layer) return null;
    if (layer.locked) {
      showToast(`"${layer.name}" is locked — unlock it first.`);
      return null;
    }
    return layer;
  }

  function onPointerDown(e) {
    if (e.button === 1 || spaceHeld || state.tool === "hand") {
      isPanning = true;
      panStart = { x: e.clientX - state.view.panX, y: e.clientY - state.view.panY };
      els.viewport.classList.add("panning");
      els.viewport.setPointerCapture(e.pointerId);
      return;
    }
    if (e.button !== 0) return;

    if (state.isPlaying) stopPlayback();

    const pt = clientToCanvasPoint(e.clientX, e.clientY);

    if (state.tool === "eyedropper") {
      const x = Math.max(0, Math.min(state.project.width - 1, Math.floor(pt.x)));
      const y = Math.max(0, Math.min(state.project.height - 1, Math.floor(pt.y)));
      const d = els.displayCanvas.getContext("2d").getImageData(x, y, 1, 1).data;
      const hex = "#" + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
      setPrimaryColor(hex, true);
      showToast(`Picked ${hex}`);
      return;
    }

    const layer = prepareActiveLayerForEdit();
    if (!layer) return;

    // Push undo snapshot before mutating cel
    const prevEntry = layer.cels[state.currentFrame];
    state.pushUndo(layer.id, state.currentFrame, prevEntry);
    activeUndoTaken = true;

    if (state.tool === "fill") {
      const refCanvas = buildFillReferenceCanvas(state.currentFrame, state.brush.fillRefAll);
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      floodFill(cel.canvas, refCanvas, pt.x, pt.y, state.color, state.brush.fillTolerance, state.brush.fillExpand, state.brush.opacity);
      renderDisplay();
      renderLayerList();
      renderTimeline();
      markDirty();
      return;
    }

    if (state.tool === "speedline") {
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      drawSpeedLines(cel.canvas.getContext("2d"), state.project.width, state.project.height, pt.x, pt.y, state.brush.speedlineStyle, state.color);
      state.audio.playCue("whoosh");
      renderDisplay();
      renderLayerList();
      renderTimeline();
      markDirty();
      showToast(`Stamped ${state.brush.speedlineStyle} speed lines`);
      return;
    }

    if (state.tool === "move") {
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      isMovingCel = true;
      moveSnapshot = cloneCanvas(cel.canvas);
      shapeStart = pt;
      els.viewport.setPointerCapture(e.pointerId);
      return;
    }

    if (["line", "rect", "ellipse"].includes(state.tool)) {
      shapeStart = pt;
      els.viewport.setPointerCapture(e.pointerId);
      return;
    }

    // Freehand drawing tools
    const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
    isDrawing = true;
    lastPointer = pt;
    smoothPos = { x: pt.x, y: pt.y };
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.72;
    drawStrokeSegment(cel.canvas.getContext("2d"), pt, { x: pt.x + 0.01, y: pt.y + 0.01 }, {
      tool: state.tool,
      color: state.color,
      size: state.brush.size,
      opacity: state.brush.opacity,
      pressure,
      width: state.project.width,
      symmetry: state.brush.symmetry,
      tonePattern: state.brush.tonePattern
    });
    renderDisplay();
    els.viewport.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    updateBrushCursor(e);

    if (isPanning && panStart) {
      state.view.panX = e.clientX - panStart.x;
      state.view.panY = e.clientY - panStart.y;
      applyViewportTransform();
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);

    if (isMovingCel && moveSnapshot && shapeStart) {
      const layer = state.getActiveLayer();
      const cel = layer && layer.cels[state.currentFrame];
      if (!cel || !cel.canvas) return;
      const ctx = cel.canvas.getContext("2d");
      ctx.clearRect(0, 0, cel.canvas.width, cel.canvas.height);
      ctx.drawImage(moveSnapshot, pt.x - shapeStart.x, pt.y - shapeStart.y);
      renderDisplay();
      return;
    }

    if (shapeStart && ["line", "rect", "ellipse"].includes(state.tool)) {
      const octx = els.overlayCanvas.getContext("2d");
      drawGuidesOverlay(octx, els.overlayCanvas.width, els.overlayCanvas.height);
      drawShapePrimitive(octx, state.tool, shapeStart, pt, {
        color: state.color,
        size: state.brush.size,
        opacity: state.brush.opacity,
        symmetry: state.brush.symmetry,
        width: state.project.width
      });
      return;
    }

    if (!isDrawing) return;
    const layer = state.getActiveLayer();
    const cel = layer && layer.cels[state.currentFrame];
    if (!cel || !cel.canvas) return;

    // Lazy stabilizer smoothing for silky anime curves
    const smoothFactor = Math.max(0.14, 1 - state.brush.smooth * 0.082);
    const nx = smoothPos.x + (pt.x - smoothPos.x) * smoothFactor;
    const ny = smoothPos.y + (pt.y - smoothPos.y) * smoothFactor;
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.72;

    drawStrokeSegment(cel.canvas.getContext("2d"), lastPointer, { x: nx, y: ny }, {
      tool: state.tool,
      color: state.color,
      size: state.brush.size,
      opacity: state.brush.opacity,
      pressure,
      width: state.project.width,
      symmetry: state.brush.symmetry,
      tonePattern: state.brush.tonePattern
    });

    lastPointer = { x: nx, y: ny };
    smoothPos = { x: nx, y: ny };
    renderDisplay();
  }

  function onPointerUp(e) {
    if (isPanning) {
      isPanning = false;
      panStart = null;
      els.viewport.classList.remove("panning");
      return;
    }

    if (isMovingCel) {
      isMovingCel = false;
      moveSnapshot = null;
      shapeStart = null;
      renderLayerList();
      renderTimeline();
      markDirty();
      return;
    }

    if (shapeStart && ["line", "rect", "ellipse"].includes(state.tool)) {
      const pt = clientToCanvasPoint(e.clientX, e.clientY);
      const layer = state.getActiveLayer();
      if (layer) {
        const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
        drawShapePrimitive(cel.canvas.getContext("2d"), state.tool, shapeStart, pt, {
          color: state.color,
          size: state.brush.size,
          opacity: state.brush.opacity,
          symmetry: state.brush.symmetry,
          width: state.project.width
        });
      }
      shapeStart = null;
      renderDisplay();
      renderLayerList();
      renderTimeline();
      markDirty();
      return;
    }

    if (isDrawing) {
      isDrawing = false;
      if (activeUndoTaken) {
        activeUndoTaken = false;
        renderLayerList();
        renderTimeline();
        markDirty();
      }
    }
  }

  /* ---------------- Cel Quick Actions ---------------- */

  function newKeyCel() {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
    layer.cels[state.currentFrame] = { type: "key", canvas: createCanvas(state.project.width, state.project.height) };
    renderAllUI();
    markDirty();
    showToast(`Created blank Key Cel on F${state.currentFrame + 1}`);
  }

  function duplicateCelNext() {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    const nextF = Math.min(state.project.frameCount - 1, state.currentFrame + 1);
    if (nextF === state.currentFrame) {
      state.project.frameCount = Math.min(120, state.project.frameCount + 1);
    }
    const targetF = Math.min(state.project.frameCount - 1, state.currentFrame + 1);
    const res = resolveCel(layer, state.currentFrame);
    state.pushUndo(layer.id, targetF, layer.cels[targetF]);
    const c = createCanvas(state.project.width, state.project.height);
    if (res && res.cel && res.cel.canvas) c.getContext("2d").drawImage(res.cel.canvas, 0, 0);
    layer.cels[targetF] = { type: "key", canvas: c };
    goToFrame(targetF);
    markDirty();
    showToast(`Duplicated cel to F${targetF + 1}`);
  }

  function insertInbetweenFrame() {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    const insertAt = Math.min(state.project.frameCount - 1, state.currentFrame + 1);
    state.pushUndo(layer.id, insertAt, layer.cels[insertAt]);
    layer.cels[insertAt] = { type: "inbetween", canvas: createCanvas(state.project.width, state.project.height) };
    state.onion.enabled = true;
    goToFrame(insertAt);
    markDirty();
    showToast(`In-Between ready on F${insertAt + 1} (Onion Skin ON)`);
  }

  function clearActiveCel() {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
    layer.cels[state.currentFrame] = { type: "key", canvas: createCanvas(state.project.width, state.project.height) };
    renderAllUI();
    markDirty();
    showToast("Cleared active cel");
  }

  function insertBlankCut() {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
    layer.cels[state.currentFrame] = { type: "blank" };
    renderAllUI();
    markDirty();
  }

  function adjustHold(delta) {
    const layer = prepareActiveLayerForEdit();
    if (!layer) return;
    const curF = state.currentFrame;
    if (delta > 0) {
      // Shift entries after currentFrame right by 1
      const maxF = Math.min(120, state.project.frameCount + 1);
      for (let f = maxF - 1; f > curF + 1; f--) {
        if (layer.cels[f - 1]) layer.cels[f] = layer.cels[f - 1];
        else delete layer.cels[f];
      }
      delete layer.cels[curF + 1];
      if (state.project.frameCount < 120) state.project.frameCount++;
    } else if (state.project.frameCount > 2) {
      for (let f = curF + 1; f < state.project.frameCount - 1; f++) {
        if (layer.cels[f + 1]) layer.cels[f] = layer.cels[f + 1];
        else delete layer.cels[f];
      }
      delete layer.cels[state.project.frameCount - 1];
    }
    renderTimeline();
    renderDisplay();
    markDirty();
  }

  /* ---------------- FX Panel Sync ---------------- */

  function syncFxControlsFromState() {
    const fx = state.fx;
    $("fxEnabledCheck").checked = fx.enabled;
    $("cameraPresetSelect").value = fx.cameraPreset;
    $("cameraAmountRange").value = fx.cameraAmount;
    $("cameraAmountVal").textContent = `${fx.cameraAmount}%`;
    $("fxBloomRange").value = fx.bloom;
    $("fxBloomVal").textContent = `${fx.bloom}%`;
    $("fxGrainRange").value = fx.grain;
    $("fxGrainVal").textContent = `${fx.grain}%`;
    $("fxVignetteRange").value = fx.vignette;
    $("fxVignetteVal").textContent = `${fx.vignette}%`;
    $("fxGradeSelect").value = fx.grade;
    $("fxLetterboxCheck").checked = !!fx.letterbox;
    $("fxHalftoneOverlayCheck").checked = !!fx.halftoneOverlay;
  }

  /* ---------------- Storyboard & Color Sheet Views ---------------- */

  function ensureSampleThumbnails() {
    state.storyboard.forEach(card => {
      if (card.thumb) return;
      if (card.sampleKey === lastSampleKey) {
        card.thumb = renderThumbnailDataUrl(Math.min(4, state.project.frameCount - 1), 320, 180);
      } else if (card.sampleKey) {
        // Generate quick preview without disrupting active state
        const snap = {
          project: { ...state.project },
          fx: { ...state.fx },
          activeLayerId: state.activeLayerId,
          currentFrame: state.currentFrame
        };
        const tempCut = Samples.build(card.sampleKey);
        state.project = { ...state.project, ...tempCut };
        state.fx = { ...state.fx, ...tempCut.fx };
        card.thumb = renderThumbnailDataUrl(Math.min(5, tempCut.frameCount - 1), 320, 180);
        state.project = snap.project;
        state.fx = snap.fx;
        state.activeLayerId = snap.activeLayerId;
        state.currentFrame = snap.currentFrame;
      }
    });
  }

  function renderStoryboardView() {
    ensureSampleThumbnails();
    const grid = $("storyboardGrid");
    grid.innerHTML = state.storyboard.map((card, i) => `
      <article class="sb-card ${card.sampleKey === lastSampleKey ? "is-active" : ""}" data-i="${i}">
        <div class="sb-card-top">
          <span class="sb-cut-id">${card.id}</span>
          <span class="sb-duration">${card.durationSec}s · ${card.shotType}</span>
        </div>
        <div class="sb-thumb" data-act="open" title="Click to load this cut onto the animation desk">
          ${card.thumb ? `<img src="${card.thumb}" alt="${card.id}">` : ""}
          <span class="sb-shot-tag">${card.camera}</span>
        </div>
        <div class="sb-body">
          <div class="sb-row">
            <select class="sb-select" data-field="shotType">
              ${["ELS", "LS", "MS", "MCU", "CU / ACT", "ECU", "INS / HUD"].map(t => `<option value="${t}" ${card.shotType === t ? "selected" : ""}>${t}</option>`).join("")}
            </select>
            <input class="sb-input" type="number" step="0.1" min="0.2" data-field="durationSec" value="${card.durationSec}" title="Duration in seconds">
          </div>
          <input class="sb-input" data-field="camera" value="${card.camera}" placeholder="Camera direction...">
          <textarea class="sb-textarea" data-field="action" placeholder="Action / staging description...">${card.action}</textarea>
          <input class="sb-input" data-field="dialogue" value="${card.dialogue}" placeholder="Dialogue / SE note...">
        </div>
        <div class="sb-card-footer">
          <button class="mini-btn accent" data-act="open">Open in Desk</button>
          <button class="mini-btn danger" data-act="del">Remove</button>
        </div>
      </article>
    `).join("");

    grid.querySelectorAll(".sb-card").forEach(el => {
      const i = Number(el.dataset.i);
      const card = state.storyboard[i];
      el.querySelectorAll("[data-field]").forEach(inp => {
        inp.onchange = () => {
          card[inp.dataset.field] = inp.type === "number" ? Number(inp.value) : inp.value;
          markDirty();
        };
      });
      el.querySelectorAll("[data-act='open']").forEach(btn => {
        btn.onclick = () => {
          if (card.sampleKey) loadSampleCut(card.sampleKey);
          switchView("studio");
        };
      });
      el.querySelector("[data-act='del']").onclick = () => {
        if (state.storyboard.length <= 1) return;
        state.storyboard.splice(i, 1);
        renderStoryboardView();
      };
    });
  }

  function renderColorSheetView() {
    const grid = $("colorSheetGrid");
    grid.innerHTML = state.colorRoles.map((role, i) => {
      const ramp = computeCelRamp(role.base);
      return `
        <div class="cs-card" data-i="${i}">
          <div class="cs-card-head">
            <input class="cs-name-input" value="${role.name}">
            <button class="mini-btn danger" data-act="del">×</button>
          </div>
          <div class="cs-base-row">
            <input type="color" value="${role.base.toLowerCase()}">
            <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted)">BASE: ${role.base.toUpperCase()}</span>
          </div>
          <div class="cs-ramp">
            ${ramp.map(c => `
              <button class="ramp-chip" data-hex="${c.hex}" title="${c.jp} (${c.hex}) — click to pick">
                <div class="ramp-chip-color" style="background:${c.hex}"></div>
                <span class="ramp-chip-label">${c.label}</span>
              </button>
            `).join("")}
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll(".cs-card").forEach(el => {
      const i = Number(el.dataset.i);
      const role = state.colorRoles[i];
      el.querySelector(".cs-name-input").onchange = (e) => { role.name = e.target.value; markDirty(); };
      el.querySelector("input[type='color']").oninput = (e) => {
        role.base = e.target.value.toUpperCase();
        renderColorSheetView();
        markDirty();
      };
      el.querySelector("[data-act='del']").onclick = () => {
        state.colorRoles.splice(i, 1);
        renderColorSheetView();
      };
      el.querySelectorAll(".ramp-chip").forEach(btn => {
        btn.onclick = () => {
          setPrimaryColor(btn.dataset.hex, true);
          showToast(`Picked ${role.name} (${btn.dataset.hex})`);
        };
      });
    });
  }

  function switchView(view) {
    state.viewMode = view;
    document.querySelectorAll(".ws-tab").forEach(b => b.classList.toggle("active", b.dataset.view === view));
    $("viewStudio").classList.toggle("active", view === "studio");
    $("viewStoryboard").classList.toggle("active", view === "storyboard");
    $("viewManga").classList.toggle("active", view === "manga");
    $("viewColors").classList.toggle("active", view === "colors");
    if (view === "studio") {
      setTimeout(fitCanvasToViewport, 20);
    } else if (view === "storyboard") {
      renderStoryboardView();
    } else if (view === "manga") {
      if (window.SakugaManga) window.SakugaManga.onShow();
    } else if (view === "colors") {
      renderColorSheetView();
    }
  }

  /* ---------------- Modals ---------------- */

  function openModal(title, html) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = html;
    els.modalOverlay.classList.remove("hidden");
  }

  function closeModal() {
    els.modalOverlay.classList.add("hidden");
  }

  function openSamplesModal() {
    const cardsHtml = Samples.list.map(s => `
      <button class="sample-card" data-key="${s.key}">
        <div class="sample-card-title"><span>${s.title}</span><span class="sample-card-jp">${s.jp}</span></div>
        <div class="sample-card-desc">${s.desc}</div>
        <div class="sample-card-meta">${s.meta}</div>
      </button>
    `).join("");

    openModal("Cuts & New Studio Project", `
      <div class="modal-grid">${cardsHtml}</div>
      <div class="pane-divider"></div>
      <div style="font-size:11.5px;font-weight:700;color:var(--text-muted)">Custom Blank Cut Settings</div>
      <div class="form-grid">
        <label class="form-field"><span>Cut Title</span><input id="newCutTitle" value="EP01 · Cut 04 — New Scene"></label>
        <label class="form-field"><span>Aspect Preset</span>
          <select id="newCutRes">
            <option value="1280x720">16:9 HD TV (1280×720)</option>
            <option value="1280x536">2.39:1 Cinema (1280×536)</option>
            <option value="960x720">4:3 Classic OVA (960×720)</option>
            <option value="800x800">1:1 Social Loop (800×800)</option>
          </select>
        </label>
        <label class="form-field"><span>Frame Rate (FPS)</span>
          <select id="newCutFps"><option value="24">24 fps (On 1s)</option><option value="12" selected>12 fps (On 2s)</option><option value="8">8 fps (On 3s)</option></select>
        </label>
        <label class="form-field"><span>Length (Frames)</span><input id="newCutLen" type="number" min="4" max="96" value="16"></label>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px">
        <button class="top-btn" id="btnOpenJsonInside">Import .sakuga.json</button>
        <button class="top-btn btn-accent" id="btnCreateCustomCut">Create Blank Cut</button>
      </div>
    `);

    els.modalBody.querySelectorAll(".sample-card").forEach(btn => {
      btn.onclick = () => {
        loadSampleCut(btn.dataset.key);
        switchView("studio");
        closeModal();
      };
    });

    $("btnCreateCustomCut").onclick = () => {
      const [w, h] = $("newCutRes").value.split("x").map(Number);
      const cut = Samples.build("blank", {
        title: $("newCutTitle").value.trim() || "New Cut",
        width: w,
        height: h,
        fps: Number($("newCutFps").value),
        frameCount: Math.max(4, Math.min(96, Number($("newCutLen").value) || 16))
      });
      Samples.applyCutToState(cut);
      lastSampleKey = "blank";
      state.onion.enabled = true;
      syncCanvasResolution();
      renderAllUI();
      closeModal();
      showToast(`Created ${cut.title}`);
    };

    $("btnOpenJsonInside").onclick = () => {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = ".json,application/json";
      inp.onchange = () => {
        const file = inp.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          Export.loadProjectJson(String(reader.result)).then(() => {
            syncCanvasResolution();
            renderAllUI();
            closeModal();
            showToast(`Opened ${file.name}`);
          }).catch(err => showToast("Import failed: " + err.message));
        };
        reader.readAsText(file);
      };
      inp.click();
    };
  }

  function openExportModal() {
    openModal("Export Studio Output (書き出し)", `
      <div class="export-option">
        <div class="export-option-text"><strong>Animated Video (.webm)</strong><span>Full playback with Camera Motion, Bloom &amp; Color Grade baked in</span></div>
        <button class="top-btn btn-accent" id="expWebm">Render WebM</button>
      </div>
      <div id="webmProgressWrap" class="hidden">
        <div class="progress-bar-wrap"><div id="webmProgressFill" class="progress-bar-fill"></div></div>
        <div id="webmProgressLabel" style="font-size:10.5px;color:var(--text-muted);margin-top:4px;font-family:var(--font-mono)">Rendering 0%</div>
      </div>
      <div class="export-option">
        <div class="export-option-text"><strong>Sprite Sheet PNG</strong><span>All ${state.project.frameCount} frames packed in a crisp grid sheet</span></div>
        <div style="display:flex;gap:5px"><button class="top-btn" id="expSpriteAlpha">Transparent</button><button class="top-btn" id="expSprite">Composite</button></div>
      </div>
      <div class="export-option">
        <div class="export-option-text"><strong>Current Frame PNG (F${state.currentFrame + 1})</strong><span>Export full-resolution frame or clean transparent cel</span></div>
        <div style="display:flex;gap:5px"><button class="top-btn" id="expPngAlpha">Cel PNG</button><button class="top-btn" id="expPng">Full PNG</button></div>
      </div>
      <div class="export-option">
        <div class="export-option-text"><strong>PNG Frame Sequence</strong><span>Downloads every frame individually (f001.png…f${String(state.project.frameCount).padStart(3, "0")}.png)</span></div>
        <button class="top-btn" id="expSeq">Export All</button>
      </div>
      <div class="export-option">
        <div class="export-option-text"><strong>Project File (.sakuga.json)</strong><span>Lossless backup of all layers, cels, timeline holds, FX &amp; storyboard</span></div>
        <div style="display:flex;gap:5px"><button class="top-btn" id="expImportJson">Open</button><button class="top-btn" id="expSaveJson">Save</button></div>
      </div>
    `);

    $("expWebm").onclick = () => {
      $("webmProgressWrap").classList.remove("hidden");
      $("expWebm").disabled = true;
      Export.exportWebM(
        (pct) => {
          $("webmProgressFill").style.width = `${pct}%`;
          $("webmProgressLabel").textContent = `Rendering frames… ${pct}%`;
        },
        () => {
          $("expWebm").disabled = false;
          $("webmProgressLabel").textContent = "Download ready!";
          showToast("WebM video exported!");
        },
        (err) => {
          $("expWebm").disabled = false;
          showToast("WebM failed: " + err);
        }
      );
    };
    $("expSprite").onclick = () => { Export.exportSpriteSheetPng(false); showToast("Sprite sheet exported!"); };
    $("expSpriteAlpha").onclick = () => { Export.exportSpriteSheetPng(true); showToast("Transparent sprite sheet exported!"); };
    $("expPng").onclick = () => { Export.exportCurrentFramePng(false); showToast("Frame PNG exported!"); };
    $("expPngAlpha").onclick = () => { Export.exportCurrentFramePng(true); showToast("Transparent cel PNG exported!"); };
    $("expSeq").onclick = () => { Export.exportSequencePngs(); showToast(`Exporting ${state.project.frameCount} PNG frames…`); };
    $("expSaveJson").onclick = () => { Export.exportProjectJson(); showToast("Project saved (.sakuga.json)"); };
    $("expImportJson").onclick = () => {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = ".json,application/json";
      inp.onchange = () => {
        const f = inp.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          Export.loadProjectJson(String(r.result)).then(() => {
            syncCanvasResolution();
            renderAllUI();
            closeModal();
            showToast(`Loaded ${f.name}`);
          }).catch(e => showToast("Import failed: " + e.message));
        };
        r.readAsText(f);
      };
      inp.click();
    };
  }

  function openShortcutsModal() {
    const items = [
      ["B", "G-Pen Ink"], ["P", "Genga Pencil"],
      ["M", "Maru-Pen Detail"], ["W", "Cel Wash Marker"],
      ["E", "Eraser"], ["G", "Cel Paint Bucket"],
      ["T", "Screentone Brush"], ["S", "Speed Lines Stamp"],
      ["L / U / C", "Line / Box / Oval"], ["V", "Move Active Cel"],
      ["I", "Eyedropper"], ["H / Middle-Drag", "Pan Canvas"],
      ["Space", "Play / Pause"], ["← / → or , / .", "Step Prev / Next Frame"],
      ["O", "Toggle Onion Skin"], ["F", "Flip View Horizontally"],
      ["X", "Swap Primary / Secondary"], ["[ / ]", "Brush Size − / +"],
      ["Ctrl+Z / Ctrl+Y", "Undo / Redo"], ["0", "Reset Zoom & Desk"]
    ];
    openModal("Studio Keyboard Shortcuts", `
      <div class="shortcut-grid">
        ${items.map(([k, desc]) => `<div class="shortcut-row"><span>${desc}</span><kbd class="kbd">${k}</kbd></div>`).join("")}
      </div>
    `);
  }

  function openCueModal(frameIdx) {
    const cur = state.project.cues[frameIdx] || "";
    openModal(`Sound / SE Cue — Frame ${frameIdx + 1}`, `
      <p style="margin:0;color:var(--text-muted);font-size:11.5px">Attach a synthesized studio sound effect cue to frame ${frameIdx + 1}. Plays automatically during preview.</p>
      <div class="modal-grid">
        ${SE_CUES.map(c => `
          <button class="sample-card" data-cue="${c.id}" style="${cur === c.id ? "border-color:var(--accent)" : ""}">
            <div class="sample-card-title"><span>${c.icon} ${c.label}</span><span class="sample-card-jp">${cur === c.id ? "ACTIVE" : "TEST"}</span></div>
          </button>
        `).join("")}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button class="top-btn" id="btnRemoveCue">Remove Cue</button>
      </div>
    `);
    els.modalBody.querySelectorAll("[data-cue]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.cue;
        state.project.cues[frameIdx] = id;
        state.audio.playCue(id);
        renderTimeline();
        markDirty();
        closeModal();
        showToast(`Cue "${id}" set on Frame ${frameIdx + 1}`);
      };
    });
    $("btnRemoveCue").onclick = () => {
      delete state.project.cues[frameIdx];
      renderTimeline();
      markDirty();
      closeModal();
    };
  }

  function loadSampleCut(key) {
    stopPlayback();
    const cut = Samples.build(key);
    Samples.applyCutToState(cut);
    lastSampleKey = key;
    if (key === "blank") state.onion.enabled = true;
    syncCanvasResolution();
    renderAllUI();
    showToast(`Loaded "${cut.title}"`);
  }

  /* ---------------- Wire Event Listeners ---------------- */

  function bindEvents() {
    // Workspace Tabs
    document.querySelectorAll(".ws-tab").forEach(btn => {
      btn.onclick = () => switchView(btn.dataset.view);
    });

    // Inspector Tabs
    document.querySelectorAll(".insp-tab").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll(".insp-tab").forEach(b => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".insp-pane").forEach(p => p.classList.remove("active"));
        const map = { layers: "inspLayers", color: "inspColor", fx: "inspFx" };
        $(map[btn.dataset.insp]).classList.add("active");
      };
    });

    // Timeline view toggle
    document.querySelectorAll(".tl-mode-btn").forEach(btn => {
      btn.onclick = () => {
        state.timelineMode = btn.dataset.tl;
        document.querySelectorAll(".tl-mode-btn").forEach(b => b.classList.toggle("active", b === btn));
        $("tlHorizontalWrap").classList.toggle("active", state.timelineMode === "timeline");
        $("tlXSheetWrap").classList.toggle("active", state.timelineMode === "xsheet");
      };
    });

    // Topbar actions
    els.projectTitleInput.onchange = () => {
      state.project.title = els.projectTitleInput.value.trim() || "Untitled Cut";
      syncCanvasResolution();
      markDirty();
    };
    $("btnUndo").onclick = () => { if (state.undo()) { renderAllUI(); showToast("Undo"); } };
    $("btnRedo").onclick = () => { if (state.redo()) { renderAllUI(); showToast("Redo"); } };
    $("btnSamples").onclick = openSamplesModal;
    $("btnExport").onclick = openExportModal;
    $("btnShortcuts").onclick = openShortcutsModal;
    $("btnThemeToggle").onclick = () => {
      document.body.classList.toggle("theme-light");
      markDirty();
    };
    $("modalCloseBtn").onclick = closeModal;
    els.modalOverlay.addEventListener("click", (e) => {
      if (e.target === els.modalOverlay) closeModal();
    });

    // Left tool rail
    document.querySelectorAll(".tool-btn").forEach(btn => {
      btn.onclick = () => setTool(btn.dataset.tool);
    });
    document.querySelectorAll(".lead-dot").forEach(btn => {
      btn.onclick = () => setPrimaryColor(btn.dataset.color, true);
    });
    $("swapColorBtn").onclick = () => {
      const tmp = state.color;
      state.color = state.secondaryColor;
      state.secondaryColor = tmp;
      setPrimaryColor(state.color, false);
    };
    $("primaryColorWell").onclick = () => {
      document.querySelector(".insp-tab[data-insp='color']").click();
    };

    // Brush context strip
    $("brushSizeRange").oninput = (e) => {
      state.brush.size = Number(e.target.value);
      $("brushSizeVal").textContent = `${state.brush.size}px`;
    };
    $("brushOpacityRange").oninput = (e) => {
      state.brush.opacity = Number(e.target.value) / 100;
      $("brushOpacityVal").textContent = `${e.target.value}%`;
    };
    $("brushSmoothRange").oninput = (e) => {
      state.brush.smooth = Number(e.target.value);
      $("brushSmoothVal").textContent = e.target.value;
    };
    $("btnSymmetry").onclick = () => {
      state.brush.symmetry = !state.brush.symmetry;
      $("btnSymmetry").classList.toggle("active", state.brush.symmetry);
      renderDisplay();
    };
    $("btnClearCel").onclick = clearActiveCel;
    $("btnFlipCelH").onclick = () => {
      const layer = prepareActiveLayerForEdit();
      if (!layer) return;
      const res = resolveCel(layer, state.currentFrame);
      if (!res) return;
      state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      flipCanvasHorizontal(cel.canvas);
      renderDisplay();
      renderLayerList();
      markDirty();
    };

    // Canvas Viewport Pointer + Wheel zoom
    els.viewport.addEventListener("pointerdown", onPointerDown);
    els.viewport.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    els.viewport.addEventListener("pointerleave", () => { els.brushCursor.style.display = "none"; });
    els.viewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      state.view.zoom = Math.max(0.25, Math.min(5, state.view.zoom * factor));
      applyViewportTransform();
    }, { passive: false });

    // HUD buttons
    $("btnZoomIn").onclick = () => { state.view.zoom = Math.min(5, state.view.zoom * 1.18); applyViewportTransform(); };
    $("btnZoomOut").onclick = () => { state.view.zoom = Math.max(0.25, state.view.zoom * 0.84); applyViewportTransform(); };
    $("btnZoomReset").onclick = () => { state.view.zoom = 1; state.view.panX = 0; state.view.panY = 0; applyViewportTransform(); };
    $("btnRotateLeft").onclick = () => { state.view.rotation -= 15; applyViewportTransform(); };
    $("btnRotateRight").onclick = () => { state.view.rotation += 15; applyViewportTransform(); };
    $("btnRotateReset").onclick = () => { state.view.rotation = 0; applyViewportTransform(); };
    $("btnViewFlip").onclick = () => { state.view.flipH = !state.view.flipH; applyViewportTransform(); };
    $("btnGuides").onclick = () => { state.guides = !state.guides; renderDisplay(); };
    $("btnOnionSkin").onclick = () => { state.onion.enabled = !state.onion.enabled; renderDisplay(); renderTimeline(); };
    $("paperTintSelect").onchange = (e) => { state.project.paperTint = e.target.value; renderDisplay(); markDirty(); };

    // Layer controls
    $("btnAddLayer").onclick = () => {
      const idx = state.project.layers.length + 1;
      const l = makeLayer(`Cel ${idx}`, { color: LAYER_COLORS[idx % LAYER_COLORS.length] });
      state.project.layers.push(l);
      state.activeLayerId = l.id;
      renderLayerList();
      renderTimeline();
      renderDisplay();
      markDirty();
    };
    $("btnDupLayer").onclick = () => {
      const src = state.getActiveLayer();
      if (!src) return;
      const cels = {};
      Object.keys(src.cels).forEach(k => {
        const e = src.cels[k];
        if (e.type === "blank") cels[k] = { type: "blank" };
        else if (e.canvas) cels[k] = { type: e.type, canvas: cloneCanvas(e.canvas) };
      });
      const dup = makeLayer(src.name + " Copy", { opacity: src.opacity, blend: src.blend, color: src.color, cels });
      state.project.layers.push(dup);
      state.activeLayerId = dup.id;
      renderLayerList();
      renderTimeline();
      renderDisplay();
      markDirty();
    };
    $("btnDelLayer").onclick = () => {
      if (state.project.layers.length <= 1) {
        showToast("Keep at least one cel layer.");
        return;
      }
      const idx = state.project.layers.findIndex(l => l.id === state.activeLayerId);
      if (idx === -1) return;
      state.project.layers.splice(idx, 1);
      state.activeLayerId = state.project.layers[Math.max(0, idx - 1)].id;
      renderLayerList();
      renderTimeline();
      renderDisplay();
      markDirty();
    };
    $("layerBlendSelect").onchange = (e) => {
      const l = state.getActiveLayer();
      if (l) { l.blend = e.target.value; renderDisplay(); markDirty(); }
    };
    $("layerOpacityRange").oninput = (e) => {
      const l = state.getActiveLayer();
      if (l) {
        l.opacity = Number(e.target.value) / 100;
        $("layerOpacityVal").textContent = `${e.target.value}%`;
        renderDisplay();
      }
    };

    // Quick cel tools
    $("btnNewKeyCel").onclick = newKeyCel;
    $("btnDupCel").onclick = duplicateCelNext;
    $("btnInbetween").onclick = insertInbetweenFrame;
    $("btnClearHold").onclick = insertBlankCut;
    $("btnStampFocus").onclick = () => {
      const layer = prepareActiveLayerForEdit();
      if (!layer) return;
      state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      drawSpeedLines(cel.canvas.getContext("2d"), state.project.width, state.project.height, state.project.width / 2, state.project.height / 2, "radial", state.color);
      state.audio.playCue("whoosh");
      renderAllUI();
      markDirty();
    };
    $("btnImpactFrame").onclick = () => {
      const layer = prepareActiveLayerForEdit();
      if (!layer) return;
      state.pushUndo(layer.id, state.currentFrame, layer.cels[state.currentFrame]);
      const cel = ensureEditableCel(layer, state.currentFrame, state.project.width, state.project.height, true, "key");
      drawSpeedLines(cel.canvas.getContext("2d"), state.project.width, state.project.height, state.project.width / 2, state.project.height / 2, "impact", "#ffffff");
      state.audio.playCue("impact");
      renderAllUI();
      markDirty();
      showToast("Impact flash frame created!");
    };

    // Onion skin
    $("onionEnabledCheck").onchange = (e) => { state.onion.enabled = e.target.checked; renderDisplay(); renderTimeline(); };
    $("onionPrevRange").oninput = (e) => { state.onion.prevCount = Number(e.target.value); $("onionPrevVal").textContent = `${e.target.value}f`; renderDisplay(); renderTimeline(); };
    $("onionNextRange").oninput = (e) => { state.onion.nextCount = Number(e.target.value); $("onionNextVal").textContent = `${e.target.value}f`; renderDisplay(); renderTimeline(); };
    $("onionOpacityRange").oninput = (e) => { state.onion.opacity = Number(e.target.value) / 100; $("onionOpacityVal").textContent = `${e.target.value}%`; renderDisplay(); };

    // Color tab
    $("nativeColorInput").oninput = (e) => setPrimaryColor(e.target.value, false);
    $("hexColorInput").onchange = (e) => {
      let val = e.target.value.trim();
      if (!val.startsWith("#")) val = "#" + val;
      setPrimaryColor(val, true);
    };
    $("btnGenCelRamp").onclick = () => {
      renderCelRamp();
      showToast("Computed cool-shifted anime cel ramp!");
    };
    $("palettePresetSelect").onchange = (e) => {
      state.palettePreset = e.target.value;
      renderPaletteSwatches();
      markDirty();
    };
    $("btnSaveSwatch").onclick = () => {
      setPrimaryColor(state.color, true);
      showToast(`Pinned ${state.color}`);
    };

    // FX & Camera tab
    $("fxEnabledCheck").onchange = (e) => { state.fx.enabled = e.target.checked; renderDisplay(); };
    $("cameraPresetSelect").onchange = (e) => { state.fx.cameraPreset = e.target.value; renderDisplay(); };
    $("cameraAmountRange").oninput = (e) => { state.fx.cameraAmount = Number(e.target.value); $("cameraAmountVal").textContent = `${e.target.value}%`; renderDisplay(); };
    $("fxBloomRange").oninput = (e) => { state.fx.bloom = Number(e.target.value); $("fxBloomVal").textContent = `${e.target.value}%`; renderDisplay(); };
    $("fxGrainRange").oninput = (e) => { state.fx.grain = Number(e.target.value); $("fxGrainVal").textContent = `${e.target.value}%`; renderDisplay(); };
    $("fxVignetteRange").oninput = (e) => { state.fx.vignette = Number(e.target.value); $("fxVignetteVal").textContent = `${e.target.value}%`; renderDisplay(); };
    $("fxGradeSelect").onchange = (e) => { state.fx.grade = e.target.value; renderDisplay(); };
    $("fxLetterboxCheck").onchange = (e) => { state.fx.letterbox = e.target.checked; renderDisplay(); };
    $("fxHalftoneOverlayCheck").onchange = (e) => { state.fx.halftoneOverlay = e.target.checked; renderDisplay(); };
    $("soundClickCheck").onchange = (e) => { state.sound.click = e.target.checked; };
    $("soundAutoFxCheck").onchange = (e) => { state.sound.autoFx = e.target.checked; };
    $("cutMemoInput").onchange = (e) => { state.project.memo = e.target.value; markDirty(); };

    $("btnLoadAudio").onclick = () => $("audioFileInput").click();
    $("audioFileInput").onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const name = state.audio.loadAudioFile(file);
      const info = $("audioTrackInfo");
      info.classList.remove("hidden");
      info.innerHTML = `<span>♪ ${name}</span><button class="mini-btn" id="btnRemoveAudio">×</button>`;
      $("btnRemoveAudio").onclick = () => {
        state.audio.clearCustomAudio();
        info.classList.add("hidden");
      };
      showToast(`Audio track loaded: ${name}`);
    };

    // Transport & Timeline controls
    $("btnFirstFrame").onclick = () => goToFrame(0);
    $("btnPrevFrame").onclick = () => goToFrame((state.currentFrame - 1 + state.project.frameCount) % state.project.frameCount);
    $("btnPlayPause").onclick = togglePlayback;
    $("btnNextFrame").onclick = () => goToFrame((state.currentFrame + 1) % state.project.frameCount);
    $("btnLastFrame").onclick = () => goToFrame(state.project.frameCount - 1);
    $("btnLoopToggle").onclick = () => {
      state.loop = !state.loop;
      $("btnLoopToggle").classList.toggle("active", state.loop);
    };
    $("fpsSelect").onchange = (e) => {
      state.project.fps = Number(e.target.value);
      syncCanvasResolution();
      renderTimeline();
      updateReadouts();
      markDirty();
    };
    $("frameCountInput").onchange = (e) => {
      state.project.frameCount = Math.max(2, Math.min(120, Number(e.target.value) || 16));
      if (state.currentFrame >= state.project.frameCount) state.currentFrame = state.project.frameCount - 1;
      renderTimeline();
      updateReadouts();
      markDirty();
    };
    $("btnHoldMinus").onclick = () => adjustHold(-1);
    $("btnHoldPlus").onclick = () => adjustHold(1);
    $("btnAddFrame").onclick = () => {
      if (state.project.frameCount < 120) {
        state.project.frameCount++;
        goToFrame(state.project.frameCount - 1);
        markDirty();
      }
    };
    $("btnAddCue").onclick = () => openCueModal(state.currentFrame);

    // Sync vertical scroll between timeline headers & tracks
    $("tlGridScroll").addEventListener("scroll", (e) => {
      els.tlTrackHeaders.scrollTop = e.target.scrollTop;
    });

    // Storyboard buttons
    $("btnSbAddCard").onclick = () => {
      const nextId = `CUT ${String(state.storyboard.length + 1).padStart(2, "0")}`;
      state.storyboard.push({
        id: nextId,
        shotType: "MS",
        durationSec: 1.5,
        camera: "Static Tripod",
        action: "Describe staging, character motion, and key poses...",
        dialogue: "",
        sampleKey: "blank",
        thumb: null
      });
      renderStoryboardView();
    };
    $("btnSbSyncActive").onclick = () => {
      const card = state.storyboard.find(c => c.sampleKey === lastSampleKey) || state.storyboard[0];
      if (card) {
        card.thumb = renderThumbnailDataUrl(state.currentFrame, 320, 180);
        renderStoryboardView();
        showToast(`Synced ${card.id} thumbnail from Frame ${state.currentFrame + 1}`);
      }
    };
    $("btnSbExportPng").onclick = () => {
      Export.exportStoryboardSheetPng();
      showToast("Exporting Storyboard Sheet PNG…");
    };

    // Color Sheet buttons
    $("btnColorAddRole").onclick = () => {
      state.colorRoles.push({ name: "New Part", base: state.color });
      renderColorSheetView();
    };
    $("btnColorApplyPalette").onclick = () => {
      const added = [];
      state.colorRoles.forEach(r => {
        computeCelRamp(r.base).forEach(c => added.push(c.hex));
      });
      state.recentColors = [...new Set([...added, ...state.recentColors])].slice(0, 16);
      switchView("studio");
      document.querySelector(".insp-tab[data-insp='color']").click();
      renderPaletteSwatches();
      showToast("Color sheet ramps sent to Desk!");
    };

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) { if (state.redo()) renderAllUI(); }
        else { if (state.undo()) renderAllUI(); }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === "y") {
        e.preventDefault();
        if (state.redo()) renderAllUI();
        return;
      }
      if (key === " ") {
        e.preventDefault();
        if (!e.repeat) togglePlayback();
        return;
      }
      if (key === "b") setTool("gpen");
      else if (key === "p") setTool("pencil");
      else if (key === "m") setTool("maru");
      else if (key === "w") setTool("marker");
      else if (key === "e") setTool("eraser");
      else if (key === "g") setTool("fill");
      else if (key === "t") setTool("tone");
      else if (key === "s") setTool("speedline");
      else if (key === "l") setTool("line");
      else if (key === "u") setTool("rect");
      else if (key === "c") setTool("ellipse");
      else if (key === "v") setTool("move");
      else if (key === "i") setTool("eyedropper");
      else if (key === "h") setTool("hand");
      else if (key === "o") { state.onion.enabled = !state.onion.enabled; renderDisplay(); renderTimeline(); }
      else if (key === "f") { state.view.flipH = !state.view.flipH; applyViewportTransform(); }
      else if (key === "x") $("swapColorBtn").click();
      else if (key === "0") $("btnZoomReset").click();
      else if (key === "?") openShortcutsModal();
      else if (key === "[" || key === "]") {
        state.brush.size = Math.max(1, Math.min(120, state.brush.size + (key === "]" ? 2 : -2)));
        $("brushSizeRange").value = state.brush.size;
        $("brushSizeVal").textContent = `${state.brush.size}px`;
      } else if (e.key === "ArrowLeft" || e.key === ",") {
        goToFrame((state.currentFrame - 1 + state.project.frameCount) % state.project.frameCount);
      } else if (e.key === "ArrowRight" || e.key === ".") {
        goToFrame((state.currentFrame + 1) % state.project.frameCount);
      } else if (e.key === "Home") goToFrame(0);
      else if (e.key === "End") goToFrame(state.project.frameCount - 1);
      else if (e.key === "Delete") clearActiveCel();
      else if (e.key === "Escape") closeModal();
    });

    window.addEventListener("resize", fitCanvasToViewport);
  }

  /* ---------------- Boot Studio ---------------- */

  function init() {
    // Restore lightweight UI preferences
    try {
      const saved = JSON.parse(localStorage.getItem("sakuga_prefs_v1") || "null");
      if (saved) {
        if (saved.themeLight) document.body.classList.add("theme-light");
        if (saved.palettePreset && PALETTES[saved.palettePreset]) state.palettePreset = saved.palettePreset;
        if (Array.isArray(saved.recentColors) && saved.recentColors.length) state.recentColors = saved.recentColors;
        if (Array.isArray(saved.colorRoles) && saved.colorRoles.length) state.colorRoles = saved.colorRoles;
      }
    } catch (_) {}

    bindEvents();
    setTool("gpen");

    // Load default flagship sample cut immediately so the desk is alive!
    const cut = Samples.build("rooftop");
    Samples.applyCutToState(cut);
    lastSampleKey = "rooftop";
    syncCanvasResolution();
    renderAllUI();

    // Generate Storyboard active card thumbnail cleanly
    if (state.storyboard[0]) {
      state.storyboard[0].thumb = renderThumbnailDataUrl(0, 320, 180);
    }

    // Pre-initialize Manga Panel Composer demo page
    if (window.SakugaManga) {
      window.SakugaManga.init();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
