import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Save,
  Plus,
  Trash2,
  Rocket,
  Wifi,
  Zap,
  Gauge,
  Globe,
  Router,
  BadgePercent,
  Infinity as InfinityIcon,
  ImagePlus,
  Eraser,
  Paintbrush,
  RotateCcw,
  Star,
  Check,
  Loader2,
  SlidersHorizontal,
  Layers,
  Palette,
  Tag,
  Phone,
  Move,
  Sparkles,
} from 'lucide-react';
import {
  MediaCategory,
  MediaItem,
  saveMediaFile,
} from '../helpers/mediaStorage';
import {
  createScaledCanvasFromImage,
  loadImageFromFile,
  loadImageFromUrl,
  removeImageBackground,
} from '../helpers/backgroundRemover';

interface CustomBrochureStudioProps {
  mediaCategories: string[];
  defaultCategory?: MediaCategory;
  onClose: () => void;
  onSavedToMedia: (item: MediaItem) => void;
  onNotify?: (message: string) => void;
}

type ThemeId = 'oren' | 'ungu-biru' | 'hijau';
type RatioMode = '1:1' | '9:16' | '4:3';
type BgMode = 'gradient' | 'template1' | 'custom';
type PriceLayoutMode = 'rows' | 'grid';
type EditorTab = 'theme' | 'prices' | 'stickers' | 'photo';
type PhotoFrameMode = 'cutout' | 'rounded' | 'circle';
type StickerKind =
  | 'rocket'
  | 'wifi'
  | 'router'
  | 'lightning'
  | 'speedometer'
  | 'globe'
  | 'free-install'
  | 'unlimited';

interface PricePackage {
  id: string;
  speed: string;
  price: string;
  unit: string;
  isBest?: boolean;
}

interface PriceCardBox {
  id: string;
  title: string;
  layout: PriceLayoutMode;
  packages: PricePackage[];
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  scale: number; // 0.42..1.1
  speedFontScale?: number; // 0.6..1.6
  priceFontScale?: number; // 0.6..1.6
}

interface PlacedSticker {
  id: string;
  kind: StickerKind;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  scale: number; // 0.4..2.2
  rotation: number; // degrees -45..45
}

interface UserPhotoLayer {
  originalCanvas: HTMLCanvasElement;
  processedCanvas: HTMLCanvasElement;
  fileName: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  scale: number; // 0.2..1.4
  frame: PhotoFrameMode;
  whiteOutline: boolean;
  inFrontOfCard: boolean;
  bgRemoved: boolean;
  tolerance: number;
  feather: number;
  hasManualEdits: boolean;
}

interface ThemePalette {
  id: ThemeId;
  name: string;
  swatch: string;
  bgTemplateUrl: string;
  bgStops: [string, string, string];
  glowColor: string;
  accentColor: string;
  accentText: string;
  cardBg: string;
  cardBorder: string;
  rowBg: string;
  rowBorder: string;
  speedPillBg: string;
  speedPillText: string;
  priceText: string;
  bestRing: string;
  bestBadgeBg: string;
  footerBg: string;
}

const THEMES: Record<ThemeId, ThemePalette> = {
  oren: {
    id: 'oren',
    name: 'Oren',
    swatch: 'linear-gradient(135deg, #EA580C 0%, #F97316 55%, #FBBF24 100%)',
    bgTemplateUrl: 'https://i.imgur.com/FymodoL.jpg',
    bgStops: ['#9A3412', '#EA580C', '#FB923C'],
    glowColor: 'rgba(254, 215, 170, 0.45)',
    accentColor: '#FACC15',
    accentText: '#0F172A',
    cardBg: 'rgba(255, 255, 255, 0.96)',
    cardBorder: 'rgba(255, 255, 255, 0.85)',
    rowBg: '#FFF7ED',
    rowBorder: '#FED7AA',
    speedPillBg: '#EA580C',
    speedPillText: '#FFFFFF',
    priceText: '#0F172A',
    bestRing: '#FACC15',
    bestBadgeBg: '#DC2626',
    footerBg: 'rgba(15, 23, 42, 0.88)',
  },
  'ungu-biru': {
    id: 'ungu-biru',
    name: 'Ungu ke Biruan',
    swatch: 'linear-gradient(135deg, #6D28D9 0%, #4F46E5 50%, #0284C7 100%)',
    bgTemplateUrl: 'https://i.imgur.com/owGWYQV.jpg',
    bgStops: ['#4C1D95', '#4F46E5', '#0284C7'],
    glowColor: 'rgba(125, 211, 252, 0.4)',
    accentColor: '#38BDF8',
    accentText: '#0F172A',
    cardBg: 'rgba(255, 255, 255, 0.96)',
    cardBorder: 'rgba(191, 219, 254, 0.9)',
    rowBg: '#EEF2FF',
    rowBorder: '#C7D2FE',
    speedPillBg: '#4F46E5',
    speedPillText: '#FFFFFF',
    priceText: '#0F172A',
    bestRing: '#38BDF8',
    bestBadgeBg: '#7C3AED',
    footerBg: 'rgba(15, 23, 42, 0.9)',
  },
  hijau: {
    id: 'hijau',
    name: 'Hijau',
    swatch: 'linear-gradient(135deg, #065F46 0%, #10B981 55%, #4ADE80 100%)',
    bgTemplateUrl: 'https://i.imgur.com/fjTA3Xd.jpg',
    bgStops: ['#064E3B', '#059669', '#22C55E'],
    glowColor: 'rgba(167, 243, 208, 0.42)',
    accentColor: '#FACC15',
    accentText: '#064E3B',
    cardBg: 'rgba(255, 255, 255, 0.96)',
    cardBorder: 'rgba(167, 243, 208, 0.9)',
    rowBg: '#ECFDF5',
    rowBorder: '#A7F3D0',
    speedPillBg: '#059669',
    speedPillText: '#FFFFFF',
    priceText: '#064E3B',
    bestRing: '#FACC15',
    bestBadgeBg: '#EA580C',
    footerBg: 'rgba(6, 78, 59, 0.92)',
  },
};

function getCanvasDimensions(ratio: RatioMode): { width: number; height: number } {
  if (ratio === '9:16') return { width: 1080, height: 1920 };
  if (ratio === '4:3') return { width: 1440, height: 1080 };
  return { width: 1080, height: 1080 };
}

function computePriceBoxLayout(
  box: PriceCardBox,
  width: number,
  height: number,
  ratio: RatioMode
) {
  const isTall = ratio === '9:16';
  const isWide = ratio === '4:3';
  const pkgs = box.packages.slice(0, 8);
  const vScale = Math.max(0.7, Math.min(1, box.scale + 0.12));

  const cardCenterX = box.x * width;
  const cardCenterY = box.y * height;
  const cardW = Math.round((isWide ? width * 0.68 : width * 0.86) * box.scale);
  const innerPad = Math.round((isWide ? 24 : 28) * vScale);
  const titleH = box.title.trim() ? Math.round((isWide ? 48 : 58) * vScale) : 16;

  const rowGap = Math.round((isTall ? 18 : isWide ? 11 : 14) * vScale);
  const baseRowH = isWide
    ? pkgs.length >= 6
      ? 68
      : pkgs.length >= 4
      ? 78
      : 94
    : isTall
    ? pkgs.length >= 6
      ? 96
      : pkgs.length >= 4
      ? 110
      : 132
    : pkgs.length >= 6
    ? 82
    : pkgs.length >= 4
    ? 94
    : 112;
  const rowH = Math.round(baseRowH * vScale);

  const gridGap = Math.round((isTall ? 20 : isWide ? 12 : 16) * vScale);
  const baseTileH = isWide
    ? pkgs.length <= 2
      ? 136
      : 114
    : isTall
    ? pkgs.length <= 2
      ? 182
      : 152
    : pkgs.length <= 2
    ? 156
    : 132;
  const tileH = Math.round(baseTileH * vScale);

  let rowsAreaH = 0;
  if (box.layout === 'grid' && pkgs.length > 1) {
    const numRows = Math.ceil(pkgs.length / 2);
    rowsAreaH = numRows * tileH + (numRows - 1) * gridGap;
  } else {
    rowsAreaH = Math.max(1, pkgs.length) * rowH + Math.max(0, pkgs.length - 1) * rowGap;
  }

  const cardH = titleH + rowsAreaH + innerPad * 2;
  const cardX = cardCenterX - cardW / 2;
  const cardYTop = cardCenterY - cardH / 2;

  return {
    pkgs,
    vScale,
    cardCenterX,
    cardCenterY,
    cardW,
    cardH,
    cardX,
    cardYTop,
    innerPad,
    rowGap,
    rowH,
    gridGap,
    tileH,
  };
}

const PRICE_PRESETS: Array<{
  id: string;
  label: string;
  cardTitle: string;
  headline: string;
  subheadline: string;
  packages: Omit<PricePackage, 'id'>[];
}> = [
  {
    id: 'oxylite',
    label: 'Oxylite Hemat',
    cardTitle: 'PAKET OXYLITE',
    headline: 'WIFI RUMAH SUPER HEMAT',
    subheadline: 'Unlimited Tanpa FUP • Gratis Pasang',
    packages: [
      { speed: '10 Mbps', price: 'Rp 116.550', unit: '/bln' },
      { speed: '20 Mbps', price: 'Rp 122.100', unit: '/bln' },
      { speed: '30 Mbps', price: 'Rp 133.200', unit: '/bln', isBest: true },
      { speed: '50 Mbps', price: 'Rp 138.750', unit: '/bln' },
      { speed: '75 Mbps', price: 'Rp 179.820', unit: '/bln' },
    ],
  },
  {
    id: 'stream',
    label: 'Paket Stream',
    cardTitle: 'PAKET STREAM GAMER',
    headline: 'INTERNET ANTI LAG 100% FIBER',
    subheadline: 'Simetris Upload & Download • WiFi Stabil',
    packages: [
      { speed: '100 Mbps', price: 'Rp 199.000', unit: '/bln', isBest: true },
      { speed: '200 Mbps', price: 'Rp 242.000', unit: '/bln' },
      { speed: '300 Mbps', price: 'Rp 306.000', unit: '/bln' },
      { speed: '400 Mbps', price: 'Rp 356.000', unit: '/bln' },
    ],
  },
  {
    id: 'popular',
    label: '3 Paket Populer',
    cardTitle: 'PILIHAN TERLARIS',
    headline: 'PROMO SPESIAL BULAN INI',
    subheadline: 'Pasang Cepat • Unlimited Tanpa Batas Kuota',
    packages: [
      { speed: '20 Mbps', price: 'Rp 122.100', unit: '/bln' },
      { speed: '50 Mbps', price: 'Rp 138.750', unit: '/bln', isBest: true },
      { speed: '100 Mbps', price: 'Rp 199.000', unit: '/bln' },
    ],
  },
  {
    id: 'hero',
    label: '1 Paket Fokus',
    cardTitle: 'PENAWARAN TERBAIK',
    headline: 'UPGRADE KECEPATAN WIFI ANDA',
    subheadline: 'Harga Flat Setiap Bulan • Full Fiber Optic',
    packages: [{ speed: '50 Mbps', price: 'Rp 138.750', unit: '/bln', isBest: true }],
  },
];

const STICKER_CATALOG: Array<{
  kind: StickerKind;
  label: string;
  Icon: React.FC<{ className?: string }>;
  badgeColor: string;
}> = [
  { kind: 'rocket', label: 'Roket Turbo', Icon: Rocket, badgeColor: 'text-orange-500' },
  { kind: 'wifi', label: 'Sinyal WiFi', Icon: Wifi, badgeColor: 'text-sky-500' },
  { kind: 'router', label: 'Modem WiFi', Icon: Router, badgeColor: 'text-indigo-500' },
  { kind: 'lightning', label: 'Petir Speed', Icon: Zap, badgeColor: 'text-amber-500' },
  { kind: 'speedometer', label: 'Speedometer', Icon: Gauge, badgeColor: 'text-rose-500' },
  { kind: 'globe', label: 'Fiber Optic', Icon: Globe, badgeColor: 'text-emerald-500' },
  { kind: 'free-install', label: 'Gratis Pasang', Icon: BadgePercent, badgeColor: 'text-red-500' },
  { kind: 'unlimited', label: 'Unlimited FUP', Icon: InfinityIcon, badgeColor: 'text-violet-500' },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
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

function drawVectorSticker(
  ctx: CanvasRenderingContext2D,
  kind: StickerKind,
  cx: number,
  cy: number,
  size: number,
  rotationDeg: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const s = size / 140;
  ctx.scale(s, s);

  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  if (kind === 'rocket') {
    // Tilt rocket slightly dynamically upward-right
    ctx.rotate(-0.22);
    // Exhaust flame
    const flameGrad = ctx.createLinearGradient(0, 32, 0, 76);
    flameGrad.addColorStop(0, '#FEF08A');
    flameGrad.addColorStop(0.5, '#F97316');
    flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0.1)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-14, 34);
    ctx.quadraticCurveTo(-8, 62, 0, 74);
    ctx.quadraticCurveTo(8, 62, 14, 34);
    ctx.closePath();
    ctx.fill();

    // Left & Right Fins
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(-18, 12);
    ctx.lineTo(-36, 36);
    ctx.lineTo(-14, 32);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(18, 12);
    ctx.lineTo(36, 36);
    ctx.lineTo(14, 32);
    ctx.closePath();
    ctx.fill();

    // Main rocket body
    const bodyGrad = ctx.createLinearGradient(-22, -55, 22, 35);
    bodyGrad.addColorStop(0, '#FFFFFF');
    bodyGrad.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.quadraticCurveTo(26, -24, 18, 34);
    ctx.lineTo(-18, 34);
    ctx.quadraticCurveTo(-26, -24, 0, -64);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    // Nose cone accent
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.quadraticCurveTo(13, -44, 15, -34);
    ctx.lineTo(-15, -34);
    ctx.quadraticCurveTo(-13, -44, 0, -64);
    ctx.closePath();
    ctx.fill();

    // Window porthole
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(0, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#1E293B';
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(-3.5, -13.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Nozzle base
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, -12, 32, 24, 8, 3);
    ctx.fill();
  } else if (kind === 'wifi') {
    // Glowing circle badge
    const bgGrad = ctx.createLinearGradient(-56, -56, 56, 56);
    bgGrad.addColorStop(0, '#0EA5E9');
    bgGrad.addColorStop(1, '#2563EB');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;

    // 3 arcs
    const baseY = 22;
    for (const r of [42, 27, 13]) {
      ctx.beginPath();
      ctx.arc(0, baseY, r, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.stroke();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(0, baseY, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'router') {
    // White circle backing
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, -60, -52, 120, 104, 24);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#38BDF8';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    // Antennas
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 2);
    ctx.lineTo(-34, -32);
    ctx.moveTo(26, 2);
    ctx.lineTo(34, -32);
    ctx.stroke();

    // WiFi waves above router
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, -10, 14, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -10, 24, -Math.PI * 0.78, -Math.PI * 0.22);
    ctx.stroke();

    // Router body
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, -44, 4, 88, 28, 8);
    ctx.fill();
    // LED indicators
    const leds = ['#22C55E', '#38BDF8', '#FACC15', '#22C55E'];
    leds.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(-26 + idx * 14, 18, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'lightning') {
    const grad = ctx.createLinearGradient(-50, -50, 50, 50);
    grad.addColorStop(0, '#FACC15');
    grad.addColorStop(1, '#EA580C');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(8, -36);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-2, 4);
    ctx.lineTo(-10, 36);
    ctx.lineTo(24, -6);
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'speedometer') {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    // Colored gauge arc
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(0, 8, 34, Math.PI * 0.85, Math.PI * 1.45);
    ctx.stroke();

    ctx.strokeStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(0, 8, 34, Math.PI * 1.45, Math.PI * 2.15);
    ctx.stroke();

    // Needle pointing high right
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(26, -12);
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 8, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.font = '800 13px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAX SPEED', 0, 35);
  } else if (kind === 'globe') {
    const gGrad = ctx.createLinearGradient(-52, -52, 52, 52);
    gGrad.addColorStop(0, '#10B981');
    gGrad.addColorStop(1, '#0369A1');
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(46, 0);
    ctx.moveTo(0, -46);
    ctx.lineTo(0, 46);
    ctx.stroke();
  } else if (kind === 'free-install') {
    // 14-point starburst seal
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    const spikes = 16;
    for (let i = 0; i < spikes * 2; i += 1) {
      const r = i % 2 === 0 ? 60 : 50;
      const a = (i * Math.PI) / spikes;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FACC15';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 18px "Fredoka", system-ui, sans-serif';
    ctx.fillText('GRATIS', 0, -10);
    ctx.fillStyle = '#FACC15';
    ctx.font = '800 16px "Fredoka", system-ui, sans-serif';
    ctx.fillText('PASANG', 0, 12);
  } else if (kind === 'unlimited') {
    const uGrad = ctx.createLinearGradient(-64, -28, 64, 28);
    uGrad.addColorStop(0, '#7C3AED');
    uGrad.addColorStop(1, '#2563EB');
    ctx.fillStyle = uGrad;
    drawRoundedRect(ctx, -64, -30, 128, 60, 20);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#FACC15';
    ctx.font = '800 22px "Fredoka", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UNLIMITED', 0, -8);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('TANPA FUP', 0, 14);
  }

  ctx.restore();
}

function renderCustomBrochureCanvas(
  canvas: HTMLCanvasElement,
  state: {
    themeId: ThemeId;
    ratio: RatioMode;
    bgMode: BgMode;
    bgImageCanvas: HTMLCanvasElement | null;
    bgDimOpacity: number;
    badgeText: string;
    headline: string;
    subheadline: string;
    priceBoxes: PriceCardBox[];
    showContact: boolean;
    contactName: string;
    contactPhone: string;
    stickers: PlacedSticker[];
    photo: UserPhotoLayer | null;
    selectedElement?: { type: 'photo' } | { type: 'card'; id: string } | { type: 'sticker'; id: string } | null;
    showSelectionBox: boolean;
  }
) {
  const { width, height } = getCanvasDimensions(state.ratio);
  const isTall = state.ratio === '9:16';
  const isWide = state.ratio === '4:3';
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const theme = THEMES[state.themeId];

  // 1. Background (Gradient or Cover-Fitted Image)
  const bgGrad = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bgGrad.addColorStop(0, theme.bgStops[0]);
  bgGrad.addColorStop(0.52, theme.bgStops[1]);
  bgGrad.addColorStop(1, theme.bgStops[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (state.bgMode !== 'gradient' && state.bgImageCanvas) {
    const bgImg = state.bgImageCanvas;
    const scale = Math.max(width / Math.max(1, bgImg.width), height / Math.max(1, bgImg.height));
    const drawW = bgImg.width * scale;
    const drawH = bgImg.height * scale;
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);

    if (state.bgDimOpacity > 0) {
      ctx.fillStyle = `rgba(15, 23, 42, ${Math.min(0.75, Math.max(0, state.bgDimOpacity))})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    // 2. Dynamic tech / speed geometric accents (when using plain gradient theme)
    ctx.save();
    const radial = ctx.createRadialGradient(
      width * 0.5,
      height * 0.2,
      40,
      width * 0.5,
      height * 0.2,
      width * 0.72
    );
    radial.addColorStop(0, theme.glowColor);
    radial.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);

    // Subtle concentric WiFi rings in backdrop
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 4;
    for (const r of [240, 380, 520, 660]) {
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.16, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Diagonal light beams
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.65);
    ctx.lineTo(width, height * 0.42);
    ctx.lineTo(width, height * 0.58);
    ctx.lineTo(0, height * 0.81);
    ctx.closePath();
    ctx.fill();

    // Subtle dot grid top-right & bottom-left
    ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
    for (let gx = 0; gx < 6; gx += 1) {
      for (let gy = 0; gy < 5; gy += 1) {
        ctx.beginPath();
        ctx.arc(width - 54 - gx * 22, 54 + gy * 22, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(54 + gx * 22, height - 54 - gy * 22, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 3. Header Section (Badge + Headline + Subheadline)
  let headerCursorY = isTall ? 116 : isWide ? 38 : 50;
  ctx.save();
  ctx.textAlign = 'center';

  if (state.badgeText.trim()) {
    const cleanBadge = state.badgeText.trim().toUpperCase();
    ctx.font = `800 ${isWide ? 22 : isTall ? 28 : 26}px "Fredoka", system-ui, sans-serif`;
    const bw = Math.min(width - 120, ctx.measureText(cleanBadge).width + 64);
    const bh = isWide ? 42 : 50;
    const bx = (width - bw) / 2;
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = theme.accentColor;
    drawRoundedRect(ctx, bx, headerCursorY, bw, bh, bh / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = theme.accentText;
    ctx.textBaseline = 'middle';
    ctx.fillText(cleanBadge, width / 2, headerCursorY + bh / 2 + 1, bw - 28);
    headerCursorY += bh + (isWide ? 14 : 22);
  }

  if (state.headline.trim()) {
    const lines = state.headline.trim().split('\n').slice(0, 3);
    const fontSize = isTall ? 70 : isWide ? 52 : 56;
    ctx.font = `700 ${fontSize}px "Fredoka", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    lines.forEach((line, idx) => {
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.strokeText(line.trim(), width / 2, headerCursorY + idx * (fontSize * 1.12), width - 110);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(line.trim(), width / 2, headerCursorY + idx * (fontSize * 1.12), width - 110);
    });
    headerCursorY += lines.length * (fontSize * 1.12) + (isWide ? 6 : 10);
  }

  if (state.subheadline.trim()) {
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 10;
    ctx.font = `700 ${isWide ? 24 : isTall ? 30 : 28}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.textBaseline = 'top';
    ctx.fillText(state.subheadline.trim(), width / 2, headerCursorY, width - 110);
  }
  ctx.restore();

  const drawUserPhoto = () => {
    if (!state.photo) return;
    const p = state.photo;
    const src = p.processedCanvas;
    const aspect = src.height / Math.max(1, src.width);
    const baseSpan = isWide ? height * 0.44 : width * 0.44;
    const drawW = baseSpan * p.scale;
    const drawH = drawW * aspect;
    const px = p.x * width - drawW / 2;
    const py = p.y * height - drawH / 2;

    ctx.save();
    if (p.frame === 'circle') {
      const radius = Math.min(drawW, drawH) / 2;
      const cx = p.x * width;
      const cy = p.y * height;
      ctx.shadowColor = 'rgba(15, 23, 42, 0.38)';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - (p.whiteOutline ? 8 : 0), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(src, px, py, drawW, drawH);
      ctx.restore();
      if (p.whiteOutline) {
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (p.frame === 'rounded') {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
      ctx.shadowBlur = 24;
      drawRoundedRect(ctx, px, py, drawW, drawH, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      drawRoundedRect(ctx, px, py, drawW, drawH, 32);
      ctx.clip();
      ctx.drawImage(src, px, py, drawW, drawH);
      ctx.restore();
      if (p.whiteOutline) {
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#FFFFFF';
        drawRoundedRect(ctx, px, py, drawW, drawH, 32);
        ctx.stroke();
      }
    } else {
      if (p.whiteOutline) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.92)';
        ctx.shadowBlur = 12;
        ctx.drawImage(src, px, py, drawW, drawH);
      }
      ctx.shadowColor = 'rgba(15, 23, 42, 0.42)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(src, px, py, drawW, drawH);
    }

    if (state.showSelectionBox && state.selectedElement?.type === 'photo') {
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(px - 6, py - 6, drawW + 12, drawH + 12);
    }
    ctx.restore();
  };

  if (state.photo && !state.photo.inFrontOfCard) {
    drawUserPhoto();
  }

  // 4. Price Card Boxes (supports 1 or more separate package cards)
  for (const box of state.priceBoxes) {
    const layoutInfo = computePriceBoxLayout(box, width, height, state.ratio);
    const {
      pkgs,
      vScale,
      cardCenterX,
      cardW,
      cardH,
      cardX,
      cardYTop,
      innerPad,
      rowGap,
      rowH,
      gridGap,
      tileH,
    } = layoutInfo;
    const speedFontScale = box.speedFontScale ?? 1;
    const priceFontScale = box.priceFontScale ?? 1;
    const unitFontScale = Math.max(0.75, Math.min(1.3, priceFontScale));

    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = theme.cardBg;
    drawRoundedRect(ctx, cardX, cardYTop, cardW, cardH, Math.round(34 * vScale));
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 4;
    ctx.strokeStyle = theme.cardBorder;
    ctx.stroke();

    if (box.title.trim()) {
      const bannerW = Math.min(cardW - 36, Math.round(480 * Math.max(0.65, box.scale)));
      const bannerH = Math.round((isWide ? 48 : 54) * vScale);
      const bannerX = cardCenterX - bannerW / 2;
      const bannerY = cardYTop - bannerH / 2 + 4;
      ctx.fillStyle = theme.speedPillBg;
      drawRoundedRect(ctx, bannerX, bannerY, bannerW, bannerH, bannerH / 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round((isWide ? 25 : 28) * vScale)}px "Fredoka", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        box.title.trim().toUpperCase(),
        cardCenterX,
        bannerY + bannerH / 2 + 1,
        bannerW - 24
      );
    }

    const contentX = cardX + innerPad;
    const contentW = cardW - innerPad * 2;
    const contentY = cardYTop + innerPad + (box.title.trim() ? Math.round(22 * vScale) : 0);

    if (pkgs.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = `600 ${Math.round(22 * vScale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Tambahkan paket harga di panel kanan', cardCenterX, contentY + 36, contentW - 12);
    } else if (box.layout === 'grid' && pkgs.length > 1) {
      const colW = (contentW - gridGap) / 2;
      pkgs.forEach((pkg, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const isLastOdd = idx === pkgs.length - 1 && pkgs.length % 2 === 1;
        const w = isLastOdd ? contentW : colW;
        const tx = contentX + col * (colW + gridGap);
        const ty = contentY + row * (tileH + gridGap);

        ctx.fillStyle = theme.rowBg;
        drawRoundedRect(ctx, tx, ty, w, tileH, Math.round(22 * vScale));
        ctx.fill();
        ctx.lineWidth = pkg.isBest ? 4 : 2;
        ctx.strokeStyle = pkg.isBest ? theme.bestRing : theme.rowBorder;
        ctx.stroke();

        // Speed pill top
        const pillW = Math.min(w - 20, Math.round(220 * vScale));
        const pillH = Math.round((isWide ? 36 : 42) * vScale);
        ctx.fillStyle = theme.speedPillBg;
        drawRoundedRect(ctx, tx + (w - pillW) / 2, ty + Math.round(14 * vScale), pillW, pillH, pillH / 2);
        ctx.fill();
        ctx.fillStyle = theme.speedPillText;
        ctx.font = `800 ${Math.max(11, Math.round((isWide ? 22 : 25) * vScale * speedFontScale))}px "Fredoka", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          pkg.speed || 'Speed',
          tx + w / 2,
          ty + Math.round(14 * vScale) + pillH / 2 + 1,
          pillW - 14
        );

        // Price bottom
        ctx.fillStyle = theme.priceText;
        const baseGridPriceSize = isWide ? 30 : pkgs.length <= 2 ? 38 : 34;
        ctx.font = `800 ${Math.max(12, Math.round(baseGridPriceSize * vScale * priceFontScale))}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(
          pkg.price || 'Rp -',
          tx + w / 2,
          ty + tileH - Math.round((isWide ? 36 : 42) * vScale),
          w - 18
        );

        if (pkg.unit.trim()) {
          ctx.fillStyle = '#64748B';
          ctx.font = `600 ${Math.max(10, Math.round((isWide ? 16 : 18) * vScale * unitFontScale))}px system-ui, sans-serif`;
          ctx.fillText(
            pkg.unit.trim(),
            tx + w / 2,
            ty + tileH - Math.round((isWide ? 14 : 16) * vScale),
            w - 18
          );
        }

        if (pkg.isBest) {
          const badgeW = Math.round(82 * vScale);
          const badgeH = Math.round(26 * vScale);
          ctx.fillStyle = theme.bestBadgeBg;
          drawRoundedRect(ctx, tx + w - badgeW - 8, ty - badgeH * 0.4, badgeW, badgeH, badgeH / 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 ${Math.round(14 * vScale)}px system-ui, sans-serif`;
          ctx.fillText('TERLARIS', tx + w - badgeW / 2 - 8, ty - badgeH * 0.4 + badgeH / 2 + 1);
        }
      });
    } else {
      pkgs.forEach((pkg, idx) => {
        const ry = contentY + idx * (rowH + rowGap);
        ctx.fillStyle = theme.rowBg;
        drawRoundedRect(ctx, contentX, ry, contentW, rowH, Math.round(22 * vScale));
        ctx.fill();
        ctx.lineWidth = pkg.isBest ? 4 : 2;
        ctx.strokeStyle = pkg.isBest ? theme.bestRing : theme.rowBorder;
        ctx.stroke();

        // Speed pill on left
        const pillW = Math.min(Math.round(250 * vScale), Math.round(contentW * 0.37));
        const pillH = rowH - Math.round(18 * vScale);
        const pillX = contentX + Math.round(10 * vScale);
        const pillY = ry + Math.round(9 * vScale);
        ctx.fillStyle = theme.speedPillBg;
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, Math.round(16 * vScale));
        ctx.fill();

        ctx.fillStyle = theme.speedPillText;
        const speedSize = Math.max(
          11,
          Math.round((isWide ? 26 : pkgs.length >= 6 ? 28 : 32) * vScale * speedFontScale)
        );
        ctx.font = `800 ${speedSize}px "Fredoka", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pkg.speed || 'Speed', pillX + pillW / 2, pillY + pillH / 2 + 1, pillW - 14);

        // Price on right
        const unitText = pkg.unit.trim();
        ctx.textAlign = 'right';
        const rightPad = contentX + contentW - Math.round(20 * vScale);
        if (unitText) {
          ctx.fillStyle = '#64748B';
          ctx.font = `700 ${Math.max(10, Math.round((isWide ? 18 : 20) * vScale * unitFontScale))}px system-ui, sans-serif`;
          ctx.fillText(unitText, rightPad, ry + rowH / 2 + 2);
        }
        const unitW = unitText ? ctx.measureText(unitText).width + 6 : 0;
        ctx.fillStyle = theme.priceText;
        const rowPriceSize = Math.max(
          12,
          Math.round((isWide ? 32 : pkgs.length >= 6 ? 34 : 40) * vScale * priceFontScale)
        );
        ctx.font = `800 ${rowPriceSize}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(
          pkg.price || 'Rp -',
          rightPad - unitW,
          ry + rowH / 2 + 1,
          Math.max(40, contentW - pillW - unitW - Math.round(48 * vScale))
        );

        if (pkg.isBest) {
          const badgeW = Math.round(92 * vScale);
          const badgeH = Math.round(26 * vScale);
          ctx.fillStyle = theme.bestBadgeBg;
          drawRoundedRect(
            ctx,
            pillX + pillW - badgeW * 0.6,
            ry - badgeH * 0.42,
            badgeW,
            badgeH,
            badgeH / 2
          );
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `800 ${Math.round(14 * vScale)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(
            'BEST DEAL',
            pillX + pillW - badgeW * 0.1,
            ry - badgeH * 0.42 + badgeH / 2 + 1
          );
        }
      });
    }

    if (
      state.showSelectionBox &&
      state.selectedElement?.type === 'card' &&
      state.selectedElement.id === box.id
    ) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(cardX - 6, cardYTop - 26, cardW + 12, cardH + 32);
    }
    ctx.restore();
  }

  if (state.photo && state.photo.inFrontOfCard) {
    drawUserPhoto();
  }

  // 5. Placed Stickers
  for (const sticker of state.stickers) {
    const sx = sticker.x * width;
    const sy = sticker.y * height;
    const stickerSize = (isWide ? 136 : 150) * sticker.scale;
    drawVectorSticker(ctx, sticker.kind, sx, sy, stickerSize, sticker.rotation);

    if (
      state.showSelectionBox &&
      state.selectedElement?.type === 'sticker' &&
      state.selectedElement.id === sticker.id
    ) {
      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(
        sx - stickerSize * 0.56,
        sy - stickerSize * 0.56,
        stickerSize * 1.12,
        stickerSize * 1.12
      );
      ctx.restore();
    }
  }

  // 6. Optional Sales Contact Footer Bar
  if (state.showContact && (state.contactName.trim() || state.contactPhone.trim())) {
    const barH = isWide ? 62 : 74;
    const barW = isWide ? Math.min(width - 120, 1080) : width - 84;
    const bx = (width - barW) / 2;
    const by = height - barH - (isWide ? 22 : 28);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = theme.footerBg;
    drawRoundedRect(ctx, bx, by, barW, barH, barH / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();

    const textParts = [
      state.contactName.trim(),
      state.contactPhone.trim(),
    ].filter(Boolean);
    const label = `Info & Pemasangan: ${textParts.join('  •  ')}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${isWide ? 25 : 28}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, by + barH / 2 + 1, barW - 60);
    ctx.restore();
  }
}

export const CustomBrochureStudio: React.FC<CustomBrochureStudioProps> = ({
  mediaCategories,
  defaultCategory = 'Promo',
  onClose,
  onSavedToMedia,
  onNotify,
}) => {
  const [themeId, setThemeId] = useState<ThemeId>('oren');
  const [ratio, setRatio] = useState<RatioMode>('1:1');
  const [bgMode, setBgMode] = useState<BgMode>('gradient');
  const [bgDimOpacity, setBgDimOpacity] = useState<number>(0.18);
  const [templateBgMap, setTemplateBgMap] = useState<Partial<Record<ThemeId, HTMLCanvasElement>>>({});
  const [loadingTemplateBgId, setLoadingTemplateBgId] = useState<ThemeId | null>(null);
  const [customBgImage, setCustomBgImage] = useState<{
    canvas: HTMLCanvasElement;
    previewUrl: string;
    fileName: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<EditorTab>('theme');

  // Header & price boxes
  const [badgeText, setBadgeText] = useState<string>('PROMO SPESIAL WIFI');
  const [headline, setHeadline] = useState<string>('INTERNET SUPER CEPAT');
  const [subheadline, setSubheadline] = useState<string>('Unlimited Tanpa FUP • Gratis Pemasangan');
  const [priceBoxes, setPriceBoxes] = useState<PriceCardBox[]>(() => [
    {
      id: 'box-init-1',
      title: 'PAKET OXYLITE',
      layout: 'rows',
      packages: PRICE_PRESETS[0].packages.map((p, idx) => ({ ...p, id: `pkg-init-${idx}` })),
      x: 0.5,
      y: 0.59,
      scale: 1,
    },
  ]);
  const [activeBoxId, setActiveBoxId] = useState<string>('box-init-1');

  const activeBox = useMemo(
    () => priceBoxes.find((b) => b.id === activeBoxId) || priceBoxes[0],
    [priceBoxes, activeBoxId]
  );

  // Contact footer
  const [showContact, setShowContact] = useState<boolean>(true);
  const [contactName, setContactName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('oxykal_brochure_contact_prefs_v1');
      if (saved) return JSON.parse(saved).salesName || '';
    } catch {
      // ignore
    }
    return '';
  });
  const [contactPhone, setContactPhone] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('oxykal_brochure_contact_prefs_v1');
      if (saved) return JSON.parse(saved).waNumber || '';
    } catch {
      // ignore
    }
    return '';
  });

  // Stickers
  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { id: 'stk-init-1', kind: 'rocket', x: 0.14, y: 0.16, scale: 1.05, rotation: -8 },
    { id: 'stk-init-2', kind: 'wifi', x: 0.86, y: 0.17, scale: 0.92, rotation: 10 },
  ]);

  // Personal Photo & Remove BG state
  const [photo, setPhoto] = useState<UserPhotoLayer | null>(null);
  const [isProcessingBg, setIsProcessingBg] = useState<boolean>(false);
  const [showManualBrush, setShowManualBrush] = useState<boolean>(false);
  const [brushMode, setBrushMode] = useState<'erase' | 'restore'>('erase');
  const [brushSize, setBrushSize] = useState<number>(28);

  // Selection & Canvas Drag
  const [selectedElement, setSelectedElement] = useState<
    { type: 'photo' } | { type: 'card'; id: string } | { type: 'sticker'; id: string } | null
  >(null);
  const dragStateRef = useRef<{
    target: { type: 'photo' } | { type: 'card'; id: string } | { type: 'sticker'; id: string };
    startPointerX: number;
    startPointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // Save to Media dialog
  const [showSavePanel, setShowSavePanel] = useState<boolean>(false);
  const [saveTitle, setSaveTitle] = useState<string>('Custom Brosur Promo');
  const [saveCategory, setSaveCategory] = useState<MediaCategory>(defaultCategory || 'Promo');
  const [saveAsNew, setSaveAsNew] = useState<boolean>(true);
  const [isSavingMedia, setIsSavingMedia] = useState<boolean>(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const bgImageInputRef = useRef<HTMLInputElement | null>(null);
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPaintingBrushRef = useRef<boolean>(false);

  const loadThemeTemplateBg = useCallback(
    async (targetTheme: ThemeId): Promise<HTMLCanvasElement | null> => {
      if (templateBgMap[targetTheme]) return templateBgMap[targetTheme]!;
      setLoadingTemplateBgId(targetTheme);
      try {
        const img = await loadImageFromUrl(THEMES[targetTheme].bgTemplateUrl);
        const scaled = createScaledCanvasFromImage(img, 1920);
        setTemplateBgMap((prev) => ({ ...prev, [targetTheme]: scaled }));
        return scaled;
      } catch {
        onNotify?.(`Gagal memuat background Template 1 (${THEMES[targetTheme].name}).`);
        return null;
      } finally {
        setLoadingTemplateBgId((curr) => (curr === targetTheme ? null : curr));
      }
    },
    [templateBgMap, onNotify]
  );

  // Preload all 3 theme background templates silently so switching is instant
  useEffect(() => {
    let active = true;
    (Object.keys(THEMES) as ThemeId[]).forEach((tId) => {
      if (templateBgMap[tId]) return;
      loadImageFromUrl(THEMES[tId].bgTemplateUrl)
        .then((img) => {
          if (!active) return;
          const scaled = createScaledCanvasFromImage(img, 1920);
          setTemplateBgMap((prev) => (prev[tId] ? prev : { ...prev, [tId]: scaled }));
        })
        .catch(() => {
          // Will retry on explicit selection if needed
        });
    });
    return () => {
      active = false;
    };
  }, []);

  // Revoke custom background preview URL on cleanup/replace
  useEffect(() => {
    const url = customBgImage?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [customBgImage?.previewUrl]);

  const activeBgImageCanvas = useMemo(() => {
    if (bgMode === 'template1') return templateBgMap[themeId] || null;
    if (bgMode === 'custom') return customBgImage?.canvas || null;
    return null;
  }, [bgMode, themeId, templateBgMap, customBgImage]);

  const drawPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderCustomBrochureCanvas(canvas, {
      themeId,
      ratio,
      bgMode,
      bgImageCanvas: activeBgImageCanvas,
      bgDimOpacity,
      badgeText,
      headline,
      subheadline,
      priceBoxes,
      showContact,
      contactName,
      contactPhone,
      stickers,
      photo,
      selectedElement,
      showSelectionBox: true,
    });
  }, [
    themeId,
    ratio,
    bgMode,
    activeBgImageCanvas,
    bgDimOpacity,
    badgeText,
    headline,
    subheadline,
    priceBoxes,
    showContact,
    contactName,
    contactPhone,
    stickers,
    photo,
    selectedElement,
  ]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  // Helper to get normalized pointer coordinates inside the canvas
  const getCanvasNormalizedPoint = (clientX: number, clientY: number) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const pt = getCanvasNormalizedPoint(e.clientX, e.clientY);

    // 1. Check stickers top-to-bottom (reverse render order)
    for (let i = stickers.length - 1; i >= 0; i -= 1) {
      const stk = stickers[i];
      const halfHit = (0.085 * stk.scale);
      if (Math.abs(pt.x - stk.x) <= halfHit && Math.abs(pt.y - stk.y) <= halfHit) {
        setSelectedElement({ type: 'sticker', id: stk.id });
        setActiveTab('stickers');
        dragStateRef.current = {
          target: { type: 'sticker', id: stk.id },
          startPointerX: pt.x,
          startPointerY: pt.y,
          startX: stk.x,
          startY: stk.y,
        };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 2. Check photo if in front or hit outside card
    const dims = getCanvasDimensions(ratio);
    const checkPhotoHit = () => {
      if (!photo) return false;
      const aspect = photo.processedCanvas.height / Math.max(1, photo.processedCanvas.width);
      const baseSpan = ratio === '4:3' ? dims.height * 0.44 : dims.width * 0.44;
      const drawW = baseSpan * photo.scale;
      const drawH = drawW * aspect;
      const halfW = drawW / dims.width / 2;
      const halfH = drawH / dims.height / 2;
      return Math.abs(pt.x - photo.x) <= halfW && Math.abs(pt.y - photo.y) <= halfH;
    };

    if (photo && photo.inFrontOfCard && checkPhotoHit()) {
      setSelectedElement({ type: 'photo' });
      setActiveTab('photo');
      dragStateRef.current = {
        target: { type: 'photo' },
        startPointerX: pt.x,
        startPointerY: pt.y,
        startX: photo.x,
        startY: photo.y,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // 3. Check price card boxes top-to-bottom (reverse render order)
    const pointerPxX = pt.x * dims.width;
    const pointerPxY = pt.y * dims.height;
    for (let i = priceBoxes.length - 1; i >= 0; i -= 1) {
      const box = priceBoxes[i];
      const layoutInfo = computePriceBoxLayout(box, dims.width, dims.height, ratio);
      if (
        pointerPxX >= layoutInfo.cardX - 8 &&
        pointerPxX <= layoutInfo.cardX + layoutInfo.cardW + 8 &&
        pointerPxY >= layoutInfo.cardYTop - 28 &&
        pointerPxY <= layoutInfo.cardYTop + layoutInfo.cardH + 8
      ) {
        setSelectedElement({ type: 'card', id: box.id });
        setActiveBoxId(box.id);
        setActiveTab('prices');
        dragStateRef.current = {
          target: { type: 'card', id: box.id },
          startPointerX: pt.x,
          startPointerY: pt.y,
          startX: box.x,
          startY: box.y,
        };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 4. Fallback check photo behind card
    if (photo && checkPhotoHit()) {
      setSelectedElement({ type: 'photo' });
      setActiveTab('photo');
      dragStateRef.current = {
        target: { type: 'photo' },
        startPointerX: pt.x,
        startPointerY: pt.y,
        startX: photo.x,
        startY: photo.y,
      };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    setSelectedElement(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = getCanvasNormalizedPoint(e.clientX, e.clientY);
    const dx = pt.x - drag.startPointerX;
    const dy = pt.y - drag.startPointerY;
    const nextX = Math.max(0.05, Math.min(0.95, drag.startX + dx));
    const nextY = Math.max(0.06, Math.min(0.94, drag.startY + dy));

    if (drag.target.type === 'sticker') {
      const targetId = drag.target.id;
      setStickers((prev) =>
        prev.map((s) => (s.id === targetId ? { ...s, x: nextX, y: nextY } : s))
      );
    } else if (drag.target.type === 'photo') {
      setPhoto((prev) => (prev ? { ...prev, x: nextX, y: nextY } : null));
    } else if (drag.target.type === 'card') {
      const targetCardId = drag.target.id;
      const clampedX = Math.max(0.15, Math.min(0.85, nextX));
      const clampedY = Math.max(0.22, Math.min(0.84, nextY));
      setPriceBoxes((prev) =>
        prev.map((b) => (b.id === targetCardId ? { ...b, x: clampedX, y: clampedY } : b))
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      try {
        previewCanvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  // Price Box & Package handlers
  const updateActiveBox = (patch: Partial<PriceCardBox>) => {
    if (!activeBox) return;
    setPriceBoxes((prev) =>
      prev.map((b) => (b.id === activeBox.id ? { ...b, ...patch } : b))
    );
  };

  const handleAddPriceBox = () => {
    if (priceBoxes.length >= 4) return;
    const first = priceBoxes[0];
    const last = priceBoxes[priceBoxes.length - 1];
    let spawnX = 0.5;
    let spawnY = Math.min(0.8, (last?.y ?? 0.5) + 0.2);
    let spawnScale = 0.68;

    if (first && first.x < 0.44 && priceBoxes.length === 1) {
      spawnX = 0.72;
      spawnY = first.y;
      spawnScale = Math.min(first.scale, 0.56);
    } else if (first && first.x > 0.56 && priceBoxes.length === 1) {
      spawnX = 0.28;
      spawnY = first.y;
      spawnScale = Math.min(first.scale, 0.56);
    }

    const newBox: PriceCardBox = {
      id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: priceBoxes.length === 1 ? 'PAKET STREAM' : `PAKET #${priceBoxes.length + 1}`,
      layout: 'rows',
      packages: [
        {
          id: `pkg-${Date.now()}-1`,
          speed: '100 Mbps',
          price: 'Rp 199.000',
          unit: '/bln',
          isBest: true,
        },
        {
          id: `pkg-${Date.now()}-2`,
          speed: '200 Mbps',
          price: 'Rp 242.000',
          unit: '/bln',
        },
      ],
      x: spawnX,
      y: spawnY,
      scale: spawnScale,
    };

    setPriceBoxes((prev) => [...prev, newBox]);
    setActiveBoxId(newBox.id);
    setSelectedElement({ type: 'card', id: newBox.id });
    onNotify?.('Kotak harga baru ditambahkan! Atur judul, isi paket & posisinya.');
  };

  const handleRemovePriceBox = (boxId: string) => {
    if (priceBoxes.length <= 1) return;
    const remaining = priceBoxes.filter((b) => b.id !== boxId);
    setPriceBoxes(remaining);
    if (activeBoxId === boxId) {
      setActiveBoxId(remaining[0].id);
    }
    if (selectedElement?.type === 'card' && selectedElement.id === boxId) {
      setSelectedElement({ type: 'card', id: remaining[0].id });
    }
  };

  const handleApplyPreset = (presetId: string) => {
    const found = PRICE_PRESETS.find((p) => p.id === presetId);
    if (!found || !activeBox) return;
    if (priceBoxes.length === 1 || activeBox.id === priceBoxes[0]?.id) {
      setHeadline(found.headline);
      setSubheadline(found.subheadline);
    }
    updateActiveBox({
      title: found.cardTitle,
      packages: found.packages.map((p, idx) => ({
        ...p,
        id: `pkg-${Date.now()}-${idx}`,
      })),
    });
    onNotify?.(`Template "${found.label}" diterapkan ke kotak ini.`);
  };

  const handleAddPackage = () => {
    if (!activeBox) return;
    updateActiveBox({
      packages: [
        ...activeBox.packages,
        {
          id: `pkg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          speed: '30 Mbps',
          price: 'Rp 150.000',
          unit: '/bln',
        },
      ],
    });
  };

  const handleUpdatePackage = (id: string, patch: Partial<PricePackage>) => {
    if (!activeBox) return;
    updateActiveBox({
      packages: activeBox.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  const handleRemovePackage = (id: string) => {
    if (!activeBox) return;
    updateActiveBox({
      packages: activeBox.packages.filter((p) => p.id !== id),
    });
  };

  // Sticker handlers
  const handleAddSticker = (kind: StickerKind) => {
    const offset = (stickers.length % 5) * 0.04;
    const newStk: PlacedSticker = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      x: 0.5 + (stickers.length % 2 === 0 ? -0.24 : 0.24),
      y: 0.22 + offset,
      scale: 0.95,
      rotation: stickers.length % 2 === 0 ? -6 : 6,
    };
    setStickers((prev) => [...prev, newStk]);
    setSelectedElement({ type: 'sticker', id: newStk.id });
  };

  const selectedSticker = useMemo(
    () =>
      selectedElement?.type === 'sticker'
        ? stickers.find((s) => s.id === selectedElement.id) || null
        : null,
    [selectedElement, stickers]
  );

  // Background image upload handler
  const handleUploadBgImage = async (file: File | null) => {
    if (!file) return;
    try {
      const img = await loadImageFromFile(file);
      const scaledCanvas = createScaledCanvasFromImage(img, 1920);
      const previewUrl = URL.createObjectURL(file);
      setCustomBgImage({
        canvas: scaledCanvas,
        previewUrl,
        fileName: file.name,
      });
      setBgMode('custom');
      onNotify?.('Gambar background sendiri berhasil dipasang!');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal memuat gambar background.');
    }
  };

  // User Photo & Remove BG handlers
  const handleUploadUserPhoto = async (file: File | null) => {
    if (!file) return;
    try {
      const img = await loadImageFromFile(file);
      const originalCanvas = createScaledCanvasFromImage(img, 1000);
      const copyCanvas = document.createElement('canvas');
      copyCanvas.width = originalCanvas.width;
      copyCanvas.height = originalCanvas.height;
      copyCanvas.getContext('2d')?.drawImage(originalCanvas, 0, 0);

      setPhoto({
        originalCanvas,
        processedCanvas: copyCanvas,
        fileName: file.name,
        x: 0.78,
        y: 0.74,
        scale: 0.85,
        frame: 'cutout',
        whiteOutline: true,
        inFrontOfCard: true,
        bgRemoved: false,
        tolerance: 34,
        feather: 2,
        hasManualEdits: false,
      });
      setSelectedElement({ type: 'photo' });
      onNotify?.('Foto ditambahkan! Klik "Hapus BG Otomatis" jika ingin hapus background.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal memuat foto.');
    }
  };

  const runAutoRemoveBg = (
    targetPhoto: UserPhotoLayer,
    tolerance: number,
    feather: number
  ) => {
    setIsProcessingBg(true);
    window.setTimeout(() => {
      try {
        const cutout = removeImageBackground(targetPhoto.originalCanvas, {
          tolerance,
          feather,
          removeInnerHoles: true,
        });
        setPhoto((prev) =>
          prev
            ? {
                ...prev,
                processedCanvas: cutout,
                bgRemoved: true,
                tolerance,
                feather,
                hasManualEdits: false,
              }
            : null
        );
      } finally {
        setIsProcessingBg(false);
      }
    }, 15);
  };

  const handleResetPhotoBg = () => {
    if (!photo) return;
    const resetCanvas = document.createElement('canvas');
    resetCanvas.width = photo.originalCanvas.width;
    resetCanvas.height = photo.originalCanvas.height;
    resetCanvas.getContext('2d')?.drawImage(photo.originalCanvas, 0, 0);
    setPhoto((prev) =>
      prev
        ? {
            ...prev,
            processedCanvas: resetCanvas,
            bgRemoved: false,
            hasManualEdits: false,
          }
        : null
    );
  };

  // Manual touch-up brush canvas sync
  useEffect(() => {
    if (!showManualBrush || !photo || !brushCanvasRef.current) return;
    const bc = brushCanvasRef.current;
    bc.width = photo.processedCanvas.width;
    bc.height = photo.processedCanvas.height;
    const bctx = bc.getContext('2d');
    bctx?.clearRect(0, 0, bc.width, bc.height);
    bctx?.drawImage(photo.processedCanvas, 0, 0);
  }, [showManualBrush, photo]);

  const applyBrushStroke = (clientX: number, clientY: number) => {
    const bc = brushCanvasRef.current;
    if (!bc || !photo) return;
    const rect = bc.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * bc.width;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * bc.height;
    const radius = Math.max(4, (brushSize / Math.max(1, rect.width)) * bc.width);

    const bctx = bc.getContext('2d');
    if (!bctx) return;

    bctx.save();
    bctx.beginPath();
    bctx.arc(x, y, radius, 0, Math.PI * 2);
    bctx.clip();

    if (brushMode === 'erase') {
      bctx.clearRect(x - radius - 2, y - radius - 2, radius * 2 + 4, radius * 2 + 4);
    } else {
      bctx.drawImage(
        photo.originalCanvas,
        x - radius,
        y - radius,
        radius * 2,
        radius * 2,
        x - radius,
        y - radius,
        radius * 2,
        radius * 2
      );
    }
    bctx.restore();
  };

  const handleApplyManualBrush = () => {
    if (!photo || !brushCanvasRef.current) return;
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = brushCanvasRef.current.width;
    nextCanvas.height = brushCanvasRef.current.height;
    nextCanvas.getContext('2d')?.drawImage(brushCanvasRef.current, 0, 0);
    setPhoto((prev) =>
      prev
        ? {
            ...prev,
            processedCanvas: nextCanvas,
            bgRemoved: true,
            hasManualEdits: true,
          }
        : null
    );
    setShowManualBrush(false);
    onNotify?.('Rapikan background manual diterapkan.');
  };

  // Render clean high-res export canvas without selection dashed box
  const buildCleanExportCanvas = (): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    renderCustomBrochureCanvas(out, {
      themeId,
      ratio,
      bgMode,
      bgImageCanvas: activeBgImageCanvas,
      bgDimOpacity,
      badgeText,
      headline,
      subheadline,
      priceBoxes,
      showContact,
      contactName,
      contactPhone,
      stickers,
      photo,
      selectedElement: null,
      showSelectionBox: false,
    });
    return out;
  };

  const handleDownloadBrochure = () => {
    const exportCanvas = buildCleanExportCanvas();
    const safeTitle = (headline || 'custom-brosur')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40);
    const link = document.createElement('a');
    link.download = `${safeTitle || 'custom-brosur'}-${themeId}-${ratio.replace(':', 'x')}.png`;
    link.href = exportCanvas.toDataURL('image/png', 1.0);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify?.(`Brosur ${ratio} berhasil diunduh (PNG).`);
  };

  const handleOpenSavePanel = () => {
    const defaultName =
      headline.trim().split('\n')[0]?.slice(0, 80) || 'Custom Brosur Promo';
    setSaveTitle(defaultName);
    setShowSavePanel(true);
  };

  const handleConfirmSaveToMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingMedia) return;
    const cleanTitle = saveTitle.trim();
    if (!cleanTitle) {
      onNotify?.('Judul brosur tidak boleh kosong.');
      return;
    }

    setIsSavingMedia(true);
    try {
      const exportCanvas = buildCleanExportCanvas();
      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, 'image/png', 0.96)
      );
      if (!blob) {
        throw new Error('Gagal merender gambar brosur.');
      }
      const slug = cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/(^_|_$)/g, '')
        .slice(0, 50);
      const file = new File([blob], `${slug || 'custom_brosur'}.png`, {
        type: 'image/png',
      });

      const saved = await saveMediaFile(file, cleanTitle, saveCategory, {
        isNew: saveAsNew,
      });
      onSavedToMedia(saved);
      setShowSavePanel(false);
      onNotify?.(`"${cleanTitle}" berhasil disimpan ke Media Promo!`);
      onClose();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal menyimpan brosur ke Media.');
    } finally {
      setIsSavingMedia(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Custom Brosur Studio"
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[94dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* TOP HEADER */}
        <header className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
              <Palette className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Custom Brosur Harga
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden xs:block">
                Geser elemen di pratinjau, atur harga, stiker WiFi & foto + Hapus BG
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBrochure}
              className="min-h-[38px] px-3 sm:px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              title="Download hasil brosur ke perangkat (PNG)"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Download PNG</span>
              <span className="sm:hidden">Unduh</span>
            </button>

            <button
              type="button"
              onClick={handleOpenSavePanel}
              className="min-h-[38px] px-3 sm:px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              title="Simpan hasil brosur ke galeri Media"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>Simpan ke Media</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Tutup Custom Brosur"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* WORKSPACE: CANVAS PREVIEW + EDITOR PANEL */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT: INTERACTIVE CANVAS STAGE */}
          <div className="lg:flex-1 min-h-0 h-[44vh] lg:h-auto bg-slate-100 dark:bg-slate-950/90 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-3 sm:p-5 relative overflow-hidden">
            <div className="w-full flex items-center justify-between gap-2 mb-2 max-w-[520px] shrink-0">
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {(
                  [
                    { id: '1:1', label: '1:1' },
                    { id: '9:16', label: '9:16' },
                    { id: '4:3', label: '4:3' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRatio(item.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer tabular-nums ${
                      ratio === item.id
                        ? 'bg-orange-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <Move className="w-3.5 h-3.5 shrink-0" />
                <span>Klik & geser elemen di kanvas</span>
              </span>
            </div>

            <div className="flex-1 min-h-0 w-full flex items-center justify-center">
              <canvas
                ref={previewCanvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className="max-h-full max-w-full w-auto h-auto rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 touch-none cursor-grab active:cursor-grabbing bg-slate-900"
              />
            </div>
          </div>

          {/* RIGHT: TOOL PANEL */}
          <div className="flex-1 lg:flex-none lg:w-[410px] min-h-0 flex flex-col bg-white dark:bg-slate-900 overflow-hidden">
            {/* 4 Tool Tabs */}
            <div className="shrink-0 grid grid-cols-4 gap-1 p-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              {(
                [
                  { id: 'theme', label: 'Tema', Icon: Palette },
                  { id: 'prices', label: 'Harga', Icon: Tag },
                  { id: 'stickers', label: 'Stiker', Icon: Rocket },
                  { id: 'photo', label: 'Foto+BG', Icon: ImagePlus },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition-all cursor-pointer ${
                    activeTab === id
                      ? 'bg-orange-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {activeTab === 'theme' && (
                <>
                  {/* 3 Latar Themes */}
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Pilih 3 Tema Warna Brosur
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(Object.values(THEMES) as ThemePalette[]).map((t) => {
                        const isSelected = themeId === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setThemeId(t.id);
                              if (bgMode === 'template1') {
                                void loadThemeTemplateBg(t.id);
                              }
                            }}
                            className={`p-2 rounded-2xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/50 dark:bg-orange-500/10'
                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <div
                              style={{ background: t.swatch }}
                              className="w-full h-11 rounded-xl border border-black/10 mb-1.5 flex items-center justify-center"
                            >
                              {isSelected && (
                                <span className="w-5 h-5 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xs">
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-tight truncate">
                              {t.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Background Image Templates & Custom Upload (below Theme) */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <input
                      ref={bgImageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => {
                        handleUploadBgImage(e.target.files?.[0] || null);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Background Tema ({THEMES[themeId].name})
                      </span>
                      {bgMode === 'custom' && customBgImage && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomBgImage(null);
                            setBgMode('gradient');
                          }}
                          className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Hapus BG Sendiri
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {/* 1. Plain Gradient */}
                      <button
                        type="button"
                        onClick={() => setBgMode('gradient')}
                        className={`p-1.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          bgMode === 'gradient'
                            ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/50 dark:bg-orange-500/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div
                          style={{ background: THEMES[themeId].swatch }}
                          className="w-full h-14 rounded-xl border border-black/10 mb-1 flex items-center justify-center"
                        >
                          {bgMode === 'gradient' && (
                            <span className="w-5 h-5 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xs">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <span className="block text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate text-center">
                          Gradien
                        </span>
                      </button>

                      {/* 2. Template 1 per selected theme */}
                      <button
                        type="button"
                        onClick={() => {
                          setBgMode('template1');
                          void loadThemeTemplateBg(themeId);
                        }}
                        className={`p-1.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          bgMode === 'template1'
                            ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/50 dark:bg-orange-500/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="relative w-full h-14 rounded-xl border border-black/10 mb-1 overflow-hidden bg-slate-200 dark:bg-slate-800 flex items-center justify-center">
                          <img
                            src={THEMES[themeId].bgTemplateUrl}
                            alt={`Template 1 ${THEMES[themeId].name}`}
                            className="w-full h-full object-cover"
                          />
                          {loadingTemplateBgId === themeId && (
                            <span className="absolute inset-0 bg-slate-950/50 flex items-center justify-center text-white">
                              <Loader2 className="w-4 h-4 animate-spin" />
                            </span>
                          )}
                          {bgMode === 'template1' && loadingTemplateBgId !== themeId && (
                            <span className="absolute w-5 h-5 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xs">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <span className="block text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate text-center">
                          Template 1
                        </span>
                      </button>

                      {/* 3. Custom uploaded background */}
                      <button
                        type="button"
                        onClick={() => {
                          if (customBgImage && bgMode !== 'custom') {
                            setBgMode('custom');
                          } else {
                            bgImageInputRef.current?.click();
                          }
                        }}
                        className={`p-1.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          bgMode === 'custom'
                            ? 'border-orange-500 ring-2 ring-orange-500/30 bg-orange-50/50 dark:bg-orange-500/10'
                            : 'border-dashed border-slate-300 dark:border-slate-600 hover:border-orange-400'
                        }`}
                      >
                        <div className="relative w-full h-14 rounded-xl border border-black/10 mb-1 overflow-hidden bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center text-slate-500 dark:text-slate-300">
                          {customBgImage ? (
                            <>
                              <img
                                src={customBgImage.previewUrl}
                                alt="Background sendiri"
                                className="w-full h-full object-cover"
                              />
                              {bgMode === 'custom' && (
                                <span className="absolute w-5 h-5 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xs">
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </>
                          ) : (
                            <ImagePlus className="w-5 h-5 text-orange-500" />
                          )}
                        </div>
                        <span className="block text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate text-center">
                          {customBgImage ? 'BG Sendiri' : 'Upload BG'}
                        </span>
                      </button>
                    </div>

                    {customBgImage && (
                      <button
                        type="button"
                        onClick={() => bgImageInputRef.current?.click()}
                        className="w-full py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-orange-500" />
                        <span className="truncate">Ganti Gambar BG ({customBgImage.fileName})</span>
                      </button>
                    )}

                    {bgMode !== 'gradient' && (
                      <label className="block space-y-1 pt-1">
                        <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Gelapkan Latar (Agar Teks Jelas)</span>
                          <span className="tabular-nums">{Math.round(bgDimOpacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.65}
                          step={0.05}
                          value={bgDimOpacity}
                          onChange={(e) => setBgDimOpacity(Number(e.target.value))}
                          className="w-full accent-orange-500"
                        />
                      </label>
                    )}
                  </div>

                  {/* Header Texts */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Badge Atas
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={badgeText}
                        onChange={(e) => setBadgeText(e.target.value)}
                        placeholder="Contoh: PROMO AKHIR TAHUN"
                        className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Judul Utama Brosur (Bisa Enter 2 Baris)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={80}
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="INTERNET SUPER CEPAT"
                        className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40 resize-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Subjudul / Keterangan Promo
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={subheadline}
                        onChange={(e) => setSubheadline(e.target.value)}
                        placeholder="Unlimited Tanpa FUP • Gratis Pemasangan"
                        className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                      />
                    </div>
                  </div>

                  {/* Sales Contact Footer */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <Phone className="w-3.5 h-3.5 text-orange-500" />
                        <span>Kontak Sales di Bawah Brosur</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowContact((prev) => !prev)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          showContact
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {showContact ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>
                    {showContact && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={40}
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Nama Sales"
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={30}
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="0812-xxxx-xxxx"
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              {activeTab === 'prices' && activeBox && (
                <>
                  {/* Multi-Box Switcher & Add New Box */}
                  <div className="space-y-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Kotak Harga Paket ({priceBoxes.length}/4)
                      </span>
                      {priceBoxes.length < 4 && (
                        <button
                          type="button"
                          onClick={handleAddPriceBox}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 text-[11px] font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Kotak Baru</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {priceBoxes.map((box, idx) => {
                        const isSelected = box.id === activeBox.id;
                        return (
                          <div
                            key={box.id}
                            onClick={() => {
                              setActiveBoxId(box.id);
                              setSelectedElement({ type: 'card', id: box.id });
                            }}
                            className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-orange-500 text-slate-950 border-orange-500 shadow-xs'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                            }`}
                          >
                            <span className="max-w-[130px] truncate">
                              #{idx + 1} {box.title.trim() || `Kotak ${idx + 1}`}
                            </span>
                            {priceBoxes.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemovePriceBox(box.id);
                                }}
                                title="Hapus kotak harga ini"
                                className={`p-0.5 rounded-md cursor-pointer ${
                                  isSelected
                                    ? 'hover:bg-black/15 text-slate-950'
                                    : 'hover:bg-rose-500/15 text-slate-400 hover:text-rose-500'
                                }`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Template Presets */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Template Paket Cepat (Isi Kotak Ini)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PRICE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyPreset(preset.id)}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-orange-500/15 hover:text-orange-600 dark:hover:text-orange-400 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-left transition-colors cursor-pointer truncate"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Card Title & Layout Mode */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Judul Kotak Harga
                      </label>
                      <input
                        type="text"
                        maxLength={35}
                        value={activeBox.title}
                        onChange={(e) => updateActiveBox({ title: e.target.value })}
                        placeholder="PAKET OXYLITE"
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Gaya Tampilan
                      </span>
                      <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => updateActiveBox({ layout: 'rows' })}
                          className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            activeBox.layout === 'rows'
                              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500'
                          }`}
                        >
                          Baris
                        </button>
                        <button
                          type="button"
                          onClick={() => updateActiveBox({ layout: 'grid' })}
                          className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            activeBox.layout === 'grid'
                              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-500'
                          }`}
                        >
                          Grid 2x
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Card Scale & Position */}
                  <div className="space-y-2.5">
                    <label className="space-y-1 block">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span>Ukuran Kotak</span>
                        <span className="tabular-nums">{Math.round(activeBox.scale * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.42}
                        max={1.1}
                        step={0.02}
                        value={activeBox.scale}
                        onChange={(e) => updateActiveBox({ scale: Number(e.target.value) })}
                        className="w-full accent-orange-500"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="space-y-1 block">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Posisi Kiri/Kanan</span>
                          <div className="flex items-center gap-1.5">
                            {Math.abs(activeBox.x - 0.5) > 0.005 && (
                              <button
                                type="button"
                                onClick={() => updateActiveBox({ x: 0.5 })}
                                className="text-[10px] font-bold text-orange-500 hover:underline cursor-pointer"
                              >
                                Tengah
                              </button>
                            )}
                            <span className="tabular-nums">{Math.round(activeBox.x * 100)}%</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={0.85}
                          step={0.01}
                          value={activeBox.x}
                          onChange={(e) => updateActiveBox({ x: Number(e.target.value) })}
                          className="w-full accent-orange-500"
                        />
                      </label>

                      <label className="space-y-1 block">
                        <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Posisi Atas/Bawah</span>
                          <span className="tabular-nums">{Math.round(activeBox.y * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.22}
                          max={0.82}
                          step={0.01}
                          value={activeBox.y}
                          onChange={(e) => updateActiveBox({ y: Number(e.target.value) })}
                          className="w-full accent-orange-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Package Rows Editor */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Daftar Speed & Harga ({activeBox.packages.length}/8)
                      </span>
                      {activeBox.packages.length < 8 && (
                        <button
                          type="button"
                          onClick={handleAddPackage}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Paket</span>
                        </button>
                      )}
                    </div>

                    {/* Speed & Price Font Size Sliders */}
                    <div className="grid grid-cols-2 gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                      <label className="space-y-1 block">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Font Speed</span>
                          <div className="flex items-center gap-1.5">
                            {Math.abs((activeBox.speedFontScale ?? 1) - 1) > 0.01 && (
                              <button
                                type="button"
                                onClick={() => updateActiveBox({ speedFontScale: 1 })}
                                className="text-[10px] font-bold text-orange-500 hover:underline cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                            <span className="tabular-nums">
                              {Math.round((activeBox.speedFontScale ?? 1) * 100)}%
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.05}
                          value={activeBox.speedFontScale ?? 1}
                          onChange={(e) =>
                            updateActiveBox({ speedFontScale: Number(e.target.value) })
                          }
                          className="w-full accent-orange-500"
                        />
                      </label>

                      <label className="space-y-1 block">
                        <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Font Harga</span>
                          <div className="flex items-center gap-1.5">
                            {Math.abs((activeBox.priceFontScale ?? 1) - 1) > 0.01 && (
                              <button
                                type="button"
                                onClick={() => updateActiveBox({ priceFontScale: 1 })}
                                className="text-[10px] font-bold text-orange-500 hover:underline cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                            <span className="tabular-nums">
                              {Math.round((activeBox.priceFontScale ?? 1) * 100)}%
                            </span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0.6}
                          max={1.6}
                          step={0.05}
                          value={activeBox.priceFontScale ?? 1}
                          onChange={(e) =>
                            updateActiveBox({ priceFontScale: Number(e.target.value) })
                          }
                          className="w-full accent-orange-500"
                        />
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      {activeBox.packages.map((pkg) => (
                        <div
                          key={pkg.id}
                          className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        >
                          <input
                            type="text"
                            value={pkg.speed}
                            onChange={(e) =>
                              handleUpdatePackage(pkg.id, { speed: e.target.value })
                            }
                            placeholder="Speed"
                            className="w-24 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-orange-500"
                          />
                          <input
                            type="text"
                            value={pkg.price}
                            onChange={(e) =>
                              handleUpdatePackage(pkg.id, { price: e.target.value })
                            }
                            placeholder="Harga"
                            className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-orange-500"
                          />
                          <input
                            type="text"
                            value={pkg.unit}
                            onChange={(e) =>
                              handleUpdatePackage(pkg.id, { unit: e.target.value })
                            }
                            placeholder="/bln"
                            className="w-12 px-1.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200 text-center focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdatePackage(pkg.id, { isBest: !pkg.isBest })
                            }
                            title={pkg.isBest ? 'Hapus tanda Terlaris' : 'Tandai Terlaris'}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              pkg.isBest
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 hover:text-amber-500'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePackage(pkg.id)}
                            title="Hapus paket"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'stickers' && (
                <>
                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Tambah Stiker Rocket & Pendukung WiFi
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {STICKER_CATALOG.map(({ kind, label, Icon, badgeColor }) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => handleAddSticker(kind)}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 hover:bg-orange-500/10 border border-slate-200 dark:border-slate-800 hover:border-orange-400 text-left transition-colors cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                            <Icon className={`w-4 h-4 ${badgeColor}`} />
                          </span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            + {label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Stickers Controls */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Stiker Terpasang ({stickers.length})
                      </span>
                      {stickers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setStickers([]);
                            if (selectedElement?.type === 'sticker') setSelectedElement(null);
                          }}
                          className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Hapus Semua
                        </button>
                      )}
                    </div>

                    {stickers.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center bg-slate-50 dark:bg-slate-950 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                        Klik salah satu stiker di atas untuk menempelkan ke brosur.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {stickers.map((stk, i) => {
                          const meta = STICKER_CATALOG.find((c) => c.kind === stk.kind);
                          const isSelected =
                            selectedElement?.type === 'sticker' && selectedElement.id === stk.id;
                          return (
                            <div
                              key={stk.id}
                              className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-xl border text-[11px] font-bold cursor-pointer ${
                                isSelected
                                  ? 'bg-orange-500 text-slate-950 border-orange-500'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                              }`}
                              onClick={() => setSelectedElement({ type: 'sticker', id: stk.id })}
                            >
                              <span>
                                {meta?.label || stk.kind} #{i + 1}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStickers((prev) => prev.filter((s) => s.id !== stk.id));
                                  if (isSelected) setSelectedElement(null);
                                }}
                                className="p-0.5 rounded-md hover:bg-black/15 cursor-pointer"
                                title="Hapus stiker"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {selectedSticker && (
                      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                          <span>Atur Stiker Terpilih</span>
                          <button
                            type="button"
                            onClick={() => {
                              setStickers((prev) =>
                                prev.filter((s) => s.id !== selectedSticker.id)
                              );
                              setSelectedElement(null);
                            }}
                            className="text-rose-500 hover:underline text-[11px] cursor-pointer"
                          >
                            Hapus Stiker
                          </button>
                        </div>

                        <label className="block space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Ukuran</span>
                            <span className="tabular-nums">
                              {Math.round(selectedSticker.scale * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.4}
                            max={2.2}
                            step={0.05}
                            value={selectedSticker.scale}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              setStickers((prev) =>
                                prev.map((s) =>
                                  s.id === selectedSticker.id ? { ...s, scale: next } : s
                                )
                              );
                            }}
                            className="w-full accent-orange-500"
                          />
                        </label>

                        <label className="block space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Rotasi</span>
                            <span className="tabular-nums">{selectedSticker.rotation}°</span>
                          </div>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            step={1}
                            value={selectedSticker.rotation}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              setStickers((prev) =>
                                prev.map((s) =>
                                  s.id === selectedSticker.id ? { ...s, rotation: next } : s
                                )
                              );
                            }}
                            className="w-full accent-orange-500"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </>
              )}

              {activeTab === 'photo' && (
                <>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => {
                      handleUploadUserPhoto(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />

                  <div className="space-y-2">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Foto Sendiri & Hapus Background (Remove BG)
                    </span>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-orange-400/80 dark:border-orange-500/60 bg-orange-50/70 dark:bg-orange-500/10 hover:bg-orange-100 dark:hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 shrink-0" />
                      <span>{photo ? 'Ganti Foto Lain' : 'Masukkan Foto Kita Sendiri'}</span>
                    </button>
                  </div>

                  {photo && (
                    <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                      {/* BG Removal Controls */}
                      <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                            <Eraser className="w-3.5 h-3.5 text-orange-500" />
                            <span>Hapus Background (Remove BG)</span>
                          </span>
                          {photo.bgRemoved && (
                            <button
                              type="button"
                              onClick={handleResetPhotoBg}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Reset Asli</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            disabled={isProcessingBg}
                            onClick={() => runAutoRemoveBg(photo, photo.tolerance, photo.feather)}
                            className="py-2 px-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {isProcessingBg ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>{isProcessingBg ? 'Memproses...' : 'Hapus BG Otomatis'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowManualBrush(true)}
                            className="py-2 px-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Paintbrush className="w-3.5 h-3.5" />
                            <span>Rapikan Kuas</span>
                          </button>
                        </div>

                        {photo.bgRemoved && (
                          <div className="space-y-2 pt-1">
                            <label className="block space-y-1">
                              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="flex items-center gap-1">
                                  <SlidersHorizontal className="w-3 h-3" />
                                  <span>Kekuatan Hapus BG</span>
                                </span>
                                <span className="tabular-nums">{photo.tolerance}</span>
                              </div>
                              <input
                                type="range"
                                min={10}
                                max={85}
                                step={1}
                                value={photo.tolerance}
                                onChange={(e) => {
                                  const nextTol = Number(e.target.value);
                                  runAutoRemoveBg(photo, nextTol, photo.feather);
                                }}
                                className="w-full accent-orange-500"
                              />
                            </label>

                            <label className="block space-y-1">
                              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                <span>Halus Tepi (Feather)</span>
                                <span className="tabular-nums">{photo.feather}</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={8}
                                step={1}
                                value={photo.feather}
                                onChange={(e) => {
                                  const nextFeather = Number(e.target.value);
                                  runAutoRemoveBg(photo, photo.tolerance, nextFeather);
                                }}
                                className="w-full accent-orange-500"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Photo Scale, Frame, Outline & Layer */}
                      <div className="space-y-2.5">
                        <label className="block space-y-1">
                          <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            <span>Ukuran Foto di Brosur</span>
                            <span className="tabular-nums">{Math.round(photo.scale * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.25}
                            max={1.6}
                            step={0.05}
                            value={photo.scale}
                            onChange={(e) =>
                              setPhoto((prev) =>
                                prev ? { ...prev, scale: Number(e.target.value) } : null
                              )
                            }
                            className="w-full accent-orange-500"
                          />
                        </label>

                        <div className="space-y-1">
                          <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                            Bentuk Bingkai
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                { id: 'cutout', label: 'Bebas' },
                                { id: 'rounded', label: 'Rounded' },
                                { id: 'circle', label: 'Bulat' },
                              ] as const
                            ).map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() =>
                                  setPhoto((prev) => (prev ? { ...prev, frame: f.id } : null))
                                }
                                className={`py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                                  photo.frame === f.id
                                    ? 'bg-orange-500 text-slate-950 border-orange-500'
                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPhoto((prev) =>
                                prev ? { ...prev, whiteOutline: !prev.whiteOutline } : null
                              )
                            }
                            className={`py-2 px-2.5 rounded-xl text-[11px] font-bold border cursor-pointer ${
                              photo.whiteOutline
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {photo.whiteOutline ? 'Garis Putih: ON' : 'Garis Putih: OFF'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPhoto((prev) =>
                                prev ? { ...prev, inFrontOfCard: !prev.inFrontOfCard } : null
                              )
                            }
                            className="py-2 px-2.5 rounded-xl text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5 shrink-0" />
                            <span>{photo.inFrontOfCard ? 'Di Depan Kartu' : 'Di Belakang Kartu'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setPhoto(null);
                            if (selectedElement?.type === 'photo') setSelectedElement(null);
                          }}
                          className="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Foto</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MANUAL BRUSH TOUCH-UP MODAL */}
      {showManualBrush && photo && (
        <div
          onClick={() => setShowManualBrush(false)}
          className="fixed inset-0 z-[90] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Rapikan Hapus Background Manual
              </h3>
              <button
                type="button"
                onClick={() => setShowManualBrush(false)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 bg-slate-50 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setBrushMode('erase')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  brushMode === 'erase'
                    ? 'bg-rose-500 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Hapus BG</span>
              </button>
              <button
                type="button"
                onClick={() => setBrushMode('restore')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  brushMode === 'restore'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>Pulihkan Foto</span>
              </button>

              <label className="flex items-center gap-2 ml-auto text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>Kuas: {brushSize}px</span>
                <input
                  type="range"
                  min={8}
                  max={64}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-24 accent-orange-500"
                />
              </label>
            </div>

            <div
              className="flex-1 min-h-0 overflow-auto p-4 flex items-center justify-center"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <canvas
                ref={brushCanvasRef}
                onPointerDown={(e) => {
                  isPaintingBrushRef.current = true;
                  brushCanvasRef.current?.setPointerCapture(e.pointerId);
                  applyBrushStroke(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isPaintingBrushRef.current) return;
                  applyBrushStroke(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  isPaintingBrushRef.current = false;
                  try {
                    brushCanvasRef.current?.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                className="max-h-[52vh] max-w-full w-auto h-auto rounded-xl border border-slate-300 dark:border-slate-700 touch-none cursor-crosshair"
              />
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualBrush(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApplyManualBrush}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Terapkan Hasil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SAVE TO MEDIA MODAL */}
      {showSavePanel && (
        <div
          onClick={() => !isSavingMedia && setShowSavePanel(false)}
          className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmSaveToMedia}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Simpan Brosur ke Media
              </h3>
              <button
                type="button"
                disabled={isSavingMedia}
                onClick={() => setShowSavePanel(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Judul Brosur
              </label>
              <input
                type="text"
                autoFocus
                required
                maxLength={200}
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                placeholder="Contoh: Promo Internet Akhir Tahun"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kategori
              </span>
              <div className="flex flex-wrap gap-1.5">
                {mediaCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSaveCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      saveCategory.toLowerCase() === cat.toLowerCase()
                        ? 'bg-orange-500 text-slate-950 border-orange-500'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Kasih Tag
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white text-[10px] font-black">
                    New!!!
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tandai sebagai brosur baru di galeri
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={saveAsNew}
                onClick={() => setSaveAsNew((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  saveAsNew
                    ? 'bg-gradient-to-r from-rose-600 to-orange-500'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                    saveAsNew ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isSavingMedia}
                onClick={() => setShowSavePanel(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingMedia || !saveTitle.trim()}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingMedia ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>,
    document.body
  );
};
