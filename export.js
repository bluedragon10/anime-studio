/* =========================================================
   SAKUGA STUDIO — Export, Save/Load & Storyboard Sheet PNG
   Zero-dependency local exports (PNG, Sprite Sheet, WebM, JSON)
   ========================================================= */

(function () {
  "use strict";

  const { state, createCanvas, makeLayer } = window.SakugaState;
  const { compositeFrame } = window.SakugaRenderer;

  function triggerDownload(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function safeSlug(str) {
    return (str || "sakuga-cut").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sakuga-cut";
  }

  function exportCurrentFramePng(transparent = false) {
    const w = state.project.width;
    const h = state.project.height;
    const c = createCanvas(w, h);
    compositeFrame(c.getContext("2d"), state.currentFrame, {
      transparent,
      showOnion: false,
      applyFx: !transparent && state.fx.enabled,
      applyCamera: !transparent && state.fx.enabled
    });
    const suffix = transparent ? "cel-transparent" : `f${String(state.currentFrame + 1).padStart(2, "0")}`;
    triggerDownload(c.toDataURL("image/png"), `${safeSlug(state.project.title)}-${suffix}.png`);
  }

  function exportSpriteSheetPng(transparent = false) {
    const n = state.project.frameCount;
    const cols = Math.min(n, Math.ceil(Math.sqrt(n * 1.4)));
    const rows = Math.ceil(n / cols);
    const scale = n > 24 ? 0.25 : 0.35;
    const tw = Math.round(state.project.width * scale);
    const th = Math.round(state.project.height * scale);

    const sheet = createCanvas(cols * tw, rows * th);
    const sctx = sheet.getContext("2d");
    const tmp = createCanvas(state.project.width, state.project.height);
    const tctx = tmp.getContext("2d");

    for (let f = 0; f < n; f++) {
      compositeFrame(tctx, f, {
        transparent,
        showOnion: false,
        applyFx: !transparent && state.fx.enabled,
        applyCamera: !transparent && state.fx.enabled
      });
      const col = f % cols;
      const row = Math.floor(f / cols);
      sctx.drawImage(tmp, col * tw, row * th, tw, th);
    }

    triggerDownload(sheet.toDataURL("image/png"), `${safeSlug(state.project.title)}-spritesheet-${cols}x${rows}.png`);
  }

  function exportSequencePngs() {
    const n = state.project.frameCount;
    const tmp = createCanvas(state.project.width, state.project.height);
    const tctx = tmp.getContext("2d");
    let i = 0;
    const step = () => {
      if (i >= n) return;
      compositeFrame(tctx, i, {
        transparent: false,
        showOnion: false,
        applyFx: state.fx.enabled,
        applyCamera: state.fx.enabled
      });
      triggerDownload(tmp.toDataURL("image/png"), `${safeSlug(state.project.title)}-f${String(i + 1).padStart(3, "0")}.png`);
      i++;
      setTimeout(step, 160);
    };
    step();
  }

  /**
   * Renders & records the full animated cut as a real .webm video using MediaRecorder.
   */
  function exportWebM(onProgress, onDone, onError) {
    if (typeof MediaRecorder === "undefined") {
      onError && onError("MediaRecorder is not supported in this browser.");
      return;
    }

    const w = state.project.width;
    const h = state.project.height;
    const fps = state.project.fps;
    const total = state.project.frameCount;

    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");

    const mimeCandidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm"
    ];
    const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || "";

    let recorder;
    try {
      const stream = canvas.captureStream(fps);
      recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6000000 } : undefined);
    } catch (err) {
      onError && onError(String(err));
      return;
    }

    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${safeSlug(state.project.title)}.webm`);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onDone && onDone();
    };

    recorder.start();
    let frame = 0;
    const frameMs = Math.max(24, Math.round(1000 / fps));

    const drawNext = () => {
      if (frame >= total) {
        setTimeout(() => recorder.stop(), frameMs + 80);
        return;
      }
      compositeFrame(ctx, frame, {
        transparent: false,
        showOnion: false,
        applyFx: state.fx.enabled,
        applyCamera: state.fx.enabled
      });
      onProgress && onProgress(Math.round(((frame + 1) / total) * 100));
      frame++;
      setTimeout(drawNext, frameMs);
    };
    drawNext();
  }

  function serializeProject() {
    return JSON.stringify({
      app: "sakuga-studio",
      version: 1,
      savedAt: new Date().toISOString(),
      project: {
        title: state.project.title,
        width: state.project.width,
        height: state.project.height,
        fps: state.project.fps,
        frameCount: state.project.frameCount,
        memo: state.project.memo,
        paperTint: state.project.paperTint,
        frameMemos: state.project.frameMemos,
        cues: state.project.cues,
        layers: state.project.layers.map(layer => {
          const cels = {};
          Object.keys(layer.cels).forEach(k => {
            const entry = layer.cels[k];
            if (!entry) return;
            if (entry.type === "blank") {
              cels[k] = { type: "blank" };
            } else if (entry.canvas) {
              cels[k] = { type: entry.type || "key", dataUrl: entry.canvas.toDataURL("image/png") };
            }
          });
          return {
            id: layer.id,
            name: layer.name,
            visible: layer.visible,
            locked: layer.locked,
            opacity: layer.opacity,
            blend: layer.blend,
            color: layer.color,
            cels
          };
        })
      },
      fx: state.fx,
      storyboard: state.storyboard,
      colorRoles: state.colorRoles,
      manga: window.SakugaManga ? window.SakugaManga.serialize() : null
    });
  }

  function exportProjectJson() {
    const json = serializeProject();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    triggerDownload(url, `${safeSlug(state.project.title)}.sakuga.json`);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function loadProjectJson(jsonText) {
    return new Promise((resolve, reject) => {
      try {
        const data = JSON.parse(jsonText);
        if (!data.project || !Array.isArray(data.project.layers)) {
          throw new Error("Invalid Sakuga project file.");
        }
        const p = data.project;
        const imgJobs = [];

        const layers = p.layers.map(raw => {
          const l = makeLayer(raw.name, {
            id: raw.id,
            visible: raw.visible,
            locked: raw.locked,
            opacity: raw.opacity,
            blend: raw.blend,
            color: raw.color,
            cels: {}
          });
          Object.keys(raw.cels || {}).forEach(k => {
            const entry = raw.cels[k];
            if (entry.type === "blank") {
              l.cels[k] = { type: "blank" };
            } else if (entry.dataUrl) {
              const job = new Promise((res) => {
                const img = new Image();
                img.onload = () => {
                  const c = createCanvas(p.width || 1280, p.height || 720);
                  c.getContext("2d").drawImage(img, 0, 0);
                  l.cels[k] = { type: entry.type || "key", canvas: c };
                  res();
                };
                img.onerror = () => res();
                img.src = entry.dataUrl;
              });
              imgJobs.push(job);
            }
          });
          return l;
        });

        Promise.all(imgJobs).then(() => {
          state.project.title = p.title || "Imported Cut";
          state.project.width = p.width || 1280;
          state.project.height = p.height || 720;
          state.project.fps = p.fps || 12;
          state.project.frameCount = p.frameCount || 16;
          state.project.memo = p.memo || "";
          state.project.paperTint = p.paperTint || "white";
          state.project.frameMemos = p.frameMemos || {};
          state.project.cues = p.cues || {};
          state.project.layers = layers;
          state.activeLayerId = layers[layers.length - 1]?.id || null;
          state.currentFrame = 0;
          if (data.fx) Object.assign(state.fx, data.fx);
          if (Array.isArray(data.storyboard)) state.storyboard = data.storyboard;
          if (Array.isArray(data.colorRoles)) state.colorRoles = data.colorRoles;
          if (data.manga && window.SakugaManga) window.SakugaManga.hydrate(data.manga);
          state.history.undo.length = 0;
          state.history.redo.length = 0;
          resolve();
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  function exportStoryboardSheetPng() {
    const cards = state.storyboard;
    const w = 1280;
    const rowH = 220;
    const h = 110 + Math.max(1, cards.length) * rowH;
    const c = createCanvas(w, h);
    const ctx = c.getContext("2d");

    // Authentic clean white/cream Japanese Storyboard paper!
    ctx.fillStyle = "#faf7f0";
    ctx.fillRect(0, 0, w, h);

    // Header bar
    ctx.fillStyle = "#1b1d24";
    ctx.fillRect(0, 0, w, 78);
    ctx.fillStyle = "#f0485e";
    ctx.fillRect(0, 74, w, 4);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px Segoe UI, sans-serif";
    ctx.fillText("SAKUGA STUDIO  —  絵コンテ / STORYBOARD SHEET", 36, 48);
    ctx.fillStyle = "#a5b0c7";
    ctx.font = "16px Consolas, monospace";
    ctx.fillText(state.project.title, 820, 46);

    // Column titles
    ctx.fillStyle = "#33394a";
    ctx.font = "bold 13px Consolas, monospace";
    ctx.fillText("CUT / TIME", 40, 100);
    ctx.fillText("PICTURE (画面)", 180, 100);
    ctx.fillText("ACTION & CAMERA (内容)", 530, 100);
    ctx.fillText("DIALOGUE / SE (セリフ)", 940, 100);

    const drawCard = (card, i) => new Promise((res) => {
      const y = 114 + i * rowH;
      ctx.strokeStyle = "#2b3040";
      ctx.lineWidth = 2;
      ctx.strokeRect(28, y, w - 56, rowH - 16);
      ctx.beginPath();
      ctx.moveTo(158, y); ctx.lineTo(158, y + rowH - 16);
      ctx.moveTo(514, y); ctx.lineTo(514, y + rowH - 16);
      ctx.moveTo(920, y); ctx.lineTo(920, y + rowH - 16);
      ctx.stroke();

      ctx.fillStyle = "#e03c4e";
      ctx.font = "bold 22px Consolas, monospace";
      ctx.fillText(card.id, 44, y + 48);
      ctx.fillStyle = "#2b3040";
      ctx.font = "14px Consolas, monospace";
      ctx.fillText(`${card.shotType}`, 44, y + 84);
      ctx.fillText(`${card.durationSec}s`, 44, y + 114);

      const drawWrapped = (text, x, startY, maxW, lineH) => {
        const words = String(text || "").split(" ");
        let line = "";
        let cy = startY;
        for (const wd of words) {
          const test = line + wd + " ";
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line.trim(), x, cy);
            line = wd + " ";
            cy += lineH;
          } else {
            line = test;
          }
        }
        if (line.trim()) ctx.fillText(line.trim(), x, cy);
      };

      ctx.fillStyle = "#1d2029";
      ctx.font = "bold 13px Consolas, monospace";
      ctx.fillText(`CAM: ${card.camera}`, 532, y + 36);
      ctx.font = "14px Segoe UI, sans-serif";
      drawWrapped(card.action, 532, y + 66, 368, 22);
      ctx.fillStyle = "#394052";
      drawWrapped(card.dialogue, 938, y + 48, 300, 22);

      if (card.thumb) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 174, y + 18, 324, 182 - 14);
          res();
        };
        img.onerror = () => res();
        img.src = card.thumb;
      } else {
        ctx.fillStyle = "#e4dfd2";
        ctx.fillRect(174, y + 18, 324, 168);
        res();
      }
    });

    Promise.all(cards.map(drawCard)).then(() => {
      triggerDownload(c.toDataURL("image/png"), `${safeSlug(state.project.title)}-storyboard.png`);
    });
  }

  window.SakugaExport = {
    exportCurrentFramePng,
    exportSpriteSheetPng,
    exportSequencePngs,
    exportWebM,
    exportProjectJson,
    loadProjectJson,
    serializeProject,
    exportStoryboardSheetPng
  };
})();
