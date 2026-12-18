-- =====================================================================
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

-- 7. Tabel daftar kode FAT Oxylite tambahan / pengganti
CREATE TABLE IF NOT EXISTS public.fat_oxylite (
  fat TEXT PRIMARY KEY,
  cluster TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Tersedia',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Tabel metadata mode sinkronisasi FAT ('default' / 'replace')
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

NOTIFY pgrst, 'reload schema';
