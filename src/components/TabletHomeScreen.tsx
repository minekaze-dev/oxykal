import React, { useEffect, useState } from 'react';
import {
  Wifi,
  BatteryFull,
  Signal,
  Sun,
  Moon,
  Image as ImageIcon,
  Images,
  Calculator,
  Play,
  Target,
  Lock,
  Unlock,
} from 'lucide-react';
import tabletWallpaper from '../assets/images/tablet_home_wallpaper_1796777752319.jpg';
import { TabletWeatherWidget } from './TabletWeatherWidget';

interface TabletHomeScreenProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenCalculator: () => void;
  onOpenMedia: () => void;
  isAdmin: boolean;
  onAdminClick: () => void;
  savedItemCount: number;
  targetSa: number;
  mediaCount: number;
}

/** Custom crisp Calculator + Money/Duit app icon (Tablet/Desktop Dock) */
const CalculatorMoneyAppIcon: React.FC<{ size?: 'lg' | 'dock' }> = ({ size = 'lg' }) => {
  const isDock = size === 'dock';
  return (
    <div
      className={`relative flex items-center justify-center bg-gradient-to-br from-emerald-500 via-teal-600 to-slate-900 shadow-lg ring-1 ring-white/30 overflow-hidden ${
        isDock
          ? 'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl'
          : 'w-20 h-20 sm:w-24 sm:h-24 rounded-[24px]'
      }`}
    >
      {/* Subtle top glass gloss */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />

      {/* Custom SVG: Calculator body + Money banknote & coin badge */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={isDock ? 'w-9 h-9 sm:w-10 sm:h-10 relative z-10' : 'w-14 h-14 sm:w-16 sm:h-16 relative z-10'}
        aria-hidden="true"
      >
        {/* Calculator Chassis */}
        <rect x="8" y="8" width="34" height="46" rx="7" fill="#F8FAFC" />
        <rect x="8" y="8" width="34" height="46" rx="7" stroke="#0F172A" strokeOpacity="0.15" strokeWidth="1.5" />

        {/* Calculator LCD Screen */}
        <rect x="12.5" y="13" width="25" height="10" rx="2.5" fill="#0F172A" />
        <rect x="24" y="16.5" width="10.5" height="3" rx="1.5" fill="#34D399" />

        {/* Calculator Keypad */}
        <rect x="12.5" y="27" width="6.5" height="5.5" rx="1.5" fill="#CBD5E1" />
        <rect x="21.75" y="27" width="6.5" height="5.5" rx="1.5" fill="#CBD5E1" />
        <rect x="31" y="27" width="6.5" height="5.5" rx="1.5" fill="#F97316" />

        <rect x="12.5" y="35" width="6.5" height="5.5" rx="1.5" fill="#CBD5E1" />
        <rect x="21.75" y="35" width="6.5" height="5.5" rx="1.5" fill="#CBD5E1" />
        <rect x="31" y="35" width="6.5" height="5.5" rx="1.5" fill="#F97316" />

        <rect x="12.5" y="43" width="15.75" height="5.5" rx="1.5" fill="#94A3B8" />
        <rect x="31" y="43" width="6.5" height="5.5" rx="1.5" fill="#10B981" />

        {/* Money / Banknote & Gold Coin Icon overlapping bottom-right */}
        <g>
          {/* Banknote bill */}
          <rect x="29" y="33" width="28" height="18" rx="4" fill="#16A34A" stroke="#FEF08A" strokeWidth="1.5" />
          <rect x="32.5" y="36.5" width="21" height="11" rx="2" stroke="#BBF7D0" strokeWidth="1.2" strokeDasharray="2 1.5" />
          {/* Coin / Dollar-Rupiah emblem */}
          <circle cx="43" cy="42" r="5" fill="#FACC15" stroke="#854D0E" strokeWidth="1.2" />
          <text
            x="43"
            y="45"
            textAnchor="middle"
            fill="#422006"
            fontSize="7.5"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            $
          </text>
        </g>
      </svg>
    </div>
  );
};

/** Custom crisp Media Promo app icon (Tablet/Desktop Dock) */
const MediaPromoAppIcon: React.FC<{ size?: 'lg' | 'dock' }> = ({ size = 'lg' }) => {
  const isDock = size === 'dock';
  return (
    <div
      className={`relative flex items-center justify-center bg-gradient-to-br from-orange-500 via-rose-500 to-indigo-600 shadow-lg ring-1 ring-white/30 overflow-hidden ${
        isDock
          ? 'w-12 h-12 sm:w-14 sm:h-14 rounded-2xl'
          : 'w-20 h-20 sm:w-24 sm:h-24 rounded-[24px]'
      }`}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent pointer-events-none" />
      <div className="relative z-10 flex items-center justify-center">
        <ImageIcon
          className={
            isDock ? 'w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-sm' : 'w-10 h-10 sm:w-11 sm:h-11 text-white drop-shadow-sm'
          }
        />
        <div
          className={`absolute flex items-center justify-center rounded-full bg-white text-orange-600 shadow-md ${
            isDock ? '-bottom-1.5 -right-2 w-5 h-5' : '-bottom-2 -right-2.5 w-7 h-7'
          }`}
        >
          <Play className={isDock ? 'w-2.5 h-2.5 fill-orange-600 ml-0.5' : 'w-3.5 h-3.5 fill-orange-600 ml-0.5'} />
        </div>
      </div>
    </div>
  );
};

export const TabletHomeScreen: React.FC<TabletHomeScreenProps> = ({
  darkMode,
  onToggleDarkMode,
  onOpenCalculator,
  onOpenMedia,
  isAdmin,
  onAdminClick,
  savedItemCount,
  targetSa,
  mediaCount,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [wallpaperSrc, setWallpaperSrc] = useState<string>('https://i.imgur.com/VEzOJ9q.jpg');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeString = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(now)
    .replace('.', ':');

  const shortDateString = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  const fullDateString = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col justify-between relative overflow-hidden isolate rounded-none sm:rounded-[1.75rem] bg-slate-900 text-white select-none">
      {/* WALLPAPER BACKDROP (Subtle Misty / Hazy Tone) */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden rounded-[inherit]" aria-hidden="true">
        <img
          src={wallpaperSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => {
            if (wallpaperSrc !== tabletWallpaper) setWallpaperSrc(tabletWallpaper);
          }}
          className={`w-full h-full object-cover object-center rounded-[inherit] transition-opacity duration-500 ${
            darkMode ? 'opacity-85' : 'opacity-95'
          }`}
        />
        <div
          className={`absolute inset-0 rounded-[inherit] transition-colors duration-300 ${
            darkMode
              ? 'bg-gradient-to-b from-slate-950/25 via-slate-900/10 to-slate-950/35'
              : 'bg-gradient-to-b from-slate-900/15 via-transparent to-slate-950/25'
          }`}
        />
      </div>

      {/* 1. TOP STATUS BAR */}
      <div className="relative z-10 shrink-0 flex items-center justify-between gap-2 px-3.5 sm:px-6 py-2 text-xs font-semibold text-white/95 bg-slate-950/35 backdrop-blur-md sm:rounded-t-[1.75rem]">
        <div className="flex items-center gap-2 tabular-nums min-w-0">
          <span className="font-bold tracking-tight shrink-0">{timeString}</span>
          <span className="text-white/75 text-[11px] sm:text-xs truncate">{shortDateString}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 text-white/90">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <span className="text-[11px] tabular-nums font-bold hidden min-[360px]:inline">100%</span>
            <BatteryFull className="w-4 h-4 text-emerald-300" />
          </div>
          {/* Theme toggle in top bar on tablet/desktop only (mobile uses bottom navbar Tema) */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="hidden sm:inline-flex items-center justify-center p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            title={darkMode ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            aria-label={darkMode ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onAdminClick}
            className={`inline-flex items-center justify-center w-8 h-8 sm:w-auto sm:h-auto sm:p-1.5 rounded-full active:scale-95 transition-all cursor-pointer ${
              isAdmin
                ? 'bg-emerald-500/30 border border-emerald-300/60 hover:bg-emerald-500/40 text-emerald-200'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title={isAdmin ? 'Mode Admin Aktif (Klik untuk kelola)' : 'Login Admin'}
            aria-label={isAdmin ? 'Mode Admin Aktif' : 'Login Admin'}
          >
            {isAdmin ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 2. MAIN CONTENT: UNIFIED WEATHER + CLOCK + DESCRIPTION WIDGET */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-3 min-[390px]:px-4 sm:px-8 py-3 min-[390px]:py-4 sm:py-6 flex flex-col">
        <div className="w-full max-w-4xl mx-auto my-auto sm:my-0 rounded-2xl min-[390px]:rounded-3xl bg-slate-900/55 dark:bg-slate-950/60 backdrop-blur-xl border border-white/20 shadow-xl overflow-hidden text-white">
          {/* Top Row: Weather + Support for Oxygen Clock */}
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/15">
            <div className="md:col-span-7">
              <TabletWeatherWidget embedded />
            </div>

            <div className="md:col-span-5 p-3.5 min-[390px]:p-4 sm:p-5 flex flex-col justify-between gap-2.5 min-[390px]:gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] min-[390px]:text-xs font-semibold text-orange-300 tracking-wide">
                    Support for Oxygen
                  </div>
                  <div className="text-[28px] min-[390px]:text-3xl sm:text-4xl font-bold tracking-tight tabular-nums leading-none mt-1 min-[390px]:mt-1.5">
                    {timeString}
                  </div>
                  <div className="text-[11px] min-[390px]:text-xs text-white/80 mt-1 truncate">
                    {fullDateString}
                  </div>
                </div>
                <div className="w-8 h-8 min-[390px]:w-9 min-[390px]:h-9 rounded-xl bg-orange-500/20 border border-orange-400/40 flex items-center justify-center shrink-0">
                  <Target className="w-4 h-4 text-orange-300" />
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] min-[390px]:text-xs text-white/85">
                <span className="whitespace-nowrap">
                  Target Aktif: <strong className="text-white tabular-nums">{targetSa} SA</strong>
                </span>
                <span className="text-white/50 hidden min-[360px]:inline" aria-hidden="true">·</span>
                <span className="whitespace-nowrap">
                  {savedItemCount > 0 ? `${savedItemCount} item di struk` : `${mediaCount} file media`}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Integrated Row: Description Text right below Weather & Clock */}
          <div className="px-3.5 min-[390px]:px-4 sm:px-6 py-2.5 sm:py-3 border-t border-white/15 bg-white/5 text-center">
            <p className="text-[11px] min-[390px]:text-xs sm:text-sm md:text-base font-medium text-white/95 leading-relaxed [text-wrap:balance]">
              Tablet untuk mendukung aktifitas perhitungan revenue, template brosur dan lainnya.
            </p>
          </div>
        </div>
      </div>

      {/* 3A. MOBILE BOTTOM NAVBAR (Clean full-width docked bar with SVG icons only) */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="sm:hidden relative z-20 shrink-0 w-full border-t border-white/15 bg-slate-950/80 backdrop-blur-2xl px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-3 items-center max-w-md mx-auto gap-1">
          <button
            type="button"
            onClick={onOpenCalculator}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-white/90 hover:text-white active:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
            aria-label="Buka Kalkulator"
          >
            <Calculator className="w-[21px] h-[21px] min-[390px]:w-[22px] min-[390px]:h-[22px] text-emerald-300" strokeWidth={1.9} />
            <span className="text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap">
              Kalkulator
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMedia}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-white/90 hover:text-white active:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70"
            aria-label="Buka Media"
          >
            <Images className="w-[21px] h-[21px] min-[390px]:w-[22px] min-[390px]:h-[22px] text-orange-300" strokeWidth={1.9} />
            <span className="text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap">
              Media
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-white/90 hover:text-white active:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            aria-label={darkMode ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap'}
          >
            {darkMode ? (
              <Sun className="w-[21px] h-[21px] min-[390px]:w-[22px] min-[390px]:h-[22px] text-amber-300" strokeWidth={1.9} />
            ) : (
              <Moon className="w-[21px] h-[21px] min-[390px]:w-[22px] min-[390px]:h-[22px] text-sky-300" strokeWidth={1.9} />
            )}
            <span className="text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap">
              Tema
            </span>
          </button>
        </div>
      </nav>

      {/* 3B. TABLET & DESKTOP BOTTOM FLOATING DOCK */}
      <div className="hidden sm:flex relative z-10 shrink-0 px-4 pb-3 pt-1 flex-col items-center gap-2.5">
        <nav
          aria-label="Dock Aplikasi Tablet"
          className="inline-flex items-center gap-5 px-6 py-2.5 rounded-[28px] bg-slate-900/55 dark:bg-slate-950/65 backdrop-blur-2xl border border-white/25 shadow-2xl"
        >
          {/* Left Dock App: Kalkulator Revenue */}
          <button
            type="button"
            onClick={onOpenCalculator}
            className="group relative flex flex-col items-center gap-1 transition-transform hover:-translate-y-1 active:scale-95 cursor-pointer"
            title="Buka Kalkulator Revenue"
          >
            <CalculatorMoneyAppIcon size="dock" />
            <span className="text-[10px] font-semibold text-white/90">Kalkulator</span>
          </button>

          {/* Subtle divider */}
          <div className="h-9 w-px bg-white/15" aria-hidden="true" />

          {/* CENTER DOCK APP ("menu baru ditengah apps media") */}
          <button
            type="button"
            onClick={onOpenMedia}
            className="group relative flex flex-col items-center gap-1 transition-transform hover:-translate-y-1 active:scale-95 cursor-pointer"
            title="Buka Media Promo (Brosur & Video)"
          >
            <MediaPromoAppIcon size="dock" />
            <span className="text-[10px] font-semibold text-white/90">Media</span>
          </button>

          {/* Subtle divider */}
          <div className="h-9 w-px bg-white/15" aria-hidden="true" />

          {/* Right Dock Action: Tampilan Gelap/Terang */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="group relative flex flex-col items-center gap-1 transition-transform hover:-translate-y-1 active:scale-95 cursor-pointer"
            title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 ring-1 ring-white/25 shadow-lg flex items-center justify-center relative overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
              {darkMode ? (
                <Sun className="w-6 h-6 text-amber-300 relative z-10" />
              ) : (
                <Moon className="w-6 h-6 text-sky-200 relative z-10" />
              )}
            </div>
            <span className="text-[10px] font-semibold text-white/90">
              {darkMode ? 'Terang' : 'Gelap'}
            </span>
          </button>
        </nav>

        {/* Classic Tablet Home Indicator Bar */}
        <div className="w-28 h-1 rounded-full bg-white/50" aria-hidden="true" />
      </div>
    </div>
  );
};

