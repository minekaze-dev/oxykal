import { supabase } from '../lib/supabase';

export type MediaKind = 'image' | 'video' | 'document';
export type MediaCategory = 'Promo' | 'Reguler';

export function normalizeMediaCategory(category?: string, title?: string): MediaCategory {
  const cat = (category || '').trim().toLowerCase();
  if (cat === 'reguler' || cat.includes('reguler')) return 'Reguler';
  if (cat === 'promo') return 'Promo';
  const t = (title || '').trim().toLowerCase();
  if (t.includes('reguler')) return 'Reguler';
  return 'Promo';
}

export interface MediaItem {
  id: string;
  title: string;
  category: MediaCategory;
  kind: MediaKind;
  mimeType: string;
  fileName: string;
  size: number;
  createdAt: string;
  url: string;
  storagePath: string;
}

interface LegacyLocalMediaRecord {
  id: string;
  title: string;
  category: string;
  kind: MediaKind;
  mimeType: string;
  fileName: string;
  size: number;
  createdAt: string;
  blob: Blob;
}

interface SupabaseMediaRow {
  id: string;
  title: string;
  category: string;
  kind: MediaKind;
  mime_type: string;
  file_name: string;
  size: number;
  storage_path: string;
  public_url: string;
  created_at: string;
}

const LEGACY_DB_NAME = 'oxykal_media_db';
const LEGACY_STORE_NAME = 'media_items';
const SUPABASE_BUCKET = 'media-promo';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export function detectMediaKind(mimeType: string, fileName: string): MediaKind {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (
    lowerMime.startsWith('image/') ||
    /\.(jpg|jpeg|png|gif|webp|bmp|avif)$/.test(lowerName)
  ) {
    return 'image';
  }
  if (
    lowerMime.startsWith('video/') ||
    /\.(mp4|webm|mov|m4v|ogg|avi|mkv)$/.test(lowerName)
  ) {
    return 'video';
  }
  return 'document';
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function sanitizeFileName(name: string): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return safe.slice(0, 120) || 'media_file';
}

function mapSupabaseRow(row: SupabaseMediaRow): MediaItem {
  return {
    id: row.id,
    title: row.title,
    category: normalizeMediaCategory(row.category, row.title),
    kind: row.kind,
    mimeType: row.mime_type,
    fileName: row.file_name,
    size: Number(row.size) || 0,
    createdAt: row.created_at,
    url: row.public_url,
    storagePath: row.storage_path,
  };
}

let legacyMigrationPromise: Promise<void> | null = null;

async function migrateLegacyLocalMediaToSupabase(existingIds: Set<string>): Promise<void> {
  if (typeof indexedDB === 'undefined') return;

  try {
    const db = await new Promise<IDBDatabase | null>((resolve) => {
      const req = indexedDB.open(LEGACY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          database.createObjectStore(LEGACY_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });

    if (!db) return;

    const records = await new Promise<LegacyLocalMediaRecord[]>((resolve) => {
      try {
        const tx = db.transaction(LEGACY_STORE_NAME, 'readonly');
        const store = tx.objectStore(LEGACY_STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as LegacyLocalMediaRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    for (const rec of records) {
      let migrated = existingIds.has(rec.id);

      if (!migrated && rec.blob) {
        const safeFileName = sanitizeFileName(rec.fileName);
        const storagePath = `uploads/${rec.id}-${safeFileName}`;
        const resolvedCategory = normalizeMediaCategory(rec.category, rec.title);
        const mimeType = rec.mimeType || 'application/octet-stream';

        const { error: uploadError } = await supabase.storage
          .from(SUPABASE_BUCKET)
          .upload(storagePath, rec.blob, {
            contentType: mimeType,
            upsert: true,
          });

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from(SUPABASE_BUCKET)
            .getPublicUrl(storagePath);

          const { error: insertError } = await supabase.from('media_items').upsert({
            id: rec.id,
            title: rec.title,
            category: resolvedCategory,
            kind: rec.kind,
            mime_type: mimeType,
            file_name: rec.fileName,
            size: rec.size,
            storage_path: storagePath,
            public_url: urlData.publicUrl,
            created_at: rec.createdAt,
          });

          if (!insertError) {
            migrated = true;
          } else {
            await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
          }
        }
      }

      if (migrated) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(LEGACY_STORE_NAME, 'readwrite');
            const store = tx.objectStore(LEGACY_STORE_NAME);
            const req = store.delete(rec.id);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }

    db.close();
  } catch {
    // ignore legacy cleanup issues
  }
}

export async function loadAllMediaItems(): Promise<MediaItem[]> {
  const { data: initialData, error: initialError } = await supabase
    .from('media_items')
    .select('id, title, category, kind, mime_type, file_name, size, storage_path, public_url, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (initialError) {
    throw new Error(`Gagal memuat media dari Supabase: ${initialError.message}`);
  }

  const initialRows = (initialData as SupabaseMediaRow[]) || [];
  const existingIds = new Set(initialRows.map((row) => row.id));

  // One-time silent migration if any old browser-local files still exist on this device
  if (!legacyMigrationPromise) {
    legacyMigrationPromise = migrateLegacyLocalMediaToSupabase(existingIds);
  }
  await legacyMigrationPromise;

  const { data: finalData, error: finalError } = await supabase
    .from('media_items')
    .select('id, title, category, kind, mime_type, file_name, size, storage_path, public_url, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (finalError) {
    return initialRows.map(mapSupabaseRow);
  }

  return ((finalData as SupabaseMediaRow[]) || []).map(mapSupabaseRow);
}

export async function saveMediaFile(
  file: File,
  customTitle?: string,
  category?: string
): Promise<MediaItem> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file maksimal 50 MB.');
  }

  const kind = detectMediaKind(file.type, file.name);
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const title = (customTitle || cleanName || file.name).trim().slice(0, 200);
  const resolvedCategory: MediaCategory = normalizeMediaCategory(category, title);
  const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = new Date().toISOString();
  const safeFileName = sanitizeFileName(file.name);
  const storagePath = `uploads/${id}-${safeFileName}`;
  const mimeType = file.type || 'application/octet-stream';

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Gagal upload file ke Supabase Storage: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(SUPABASE_BUCKET)
    .getPublicUrl(storagePath);

  const publicUrl = urlData.publicUrl;

  const { error: insertError } = await supabase.from('media_items').insert({
    id,
    title,
    category: resolvedCategory,
    kind,
    mime_type: mimeType,
    file_name: file.name,
    size: file.size,
    storage_path: storagePath,
    public_url: publicUrl,
    created_at: createdAt,
  });

  if (insertError) {
    await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
    throw new Error(`Gagal menyimpan data media ke Supabase: ${insertError.message}`);
  }

  return {
    id,
    title,
    category: resolvedCategory,
    kind,
    mimeType,
    fileName: file.name,
    size: file.size,
    createdAt,
    url: publicUrl,
    storagePath,
  };
}

export async function updateMediaMetadata(
  item: MediaItem,
  updates: { title?: string; category?: MediaCategory }
): Promise<{ title: string; category: MediaCategory }> {
  const cleanTitle = (updates.title ?? item.title).trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('Judul media tidak boleh kosong.');
  }
  const cleanCategory: MediaCategory = normalizeMediaCategory(
    updates.category ?? item.category,
    cleanTitle
  );

  const { data, error } = await supabase
    .from('media_items')
    .update({ title: cleanTitle, category: cleanCategory })
    .eq('id', item.id)
    .select('id');

  if (error || !Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Gagal memperbarui media di Supabase${error ? `: ${error.message}` : '.'}`
    );
  }

  return { title: cleanTitle, category: cleanCategory };
}

export async function deleteMediaItem(item: MediaItem): Promise<void> {
  if (item.storagePath) {
    const { error: storageError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .remove([item.storagePath]);
    if (storageError) {
      console.warn('Supabase storage cleanup warning:', storageError.message);
    }
  }

  const { error } = await supabase.from('media_items').delete().eq('id', item.id);
  if (error) {
    throw new Error(`Gagal menghapus media dari Supabase: ${error.message}`);
  }
}

export async function downloadMediaItem(item: MediaItem): Promise<void> {
  try {
    const response = await fetch(item.url);
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = item.fileName || `${item.title}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } catch (err) {
    console.error('Download failed:', err);
    const link = document.createElement('a');
    link.href = item.url;
    link.download = item.fileName || `${item.title}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
