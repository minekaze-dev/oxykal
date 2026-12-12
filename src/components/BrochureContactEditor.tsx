import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Move,
  RotateCcw,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Phone,
  User,
  Check,
  Loader2,
} from 'lucide-react';
import { MediaItem, normalizeDirectImageUrl } from '../helpers/mediaStorage';

interface BrochureContactEditorProps {
  item: MediaItem;
  selectedVariantId?: string;
  onSelectVariant?: (variantId: string) => void;
  onClose: () => void;
  onNotify?: (message: string) => void;
}

type TextAlignMode = 'left' | 'center' | 'right';
type LayoutMode = 'two-line' | 'one-line';
type BgStyleMode = 'none' | 'dark' | 'light' | 'orange';

interface SavedContactPrefs {
  salesName: string;
  waNumber: string;
  textColor: string;
  outlineColor: string;
  outlineWidth: number;
  fontSize: number;
  layout: LayoutMode;
  align: TextAlignMode;
  showWaIcon: boolean;
  bgStyle: BgStyleMode;
}

const PREFS_STORAGE_KEY = 'oxykal_brochure_contact_prefs_v1';

const DEFAULT_PREFS: SavedContactPrefs = {
  salesName: '',
  waNumber: '',
  textColor: '#FFFFFF',
  outlineColor: '#000000',
  outlineWidth: 6,
  fontSize: 34,
  layout: 'two-line',
  align: 'center',
  showWaIcon: true,
  bgStyle: 'none',
};

const TEXT_COLOR_SWATCHES = [
  { label: 'Putih', value: '#FFFFFF' },
  { label: 'Hitam', value: '#0F172A' },
  { label: 'Kuning', value: '#FACC15' },
  { label: 'Oranye', value: '#F97316' },
  { label: 'Hijau', value: '#22C55E' },
  { label: 'Biru', value: '#38BDF8' },
  { label: 'Merah', value: '#EF4444' },
];

const OUTLINE_COLOR_SWATCHES = [
  { label: 'Hitam', value: '#000000' },
  { label: 'Putih', value: '#FFFFFF' },
  { label: 'Navy', value: '#0F172A' },
  { label: 'Oranye', value: '#EA580C' },
  { label: 'Merah', value: '#DC2626' },
  { label: 'Hijau', value: '#15803D' },
  { label: 'Biru', value: '#1D4ED8' },
];

const OUTLINE_THICKNESS_PRESETS = [
  { label: 'Off', value: 0 },
  { label: 'Tipis', value: 3 },
  { label: 'Sedang', value: 6 },
  { label: 'Tebal', value: 11 },
  { label: 'Ekstra', value: 16 },
];

function loadSavedPrefs(): SavedContactPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SavedContactPrefs>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      outlineWidth:
        typeof parsed.outlineWidth === 'number'
          ? Math.max(0, Math.min(20, parsed.outlineWidth))
          : DEFAULT_PREFS.outlineWidth,
      fontSize:
        typeof parsed.fontSize === 'number'
          ? Math.max(16, Math.min(72, parsed.fontSize))
          : DEFAULT_PREFS.fontSize,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const WA_BUBBLE_PATH_D =
  'M12.031 2C6.508 2 2.016 6.492 2.016 12.016c0 1.766.461 3.492 1.336 5.015L2 22l5.109-1.336a9.97 9.97 0 0 0 4.922 1.297h.004c5.52 0 10.012-4.492 10.012-10.016C22.047 6.492 17.555 2 12.031 2z';

const WA_HANDSET_PATH_D =
  'M17.507 14.307c-.298-.149-1.762-.869-2.035-.969-.273-.099-.472-.149-.67.149-.199.298-.77.969-.943 1.168-.174.199-.348.224-.646.075-.298-.149-1.258-.464-2.397-1.479-.886-.79-1.484-1.766-1.658-2.064-.174-.298-.019-.459.13-.607.134-.133.298-.348.447-.522.149-.174.199-.298.298-.497.099-.199.05-.373-.025-.522-.075-.149-.67-1.615-.919-2.212-.242-.581-.488-.502-.67-.511-.174-.009-.373-.011-.571-.011-.199 0-.522.075-.795.373-.273.298-1.043 1.019-1.043 2.485 0 1.466 1.068 2.882 1.217 3.081.149.199 2.101 3.208 5.091 4.499.711.307 1.266.49 1.699.627.714.227 1.364.195 1.878.118.573-.086 1.762-.72 2.01-1.416.248-.696.248-1.292.174-1.416-.075-.124-.273-.199-.571-.348z';

function drawWaBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  outlineColor: string,
  outlinePx: number
) {
  ctx.save();
  const scale = (radius * 2.3) / 24;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-12, -12);

  const bubblePath = new Path2D(WA_BUBBLE_PATH_D);
  const handsetPath = new Path2D(WA_HANDSET_PATH_D);

  // Outer contrast outline matching text stroke when enabled
  if (outlinePx > 0) {
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = Math.max(1.6, (outlinePx * 1.1) / scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(bubblePath);
  }

  // Iconic white WhatsApp outer rim
  ctx.fillStyle = '#FFFFFF';
  ctx.fill(bubblePath);

  // Iconic WhatsApp green speech bubble interior
  ctx.save();
  ctx.translate(12, 12);
  ctx.scale(0.86, 0.86);
  ctx.translate(-12, -12);
  ctx.fillStyle = '#25D366';
  ctx.fill(bubblePath);
  ctx.restore();

  // Classic white WhatsApp phone handset silhouette
  ctx.fillStyle = '#FFFFFF';
  ctx.fill(handsetPath);

  ctx.restore();
}

export const BrochureContactEditor: React.FC<BrochureContactEditorProps> = ({
  item,
  selectedVariantId,
  onSelectVariant,
  onClose,
  onNotify,
}) => {
  const initialPrefs = loadSavedPrefs();
  const colorVariants =
    item.colorVariants && item.colorVariants.length > 1 ? item.colorVariants : [];
  const [localVariantId, setLocalVariantId] = useState<string>(
    selectedVariantId || colorVariants[0]?.id || 'default'
  );

  useEffect(() => {
    if (selectedVariantId) {
      setLocalVariantId(selectedVariantId);
    }
  }, [selectedVariantId]);

  const activeVariant =
    colorVariants.find((v) => v.id === localVariantId) ?? colorVariants[0] ?? null;
  const activeImageUrl = normalizeDirectImageUrl(activeVariant?.url || item.url);

  const handleChooseVariant = (variantId: string) => {
    setLocalVariantId(variantId);
    onSelectVariant?.(variantId);
  };

  const [salesName, setSalesName] = useState<string>(initialPrefs.salesName);
  const [waNumber, setWaNumber] = useState<string>(initialPrefs.waNumber);
  const [textColor, setTextColor] = useState<string>(initialPrefs.textColor);
  const [outlineColor, setOutlineColor] = useState<string>(initialPrefs.outlineColor);
  const [outlineWidth, setOutlineWidth] = useState<number>(initialPrefs.outlineWidth);
  const [fontSize, setFontSize] = useState<number>(initialPrefs.fontSize);
  const [layout, setLayout] = useState<LayoutMode>(initialPrefs.layout);
  const [align, setAlign] = useState<TextAlignMode>(initialPrefs.align);
  const [showWaIcon, setShowWaIcon] = useState<boolean>(initialPrefs.showWaIcon);
  const [bgStyle, setBgStyle] = useState<BgStyleMode>(initialPrefs.bgStyle);

  // Normalized anchor position (0..1)
  const [posX, setPosX] = useState<number>(0.5);
  const [posY, setPosY] = useState<number>(0.9);

  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [imgLoading, setImgLoading] = useState<boolean>(true);
  const [imgError, setImgError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startPosX: number;
    startPosY: number;
  } | null>(null);

  // Persist user preferences in localStorage
  useEffect(() => {
    try {
      const prefs: SavedContactPrefs = {
        salesName,
        waNumber,
        textColor,
        outlineColor,
        outlineWidth,
        fontSize,
        layout,
        align,
        showWaIcon,
        bgStyle,
      };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [
    salesName,
    waNumber,
    textColor,
    outlineColor,
    outlineWidth,
    fontSize,
    layout,
    align,
    showWaIcon,
    bgStyle,
  ]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Load image via fetch->blob->objectURL so canvas is never CORS-tainted
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setImgLoading(true);
    setImgError(null);

    const loadFromBlob = async () => {
      try {
        const res = await fetch(activeImageUrl, {
          mode: 'cors',
          referrerPolicy: 'no-referrer',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          if (!active) return;
          setLoadedImg(img);
          setImgLoading(false);
        };
        img.onerror = () => {
          if (!active) return;
          setImgError('Gagal memuat gambar brosur untuk diedit.');
          setImgLoading(false);
        };
        img.src = objectUrl;
      } catch {
        // Fallback: load directly with crossOrigin anonymous & no-referrer
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => {
          if (!active) return;
          setLoadedImg(img);
          setImgLoading(false);
        };
        img.onerror = () => {
          if (!active) return;
          setImgError('Gagal memuat gambar brosur. Coba muat ulang halaman.');
          setImgLoading(false);
        };
        const sep = activeImageUrl.includes('?') ? '&' : '?';
        img.src = `${activeImageUrl}${sep}edit_cb=${Date.now()}`;
      }
    };

    loadFromBlob();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [activeImageUrl]);

  const drawBrochureToCanvas = useCallback(
    (canvas: HTMLCanvasElement, img: HTMLImageElement, showGuide: boolean) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const cleanName = salesName.trim();
      const cleanWa = waNumber.trim();
      const hasContent = cleanName.length > 0 || cleanWa.length > 0;

      // Display placeholder guide only on preview when both fields are empty
      const effectiveName = hasContent ? cleanName : showGuide ? 'Nama Sales Anda' : '';
      const effectiveWa = hasContent ? cleanWa : showGuide ? '0812-3456-7890' : '';
      if (!effectiveName && !effectiveWa) return;

      const scale = width / 1000;
      const mainFontPx = Math.max(14, Math.round(fontSize * scale));
      const nameFontPx = Math.max(12, Math.round(mainFontPx * 0.86));
      const strokePx = outlineWidth > 0 ? Math.max(1, outlineWidth * scale * 1.4) : 0;

      const fontFamily = '"Inter", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
      const waIconRadius = showWaIcon && effectiveWa ? mainFontPx * 0.48 : 0;
      const waIconGap = waIconRadius > 0 ? mainFontPx * 0.32 : 0;

      // Build lines to render
      interface RenderLine {
        text: string;
        font: string;
        fontSizePx: number;
        hasWaBadge: boolean;
      }

      const lines: RenderLine[] = [];
      if (layout === 'one-line') {
        const combined =
          effectiveName && effectiveWa
            ? `${effectiveName}  •  ${effectiveWa}`
            : effectiveWa || effectiveName;
        lines.push({
          text: combined,
          font: `800 ${mainFontPx}px ${fontFamily}`,
          fontSizePx: mainFontPx,
          hasWaBadge: Boolean(showWaIcon && effectiveWa),
        });
      } else {
        if (effectiveName) {
          lines.push({
            text: effectiveName,
            font: `800 ${nameFontPx}px ${fontFamily}`,
            fontSizePx: nameFontPx,
            hasWaBadge: false,
          });
        }
        if (effectiveWa) {
          lines.push({
            text: effectiveWa,
            font: `900 ${mainFontPx}px ${fontFamily}`,
            fontSizePx: mainFontPx,
            hasWaBadge: Boolean(showWaIcon),
          });
        }
      }

      // Measure bounding box
      const lineMetrics = lines.map((line) => {
        ctx.font = line.font;
        const textWidth = ctx.measureText(line.text).width;
        const badgeExtra = line.hasWaBadge ? waIconRadius * 2 + waIconGap : 0;
        return {
          ...line,
          textWidth,
          totalWidth: textWidth + badgeExtra,
          lineHeight: line.fontSizePx * 1.24,
        };
      });

      const maxLineWidth = Math.max(...lineMetrics.map((l) => l.totalWidth));
      const totalTextHeight = lineMetrics.reduce((acc, l) => acc + l.lineHeight, 0);

      const padX = Math.max(14, mainFontPx * 0.65);
      const padY = Math.max(10, mainFontPx * 0.38);
      const boxWidth = maxLineWidth + padX * 2;
      const boxHeight = totalTextHeight + padY * 2;

      const anchorX = posX * width;
      const anchorY = posY * height;

      let boxLeft = anchorX - boxWidth / 2;
      if (align === 'left') {
        boxLeft = anchorX - padX;
      } else if (align === 'right') {
        boxLeft = anchorX - boxWidth + padX;
      }
      const boxTop = anchorY - boxHeight / 2;

      // Optional backdrop card behind text
      if (bgStyle !== 'none') {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          boxLeft,
          boxTop,
          boxWidth,
          boxHeight,
          Math.max(10, mainFontPx * 0.45)
        );
        if (bgStyle === 'dark') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        } else if (bgStyle === 'light') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        } else {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.92)';
        }
        ctx.fill();
        ctx.restore();
      }

      // Subtle dashed drag guide on preview while dragging or when placeholder
      if (showGuide && (isDragging || !hasContent)) {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          boxLeft - 4 * scale,
          boxTop - 4 * scale,
          boxWidth + 8 * scale,
          boxHeight + 8 * scale,
          Math.max(10, mainFontPx * 0.45)
        );
        ctx.setLineDash([8 * scale, 6 * scale]);
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
        ctx.lineWidth = Math.max(2, 2.5 * scale);
        ctx.stroke();
        ctx.restore();
      }

      // Draw each line with smooth round stroke outline
      let cursorY = boxTop + padY;
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.miterLimit = 2;
      if (!hasContent && showGuide) {
        ctx.globalAlpha = 0.72;
      }

      for (const line of lineMetrics) {
        ctx.font = line.font;
        const centerY = cursorY + line.lineHeight / 2;

        let lineStartX = boxLeft + (boxWidth - line.totalWidth) / 2;
        if (align === 'left') {
          lineStartX = boxLeft + padX;
        } else if (align === 'right') {
          lineStartX = boxLeft + boxWidth - padX - line.totalWidth;
        }

        let textX = lineStartX;
        if (line.hasWaBadge) {
          drawWaBadge(
            ctx,
            lineStartX + waIconRadius,
            centerY,
            waIconRadius,
            outlineColor,
            strokePx
          );
          textX += waIconRadius * 2 + waIconGap;
        }

        if (strokePx > 0) {
          ctx.strokeStyle = outlineColor;
          ctx.lineWidth = strokePx;
          ctx.strokeText(line.text, textX, centerY);
        }

        ctx.fillStyle = textColor;
        ctx.fillText(line.text, textX, centerY);

        cursorY += line.lineHeight;
      }

      ctx.restore();
    },
    [
      salesName,
      waNumber,
      textColor,
      outlineColor,
      outlineWidth,
      fontSize,
      layout,
      align,
      showWaIcon,
      bgStyle,
      posX,
      posY,
      isDragging,
    ]
  );

  // Redraw preview canvas whenever any control changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    drawBrochureToCanvas(canvas, loadedImg, true);
  }, [loadedImg, drawBrochureToCanvas]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startPosX: posX,
      startPosY: posY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - dragStartRef.current.pointerX) / rect.width;
    const dy = (e.clientY - dragStartRef.current.pointerY) / rect.height;

    setPosX(Math.max(0.05, Math.min(0.95, dragStartRef.current.startPosX + dx)));
    setPosY(Math.max(0.05, Math.min(0.95, dragStartRef.current.startPosY + dy)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const applyQuickPosition = (preset: 'bottom-center' | 'bottom-left' | 'bottom-right' | 'top-right') => {
    switch (preset) {
      case 'bottom-center':
        setAlign('center');
        setPosX(0.5);
        setPosY(0.9);
        break;
      case 'bottom-left':
        setAlign('left');
        setPosX(0.06);
        setPosY(0.9);
        break;
      case 'bottom-right':
        setAlign('right');
        setPosX(0.94);
        setPosY(0.9);
        break;
      case 'top-right':
        setAlign('right');
        setPosX(0.94);
        setPosY(0.1);
        break;
    }
  };

  const handleResetStyle = () => {
    setTextColor(DEFAULT_PREFS.textColor);
    setOutlineColor(DEFAULT_PREFS.outlineColor);
    setOutlineWidth(DEFAULT_PREFS.outlineWidth);
    setFontSize(DEFAULT_PREFS.fontSize);
    setLayout(DEFAULT_PREFS.layout);
    setAlign(DEFAULT_PREFS.align);
    setShowWaIcon(DEFAULT_PREFS.showWaIcon);
    setBgStyle(DEFAULT_PREFS.bgStyle);
    setPosX(0.5);
    setPosY(0.9);
  };

  const handleDownloadResult = async () => {
    if (!loadedImg || isExporting) return;
    if (!salesName.trim() && !waNumber.trim()) {
      onNotify?.('Isi nama atau nomor WhatsApp terlebih dahulu sebelum download.');
      return;
    }

    setIsExporting(true);
    try {
      const exportCanvas = document.createElement('canvas');
      drawBrochureToCanvas(exportCanvas, loadedImg, false);

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob((b) => resolve(b), 'image/png', 1)
      );

      if (!blob) {
        throw new Error('Gagal merender file gambar.');
      }

      const safeBase = (item.title || 'brosur')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 60);
      const variantSuffix =
        activeVariant && activeVariant.id !== 'default'
          ? `_${activeVariant.label.replace(/[^a-zA-Z0-9_-]+/g, '_')}`
          : '';
      const downloadName = `${safeBase || 'brosur'}${variantSuffix}_kontak.png`;
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      onNotify?.(`Hasil "${downloadName}" berhasil diunduh.`);
    } catch (err) {
      console.error('Export brochure failed:', err);
      onNotify?.('Gagal mengunduh gambar hasil edit. Coba lagi.');
    } finally {
      setIsExporting(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Tambah Nomor HP - ${item.title}`}
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-1.5 sm:p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[97vw] max-w-[1520px] h-[95dvh] sm:h-[94dvh] rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Modal Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="min-w-0 flex items-center gap-3">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                Tambah Nomor HP
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {item.title}
                {activeVariant ? ` · Tema ${activeVariant.label}` : ''}
              </p>
            </div>
            {colorVariants.length > 1 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 hidden sm:inline">
                  Warna:
                </span>
                {colorVariants.map((variant) => {
                  const isSelected = activeVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleChooseVariant(variant.id)}
                      style={{ backgroundColor: variant.color }}
                      title={`Tema ${variant.label}`}
                      aria-label={`Pilih warna brosur ${variant.label}`}
                      className={`w-4 h-4 rounded-full transition-all cursor-pointer border ${
                        isSelected
                          ? 'border-white dark:border-slate-900 ring-2 ring-slate-900 dark:ring-white scale-110 shadow-xs'
                          : 'border-black/20 dark:border-white/30 opacity-80 hover:opacity-100 hover:scale-110'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetStyle}
              className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              title="Reset gaya & posisi"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              disabled={imgLoading || !!imgError || isExporting}
              onClick={handleDownloadResult}
              className="min-h-[38px] px-3.5 sm:px-4 rounded-xl bg-orange-500 hover:bg-orange-400 active:scale-95 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>{isExporting ? 'Menyimpan...' : 'Download Hasil'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Tutup editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Live Canvas Preview + Controls */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Preview Stage */}
          <div className="shrink-0 h-[44%] sm:h-[50%] lg:h-full lg:flex-1 bg-slate-950/95 relative flex flex-col items-center justify-center p-2.5 sm:p-4 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
            {imgLoading ? (
              <div className="flex flex-col items-center gap-2 text-slate-300 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
                <span>Memuat gambar brosur...</span>
              </div>
            ) : imgError ? (
              <div className="text-center text-rose-400 text-xs max-w-xs space-y-2">
                <p className="font-semibold">{imgError}</p>
              </div>
            ) : (
              <>
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="max-w-full max-h-[calc(100%-26px)] w-auto h-auto object-contain rounded-xl shadow-2xl touch-none cursor-grab active:cursor-grabbing select-none"
                />
                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-300/90 select-none">
                  <Move className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>Geser teks langsung di gambar untuk atur posisi</span>
                </div>
              </>
            )}
          </div>

          {/* Controls Panel */}
          <div className="flex-1 lg:flex-none lg:w-[380px] xl:w-[410px] min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50 dark:bg-slate-950/60">
            {/* 1. Nama & Nomor WA */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Data Kontak Sales
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={80}
                    value={salesName}
                    onChange={(e) => setSalesName(e.target.value)}
                    placeholder="Nama (mis: Budi - Sales Oxygen)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none" />
                  <input
                    type="tel"
                    maxLength={40}
                    value={waNumber}
                    onChange={(e) => setWaNumber(e.target.value)}
                    placeholder="Nomor WA (mis: 0812-3456-7890)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                </div>
              </div>

              {/* Layout & Icon row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowWaIcon((prev) => !prev)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                    showWaIcon
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {showWaIcon && <Check className="w-3 h-3" />}
                  <span>Ikon WA</span>
                </button>

                <div className="flex items-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5">
                  {(
                    [
                      { key: 'two-line', label: '2 Baris' },
                      { key: 'one-line', label: '1 Baris' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setLayout(opt.key)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        layout === opt.key
                          ? 'bg-slate-900 dark:bg-orange-500 text-white dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5 ml-auto">
                  {(
                    [
                      { key: 'left', icon: AlignLeft, label: 'Rata Kiri' },
                      { key: 'center', icon: AlignCenter, label: 'Rata Tengah' },
                      { key: 'right', icon: AlignRight, label: 'Rata Kanan' },
                    ] as const
                  ).map(({ key, icon: Icon, label }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAlign(key)}
                      title={label}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        align === key
                          ? 'bg-slate-900 dark:bg-orange-500 text-white dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2. Warna Teks */}
            <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Warna Teks
                </span>
                <span className="text-[11px] font-mono text-slate-500 uppercase">{textColor}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {TEXT_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => setTextColor(swatch.value)}
                    title={swatch.label}
                    style={{ backgroundColor: swatch.value }}
                    className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                      textColor.toLowerCase() === swatch.value.toLowerCase()
                        ? 'border-orange-500 scale-110 ring-2 ring-orange-500/30'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  />
                ))}
                <label
                  title="Pilih warna teks custom"
                  className="w-7 h-7 rounded-lg border-2 border-dashed border-slate-400 dark:border-slate-600 overflow-hidden cursor-pointer flex items-center justify-center relative"
                >
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <span className="text-[10px] font-bold text-slate-500">+</span>
                </label>
              </div>
            </div>

            {/* 3. Warna Outline & Ketebalan Outline */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Warna Outline
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 uppercase">
                    {outlineColor}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {OUTLINE_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.value}
                      type="button"
                      onClick={() => {
                        setOutlineColor(swatch.value);
                        if (outlineWidth === 0) setOutlineWidth(6);
                      }}
                      title={swatch.label}
                      style={{ backgroundColor: swatch.value }}
                      className={`w-7 h-7 rounded-lg border-2 transition-transform cursor-pointer ${
                        outlineColor.toLowerCase() === swatch.value.toLowerCase()
                          ? 'border-orange-500 scale-110 ring-2 ring-orange-500/30'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    />
                  ))}
                  <label
                    title="Pilih warna outline custom"
                    className="w-7 h-7 rounded-lg border-2 border-dashed border-slate-400 dark:border-slate-600 overflow-hidden cursor-pointer flex items-center justify-center relative"
                  >
                    <input
                      type="color"
                      value={outlineColor}
                      onChange={(e) => {
                        setOutlineColor(e.target.value);
                        if (outlineWidth === 0) setOutlineWidth(6);
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <span className="text-[10px] font-bold text-slate-500">+</span>
                  </label>
                </div>
              </div>

              {/* Ketebalan Outline (Tipis - Tebal) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Ketebalan Outline
                  </span>
                  <span className="text-xs font-mono font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                    {outlineWidth === 0 ? 'Tanpa' : `${outlineWidth}px`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {OUTLINE_THICKNESS_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setOutlineWidth(preset.value)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        outlineWidth === preset.value
                          ? 'bg-orange-500 text-slate-950 border-orange-500'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={outlineWidth}
                  onChange={(e) => setOutlineWidth(Number(e.target.value))}
                  aria-label="Ketebalan Outline"
                  className="w-full accent-orange-500 cursor-pointer"
                />
              </div>
            </div>

            {/* 4. Ukuran Teks & Background Kotak */}
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Ukuran Teks
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                    {fontSize}
                  </span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={72}
                  step={1}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  aria-label="Ukuran Teks"
                  className="w-full accent-orange-500 cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Kotak Latar (Opsional)
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { key: 'none', label: 'Tanpa' },
                      { key: 'dark', label: 'Gelap' },
                      { key: 'light', label: 'Putih' },
                      { key: 'orange', label: 'Oranye' },
                    ] as const
                  ).map((bg) => (
                    <button
                      key={bg.key}
                      type="button"
                      onClick={() => setBgStyle(bg.key)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        bgStyle === bg.key
                          ? 'bg-slate-900 dark:bg-orange-500 text-white dark:text-slate-950 border-slate-900 dark:border-orange-500'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Posisi Cepat
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyQuickPosition('bottom-center')}
                    className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Bawah Tengah
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPosition('bottom-left')}
                    className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Bawah Kiri
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPosition('bottom-right')}
                    className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Bawah Kanan
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickPosition('top-right')}
                    className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-400 text-[11px] font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    Atas Kanan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
