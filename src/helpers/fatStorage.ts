export interface FatRecord {
  fat: string;
  cluster: string;
  has1: boolean;
  has2: boolean;
}

interface StoredFatDataset {
  id: 'active';
  records: FatRecord[];
  updatedAt: string;
}

const FAT_DB_NAME = 'oxykal_fat_db';
const FAT_STORE_NAME = 'fat_dataset';
const FAT_DB_VERSION = 1;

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

export async function loadCustomFatRecords(): Promise<FatRecord[] | null> {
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
          resolve(data.records);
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

export async function saveCustomFatRecords(records: FatRecord[]): Promise<void> {
  const db = await openFatDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(FAT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(FAT_STORE_NAME);
      const payload: StoredFatDataset = {
        id: 'active',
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

export async function clearCustomFatRecords(): Promise<void> {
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
