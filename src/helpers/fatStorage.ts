import { supabase } from '../lib/supabase';

export interface FatRecord {
  fat: string;
  cluster: string;
  has1: boolean;
  has2: boolean;
}

export type FatDatasetMode = 'default' | 'replace';

export interface LocalFatDatasetState {
  mode: FatDatasetMode;
  records: FatRecord[];
  updatedAt: string;
}

interface StoredFatDataset {
  id: 'active';
  mode?: FatDatasetMode;
  records: FatRecord[];
  updatedAt: string;
}

interface FatSyncMetaPayload {
  __oxykalFatMeta: 1;
  mode: FatDatasetMode;
  totalChunks: number;
  totalFats: number;
  updatedAt: string;
}

export interface SupabaseFatSyncResult {
  mode: FatDatasetMode;
  fats: string[];
  updatedAt: string;
}

const FAT_DB_NAME = 'oxykal_fat_db';
const FAT_STORE_NAME = 'fat_dataset';
const FAT_DB_VERSION = 1;

const FAT_TABLE = 'fat_oxylite';
const FAT_META_TABLE = 'fat_oxylite_meta';
const FAT_META_ACTIVE_ID = 'active';
const DEDICATED_PAGE_SIZE = 1000;
const DEDICATED_BATCH_SIZE = 1000;

export const FAT_SYNC_MIME_TYPE = 'application/x-oxykal-fat-sync';
const FAT_META_ID = 'fat-sync-meta';
const FAT_CHUNK_PREFIX = 'fat-sync-chunk-';
const FAT_CATEGORY = '__fat_sync__';
const CHUNK_FAT_COUNT = 10000;

function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function openFatDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(FAT_DB_NAME, FAT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(FAT_STORE_NAME)) {
          db.createObjectStore(FAT_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCustomFatDataset(): Promise<LocalFatDatasetState | null> {
  const db = await openFatDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(FAT_STORE_NAME, 'readonly');
      const store = tx.objectStore(FAT_STORE_NAME);
      const req = store.get('active');
      req.onsuccess = () => {
        const data = req.result as StoredFatDataset | undefined;
        db.close();
        if (data && Array.isArray(data.records)) {
          resolve({
            mode: data.mode === 'replace' ? 'replace' : 'default',
            records: data.records,
            updatedAt: data.updatedAt || '',
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveCustomFatDataset(
  records: FatRecord[],
  mode: FatDatasetMode = 'default'
): Promise<void> {
  const db = await openFatDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FAT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(FAT_STORE_NAME);
      const payload: StoredFatDataset = {
        id: 'active',
        mode,
        records,
        updatedAt: new Date().toISOString(),
      };
      store.put(payload);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearCustomFatDataset(): Promise<void> {
  const db = await openFatDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FAT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(FAT_STORE_NAME);
      store.delete('active');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function loadFromMediaItemsFallback(): Promise<SupabaseFatSyncResult | null> {
  const { data, error } = await supabase
    .from('media_items')
    .select('id, file_name')
    .eq('mime_type', FAT_SYNC_MIME_TYPE)
    .order('id', { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat data FAT dari Supabase: ${error.message}`);
  }

  if (!Array.isArray(data) || data.length === 0) {
    return null;
  }

  const metaRow = data.find((row) => row.id === FAT_META_ID);
  if (!metaRow || typeof metaRow.file_name !== 'string') {
    return null;
  }

  let parsedMeta: FatSyncMetaPayload | null = null;
  try {
    const candidate = JSON.parse(metaRow.file_name) as FatSyncMetaPayload;
    if (candidate && candidate.__oxykalFatMeta === 1) {
      parsedMeta = candidate;
    }
  } catch {
    return null;
  }

  if (!parsedMeta) return null;

  const chunkMap = new Map<number, string[]>();
  for (const row of data) {
    if (typeof row.id !== 'string' || !row.id.startsWith(FAT_CHUNK_PREFIX)) continue;
    const idx = Number(row.id.slice(FAT_CHUNK_PREFIX.length));
    if (!Number.isInteger(idx) || idx < 0) continue;
    try {
      const parsedChunk = JSON.parse(String(row.file_name || '[]'));
      if (Array.isArray(parsedChunk)) {
        chunkMap.set(
          idx,
          parsedChunk.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        );
      }
    } catch {
      // ignore malformed chunk
    }
  }

  const fats: string[] = [];
  for (let i = 0; i < parsedMeta.totalChunks; i++) {
    const part = chunkMap.get(i);
    if (part) {
      fats.push(...part);
    }
  }

  return {
    mode: parsedMeta.mode === 'replace' ? 'replace' : 'default',
    fats,
    updatedAt: parsedMeta.updatedAt || '',
  };
}

async function saveToMediaItemsFallback(fats: string[], mode: FatDatasetMode): Promise<void> {
  const cleanFats = fats.map((f) => f.trim()).filter(Boolean);
  const updatedAt = new Date().toISOString();

  const { data: existingRows, error: listErr } = await supabase
    .from('media_items')
    .select('id')
    .eq('mime_type', FAT_SYNC_MIME_TYPE);

  if (listErr) {
    throw new Error(`Gagal memeriksa data FAT di Supabase: ${listErr.message}`);
  }

  const chunks: string[][] = [];
  for (let i = 0; i < cleanFats.length; i += CHUNK_FAT_COUNT) {
    chunks.push(cleanFats.slice(i, i + CHUNK_FAT_COUNT));
  }

  for (let i = 0; i < chunks.length; i++) {
    const serialized = JSON.stringify(chunks[i]);
    const byteSize = new Blob([serialized]).size;
    const chunkRow = {
      id: `${FAT_CHUNK_PREFIX}${i}`,
      title: `FAT Oxylite Part ${i + 1}`,
      category: FAT_CATEGORY,
      kind: 'document' as const,
      mime_type: FAT_SYNC_MIME_TYPE,
      file_name: serialized,
      size: byteSize,
      storage_path: '',
      public_url: '',
      created_at: updatedAt,
    };

    const { error: chunkErr } = await supabase
      .from('media_items')
      .upsert(chunkRow, { onConflict: 'id' });

    if (chunkErr) {
      throw new Error(`Gagal menyimpan daftar FAT ke Supabase: ${chunkErr.message}`);
    }
  }

  const metaPayload: FatSyncMetaPayload = {
    __oxykalFatMeta: 1,
    mode,
    totalChunks: chunks.length,
    totalFats: cleanFats.length,
    updatedAt,
  };
  const serializedMeta = JSON.stringify(metaPayload);
  const metaRow = {
    id: FAT_META_ID,
    title: 'FAT Oxylite Database',
    category: FAT_CATEGORY,
    kind: 'document' as const,
    mime_type: FAT_SYNC_MIME_TYPE,
    file_name: serializedMeta,
    size: new Blob([serializedMeta]).size,
    storage_path: '',
    public_url: '',
    created_at: updatedAt,
  };

  const { error: metaErr } = await supabase
    .from('media_items')
    .upsert(metaRow, { onConflict: 'id' });

  if (metaErr) {
    throw new Error(`Gagal menyimpan metadata FAT ke Supabase: ${metaErr.message}`);
  }

  const validChunkIds = new Set(chunks.map((_, idx) => `${FAT_CHUNK_PREFIX}${idx}`));
  const staleIds = (existingRows || [])
    .map((r) => String(r.id || ''))
    .filter((id) => id.startsWith(FAT_CHUNK_PREFIX) && !validChunkIds.has(id));

  if (staleIds.length > 0) {
    await supabase.from('media_items').delete().in('id', staleIds);
  }
}

async function saveToDedicatedTables(
  fats: string[],
  mode: FatDatasetMode
): Promise<'MISSING_TABLE' | 'OK'> {
  const cleanFats = fats.map((f) => f.trim()).filter(Boolean);
  const baseMs = Date.now();
  const updatedAt = new Date(baseMs).toISOString();

  if (mode === 'replace') {
    const { error: delErr } = await supabase.from(FAT_TABLE).delete().neq('fat', '');
    if (delErr) {
      if (isMissingRelationError(delErr)) return 'MISSING_TABLE';
      throw new Error(`Gagal mengosongkan tabel FAT di Supabase: ${delErr.message}`);
    }
  }

  for (let i = 0; i < cleanFats.length; i += DEDICATED_BATCH_SIZE) {
    const slice = cleanFats.slice(i, i + DEDICATED_BATCH_SIZE).map((fat, offset) => ({
      fat,
      cluster: '',
      status: 'Tersedia',
      updated_at: new Date(baseMs - (i + offset)).toISOString(),
    }));

    const { error: upsertErr } = await supabase
      .from(FAT_TABLE)
      .upsert(slice, { onConflict: 'fat' });

    if (upsertErr) {
      if (isMissingRelationError(upsertErr)) return 'MISSING_TABLE';
      throw new Error(`Gagal menyimpan kode FAT ke tabel fat_oxylite: ${upsertErr.message}`);
    }
  }

  const { error: metaErr } = await supabase
    .from(FAT_META_TABLE)
    .upsert({ id: FAT_META_ACTIVE_ID, mode, updated_at: updatedAt }, { onConflict: 'id' });

  if (metaErr) {
    if (isMissingRelationError(metaErr)) return 'MISSING_TABLE';
    throw new Error(`Gagal menyimpan metadata FAT ke fat_oxylite_meta: ${metaErr.message}`);
  }

  // Clean up any legacy fallback rows in media_items
  await supabase.from('media_items').delete().eq('mime_type', FAT_SYNC_MIME_TYPE);

  return 'OK';
}

export async function loadFatSyncFromSupabase(): Promise<SupabaseFatSyncResult | null> {
  const { data: metaRow, error: metaErr } = await supabase
    .from(FAT_META_TABLE)
    .select('mode, updated_at')
    .eq('id', FAT_META_ACTIVE_ID)
    .maybeSingle();

  if (metaErr) {
    if (isMissingRelationError(metaErr)) {
      return loadFromMediaItemsFallback();
    }
    throw new Error(`Gagal memuat metadata FAT dari Supabase: ${metaErr.message}`);
  }

  const allFats: string[] = [];
  let offset = 0;
  while (true) {
    const { data: rows, error: rowsErr } = await supabase
      .from(FAT_TABLE)
      .select('fat')
      .order('updated_at', { ascending: false })
      .range(offset, offset + DEDICATED_PAGE_SIZE - 1);

    if (rowsErr) {
      if (isMissingRelationError(rowsErr)) {
        return loadFromMediaItemsFallback();
      }
      throw new Error(`Gagal memuat daftar FAT dari Supabase: ${rowsErr.message}`);
    }

    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const r of rows) {
      if (typeof r.fat === 'string' && r.fat.trim()) {
        allFats.push(r.fat.trim());
      }
    }
    if (rows.length < DEDICATED_PAGE_SIZE) break;
    offset += DEDICATED_PAGE_SIZE;
  }

  if (metaRow || allFats.length > 0) {
    return {
      mode: metaRow?.mode === 'replace' ? 'replace' : 'default',
      fats: allFats,
      updatedAt: metaRow?.updated_at || '',
    };
  }

  // Dedicated table exists & is empty: migrate legacy media_items sync data if present
  const fallback = await loadFromMediaItemsFallback();
  if (fallback && (fallback.mode === 'replace' || fallback.fats.length > 0)) {
    await saveToDedicatedTables(fallback.fats, fallback.mode);
    return fallback;
  }

  return null;
}

export async function saveFatSyncToSupabase(
  fats: string[],
  mode: FatDatasetMode
): Promise<void> {
  const result = await saveToDedicatedTables(fats, mode);
  if (result === 'MISSING_TABLE') {
    await saveToMediaItemsFallback(fats, mode);
  }
}

export async function clearFatSyncFromSupabase(): Promise<void> {
  const { error: delFatErr } = await supabase.from(FAT_TABLE).delete().neq('fat', '');
  if (delFatErr && !isMissingRelationError(delFatErr)) {
    throw new Error(`Gagal mereset tabel fat_oxylite: ${delFatErr.message}`);
  }

  const { error: delMetaErr } = await supabase
    .from(FAT_META_TABLE)
    .delete()
    .eq('id', FAT_META_ACTIVE_ID);
  if (delMetaErr && !isMissingRelationError(delMetaErr)) {
    throw new Error(`Gagal mereset metadata fat_oxylite_meta: ${delMetaErr.message}`);
  }

  const { error: fallbackErr } = await supabase
    .from('media_items')
    .delete()
    .eq('mime_type', FAT_SYNC_MIME_TYPE);

  if (fallbackErr) {
    throw new Error(`Gagal mereset data FAT di Supabase: ${fallbackErr.message}`);
  }
}
