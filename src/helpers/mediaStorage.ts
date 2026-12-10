import samplePromoBrochure from '../assets/images/sample_promo_brochure_1796777748740.jpg';
import { supabase } from '../lib/supabase';

export type MediaKind = 'image' | 'video' | 'document';
export type MediaSource = 'supabase' | 'local' | 'sample';
export type MediaCategory = 'Promo' | 'Reguler';

export function normalizeMediaCategory(category?: string, title?: string): MediaCategory {
  const cat = (category || '').trim().toLowerCase();
  if (cat === 'reguler' || cat.includes('reguler')) return 'Reguler';
  if (cat === 'promo') return 'Promo';
  // Legacy items saved as 'Brosur Promo' / 'Daftar Harga' before Promo/Reguler split:
  const t = (title || '').trim().toLowerCase();
  if (t.includes('reguler')) return 'Reguler';
  return 'Promo';
}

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
const SAMPLE_CATEGORY_KEY = 'oxykal_sample_brochure_category';
const TITLE_OVERRIDES_KEY = 'oxykal_media_title_overrides';
const CATEGORY_OVERRIDES_KEY = 'oxykal_media_category_overrides';
const SUPABASE_BUCKET = 'media-promo';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const SAMPLE_MEDIA_ID = 'sample-promo-desember-brochure';

function readStorageMap(key: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorageMapEntry(key: string, id: string, value: string | null) {
  try {
    const map = readStorageMap(key);
    if (value === null) {
      delete map[id];
    } else {
      map[id] = value;
    }
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export const createSampleMediaItem = (): MediaItem => {
  const customTitle = localStorage.getItem(SAMPLE_TITLE_KEY)?.trim();
  const customCategory = localStorage.getItem(SAMPLE_CATEGORY_KEY)?.trim();
  const title = customTitle || 'Brosur Promo Desember 75 & 100 Mbps';
  return {
    id: SAMPLE_MEDIA_ID,
    title,
    category: normalizeMediaCategory(customCategory || 'Promo', title),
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
        category: normalizeMediaCategory(rec.category, rec.title),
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
      const titleOverrides = readStorageMap(TITLE_OVERRIDES_KEY);
      const categoryOverrides = readStorageMap(CATEGORY_OVERRIDES_KEY);
      for (const row of data as SupabaseMediaRow[]) {
        const resolvedTitle = titleOverrides[row.id] || row.title;
        const resolvedCategory = normalizeMediaCategory(
          categoryOverrides[row.id] || row.category,
          resolvedTitle
        );
        items.push({
          id: row.id,
          title: resolvedTitle,
          category: resolvedCategory,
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
  const defaultCategory: MediaCategory = normalizeMediaCategory(category, title);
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

export async function updateMediaMetadata(
  item: MediaItem,
  updates: { title?: string; category?: MediaCategory }
): Promise<{ title: string; category: MediaCategory; savedToDatabase: boolean }> {
  const cleanTitle = (updates.title ?? item.title).trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('Judul media tidak boleh kosong.');
  }
  const cleanCategory: MediaCategory = normalizeMediaCategory(
    updates.category ?? item.category,
    cleanTitle
  );

  if (item.id === SAMPLE_MEDIA_ID || item.isSample) {
    localStorage.setItem(SAMPLE_TITLE_KEY, cleanTitle);
    localStorage.setItem(SAMPLE_CATEGORY_KEY, cleanCategory);
    return { title: cleanTitle, category: cleanCategory, savedToDatabase: false };
  }

  if (item.source === 'supabase') {
    try {
      const { data, error } = await supabase
        .from('media_items')
        .update({ title: cleanTitle, category: cleanCategory })
        .eq('id', item.id)
        .select('id');

      if (!error && Array.isArray(data) && data.length > 0) {
        writeStorageMapEntry(TITLE_OVERRIDES_KEY, item.id, null);
        writeStorageMapEntry(CATEGORY_OVERRIDES_KEY, item.id, null);
        return { title: cleanTitle, category: cleanCategory, savedToDatabase: true };
      }
    } catch (err) {
      console.warn('Supabase metadata update fallback to local override:', err);
    }

    writeStorageMapEntry(TITLE_OVERRIDES_KEY, item.id, cleanTitle);
    writeStorageMapEntry(CATEGORY_OVERRIDES_KEY, item.id, cleanCategory);
    return { title: cleanTitle, category: cleanCategory, savedToDatabase: false };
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
      const putReq = store.put({ ...existing, title: cleanTitle, category: cleanCategory });
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
  db.close();

  return { title: cleanTitle, category: cleanCategory, savedToDatabase: false };
}

export async function updateMediaTitle(
  item: MediaItem,
  newTitle: string
): Promise<{ title: string; savedToDatabase: boolean }> {
  const res = await updateMediaMetadata(item, { title: newTitle });
  return { title: res.title, savedToDatabase: res.savedToDatabase };
}

export async function deleteMediaItem(item: MediaItem): Promise<void> {
  if (item.id === SAMPLE_MEDIA_ID || item.isSample) {
    localStorage.setItem(SAMPLE_HIDDEN_KEY, 'true');
    return;
  }

  writeStorageMapEntry(TITLE_OVERRIDES_KEY, item.id, null);
  writeStorageMapEntry(CATEGORY_OVERRIDES_KEY, item.id, null);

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
