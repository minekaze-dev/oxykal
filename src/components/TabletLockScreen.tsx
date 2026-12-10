import React, { useState, useEffect, useRef } from 'react';
import {
  Wifi,
  Signal,
  BatteryFull,
  ChevronUp,
  ChevronDown,
  Lock,
  User,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import tabletWallpaper from '../assets/images/tablet_home_wallpaper_1796777752319.jpg';
import { supabase } from '../lib/supabase';

interface TabletLockScreenProps {
  onUnlock: () => void;
}

export const REMEMBER_ACCESS_KEY = 'oxykal_remember_device_access';

export function hasRememberedDeviceAccess(): boolean {
  try {
    const raw = localStorage.getItem(REMEMBER_ACCESS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.remember === true);
  } catch {
    return false;
  }
}

export function clearRememberedDeviceAccess(): void {
  try {
    localStorage.removeItem(REMEMBER_ACCESS_KEY);
  } catch {
    // ignore storage errors
  }
}

const DEFAULT_ACCESS_DIGEST =
  '1f52b4a9d843a15a029b005c3de33ed5a9a634a7f71403c57e2beac077119973';
const LEGACY_ACCESS_DIGEST =
  'ddb69d7f83f8a0255986e4a40968513825c4599067013b782f6be595adfe9d52';

function pureSha256Hex(ascii: string): string {
  const bytes = Array.from(new TextEncoder().encode(ascii));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

  const w = new Array<number>(64);
  for (let i = 0; i < bytes.length; i += 64) {
    for (let j = 0; j < 16; j++) {
      w[j] =
        ((bytes[i + j * 4] << 24) |
          (bytes[i + j * 4 + 1] << 16) |
          (bytes[i + j * 4 + 2] << 8) |
          bytes[i + j * 4 + 3]) >>>
        0;
    }
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
      const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return pureSha256Hex(value);
}

export const TabletLockScreen: React.FC<TabletLockScreenProps> = ({
  onUnlock,
}) => {
  const [isCurtainOpen, setIsCurtainOpen] = useState<boolean>(false);
  const [userId, setUserId] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isUnlocking, setIsUnlocking] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [wallpaperSrc, setWallpaperSrc] = useState<string>('https://i.imgur.com/CHgq3fH.jpg');

  const dragStartYRef = useRef<number | null>(null);
  const userInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isCurtainOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIsCurtainOpen(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isCurtainOpen]);

  useEffect(() => {
    if (isCurtainOpen) {
      const timer = setTimeout(() => {
        userInputRef.current?.focus();
      }, 320);
      return () => clearTimeout(timer);
    }
  }, [isCurtainOpen]);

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

  const handleCurtainPointerDown = (e: React.PointerEvent) => {
    dragStartYRef.current = e.clientY;
  };

  const handleCurtainPointerUp = (e: React.PointerEvent) => {
    const startY = dragStartYRef.current;
    dragStartYRef.current = null;
    if (startY === null) {
      setIsCurtainOpen(true);
      return;
    }
    const deltaY = startY - e.clientY;
    if (Math.abs(deltaY) < 12 || deltaY > 30) {
      setIsCurtainOpen(true);
    }
  };

  const triggerUnlock = (matchedUser: string) => {
    try {
      localStorage.setItem(
        REMEMBER_ACCESS_KEY,
        JSON.stringify({
          remember: true,
          userId: matchedUser,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage errors
    }

    setErrorMsg('');
    setIsUnlocking(true);
    setTimeout(() => {
      onUnlock();
    }, 520);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = userId.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg('Masukkan User ID dan password terlebih dahulu.');
      return;
    }

    setIsChecking(true);
    setErrorMsg('');

    try {
      const inputDigest = await sha256Hex(`${cleanUser.toLowerCase()}:${cleanPass}`);

      // 1. Cocokkan langsung dengan kredensial aktif (berfungsi langsung meski SQL belum dijalankan ulang)
      if (inputDigest === DEFAULT_ACCESS_DIGEST) {
        triggerUnlock(cleanUser);
        return;
      }

      // Tolak password lama agar tidak bisa dipakai lagi
      if (inputDigest === LEGACY_ACCESS_DIGEST) {
        setErrorMsg('User ID atau password salah. Silakan coba lagi.');
        return;
      }

      // 2. Cek ke tabel public.tablet_lock_access di Supabase untuk user/password tambahan
      const { data: matchedRow, error: queryError } = await supabase
        .from('tablet_lock_access')
        .select('id')
        .ilike('user_id', cleanUser)
        .eq('password', cleanPass)
        .maybeSingle();

      if (!queryError && matchedRow) {
        triggerUnlock(cleanUser);
      } else {
        setErrorMsg('User ID atau password salah. Silakan coba lagi.');
      }
    } catch {
      setErrorMsg('User ID atau password salah. Silakan coba lagi.');
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className={`w-full h-full relative overflow-hidden isolate rounded-none sm:rounded-[1.75rem] bg-slate-950 text-white select-none will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isUnlocking ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      {/* SHARED WALLPAPER BACKDROP */}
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
          className={`w-full h-full object-cover object-center rounded-[inherit] transition-all duration-500 ease-out ${
            isCurtainOpen ? 'scale-105 blur-md opacity-45' : 'scale-100 opacity-75'
          }`}
        />
        <div
          className={`absolute inset-0 rounded-[inherit] transition-colors duration-500 ${
            isCurtainOpen
              ? 'bg-slate-950/65'
              : 'bg-gradient-to-b from-slate-950/45 via-slate-900/25 to-slate-950/70'
          }`}
        />
      </div>

      {/* LAYER 1 (UNDERNEATH): WINDOWS-STYLE PASSWORD SCREEN */}
      <div
        className={`absolute inset-0 z-10 flex flex-col justify-between p-5 sm:p-8 transition-all duration-500 ease-out ${
          isCurtainOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-6 pointer-events-none'
        }`}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between text-xs font-semibold text-white/90">
          <button
            type="button"
            onClick={() => {
              setIsCurtainOpen(false);
              setErrorMsg('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/22 text-white transition-colors cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" />
            <span>Layar Kunci</span>
          </button>

          <div className="flex items-center gap-2 text-white/85">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <span className="text-[11px] tabular-nums font-bold">100%</span>
            <BatteryFull className="w-4 h-4 text-emerald-300" />
          </div>
        </div>

        {/* Centered Lockscreen Access Card */}
        <div className="w-full max-w-sm mx-auto my-auto flex flex-col items-center">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/15 backdrop-blur-xl border border-white/30 shadow-2xl flex items-center justify-center mb-4">
            <User className="w-10 h-10 sm:w-12 sm:h-12 text-white/95" />
          </div>

          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Support for Oxygen
          </h1>
          <p className="text-xs sm:text-sm text-white/75 mt-1 mb-6 text-center">
            Masukkan User ID dan password untuk membuka tablet
          </p>

          <form onSubmit={handleSubmit} className="w-full space-y-3.5">
            {/* User ID */}
            <div className="space-y-1">
              <label
                htmlFor="lock-userid"
                className="block text-xs font-semibold text-white/85 ml-1"
              >
                User ID
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={userInputRef}
                  id="lock-userid"
                  type="text"
                  autoComplete="username"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan User ID..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/12 hover:bg-white/16 focus:bg-white/18 border border-white/25 focus:border-orange-400 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-orange-400/40 transition-all backdrop-blur-md"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label
                htmlFor="lock-password"
                className="block text-xs font-semibold text-white/85 ml-1"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="lock-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Masukkan password..."
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/12 hover:bg-white/16 focus:bg-white/18 border border-white/25 focus:border-orange-400 text-sm text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-orange-400/40 transition-all backdrop-blur-md"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Alert */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-100 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isChecking || !userId.trim() || !password}
              className="w-full min-h-[46px] mt-1 py-3 px-4 rounded-xl bg-orange-500 hover:bg-orange-400 active:scale-[0.98] disabled:opacity-45 disabled:hover:bg-orange-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {isChecking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Masuk...</span>
                </>
              ) : (
                <>
                  <span>Masuk</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Bottom Subtle Footer */}
        <div className="text-center text-[11px] text-white/55 tabular-nums">
          {timeString} · {fullDateString}
        </div>
      </div>

      {/* LAYER 2 (ON TOP): WINDOWS-STYLE SLIDE-UP LOCK SCREEN CURTAIN */}
      <div
        role="button"
        tabIndex={isCurtainOpen ? -1 : 0}
        aria-label="Klik atau geser ke atas untuk membuka layar kunci"
        onPointerDown={handleCurtainPointerDown}
        onPointerUp={handleCurtainPointerUp}
        className={`absolute inset-0 z-20 flex flex-col justify-between p-5 sm:p-8 cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCurtainOpen
            ? '-translate-y-full opacity-0 pointer-events-none'
            : 'translate-y-0 opacity-100 pointer-events-auto'
        }`}
      >
        {/* Top Status Bar */}
        <div className="flex items-center justify-between text-xs font-semibold text-white/95">
          <div className="flex items-center gap-1.5 text-white/90">
            <Lock className="w-3.5 h-3.5" />
            <span>Terkunci</span>
          </div>
          <div className="flex items-center gap-2 text-white/90">
            <Signal className="w-3.5 h-3.5" />
            <Wifi className="w-3.5 h-3.5" />
            <span className="text-[11px] tabular-nums font-bold">100%</span>
            <BatteryFull className="w-4 h-4 text-emerald-300" />
          </div>
        </div>

        {/* Center Windows-Style Giant Clock & Date */}
        <div className="flex flex-col items-center justify-center text-center my-auto pb-8">
          <div className="text-7xl sm:text-8xl md:text-9xl font-bold tracking-tight tabular-nums leading-none text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.55)]">
            {timeString}
          </div>
          <div className="mt-3 text-base sm:text-xl md:text-2xl font-medium text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)]">
            {fullDateString}
          </div>
        </div>

        {/* Bottom Swipe/Click Up Prompt */}
        <div className="flex flex-col items-center gap-2 pb-1">
          <div className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center animate-bounce">
            <ChevronUp className="w-5 h-5 text-white" />
          </div>
          <span className="text-xs sm:text-sm font-semibold text-white/95 drop-shadow-sm">
            Klik atau geser ke atas untuk membuka
          </span>
          <div className="w-28 h-1 rounded-full bg-white/50 mt-1" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
};
