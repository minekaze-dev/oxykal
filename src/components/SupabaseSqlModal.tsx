import React, { useState } from 'react';
import { Database, Copy, Check, X, ShieldCheck, Terminal } from 'lucide-react';

interface SupabaseSqlModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SUPABASE_SQL_SCRIPT = `-- =====================================================================
-- OXYKAL TABLET: SKRIP SQL SUPABASE (MEDIA UPLOAD + LOCKSCREEN ACCESS)
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor:
-- https://supabase.com/dashboard/project/sveuwbopjslurqrjwywj/sql
-- =====================================================================

-- =====================================================================
-- BAGIAN A: STORAGE & TABEL UPLOAD MEDIA (BROSUR, GAMBAR, VIDEO, PDF)
-- =====================================================================

-- 1. Buat bucket Storage publik 'media-promo' (maksimal 50 MB per file)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'media-promo',
  'media-promo',
  TRUE,
  52428800,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'application/pdf'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Policy akses Storage untuk bucket 'media-promo'
DROP POLICY IF EXISTS "Public read media-promo" ON storage.objects;
CREATE POLICY "Public read media-promo" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'media-promo');

DROP POLICY IF EXISTS "Allow upload media-promo" ON storage.objects;
CREATE POLICY "Allow upload media-promo" ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'media-promo');

DROP POLICY IF EXISTS "Allow update media-promo" ON storage.objects;
CREATE POLICY "Allow update media-promo" ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'media-promo');

DROP POLICY IF EXISTS "Allow delete media-promo" ON storage.objects;
CREATE POLICY "Allow delete media-promo" ON storage.objects
  FOR DELETE
  USING (bucket_id = 'media-promo');

-- 4. Buat tabel metadata media 'public.media_items'
CREATE TABLE IF NOT EXISTS public.media_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Promo',
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video', 'document')),
  mime_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  size BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Aktifkan RLS & Policy pada tabel 'public.media_items'
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read media_items" ON public.media_items;
CREATE POLICY "Allow read media_items" ON public.media_items
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert media_items" ON public.media_items;
CREATE POLICY "Allow insert media_items" ON public.media_items
  FOR INSERT
  WITH CHECK (
    char_length(title) > 0 AND char_length(title) <= 200
    AND size >= 0 AND size <= 52428800
  );

DROP POLICY IF EXISTS "Allow update media_items" ON public.media_items;
CREATE POLICY "Allow update media_items" ON public.media_items
  FOR UPDATE
  USING (true)
  WITH CHECK (
    char_length(title) > 0 AND char_length(title) <= 200
  );

DROP POLICY IF EXISTS "Allow delete media_items" ON public.media_items;
CREATE POLICY "Allow delete media_items" ON public.media_items
  FOR DELETE
  USING (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.media_items TO anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_media_items_created_at
  ON public.media_items (created_at DESC);

-- =====================================================================
-- BAGIAN B: LOCKSCREEN TABLET (USER ID & PASSWORD TERSIMPAN DI DATABASE)
-- =====================================================================

-- 5. Reset fungsi/tabel lama jika ada, lalu buat tabel akses lockscreen sederhana
DROP FUNCTION IF EXISTS public.verify_tablet_lock(TEXT, TEXT);
DROP TABLE IF EXISTS public.tablet_lock_access;

CREATE TABLE public.tablet_lock_access (
  id SERIAL PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tablet_lock_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow check tablet_lock_access" ON public.tablet_lock_access;
CREATE POLICY "Allow check tablet_lock_access" ON public.tablet_lock_access
  FOR SELECT
  USING (true);

GRANT SELECT ON TABLE public.tablet_lock_access TO anon, authenticated;

-- 6. Simpan User ID 'oxygenid' dan Password '124578' ke database
INSERT INTO public.tablet_lock_access (user_id, password)
VALUES ('oxygenid', '124578')
ON CONFLICT (user_id) DO UPDATE
SET password = EXCLUDED.password,
    updated_at = NOW();

-- =====================================================================
-- BAGIAN C: TABEL KODE FAT OXYLITE (SIMPAN & IMPORT EXCEL / CSV)
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.fat_oxylite (
  fat TEXT PRIMARY KEY,
  cluster TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Tersedia',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fat_oxylite_meta (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'default' CHECK (mode IN ('default', 'replace')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.fat_oxylite ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fat_oxylite_meta ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read fat_oxylite" ON public.fat_oxylite;
CREATE POLICY "Allow read fat_oxylite" ON public.fat_oxylite
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert fat_oxylite" ON public.fat_oxylite;
CREATE POLICY "Allow insert fat_oxylite" ON public.fat_oxylite
  FOR INSERT
  WITH CHECK (char_length(fat) > 0 AND char_length(fat) <= 120);

DROP POLICY IF EXISTS "Allow update fat_oxylite" ON public.fat_oxylite;
CREATE POLICY "Allow update fat_oxylite" ON public.fat_oxylite
  FOR UPDATE
  USING (true)
  WITH CHECK (char_length(fat) > 0 AND char_length(fat) <= 120);

DROP POLICY IF EXISTS "Allow delete fat_oxylite" ON public.fat_oxylite;
CREATE POLICY "Allow delete fat_oxylite" ON public.fat_oxylite
  FOR DELETE
  USING (true);

DROP POLICY IF EXISTS "Allow read fat_oxylite_meta" ON public.fat_oxylite_meta;
CREATE POLICY "Allow read fat_oxylite_meta" ON public.fat_oxylite_meta
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow upsert fat_oxylite_meta" ON public.fat_oxylite_meta;
CREATE POLICY "Allow upsert fat_oxylite_meta" ON public.fat_oxylite_meta
  FOR ALL
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fat_oxylite TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fat_oxylite_meta TO anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_fat_oxylite_updated_at
  ON public.fat_oxylite (updated_at DESC);

NOTIFY pgrst, 'reload schema';`;

export const SupabaseSqlModal: React.FC<SupabaseSqlModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCRIPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate">
                Skrip SQL Supabase (Media, Lockscreen &amp; FAT Oxylite)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Salin dan jalankan di Supabase Dashboard &rarr; SQL Editor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <p className="text-blue-900 dark:text-blue-200 leading-relaxed">
              Skrip ini membuat bucket Storage <strong>media-promo</strong>, tabel{' '}
              <strong>media_items</strong>, tabel <strong>tablet_lock_access</strong>, serta
              tabel <strong>fat_oxylite</strong> &amp; <strong>fat_oxylite_meta</strong> untuk
              menyimpan daftar kode FAT Oxylite di database.
            </p>
          </div>

          <div className="relative rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900 text-xs text-slate-300 font-mono">
              <span className="flex items-center gap-2 font-semibold">
                <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                supabase_media_lock.sql
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Skrip SQL</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed max-h-[340px]">
              <code>{SUPABASE_SQL_SCRIPT}</code>
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            {copied ? 'Skrip Tersalin' : 'Salin Skrip'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
