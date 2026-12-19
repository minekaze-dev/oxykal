import React, { useState, useEffect } from 'react';
import {
  Wifi,
  Signal,
  BatteryFull,
  UserPlus,
  MapPin,
  ArrowRight,
  X,
  Info,
  MessageCircle,
} from 'lucide-react';
import tabletWallpaper from '../assets/images/tablet_home_wallpaper_1796777752319.jpg';
import { OxygenLogo } from './OxygenLogo';

interface TabletLockScreenProps {
  onSelectRegistration: () => void;
  onSelectSales: () => void;
  isAdmin?: boolean;
}

export const TabletLockScreen: React.FC<TabletLockScreenProps> = ({
  onSelectRegistration,
  onSelectSales,
  isAdmin = false,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [wallpaperSrc, setWallpaperSrc] = useState<string>('https://i.imgur.com/CHgq3fH.jpg');
  const [showAreaSoonModal, setShowAreaSoonModal] = useState<boolean>(false);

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

  const fullDateString = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return (
    <div className="flex-1 min-h-0 w-full relative overflow-hidden isolate rounded-none sm:rounded-[1.2rem] bg-slate-950 text-white select-none flex flex-col justify-between">
      {/* WALLPAPER BACKDROP */}
      <div
        className="absolute inset-0 z-0 pointer-events-none overflow-hidden rounded-[inherit]"
        aria-hidden="true"
      >
        <img
          src={wallpaperSrc}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => {
            if (wallpaperSrc !== tabletWallpaper) setWallpaperSrc(tabletWallpaper);
          }}
          className="w-full h-full object-cover object-center rounded-[inherit] opacity-85"
        />
        <div className="absolute inset-0 rounded-[inherit] bg-gradient-to-b from-slate-950/60 via-slate-950/45 to-slate-950/80" />
      </div>

      {/* TOP BAR: Status left & "Sales" text button top-right */}
      <header className="relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-7 py-3 sm:py-4">
        <div className="flex items-center gap-2.5 text-xs font-medium text-white/90">
          <div className="flex items-center gap-1.5">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <BatteryFull className="w-4 h-4 text-emerald-300" />
          </div>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span className="tabular-nums font-semibold">{timeString}</span>
        </div>

        {/* Requested Top-Right "Sales" entry */}
        <button
          type="button"
          onClick={onSelectSales}
          className="min-h-[40px] px-4 py-1.5 rounded-xl bg-white/12 hover:bg-white/22 active:scale-95 backdrop-blur-md border border-white/20 text-sm font-semibold text-white transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B21]"
          title="Masuk ke Tampilan Utama Tablet Sales"
        >
          <span>{isAdmin ? 'Sales · Admin Aktif' : 'Sales'}</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#F36B21]" />
        </button>
      </header>

      {/* CENTER PORTAL: Passwordless User Choice */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center">
          {/* Clock & Date */}
          <div className="text-5xl sm:text-7xl font-bold tracking-tight tabular-nums leading-none text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)]">
            {timeString}
          </div>
          <div className="mt-2 text-xs sm:text-sm font-medium text-white/85 drop-shadow">
            {fullDateString}
          </div>

          {/* Selection Panel */}
          <div className="w-full mt-6 sm:mt-8 rounded-2xl bg-white/95 text-[#202124] border border-white/40 shadow-2xl p-5 sm:p-6 text-left font-ereg">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E8E8E8]">
              <OxygenLogo subtitle="PORTAL LAYANAN" />
              <span className="text-xs font-medium text-slate-500">Pilih Layanan</span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: Registrasi Baru Oxygen */}
              <button
                type="button"
                onClick={onSelectRegistration}
                className="group w-full min-h-[108px] p-4 rounded-xl bg-white hover:bg-orange-50/70 border border-[#E8E8E8] hover:border-[#F36B21] transition-all text-left flex flex-col justify-between gap-3 cursor-pointer shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F36B21]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-[#F36B21] text-white flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#F36B21] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#202124]">
                    1. Registrasi Baru Oxygen
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Isi formulir pemasangan internet baru secara online.
                  </p>
                </div>
              </button>

              {/* Option 2: Cek Area (Soon) */}
              <button
                type="button"
                onClick={() => setShowAreaSoonModal(true)}
                className="group w-full min-h-[108px] p-4 rounded-xl bg-[#F7F8FA] hover:bg-slate-100 border border-[#E8E8E8] hover:border-slate-300 transition-all text-left flex flex-col justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-semibold text-amber-700">
                    Soon
                  </span>
                </div>
                <div>
                  <div className="text-sm font-bold text-[#202124]">
                    2. Cek Area (Soon)
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Pengecekan ketersediaan jaringan otomatis segera hadir.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SUBTLE HINT */}
      <footer className="relative z-10 shrink-0 px-4 py-3 text-center text-[11px] text-white/70">
        Pilih menu registrasi untuk pelanggan baru atau tekan &ldquo;Sales&rdquo; di pojok kanan atas untuk masuk ke tablet.
      </footer>

      {/* CEK AREA (SOON) INFO MODAL */}
      {showAreaSoonModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cek Area Segera Hadir"
          onClick={() => setShowAreaSoonModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 font-ereg"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-[#E8E8E8] shadow-2xl p-5 text-[#202124] space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-orange-50 text-[#F36B21] flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#202124]">
                    Fitur Cek Area (Segera Hadir)
                  </h2>
                  <p className="text-xs text-slate-500">Pembaruan layanan Oxygen.id</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAreaSoonModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-[#E8E8E8] text-xs text-slate-700 leading-relaxed space-y-2">
              <p>
                Fitur pengecekan coverage area mandiri oleh pelanggan sedang dalam tahap pengembangan (<strong>Soon</strong>).
              </p>
              <p>
                Untuk sementara, pengecekan coverage jaringan dan ketersediaan FAT dilakukan melalui tim Sales Oxygen via WhatsApp sebelum pengisian formulir registrasi.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAreaSoonModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAreaSoonModal(false);
                  onSelectRegistration();
                }}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Lanjut ke Registrasi</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
