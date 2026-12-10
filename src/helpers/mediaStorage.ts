import samplePromoBrochure from '../assets/images/sample_promo_brochure_1796777748740.jpg';
import { supabase } from '../lib/supabase';

export type MediaKind = 'image' | 'video' | 'document';
export type MediaSource = 'supabase' | 'local' | 'sample';

export interface MediaItem {
  id: string;
  title: string;
  category: string;
  kind: MediaKind;
  mimeType: string;
  fileName: string;
  size: number;
  createdAt: string;
  url: string;
  storagePath?: string;
  source: MediaSource;
  isSample?: boolean;
}

interface StoredMediaRecord {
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

const DB_NAME = 'oxykal_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'media_items';
const SAMPLE_HIDDEN_KEY = 'oxykal_sample_brochure_hidden';
const SAMPLE_TITLE_KEY = 'oxykal_sample_brochure_title';
const TITLE_OVERRIDES_KEY = 'oxykal_media_title_overrides';
const SUPABASE_BUCKET = 'media-promo';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const SAMPLE_MEDIA_ID = 'sample-promo-desember-brochure';

function readTitleOverrides(): Record<string, string> {
  try {
    const raw = localStorage.getItem(TITLE_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeTitleOverride(id: string, title: string | null) {
  try {
    const map = readTitleOverrides();
    if (title === null) {
      delete map[id];
    } else {
      map[id] = title;
    }
    localStorage.setItem(TITLE_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export const createSampleMediaItem = (): MediaItem => {
  const customTitle = localStorage.getItem(SAMPLE_TITLE_KEY)?.trim();
  return {
    id: SAMPLE_MEDIA_ID,
    title: customTitle || 'Brosur Promo Desember 75 & 100 Mbps',
    category: 'Brosur Promo',
    kind: 'image',
    mimeType: 'image/jpeg',
    fileName: 'Brosur-Promo-Desember-Oxygen.jpg',
    size: 428000,
    createdAt: '2026-12-01T09:00:00.000Z',
    url: samplePromoBrochure,
    source: 'sample',
    isSample: true,
  };
};

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka penyimpanan media.'));
  });
}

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

async function loadLocalMediaItems(): Promise<MediaItem[]> {
  try {
    const db = await openMediaDB();
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    return records
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((rec) => ({
        id: rec.id,
        title: rec.title,
        category: rec.category,
        kind: rec.kind,
        mimeType: rec.mimeType,
        fileName: rec.fileName,
        size: rec.size,
        createdAt: rec.createdAt,
        url: URL.createObjectURL(rec.blob),
        source: 'local' as const,
        isSample: false,
      }));
  } catch (err) {
    console.error('Failed to read local media items:', err);
    return [];
  }
}

export async function loadAllMediaItems(): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  const sampleHidden = localStorage.getItem(SAMPLE_HIDDEN_KEY) === 'true';

  // 1. Load from Supabase database first
  try {
    const { data, error } = await supabase
      .from('media_items')
      .select('id, title, category, kind, mime_type, file_name, size, storage_path, public_url, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!error && Array.isArray(data)) {
      const overrides = readTitleOverrides();
      for (const row of data as SupabaseMediaRow[]) {
        items.push({
          id: row.id,
          title: overrides[row.id] || row.title,
          category: row.category,
          kind: row.kind,
          mimeType: row.mime_type,
          fileName: row.file_name,
          size: Number(row.size) || 0,
          createdAt: row.created_at,
          url: row.public_url,
          storagePath: row.storage_path,
          source: 'supabase',
          isSample: false,
        });
      }
    }
  } catch (err) {
    console.error('Supabase media load skipped/unavailable:', err);
  }

  // 2. Include any locally cached IndexedDB items (deduplicated by id)
  const localItems = await loadLocalMediaItems();
  const seenIds = new Set(items.map((it) => it.id));
  for (const loc of localItems) {
    if (!seenIds.has(loc.id)) {
      items.push(loc);
    } else if (loc.url.startsWith('blob:')) {
      URL.revokeObjectURL(loc.url);
    }
  }

  // 3. Built-in sample brochure
  if (!sampleHidden) {
    items.push(createSampleMediaItem());
  }

  return items;
}

export async function saveMediaFile(
  file: File,
  customTitle?: string,
  category?: string
): Promise<{ item: MediaItem; savedToDatabase: boolean }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file maksimal 50 MB.');
  }

  const kind = detectMediaKind(file.type, file.name);
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const title = (customTitle || cleanName || file.name).trim().slice(0, 200);
  const defaultCategory =
    category ||
    (kind === 'video' ? 'Video Promo' : kind === 'image' ? 'Brosur Promo' : 'Dokumen');
  const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = new Date().toISOString();
  const safeFileName = sanitizeFileName(file.name);
  const storagePath = `uploads/${id}-${safeFileName}`;

  // Try saving to Supabase Storage + Database first
  try {
    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(storagePath, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (!uploadError) {
      const { data: urlData } = supabase.storage
        .from(SUPABASE_BUCKET)
        .getPublicUrl(storagePath);

      const publicUrl = urlData.publicUrl;

      const { error: insertError } = await supabase.from('media_items').insert({
        id,
        title,
        category: defaultCategory,
        kind,
        mime_type: file.type || 'application/octet-stream',
        file_name: file.name,
        size: file.size,
        storage_path: storagePath,
        public_url: publicUrl,
        created_at: createdAt,
      });

      if (!insertError) {
        return {
          item: {
            id,
            title,
            category: defaultCategory,
            kind,
            mimeType: file.type || 'application/octet-stream',
            fileName: file.name,
            size: file.size,
            createdAt,
            url: publicUrl,
            storagePath,
            source: 'supabase',
            isSample: false,
          },
          savedToDatabase: true,
        };
      }

      // Clean up orphaned file in storage if DB insert failed
      await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
    }
  } catch (err) {
    console.warn('Supabase upload fallback to local storage:', err);
  }

  // Fallback: save locally in IndexedDB so upload still works before SQL setup
  const record: StoredMediaRecord = {
    id,
    title,
    category: defaultCategory,
    kind,
    mimeType: file.type || 'application/octet-stream',
    fileName: file.name,
    size: file.size,
    createdAt,
    blob: file,
  };

  const db = await openMediaDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();

  return {
    item: {
      id: record.id,
      title: record.title,
      category: record.category,
      kind: record.kind,
      mimeType: record.mimeType,
      fileName: record.fileName,
      size: record.size,
      createdAt: record.createdAt,
      url: URL.createObjectURL(record.blob),
      source: 'local',
      isSample: false,
    },
    savedToDatabase: false,
  };
}

export async function updateMediaTitle(
  item: MediaItem,
  newTitle: string
): Promise<{ title: string; savedToDatabase: boolean }> {
  const cleanTitle = newTitle.trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('Judul media tidak boleh kosong.');
  }

  if (item.id === SAMPLE_MEDIA_ID || item.isSample) {
    localStorage.setItem(SAMPLE_TITLE_KEY, cleanTitle);
    return { title: cleanTitle, savedToDatabase: false };
  }

  if (item.source === 'supabase') {
    try {
      const { data, error } = await supabase
        .from('media_items')
        .update({ title: cleanTitle })
        .eq('id', item.id)
        .select('id');

      if (!error && Array.isArray(data) && data.length > 0) {
        writeTitleOverride(item.id, null);
        return { title: cleanTitle, savedToDatabase: true };
      }
    } catch (err) {
      console.warn('Supabase title update fallback to local override:', err);
    }

    // Fallback when UPDATE RLS policy hasn't been enabled yet in Supabase
    writeTitleOverride(item.id, cleanTitle);
    return { title: cleanTitle, savedToDatabase: false };
  }

  // Local IndexedDB record update
  const db = await openMediaDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(item.id);
    getReq.onsuccess = () => {
      const existing = getReq.result as StoredMediaRecord | undefined;
      if (!existing) {
        resolve();
        return;
      }
      const putReq = store.put({ ...existing, title: cleanTitle });
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
  db.close();

  return { title: cleanTitle, savedToDatabase: false };
}

export async function deleteMediaItem(item: MediaItem): Promise<void> {
  if (item.id === SAMPLE_MEDIA_ID || item.isSample) {
    localStorage.setItem(SAMPLE_HIDDEN_KEY, 'true');
    return;
  }

  writeTitleOverride(item.id, null);

  if (item.source === 'supabase') {
    if (item.storagePath) {
      await supabase.storage.from(SUPABASE_BUCKET).remove([item.storagePath]);
    }
    await supabase.from('media_items').delete().eq('id', item.id);
    return;
  }

  const db = await openMediaDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(item.id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

export function restoreSampleMediaItem(): MediaItem {
  localStorage.removeItem(SAMPLE_HIDDEN_KEY);
  return createSampleMediaItem();
}

export async function downloadMediaItem(item: MediaItem): Promise<void> {
  try {
    let downloadUrl = item.url;
    let shouldRevoke = false;

    if (!item.url.startsWith('blob:')) {
      const response = await fetch(item.url);
      const blob = await response.blob();
      downloadUrl = URL.createObjectURL(blob);
      shouldRevoke = true;
    }

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = item.fileName || `${item.title}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (shouldRevoke) {
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    }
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
