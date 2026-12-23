(() => {
  "use strict";

  // =========================================================================
  // PHYSICAL CONSTANTS (exact millimeters)
  // Polaroid: Photo 8.0 x 8.0 cm | Card 9.0 x 10.0 cm | Margins 0.5/0.5/1.5 cm
  // Foto 3x4: Photo 3.0 x 4.0 cm | Borderless (sem borda)
  // =========================================================================
  const SPEC = {
    A4_W_MM: 210,
    A4_H_MM: 297,
    CARD_W_MM: 90,
    CARD_H_MM: 100,
    PHOTO_MM: 80,
    MARGIN_TOP_MM: 5,
    MARGIN_SIDE_MM: 5,
    MARGIN_BOTTOM_MM: 15,
    PHOTO_3X4_W_MM: 30,
    PHOTO_3X4_H_MM: 40,
    TOP_MARGIN_3X4_MM: 12,
    EXPORT_DPI: 300,
    PREVIEW_SHEET_DPI: 120,
    MM_PER_INCH: 25.4,
  };

  const FILTERS = {
    none: "none",
    warm: "contrast(1.03) saturate(0.92) sepia(0.11) brightness(1.02)",
    bw: "grayscale(1) contrast(1.08)",
  };

  const BUILTIN_CAPTION_FONTS = [
    {
      id: "caveat",
      label: "Manuscrita",
      family: '"Caveat", "Segoe Print", cursive',
      weight: 500,
      sizeScale: 1.08,
    },
    {
      id: "dancing",
      label: "Caligrafia",
      family: '"Dancing Script", "Brush Script MT", cursive',
      weight: 600,
      sizeScale: 1.0,
    },
    {
      id: "pacifico",
      label: "Retrô",
      family: '"Pacifico", "Comic Sans MS", cursive',
      weight: 400,
      sizeScale: 0.84,
    },
    {
      id: "marker",
      label: "Canetinha",
      family: '"Permanent Marker", "Segoe Print", cursive',
      weight: 400,
      sizeScale: 0.82,
    },
    {
      id: "typewriter",
      label: "Máquina",
      family: '"Special Elite", "Courier New", monospace',
      weight: 400,
      sizeScale: 0.78,
    },
    {
      id: "editorial",
      label: "Editorial",
      family: '"Playfair Display", Georgia, serif',
      weight: 500,
      sizeScale: 0.84,
    },
    {
      id: "modern",
      label: "Moderna",
      family: '"Archivo", "Segoe UI", sans-serif',
      weight: 600,
      sizeScale: 0.78,
    },
  ];

  const CAPTION_SIZE_MM = {
    sm: 4.4,
    md: 5.5,
    lg: 6.7,
  };

  const CAPTION_EDITOR_PX = {
    sm: 16,
    md: 20,
    lg: 24,
  };

  // =========================================================================
  // APPLICATION STATE
  // =========================================================================
  const state = {
    mode: "polaroid", // "polaroid" | "3x4"
    photos: [], // { id, name, srcUrl, img, zoom, panX, panY, rotation, caption, copies }
    view: "editor", // "editor" | "preview"
    perPage: 4, // Polaroid: 4 | 6
    perPage3x4: 36, // 3x4: 36 (6x6) | 30 (5x6)
    cutGuide: "dashed", // "dashed" | "corners" | "none"
    gapMm: 4, // 0 | 2 | 4
    frameColor: "#FFFFFF",
    photoFilter: "none",
    showCaptions: true,
    captionFontId: "caveat",
    captionSize: "md", // "sm" | "md" | "lg"
    captionColor: "auto", // "auto" | hex
    customFonts: [], // { id, fileName, label, family, weight, sizeScale, isCustom: true }
    nextId: 1,
    activePrintUrls: [],
  };

  // =========================================================================
  // DOM REFERENCES
  // =========================================================================
  const dom = {
    fileInput: document.getElementById("file-input"),
    dropzone: document.getElementById("dropzone"),
    emptyState: document.getElementById("empty-state"),
    editorView: document.getElementById("editor-view"),
    previewView: document.getElementById("preview-view"),
    polaroidGrid: document.getElementById("polaroid-grid"),
    a4Container: document.getElementById("a4-sheets-container"),
    printRoot: document.getElementById("print-root"),

    topbarSpecBadge: document.getElementById("topbar-spec-badge"),
    bpPolaroid: document.getElementById("bp-polaroid"),
    bp3x4: document.getElementById("bp-3x4"),
    emptyHeading: document.getElementById("empty-heading"),
    emptyDescription: document.getElementById("empty-description"),

    tabEditor: document.getElementById("tab-editor"),
    tabPreview: document.getElementById("tab-preview"),
    photoCountPill: document.getElementById("photo-count-pill"),
    sheetCountPill: document.getElementById("sheet-count-pill"),

    btnAddPhotos: document.getElementById("btn-add-photos"),
    btnChooseFiles: document.getElementById("btn-choose-files"),
    btnClearAll: document.getElementById("btn-clear-all"),
    btnBackEditor: document.getElementById("btn-back-editor"),
    btnSavePdfTop: document.getElementById("btn-save-pdf-top"),
    btnSavePdf: document.getElementById("btn-save-pdf"),
    btnPrintTop: document.getElementById("btn-print-top"),
    btnPrint: document.getElementById("btn-print"),
    btnDownloadSheets: document.getElementById("btn-download-sheets"),
    btnDownloadAll: document.getElementById("btn-download-all"),

    appVersionPill: document.getElementById("app-version-pill"),
    btnCheckUpdate: document.getElementById("btn-check-update"),
    btnCheckUpdateLabel: document.getElementById("btn-check-update-label"),
    updateBanner: document.getElementById("update-banner"),
    updateBannerTitle: document.getElementById("update-banner-title"),
    updateBannerNotes: document.getElementById("update-banner-notes"),
    updateProgressWrap: document.getElementById("update-progress-wrap"),
    updateProgressFill: document.getElementById("update-progress-fill"),
    updateProgressLabel: document.getElementById("update-progress-label"),
    btnInstallUpdate: document.getElementById("btn-install-update"),
    btnDismissUpdate: document.getElementById("btn-dismiss-update"),

    quickCopiesBar: document.getElementById("quick-copies-bar"),
    layoutGroupPolaroid: document.getElementById("layout-group-polaroid"),
    layoutGroup3x4: document.getElementById("layout-group-3x4"),
    polaroidOnlyControls: document.getElementById("polaroid-only-controls"),

    specLabel1: document.getElementById("spec-label-1"),
    specVal1: document.getElementById("spec-val-1"),
    specLabel2: document.getElementById("spec-label-2"),
    specVal2: document.getElementById("spec-val-2"),
    specLabel3: document.getElementById("spec-label-3"),
    specVal3: document.getElementById("spec-val-3"),

    editorSummary: document.getElementById("editor-summary"),
    previewSummary: document.getElementById("preview-summary"),
    previewMarginInfo: document.getElementById("preview-margin-info"),
    gapValueLabel: document.getElementById("gap-value-label"),
    gapNote: document.getElementById("gap-note"),
    toggleCaptions: document.getElementById("toggle-captions"),
    captionOptionsPanel: document.getElementById("caption-options-panel"),
    captionFontGrid: document.getElementById("caption-font-grid"),
    btnImportFont: document.getElementById("btn-import-font"),
    fontFileInput: document.getElementById("font-file-input"),
    batchCaptionInput: document.getElementById("batch-caption-input"),
    btnApplyBatchCaption: document.getElementById("btn-apply-batch-caption"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;

  // =========================================================================
  // MATH & GEOMETRY HELPERS
  // =========================================================================
  function is3x4Mode() {
    return state.mode === "3x4";
  }

  function getPhotoAspect() {
    return is3x4Mode()
      ? SPEC.PHOTO_3X4_W_MM / SPEC.PHOTO_3X4_H_MM
      : 1;
  }

  function getActivePerPage() {
    return is3x4Mode() ? state.perPage3x4 : state.perPage;
  }

  function pxPerMm(dpi) {
    return dpi / SPEC.MM_PER_INCH;
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function getPanBounds(item) {
    const img = item.img;
    const rotated = item.rotation % 180 !== 0;
    const effW = rotated ? img.naturalHeight : img.naturalWidth;
    const effH = rotated ? img.naturalWidth : img.naturalHeight;
    const boxAspect = getPhotoAspect();

    // Base cover scale for a box of width = boxAspect, height = 1
    const baseScale = Math.max(boxAspect / effW, 1 / effH);
    const relW = (effW * baseScale * item.zoom) / boxAspect;
    const relH = effH * baseScale * item.zoom;

    return {
      maxX: Math.max(0, (relW - 1) / 2),
      maxY: Math.max(0, (relH - 1) / 2),
    };
  }

  function clampPhotoPan(item) {
    const bounds = getPanBounds(item);
    item.panX = clamp(item.panX, -bounds.maxX, bounds.maxX);
    item.panY = clamp(item.panY, -bounds.maxY, bounds.maxY);
  }

  function getExpandedPrintItems() {
    const expanded = [];
    state.photos.forEach((item) => {
      const count = Math.max(1, item.copies || 1);
      for (let i = 0; i < count; i++) {
        expanded.push(item);
      }
    });
    return expanded;
  }

  function getTotalPrintUnits() {
    return state.photos.reduce((sum, item) => sum + Math.max(1, item.copies || 1), 0);
  }

  function getSheetLayout(gapMm = state.gapMm) {
    if (is3x4Mode()) {
      const cols = state.perPage3x4 === 30 ? 5 : 6;
      const rows = 6;
      const slotW = SPEC.PHOTO_3X4_W_MM;
      const slotH = SPEC.PHOTO_3X4_H_MM;
      const gridW = cols * slotW + (cols - 1) * gapMm;
      const marginX = (SPEC.A4_W_MM - gridW) / 2;
      const marginY = SPEC.TOP_MARGIN_3X4_MM;

      const slots = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          slots.push({
            xMm: marginX + c * (slotW + gapMm),
            yMm: marginY + r * (slotH + gapMm),
            wMm: slotW,
            hMm: slotH,
            rotated: false,
          });
        }
      }

      return {
        cols,
        rows,
        rotated: false,
        slotW,
        slotH,
        marginX,
        marginY,
        topAligned: true,
        slots,
      };
    }

    const isSix = state.perPage === 6;
    const cols = 2;
    const rows = isSix ? 3 : 2;
    const rotated = isSix;
    const slotW = rotated ? SPEC.CARD_H_MM : SPEC.CARD_W_MM;
    const slotH = rotated ? SPEC.CARD_W_MM : SPEC.CARD_H_MM;
    const gridW = cols * slotW + (cols - 1) * gapMm;
    const gridH = rows * slotH + (rows - 1) * gapMm;
    const marginX = (SPEC.A4_W_MM - gridW) / 2;
    const marginY = (SPEC.A4_H_MM - gridH) / 2;

    const slots = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        slots.push({
          xMm: marginX + c * (slotW + gapMm),
          yMm: marginY + r * (slotH + gapMm),
          wMm: slotW,
          hMm: slotH,
          rotated,
        });
      }
    }

    return {
      cols,
      rows,
      rotated,
      slotW,
      slotH,
      marginX,
      marginY,
      topAligned: false,
      slots,
    };
  }

  function getTotalSheets() {
    const totalUnits = getTotalPrintUnits();
    if (totalUnits === 0) return 0;
    return Math.ceil(totalUnits / getActivePerPage());
  }

  function isDarkFrame(hex) {
    return hex.toLowerCase() === "#1a1918";
  }

  function formatMm(val) {
    return val.toFixed(1).replace(".", ",") + " mm";
  }

  // =========================================================================
  // CANVAS RENDERING ENGINE (Single source of truth for preview, PNG & Print)
  // =========================================================================
  function drawCroppedPhoto(ctx, item, x, y, w, h) {
    const img = item.img;
    const rotated = item.rotation % 180 !== 0;
    const effW = rotated ? img.naturalHeight : img.naturalWidth;
    const effH = rotated ? img.naturalWidth : img.naturalHeight;
    const scale = Math.max(w / effW, h / effH) * item.zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const filterValue = FILTERS[state.photoFilter] || "none";
    if (filterValue !== "none" && "filter" in ctx) {
      ctx.filter = filterValue;
    }

    ctx.translate(
      x + w / 2 + item.panX * w,
      y + h / 2 + item.panY * h
    );
    ctx.rotate((item.rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }

  function drawItemCard(ctx, item, ppm) {
    if (is3x4Mode()) {
      const w = SPEC.PHOTO_3X4_W_MM * ppm;
      const h = SPEC.PHOTO_3X4_H_MM * ppm;
      drawCroppedPhoto(ctx, item, 0, 0, w, h);
      return;
    }

    const cardW = SPEC.CARD_W_MM * ppm;
    const cardH = SPEC.CARD_H_MM * ppm;
    const photoX = SPEC.MARGIN_SIDE_MM * ppm;
    const photoY = SPEC.MARGIN_TOP_MM * ppm;
    const photoSize = SPEC.PHOTO_MM * ppm;

    // 1. Paper frame
    ctx.fillStyle = state.frameColor;
    ctx.fillRect(0, 0, cardW, cardH);

    // 2. 8x8 cm photo
    drawCroppedPhoto(ctx, item, photoX, photoY, photoSize, photoSize);

    // 3. Optional caption inside the 1.5 cm bottom chin
    if (state.showCaptions && item.caption && item.caption.trim()) {
      const font = getActiveCaptionFont();
      const baseMm = CAPTION_SIZE_MM[state.captionSize] || CAPTION_SIZE_MM.md;
      const fontSize = Math.round(baseMm * (font.sizeScale || 1) * ppm);
      ctx.save();
      ctx.font = `${font.weight || 500} ${fontSize}px ${font.family}`;
      ctx.fillStyle = getEffectiveCaptionColor();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const captionCenterY =
        (SPEC.MARGIN_TOP_MM + SPEC.PHOTO_MM + SPEC.MARGIN_BOTTOM_MM * 0.52) *
        ppm;
      ctx.fillText(item.caption.trim(), cardW / 2, captionCenterY, photoSize);
      ctx.restore();
    }
  }

  function drawCutGuides(ctx, x, y, w, h, ppm, guideType) {
    if (guideType === "none") return;

    ctx.save();
    ctx.strokeStyle =
      !is3x4Mode() && isDarkFrame(state.frameColor)
        ? "rgba(28, 25, 21, 0.55)"
        : "#9c9489";
    ctx.lineWidth = Math.max(1, 0.22 * ppm);

    if (guideType === "dashed") {
      const dashLen = is3x4Mode() ? 1.6 * ppm : 2.2 * ppm;
      const dashGap = is3x4Mode() ? 1.4 * ppm : 1.8 * ppm;
      ctx.setLineDash([dashLen, dashGap]);
      ctx.strokeRect(x, y, w, h);
    } else if (guideType === "corners") {
      const arm = (is3x4Mode() ? 2.2 : 3.2) * ppm;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x, y + arm);
      ctx.lineTo(x, y);
      ctx.lineTo(x + arm, y);
      // Top-right
      ctx.moveTo(x + w - arm, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + arm);
      // Bottom-right
      ctx.moveTo(x + w, y + h - arm);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w - arm, y + h);
      // Bottom-left
      ctx.moveTo(x + arm, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + h - arm);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderA4SheetToCanvas(canvas, pagePhotos, dpi) {
    const ppm = pxPerMm(dpi);
    const widthPx = Math.round(SPEC.A4_W_MM * ppm);
    const heightPx = Math.round(SPEC.A4_H_MM * ppm);

    canvas.width = widthPx;
    canvas.height = heightPx;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, widthPx, heightPx);

    const layout = getSheetLayout(state.gapMm);

    pagePhotos.forEach((item, index) => {
      const slot = layout.slots[index];
      if (!slot) return;

      const xPx = slot.xMm * ppm;
      const yPx = slot.yMm * ppm;
      const wPx = slot.wMm * ppm;
      const hPx = slot.hMm * ppm;

      ctx.save();
      if (slot.rotated) {
        ctx.translate(xPx + wPx, yPx);
        ctx.rotate(Math.PI / 2);
      } else {
        ctx.translate(xPx, yPx);
      }
      drawItemCard(ctx, item, ppm);
      ctx.restore();

      drawCutGuides(ctx, xPx, yPx, wPx, hPx, ppm, state.cutGuide);
    });
  }

  function renderSingleItemCanvas(item, dpi = SPEC.EXPORT_DPI) {
    const ppm = pxPerMm(dpi);
    const wMm = is3x4Mode() ? SPEC.PHOTO_3X4_W_MM : SPEC.CARD_W_MM;
    const hMm = is3x4Mode() ? SPEC.PHOTO_3X4_H_MM : SPEC.CARD_H_MM;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(wMm * ppm);
    canvas.height = Math.round(hMm * ppm);
    const ctx = canvas.getContext("2d");
    drawItemCard(ctx, item, ppm);
    return canvas;
  }

  // =========================================================================
  // CARD PREVIEW CANVAS RENDERING
  // =========================================================================
  function renderCardPreview(cardEl, item) {
    const canvas = cardEl.querySelector(".polaroid-canvas");
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const displayW = Math.max(200, Math.round(canvas.clientWidth || 240));
    const displayH = is3x4Mode()
      ? Math.round((displayW * 4) / 3)
      : displayW;

    const targetW = Math.round(displayW * dpr);
    const targetH = Math.round(displayH * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, targetW, targetH);
    drawCroppedPhoto(ctx, item, 0, 0, targetW, targetH);
  }

  function renderAllEditorCanvases() {
    const cards = dom.polaroidGrid.querySelectorAll(".polaroid-item");
    cards.forEach((cardEl) => {
      const id = Number(cardEl.dataset.id);
      const item = state.photos.find((p) => p.id === id);
      if (item) {
        applyFrameAppearanceToCard(cardEl);
        renderCardPreview(cardEl, item);
      }
    });
  }

  function applyFrameAppearanceToCard(cardEl) {
    const frame = cardEl.querySelector(".polaroid-frame");
    const win = cardEl.querySelector(".polaroid-window");
    const captionWrap = cardEl.querySelector(".polaroid-caption-wrap");
    const mode3x4 = is3x4Mode();

    if (frame) {
      frame.classList.toggle("mode-3x4", mode3x4);
      if (!mode3x4) {
        const font = getActiveCaptionFont();
        const editorPx = Math.round(
          (CAPTION_EDITOR_PX[state.captionSize] || CAPTION_EDITOR_PX.md) *
            (font.sizeScale || 1)
        );
        frame.style.setProperty("--frame-bg", state.frameColor);
        frame.style.setProperty("--caption-font", font.family);
        frame.style.setProperty("--caption-weight", String(font.weight || 500));
        frame.style.setProperty("--caption-size", `${editorPx}px`);
        frame.style.setProperty("--caption-ink", getEffectiveCaptionColor());
        if (isDarkFrame(state.frameColor)) {
          frame.style.setProperty(
            "--caption-placeholder",
            "rgba(244, 241, 236, 0.45)"
          );
        } else {
          frame.style.setProperty(
            "--caption-placeholder",
            "rgba(92, 85, 76, 0.42)"
          );
        }
      }
    }

    if (win) {
      win.classList.toggle("mode-3x4", mode3x4);
    }

    if (captionWrap) {
      captionWrap.hidden = mode3x4 || !state.showCaptions;
    }
  }

  // =========================================================================
  // UI RENDERING: EDITOR GRID & A4 PREVIEW
  // =========================================================================
  function createPolaroidCardElement(item, index) {
    const wrapper = document.createElement("article");
    wrapper.className = "polaroid-item";
    wrapper.dataset.id = String(item.id);

    const numLabel = String(index + 1).padStart(2, "0");
    const mode3x4 = is3x4Mode();
    const downloadTitle = mode3x4
      ? "Baixar esta foto 3×4 cm (300 DPI)"
      : "Baixar esta Polaroid 9×10 cm (300 DPI)";

    wrapper.innerHTML = `
      <div class="polaroid-item-head">
        <span class="item-index" title="${escapeHtml(item.name)}">#${numLabel} · ${escapeHtml(item.name)}</span>
        <div class="item-head-actions">
          <button type="button" class="icon-btn" data-action="rotate" title="Girar 90°" aria-label="Girar foto 90 graus">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M16 10a6 6 0 1 1-1.76-4.24" />
              <path d="M16 4v3.5h-3.5" />
            </svg>
          </button>
          <button type="button" class="icon-btn" data-action="reset" title="Centralizar foto" aria-label="Centralizar enquadramento">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="10" cy="10" r="3" />
              <path d="M10 3v2M10 15v2M3 10h2M15 10h2" />
            </svg>
          </button>
          <button type="button" class="icon-btn" data-action="duplicate" title="Duplicar foto para novo recorte" aria-label="Duplicar foto">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <rect x="7" y="7" width="9" height="9" rx="1.5" />
              <path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" />
            </svg>
          </button>
          <button type="button" class="icon-btn" data-action="download" title="${downloadTitle}" aria-label="Baixar imagem individual">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M10 4v8.5" />
              <path d="M6.5 9.5L10 13l3.5-3.5" />
              <path d="M4 15.5h12" />
            </svg>
          </button>
          <button type="button" class="icon-btn danger" data-action="remove" title="Remover foto" aria-label="Remover foto">
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>
      </div>

      <div class="polaroid-frame ${mode3x4 ? "mode-3x4" : ""}">
        <div class="polaroid-window ${mode3x4 ? "mode-3x4" : ""}" title="Arraste para ajustar o enquadramento">
          <canvas class="polaroid-canvas"></canvas>
          <div class="crop-grid" aria-hidden="true"></div>
        </div>
        <div class="polaroid-caption-wrap" ${!mode3x4 && state.showCaptions ? "" : "hidden"}>
          <input
            type="text"
            class="polaroid-caption-input"
            maxlength="42"
            placeholder="Escreva uma legenda..."
            value="${escapeHtml(item.caption)}"
            aria-label="Legenda da polaroid"
          />
        </div>
      </div>

      <div class="polaroid-controls">
        <div class="control-slider-row">
          <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" style="color: var(--ink-tertiary); flex-shrink:0;">
            <circle cx="8" cy="8" r="5" />
            <line x1="12" y1="12" x2="15.5" y2="15.5" />
          </svg>
          <input
            type="range"
            class="zoom-slider"
            min="100"
            max="260"
            step="1"
            value="${Math.round(item.zoom * 100)}"
            aria-label="Zoom da foto"
          />
          <span class="zoom-label">${Math.round(item.zoom * 100)}%</span>
        </div>

        <div class="copies-row">
          <span class="copies-label">Cópias na folha</span>
          <div class="copies-stepper">
            <button type="button" class="stepper-btn" data-action="copies-dec" aria-label="Diminuir cópias" ${item.copies <= 1 ? "disabled" : ""}>−</button>
            <span class="copies-value">${item.copies}×</span>
            <button type="button" class="stepper-btn" data-action="copies-inc" aria-label="Aumentar cópias" ${item.copies >= 36 ? "disabled" : ""}>+</button>
          </div>
        </div>
      </div>
    `;

    bindCardInteractions(wrapper, item);
    applyFrameAppearanceToCard(wrapper);
    return wrapper;
  }

  function bindCardInteractions(cardEl, item) {
    const windowEl = cardEl.querySelector(".polaroid-window");
    const slider = cardEl.querySelector(".zoom-slider");
    const zoomLabel = cardEl.querySelector(".zoom-label");
    const captionInput = cardEl.querySelector(".polaroid-caption-input");
    const copiesValueEl = cardEl.querySelector(".copies-value");
    const decBtn = cardEl.querySelector('[data-action="copies-dec"]');
    const incBtn = cardEl.querySelector('[data-action="copies-inc"]');

    // Drag to pan inside the photo window
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startPanX = 0;
    let startPanY = 0;

    windowEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startPanX = item.panX;
      startPanY = item.panY;
      windowEl.classList.add("is-panning");
      windowEl.setPointerCapture(e.pointerId);
    });

    windowEl.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const boxW = windowEl.clientWidth || 240;
      const boxH = windowEl.clientHeight || 240;
      const dx = (e.clientX - startX) / boxW;
      const dy = (e.clientY - startY) / boxH;
      item.panX = startPanX + dx;
      item.panY = startPanY + dy;
      clampPhotoPan(item);
      renderCardPreview(cardEl, item);
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      windowEl.classList.remove("is-panning");
      if (windowEl.hasPointerCapture(e.pointerId)) {
        windowEl.releasePointerCapture(e.pointerId);
      }
    };

    windowEl.addEventListener("pointerup", endDrag);
    windowEl.addEventListener("pointercancel", endDrag);

    // Double-click to center
    windowEl.addEventListener("dblclick", () => {
      item.zoom = 1;
      item.panX = 0;
      item.panY = 0;
      slider.value = "100";
      zoomLabel.textContent = "100%";
      renderCardPreview(cardEl, item);
    });

    // Zoom slider
    slider.addEventListener("input", () => {
      item.zoom = Number(slider.value) / 100;
      zoomLabel.textContent = `${slider.value}%`;
      clampPhotoPan(item);
      renderCardPreview(cardEl, item);
    });

    // Caption text
    captionInput.addEventListener("input", () => {
      item.caption = captionInput.value;
    });

    function updateCopiesUI() {
      copiesValueEl.textContent = `${item.copies}×`;
      decBtn.disabled = item.copies <= 1;
      incBtn.disabled = item.copies >= 36;
      syncUI();
    }

    // Action buttons
    cardEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === "rotate") {
        item.rotation = (item.rotation + 90) % 360;
        clampPhotoPan(item);
        renderCardPreview(cardEl, item);
      } else if (action === "reset") {
        item.zoom = 1;
        item.panX = 0;
        item.panY = 0;
        item.rotation = 0;
        slider.value = "100";
        zoomLabel.textContent = "100%";
        renderCardPreview(cardEl, item);
      } else if (action === "duplicate") {
        duplicatePhoto(item);
      } else if (action === "download") {
        downloadSingleItem(item);
      } else if (action === "remove") {
        removePhoto(item.id);
      } else if (action === "copies-dec") {
        item.copies = Math.max(1, item.copies - 1);
        updateCopiesUI();
      } else if (action === "copies-inc") {
        item.copies = Math.min(36, item.copies + 1);
        updateCopiesUI();
      }
    });
  }

  function rebuildEditorGrid() {
    dom.polaroidGrid.innerHTML = "";
    dom.polaroidGrid.classList.toggle("mode-3x4", is3x4Mode());

    const fragment = document.createDocumentFragment();

    state.photos.forEach((item, index) => {
      fragment.appendChild(createPolaroidCardElement(item, index));
    });

    const addTile = document.createElement("button");
    addTile.type = "button";
    addTile.className = `add-more-tile ${is3x4Mode() ? "mode-3x4" : ""}`;
    addTile.innerHTML = `
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
      <span>Adicionar mais fotos</span>
    `;
    addTile.addEventListener("click", () => dom.fileInput.click());
    fragment.appendChild(addTile);

    dom.polaroidGrid.appendChild(fragment);

    requestAnimationFrame(() => {
      renderAllEditorCanvases();
    });
  }

  function rebuildA4Preview() {
    dom.a4Container.innerHTML = "";
    const expanded = getExpandedPrintItems();
    const perPage = getActivePerPage();
    const totalSheets = getTotalSheets();
    const layout = getSheetLayout();

    let orientationLabel;
    if (is3x4Mode()) {
      orientationLabel = `3×4 cm sem borda (${layout.cols}×${layout.rows}, até ${perPage}/folha)`;
    } else {
      orientationLabel = layout.rotated
        ? "6 por folha (giradas 90°)"
        : "4 por folha (em pé)";
    }

    dom.previewSummary.textContent =
      totalSheets === 1
        ? `1 folha A4 · ${orientationLabel}`
        : `${totalSheets} folhas A4 · ${orientationLabel}`;

    dom.previewMarginInfo.textContent = layout.topAligned
      ? `Margens: ${formatMm(layout.marginX)} laterais · ${formatMm(layout.marginY)} topo`
      : `Margens: ${formatMm(layout.marginX)} laterais · ${formatMm(layout.marginY)} topo/base`;

    for (let s = 0; s < totalSheets; s++) {
      const start = s * perPage;
      const pagePhotos = expanded.slice(start, start + perPage);

      const wrapper = document.createElement("div");
      wrapper.className = "a4-sheet-wrapper";

      const header = document.createElement("div");
      header.className = "a4-sheet-header";
      header.innerHTML = `
        <span><strong>Folha ${s + 1} de ${totalSheets}</strong> · ${pagePhotos.length} ${pagePhotos.length === 1 ? "foto" : "fotos"}</span>
        <span class="mono-value">A4 21,0 × 29,7 cm</span>
      `;

      const canvas = document.createElement("canvas");
      canvas.className = "a4-sheet-canvas";
      renderA4SheetToCanvas(canvas, pagePhotos, SPEC.PREVIEW_SHEET_DPI);

      wrapper.appendChild(header);
      wrapper.appendChild(canvas);
      dom.a4Container.appendChild(wrapper);
    }
  }

  function syncModeUI() {
    const mode3x4 = is3x4Mode();

    // Sync sidebar radio & empty-state mode chips
    document.querySelectorAll('input[name="photo-mode"]').forEach((r) => {
      r.checked = r.value === state.mode;
    });
    document.querySelectorAll(".mode-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.modePick === state.mode);
    });

    // Topbar badge
    dom.topbarSpecBadge.textContent = mode3x4
      ? "Foto 3×4 cm · Sem borda"
      : "Foto 8×8 cm · Cartão 9×10 cm";

    // Empty state diagram & copy
    dom.bpPolaroid.hidden = mode3x4;
    dom.bp3x4.hidden = !mode3x4;

    if (mode3x4) {
      dom.emptyHeading.textContent = "Redimensione fotos 3×4 prontas para imprimir";
      dom.emptyDescription.innerHTML =
        "Cada foto é enquadrada sem borda no tamanho exato de <strong>3 × 4 cm</strong> para documentos, crachás ou escola. Escolha quantas cópias deseja e imprima direto na folha A4.";
    } else {
      dom.emptyHeading.textContent = "Coloque suas fotos e prepare para imprimir";
      dom.emptyDescription.innerHTML =
        "Cada foto é enquadrada automaticamente no quadrado de <strong>8 × 8 cm</strong> dentro da moldura Polaroid de <strong>9 × 10 cm</strong>. Depois, arraste ou dê zoom em cada uma e imprima direto na folha A4.";
    }

    // Sidebar conditional groups
    dom.layoutGroupPolaroid.hidden = mode3x4;
    dom.layoutGroup3x4.hidden = !mode3x4;
    dom.polaroidOnlyControls.hidden = mode3x4;
    dom.quickCopiesBar.hidden = !mode3x4;

    // Spec table
    if (mode3x4) {
      dom.specLabel1.textContent = "Tamanho final";
      dom.specVal1.textContent = "3,0 × 4,0 cm";
      dom.specLabel2.textContent = "Moldura";
      dom.specVal2.textContent = "Sem borda";
      dom.specLabel3.textContent = "Pixels (300 DPI)";
      dom.specVal3.textContent = "354 × 472 px";
      dom.btnDownloadAll.textContent = "Baixar 3×4 cm";
    } else {
      dom.specLabel1.textContent = "Área da foto";
      dom.specVal1.textContent = "8,0 × 8,0 cm";
      dom.specLabel2.textContent = "Moldura total";
      dom.specVal2.textContent = "9,0 × 10,0 cm";
      dom.specLabel3.textContent = "Margens (T/L/B)";
      dom.specVal3.textContent = "0,5 / 0,5 / 1,5 cm";
      dom.btnDownloadAll.textContent = "Baixar 9×10 cm";
    }
  }

  function syncUI() {
    syncModeUI();

    const uniqueCount = state.photos.length;
    const totalUnits = getTotalPrintUnits();
    const sheets = getTotalSheets();
    const hasPhotos = uniqueCount > 0;

    // Pills & counters
    dom.photoCountPill.textContent = String(totalUnits);
    dom.photoCountPill.hidden = !hasPhotos;
    dom.sheetCountPill.textContent = String(sheets);
    dom.sheetCountPill.hidden = !hasPhotos;

    if (totalUnits !== uniqueCount) {
      dom.editorSummary.textContent = `${uniqueCount} ${uniqueCount === 1 ? "foto" : "fotos"} (${totalUnits} cópias) · ${sheets} ${sheets === 1 ? "folha A4" : "folhas A4"}`;
    } else {
      dom.editorSummary.textContent = `${uniqueCount} ${uniqueCount === 1 ? "foto" : "fotos"} · ${sheets} ${sheets === 1 ? "folha A4" : "folhas A4"}`;
    }

    // Action button disabled states
    dom.btnPrintTop.disabled = !hasPhotos;
    dom.btnPrint.disabled = !hasPhotos;
    dom.btnDownloadSheets.disabled = !hasPhotos;
    dom.btnDownloadAll.disabled = !hasPhotos;

    // Margin note in inspector
    const layout = getSheetLayout();
    dom.gapValueLabel.textContent = `${state.gapMm} mm`;
    dom.gapNote.textContent = layout.topAligned
      ? `Margem no A4: ${formatMm(layout.marginX)} nas laterais e ${formatMm(layout.marginY)} no topo.`
      : `Margem no A4: ${formatMm(layout.marginX)} nas laterais e ${formatMm(layout.marginY)} no topo/base.`;

    // View visibility
    if (!hasPhotos) {
      dom.emptyState.hidden = false;
      dom.editorView.hidden = true;
      dom.previewView.hidden = true;
    } else {
      dom.emptyState.hidden = true;
      dom.editorView.hidden = state.view !== "editor";
      dom.previewView.hidden = state.view !== "preview";
      if (state.view === "preview") {
        rebuildA4Preview();
      }
    }

    // Tab states
    dom.tabEditor.classList.toggle("active", state.view === "editor");
    dom.tabEditor.setAttribute("aria-selected", String(state.view === "editor"));
    dom.tabPreview.classList.toggle("active", state.view === "preview");
    dom.tabPreview.setAttribute("aria-selected", String(state.view === "preview"));
  }

  function setMode(newMode) {
    if (newMode !== "polaroid" && newMode !== "3x4") return;
    if (state.mode === newMode) return;
    state.mode = newMode;

    // Re-clamp framing for the new target aspect ratio
    state.photos.forEach((item) => clampPhotoPan(item));

    if (state.photos.length > 0) {
      rebuildEditorGrid();
    }
    syncUI();
  }

  // =========================================================================
  // PHOTO MANAGEMENT
  // =========================================================================
  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const srcUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, srcUrl, name: file.name });
      img.onerror = () => {
        URL.revokeObjectURL(srcUrl);
        reject(new Error(`Não foi possível abrir "${file.name}".`));
      };
      img.src = srcUrl;
    });
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length === 0) {
      showToast("Selecione arquivos de imagem (JPG, PNG ou WebP).");
      return;
    }

    let loaded = 0;
    let failed = 0;

    for (const file of files) {
      try {
        const { img, srcUrl, name } = await loadImageFile(file);
        const cleanName = name.replace(/\.[^.]+$/, "");
        state.photos.push({
          id: state.nextId++,
          name: cleanName || `Foto ${state.photos.length + 1}`,
          srcUrl,
          img,
          zoom: 1,
          panX: 0,
          panY: 0,
          rotation: 0,
          caption: "",
          copies: 1,
        });
        loaded++;
      } catch {
        failed++;
      }
    }

    if (loaded > 0) {
      rebuildEditorGrid();
      syncUI();
      const dimText = is3x4Mode() ? "3×4 cm" : "8×8 cm";
      showToast(
        loaded === 1
          ? `1 foto adicionada e enquadrada em ${dimText}.`
          : `${loaded} fotos adicionadas e enquadradas em ${dimText}.`
      );
    }

    if (failed > 0) {
      showToast(`${failed} arquivo(s) não puderam ser lidos como imagem.`);
    }
  }

  function duplicatePhoto(item) {
    const idx = state.photos.findIndex((p) => p.id === item.id);
    const copy = {
      ...item,
      id: state.nextId++,
      name: `${item.name} (cópia)`,
      copies: 1,
    };
    state.photos.splice(idx + 1, 0, copy);
    rebuildEditorGrid();
    syncUI();
    showToast("Foto duplicada para edição independente.");
  }

  function setAllCopies(count) {
    if (state.photos.length === 0) return;
    state.photos.forEach((item) => {
      item.copies = clamp(count, 1, 36);
    });
    rebuildEditorGrid();
    syncUI();
    showToast(
      count === 1
        ? "Todas as fotos definidas para 1 cópia."
        : `Todas as fotos definidas para ${count} cópias na folha.`
    );
  }

  function revokeUrlIfUnused(srcUrl) {
    const stillUsed = state.photos.some((p) => p.srcUrl === srcUrl);
    if (!stillUsed && srcUrl) {
      URL.revokeObjectURL(srcUrl);
    }
  }

  function removePhoto(id) {
    const idx = state.photos.findIndex((p) => p.id === id);
    if (idx === -1) return;
    const [removed] = state.photos.splice(idx, 1);
    revokeUrlIfUnused(removed.srcUrl);
    rebuildEditorGrid();
    syncUI();
  }

  function clearAllPhotos() {
    if (state.photos.length === 0) return;
    const urls = new Set(state.photos.map((p) => p.srcUrl));
    state.photos = [];
    urls.forEach((u) => URL.revokeObjectURL(u));
    state.view = "editor";
    rebuildEditorGrid();
    syncUI();
    showToast("Todas as fotos foram removidas.");
  }

  // =========================================================================
  // EXPORT & PRINT (300 DPI EXACT PHYSICAL DIMENSIONS)
  // =========================================================================
  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function downloadSingleItem(item) {
    const canvas = renderSingleItemCanvas(item, SPEC.EXPORT_DPI);
    const blob = await canvasToBlob(canvas);
    const safeName = slugify(item.name) || `foto-${item.id}`;
    const suffix = is3x4Mode() ? "3x4cm-300dpi.png" : "9x10cm-300dpi.png";
    triggerBlobDownload(blob, `${safeName}-${suffix}`);
    showToast(
      is3x4Mode()
        ? "Foto 3×4 baixada em 300 DPI (354×472 px)."
        : "Polaroid baixada em 300 DPI (9×10 cm)."
    );
  }

  async function downloadAllIndividuals() {
    if (state.photos.length === 0) return;
    setExportButtonsBusy(true);
    const label = is3x4Mode() ? "fotos 3×4" : "Polaroids";
    const prefix = is3x4Mode() ? "foto-3x4" : "polaroid";
    const sizeTag = is3x4Mode() ? "3x4cm" : "9x10cm";

    showToast(`Gerando ${state.photos.length} ${label} em 300 DPI...`);

    try {
      for (let i = 0; i < state.photos.length; i++) {
        const item = state.photos[i];
        const canvas = renderSingleItemCanvas(item, SPEC.EXPORT_DPI);
        const blob = await canvasToBlob(canvas);
        const num = String(i + 1).padStart(2, "0");
        const safeName = slugify(item.name) || "foto";
        triggerBlobDownload(blob, `${prefix}-${num}-${safeName}-${sizeTag}.png`);
        await wait(220);
      }
      showToast(`${state.photos.length} imagens (${is3x4Mode() ? "3×4 cm" : "9×10 cm"}) prontas!`);
    } finally {
      setExportButtonsBusy(false);
    }
  }

  async function downloadA4Sheets() {
    const expanded = getExpandedPrintItems();
    if (expanded.length === 0) return;
    const perPage = getActivePerPage();
    const totalSheets = getTotalSheets();
    const prefix = is3x4Mode() ? "foto-3x4" : "polaroid";

    setExportButtonsBusy(true);
    showToast(
      totalSheets === 1
        ? "Gerando folha A4 em 300 DPI..."
        : `Gerando ${totalSheets} folhas A4 em 300 DPI...`
    );

    try {
      const workCanvas = document.createElement("canvas");
      for (let s = 0; s < totalSheets; s++) {
        const pagePhotos = expanded.slice(s * perPage, (s + 1) * perPage);
        renderA4SheetToCanvas(workCanvas, pagePhotos, SPEC.EXPORT_DPI);
        const blob = await canvasToBlob(workCanvas);
        triggerBlobDownload(
          blob,
          `${prefix}-folha-a4-${s + 1}-de-${totalSheets}-300dpi.png`
        );
        if (s < totalSheets - 1) await wait(260);
      }
      showToast(
        totalSheets === 1
          ? "Folha A4 baixada em alta resolução (300 DPI)!"
          : `${totalSheets} folhas A4 baixadas em alta resolução!`
      );
    } finally {
      setExportButtonsBusy(false);
    }
  }

  function cleanupPrintUrls() {
    state.activePrintUrls.forEach((u) => URL.revokeObjectURL(u));
    state.activePrintUrls = [];
    dom.printRoot.innerHTML = "";
  }

  async function preparePrintPages() {
    const expanded = getExpandedPrintItems();
    if (expanded.length === 0) return 0;
    cleanupPrintUrls();

    if (!is3x4Mode() && state.showCaptions && document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const perPage = getActivePerPage();
    const totalSheets = getTotalSheets();
    const workCanvas = document.createElement("canvas");
    const decodePromises = [];

    for (let s = 0; s < totalSheets; s++) {
      const pagePhotos = expanded.slice(s * perPage, (s + 1) * perPage);
      renderA4SheetToCanvas(workCanvas, pagePhotos, SPEC.EXPORT_DPI);
      const blob = await canvasToBlob(workCanvas);
      const url = URL.createObjectURL(blob);
      state.activePrintUrls.push(url);

      const pageEl = document.createElement("div");
      pageEl.className = "print-page";

      const imgEl = document.createElement("img");
      imgEl.src = url;
      imgEl.alt = `Folha A4 ${s + 1}`;
      pageEl.appendChild(imgEl);
      dom.printRoot.appendChild(pageEl);

      if (imgEl.decode) {
        decodePromises.push(imgEl.decode().catch(() => {}));
      }
    }

    await Promise.all(decodePromises);
    return totalSheets;
  }

  async function printA4Sheets() {
    if (state.photos.length === 0) return;
    setExportButtonsBusy(true);
    try {
      const totalSheets = await preparePrintPages();
      if (totalSheets > 0) {
        window.print();
      }
    } finally {
      setExportButtonsBusy(false);
    }
  }

  async function saveA4Pdf() {
    if (state.photos.length === 0) return;
    if (!window.polaroidDesktop || !window.polaroidDesktop.saveA4Pdf) {
      return printA4Sheets();
    }

    setExportButtonsBusy(true);
    showToast("Preparando PDF A4 em 300 DPI...");

    try {
      const totalSheets = await preparePrintPages();
      if (totalSheets === 0) return;

      const prefix = is3x4Mode() ? "Fotos-3x4" : "Polaroid-9x10";
      const suggestedName = `${prefix}-Folha-A4-${totalSheets}pag.pdf`;
      const result = await window.polaroidDesktop.saveA4Pdf(suggestedName);
      cleanupPrintUrls();

      if (result && result.ok && result.filePath) {
        showToast("PDF A4 salvo com medidas exatas!");
        window.polaroidDesktop.openFile(result.filePath);
      }
    } catch (err) {
      cleanupPrintUrls();
      showToast("Erro ao salvar PDF: " + (err && err.message ? err.message : "falha inesperada"));
    } finally {
      setExportButtonsBusy(false);
    }
  }

  function setExportButtonsBusy(busy) {
    const disabled = busy || state.photos.length === 0;
    if (dom.btnSavePdfTop) dom.btnSavePdfTop.disabled = disabled;
    if (dom.btnSavePdf) dom.btnSavePdf.disabled = disabled;
    dom.btnPrintTop.disabled = disabled;
    dom.btnPrint.disabled = disabled;
    dom.btnDownloadSheets.disabled = disabled;
    dom.btnDownloadAll.disabled = disabled;
  }

  // =========================================================================
  // UTILITIES
  // =========================================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function slugify(str) {
    return String(str)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 32);
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 3000);
  }

  // =========================================================================
  // EVENT BINDING
  // =========================================================================
  function initEvents() {
    // File picking
    dom.btnAddPhotos.addEventListener("click", () => dom.fileInput.click());
    dom.btnChooseFiles.addEventListener("click", () => dom.fileInput.click());

    dom.fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files.length > 0) {
        addFiles(e.target.files);
        e.target.value = "";
      }
    });

    // Mode switching (sidebar radios + empty state chips)
    document.querySelectorAll('input[name="photo-mode"]').forEach((input) => {
      input.addEventListener("change", () => setMode(input.value));
    });

    document.querySelectorAll(".mode-chip").forEach((chip) => {
      chip.addEventListener("click", () => setMode(chip.dataset.modePick));
    });

    // Quick copies preset buttons (3x4 mode)
    document.querySelectorAll("[data-set-all-copies]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setAllCopies(Number(btn.dataset.setAllCopies));
      });
    });

    // Drag & Drop anywhere on stage
    let dragCounter = 0;
    dom.dropzone.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragCounter++;
      dom.dropzone.classList.add("is-dragging");
    });

    dom.dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
    });

    dom.dropzone.addEventListener("dragleave", (e) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        dom.dropzone.classList.remove("is-dragging");
      }
    });

    dom.dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dragCounter = 0;
      dom.dropzone.classList.remove("is-dragging");
      if (e.dataTransfer && e.dataTransfer.files.length > 0) {
        addFiles(e.dataTransfer.files);
      }
    });

    // View tabs
    dom.tabEditor.addEventListener("click", () => {
      state.view = "editor";
      syncUI();
      requestAnimationFrame(renderAllEditorCanvases);
    });

    dom.tabPreview.addEventListener("click", () => {
      if (state.photos.length === 0) {
        showToast("Adicione pelo menos uma foto para ver a folha A4.");
        return;
      }
      state.view = "preview";
      syncUI();
    });

    dom.btnBackEditor.addEventListener("click", () => {
      state.view = "editor";
      syncUI();
      requestAnimationFrame(renderAllEditorCanvases);
    });

    dom.btnClearAll.addEventListener("click", clearAllPhotos);

    // Inspector radio controls
    document.querySelectorAll('input[name="per-page"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.perPage = Number(input.value);
        syncUI();
      });
    });

    document.querySelectorAll('input[name="per-page-3x4"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.perPage3x4 = Number(input.value);
        syncUI();
      });
    });

    document.querySelectorAll('input[name="cut-guide"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.cutGuide = input.value;
        if (state.view === "preview") rebuildA4Preview();
      });
    });

    document.querySelectorAll('input[name="sheet-gap"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.gapMm = Number(input.value);
        syncUI();
      });
    });

    document.querySelectorAll('input[name="frame-color"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.frameColor = input.value;
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
      });
    });

    document.querySelectorAll('input[name="photo-filter"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.photoFilter = input.value;
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
      });
    });

    dom.toggleCaptions.addEventListener("change", () => {
      state.showCaptions = dom.toggleCaptions.checked;
      if (dom.captionOptionsPanel) {
        dom.captionOptionsPanel.hidden = !state.showCaptions;
      }
      renderAllEditorCanvases();
      if (state.view === "preview") rebuildA4Preview();
    });

    document.querySelectorAll('input[name="caption-size"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.captionSize = input.value;
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
      });
    });

    document.querySelectorAll('input[name="caption-color"]').forEach((input) => {
      input.addEventListener("change", () => {
        state.captionColor = input.value;
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
      });
    });

    if (dom.btnImportFont) {
      dom.btnImportFont.addEventListener("click", handleImportCustomFont);
    }

    if (dom.fontFileInput) {
      dom.fontFileInput.addEventListener("change", async (e) => {
        if (e.target.files && e.target.files.length > 0) {
          await importFontsFromBrowserFiles(e.target.files);
          e.target.value = "";
        }
      });
    }

    if (dom.btnApplyBatchCaption) {
      dom.btnApplyBatchCaption.addEventListener("click", applyBatchCaption);
    }

    if (dom.batchCaptionInput) {
      dom.batchCaptionInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          applyBatchCaption();
        }
      });
    }

    // Export actions
    if (dom.btnSavePdfTop) dom.btnSavePdfTop.addEventListener("click", saveA4Pdf);
    if (dom.btnSavePdf) dom.btnSavePdf.addEventListener("click", saveA4Pdf);
    dom.btnPrintTop.addEventListener("click", printA4Sheets);
    dom.btnPrint.addEventListener("click", printA4Sheets);
    dom.btnDownloadSheets.addEventListener("click", downloadA4Sheets);
    dom.btnDownloadAll.addEventListener("click", downloadAllIndividuals);

    // Cleanup print blobs after print dialog closes
    window.addEventListener("afterprint", () => {
      cleanupPrintUrls();
    });

    // Paste image directly from clipboard (Ctrl+V)
    window.addEventListener("paste", (e) => {
      if (
        document.activeElement &&
        document.activeElement.tagName === "INPUT"
      ) {
        return;
      }
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const pastedFiles = [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        addFiles(pastedFiles);
      }
    });

    // Update editor canvas sharpness on resize
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (state.view === "editor" && state.photos.length > 0) {
          renderAllEditorCanvases();
        }
      }, 150);
    });
  }

  // =========================================================================
  // CAPTION FONTS & CUSTOM FONT IMPORT
  // =========================================================================
  function getAllCaptionFonts() {
    return [...BUILTIN_CAPTION_FONTS, ...state.customFonts];
  }

  function getActiveCaptionFont() {
    return (
      getAllCaptionFonts().find((f) => f.id === state.captionFontId) ||
      BUILTIN_CAPTION_FONTS[0]
    );
  }

  function getEffectiveCaptionColor() {
    if (state.captionColor && state.captionColor !== "auto") {
      return state.captionColor;
    }
    return isDarkFrame(state.frameColor) ? "#F4F1EC" : "#24201C";
  }

  function base64ToUint8Array(base64) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  async function registerCustomFontRecord(record) {
    if (!record || !record.family || !record.dataBase64) return null;
    try {
      const bytes = base64ToUint8Array(record.dataBase64);
      const face = new FontFace(record.family, bytes);
      const loaded = await face.load();
      document.fonts.add(loaded);
      const entry = {
        id: record.id,
        fileName: record.fileName,
        label: record.label,
        family: `"${record.family}", sans-serif`,
        weight: 400,
        sizeScale: 0.9,
        isCustom: true,
      };
      const existingIdx = state.customFonts.findIndex((f) => f.id === entry.id);
      if (existingIdx >= 0) {
        state.customFonts[existingIdx] = entry;
      } else {
        state.customFonts.push(entry);
      }
      return entry;
    } catch (_err) {
      return null;
    }
  }

  async function importFontsFromBrowserFiles(fileList) {
    let lastAdded = null;
    for (const file of Array.from(fileList)) {
      const extMatch = /\.(ttf|otf|woff|woff2)$/i.exec(file.name);
      if (!extMatch) continue;
      const buf = await file.arrayBuffer();
      const base = file.name.replace(/\.[^.]+$/, "");
      const label = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim() || "Fonte";
      const family = `CustomFont_${base.replace(/[^a-zA-Z0-9]/g, "_")}_${Date.now()}`;
      try {
        const face = new FontFace(family, buf);
        const loaded = await face.load();
        document.fonts.add(loaded);
        const entry = {
          id: `custom:${file.name}`,
          fileName: file.name,
          label,
          family: `"${family}", sans-serif`,
          weight: 400,
          sizeScale: 0.9,
          isCustom: true,
        };
        const idx = state.customFonts.findIndex((f) => f.id === entry.id);
        if (idx >= 0) state.customFonts[idx] = entry;
        else state.customFonts.push(entry);
        lastAdded = entry;
      } catch (_err) {
        showToast(`Não foi possível carregar a fonte ${file.name}.`);
      }
    }
    if (lastAdded) {
      state.captionFontId = lastAdded.id;
      renderFontPickerGrid();
      renderAllEditorCanvases();
      if (state.view === "preview") rebuildA4Preview();
      showToast(`Fonte "${lastAdded.label}" adicionada!`);
    }
  }

  async function handleImportCustomFont() {
    const api = window.polaroidDesktop;
    if (api && api.importCustomFonts) {
      const res = await api.importCustomFonts();
      if (!res || res.canceled || !Array.isArray(res.fonts) || res.fonts.length === 0) {
        return;
      }
      let lastAdded = null;
      for (const rec of res.fonts) {
        const added = await registerCustomFontRecord(rec);
        if (added) lastAdded = added;
      }
      if (lastAdded) {
        state.captionFontId = lastAdded.id;
        renderFontPickerGrid();
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
        showToast(
          res.fonts.length === 1
            ? `Fonte "${lastAdded.label}" importada e salva!`
            : `${res.fonts.length} fontes personalizadas importadas!`
        );
      }
      return;
    }

    if (dom.fontFileInput) {
      dom.fontFileInput.click();
    }
  }

  async function removeCustomFont(font) {
    if (!font || !font.isCustom) return;
    const api = window.polaroidDesktop;
    if (api && api.deleteCustomFont && font.fileName) {
      await api.deleteCustomFont(font.fileName).catch(() => {});
    }
    state.customFonts = state.customFonts.filter((f) => f.id !== font.id);
    if (state.captionFontId === font.id) {
      state.captionFontId = BUILTIN_CAPTION_FONTS[0].id;
    }
    renderFontPickerGrid();
    renderAllEditorCanvases();
    if (state.view === "preview") rebuildA4Preview();
    showToast(`Fonte "${font.label}" removida.`);
  }

  function renderFontPickerGrid() {
    if (!dom.captionFontGrid) return;
    dom.captionFontGrid.innerHTML = "";
    const fonts = getAllCaptionFonts();

    for (const font of fonts) {
      const btn = document.createElement("div");
      btn.className = "font-option" + (font.id === state.captionFontId ? " is-active" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("tabindex", "0");
      btn.setAttribute("aria-checked", String(font.id === state.captionFontId));
      btn.title = font.isCustom ? `${font.label} (Fonte personalizada)` : font.label;

      const sample = document.createElement("span");
      sample.className = "font-option-sample";
      sample.style.fontFamily = font.family;
      sample.style.fontWeight = String(font.weight || 500);
      sample.textContent = font.label;
      btn.appendChild(sample);

      if (font.isCustom) {
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "font-option-remove";
        rm.title = `Remover fonte ${font.label}`;
        rm.setAttribute("aria-label", `Remover fonte ${font.label}`);
        rm.textContent = "×";
        rm.addEventListener("click", (e) => {
          e.stopPropagation();
          removeCustomFont(font);
        });
        btn.appendChild(rm);
      }

      const selectFont = () => {
        state.captionFontId = font.id;
        renderFontPickerGrid();
        renderAllEditorCanvases();
        if (state.view === "preview") rebuildA4Preview();
      };

      btn.addEventListener("click", selectFont);
      btn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectFont();
        }
      });

      dom.captionFontGrid.appendChild(btn);
    }
  }

  async function loadSavedCustomFonts() {
    const api = window.polaroidDesktop;
    if (!api || !api.listCustomFonts) {
      renderFontPickerGrid();
      return;
    }
    try {
      const res = await api.listCustomFonts();
      if (res && res.ok && Array.isArray(res.fonts)) {
        for (const rec of res.fonts) {
          await registerCustomFontRecord(rec);
        }
      }
    } catch (_err) {
      // ignora erro silenciosamente
    }
    renderFontPickerGrid();
    renderAllEditorCanvases();
  }

  function applyBatchCaption() {
    if (!dom.batchCaptionInput) return;
    if (state.photos.length === 0) {
      showToast("Adicione fotos primeiro para aplicar a legenda.");
      return;
    }
    const text = dom.batchCaptionInput.value.trim();
    if (!state.showCaptions) {
      state.showCaptions = true;
      dom.toggleCaptions.checked = true;
      if (dom.captionOptionsPanel) dom.captionOptionsPanel.hidden = false;
    }
    state.photos.forEach((p) => {
      p.caption = text;
    });
    document.querySelectorAll(".polaroid-caption-input").forEach((input) => {
      input.value = text;
    });
    renderAllEditorCanvases();
    if (state.view === "preview") rebuildA4Preview();
    showToast(
      text
        ? `Legenda "${text}" aplicada em ${state.photos.length} foto(s)!`
        : "Legendas limpas em todas as fotos."
    );
  }

  // =========================================================================
  // DESKTOP BRIDGE & AUTO-UPDATER
  // =========================================================================
  let pendingUpdateInfo = null;
  let isDownloadingUpdate = false;

  function showUpdateBanner(info) {
    if (!info || !info.available || !dom.updateBanner) return;
    pendingUpdateInfo = info;
    dom.updateBannerTitle.textContent = `Nova versão v${info.latestVersion} disponível!`;
    dom.updateBannerNotes.textContent =
      info.notes || "Melhorias e correções prontas para instalar.";
    dom.updateBanner.hidden = false;
    if (dom.btnCheckUpdate) {
      dom.btnCheckUpdate.classList.add("has-update");
    }
    if (dom.btnCheckUpdateLabel) {
      dom.btnCheckUpdateLabel.textContent = `Atualizar v${info.latestVersion}`;
    }
    if (dom.btnInstallUpdate) {
      dom.btnInstallUpdate.textContent =
        info.asset && info.asset.isInstaller ? "Baixar e instalar" : "Baixar nova versão";
    }
  }

  function initDesktopBridge() {
    const api = window.polaroidDesktop;
    if (!api || !api.isDesktop) {
      if (dom.btnCheckUpdate) dom.btnCheckUpdate.hidden = true;
      return;
    }

    api.getAppInfo().then((info) => {
      if (info && info.version && dom.appVersionPill) {
        dom.appVersionPill.textContent = `v${info.version}`;
      }
    }).catch(() => {});

    api.onUpdateAvailable((info) => {
      showUpdateBanner(info);
    });

    api.onUpdateProgress((progress) => {
      if (!dom.updateProgressWrap) return;
      dom.updateProgressWrap.hidden = false;
      if (typeof progress.percent === "number") {
        dom.updateProgressFill.style.width = `${progress.percent}%`;
        dom.updateProgressLabel.textContent = `${progress.percent}%`;
      } else {
        dom.updateProgressFill.style.width = "50%";
        dom.updateProgressLabel.textContent = "...";
      }
    });

    if (dom.btnCheckUpdate) {
      dom.btnCheckUpdate.addEventListener("click", async () => {
        if (pendingUpdateInfo && pendingUpdateInfo.available) {
          dom.updateBanner.hidden = false;
          return;
        }
        dom.btnCheckUpdate.disabled = true;
        const prevLabel = dom.btnCheckUpdateLabel.textContent;
        dom.btnCheckUpdateLabel.textContent = "Verificando...";
        try {
          const result = await api.checkForUpdates();
          if (!result || !result.ok) {
            showToast(
              (result && result.error) || "Não foi possível verificar atualizações agora."
            );
          } else if (result.available) {
            showUpdateBanner(result);
            showToast(`Nova versão v${result.latestVersion} encontrada!`);
          } else {
            showToast(`PolaroidStudioJM v${result.currentVersion} já está atualizado!`);
          }
        } catch (_err) {
          showToast("Sem conexão para verificar atualizações.");
        } finally {
          dom.btnCheckUpdate.disabled = false;
          if (!pendingUpdateInfo) {
            dom.btnCheckUpdateLabel.textContent = prevLabel;
          }
        }
      });
    }

    if (dom.btnInstallUpdate) {
      dom.btnInstallUpdate.addEventListener("click", async () => {
        if (!pendingUpdateInfo || isDownloadingUpdate) return;
        isDownloadingUpdate = true;
        dom.btnInstallUpdate.disabled = true;
        dom.btnInstallUpdate.textContent = "Baixando...";
        if (dom.btnDismissUpdate) dom.btnDismissUpdate.disabled = true;
        if (dom.updateProgressWrap) dom.updateProgressWrap.hidden = false;

        try {
          const res = await api.downloadAndInstallUpdate(pendingUpdateInfo);
          if (!res || !res.ok) {
            throw new Error((res && res.error) || "Falha ao baixar atualização.");
          }
          if (res.mode === "installer") {
            dom.btnInstallUpdate.textContent = "Abrindo instalador...";
            showToast("Atualização validada (SHA-256)! Abrindo instalador...");
          } else {
            dom.btnInstallUpdate.textContent = "Baixado!";
            showToast("Nova versão portátil baixada e validada (SHA-256)!");
          }
        } catch (err) {
          showToast(err && err.message ? err.message : "Erro ao instalar atualização.");
          dom.btnInstallUpdate.disabled = false;
          dom.btnInstallUpdate.textContent = "Tentar novamente";
          if (dom.btnDismissUpdate) dom.btnDismissUpdate.disabled = false;
        } finally {
          isDownloadingUpdate = false;
        }
      });
    }

    if (dom.btnDismissUpdate) {
      dom.btnDismissUpdate.addEventListener("click", () => {
        if (dom.updateBanner) dom.updateBanner.hidden = true;
      });
    }
  }

  // Boot
  initEvents();
  initDesktopBridge();
  loadSavedCustomFonts();
  syncUI();
})();
