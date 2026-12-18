import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Home,
  Search,
  Radio,
  Check,
  X,
  Database,
  Sun,
  Moon,
  User,
  UserCheck,
  Copy,
  Upload,
  AlertCircle,
  FileSpreadsheet,
  PlusCircle,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import fatDataRaw from '../data/fatOxyliteData.json';
import { SupabaseSqlModal } from './SupabaseSqlModal';
import {
  FatRecord,
  FatDatasetMode,
  loadCustomFatDataset,
  saveCustomFatDataset,
  clearCustomFatDataset,
  loadFatSyncFromSupabase,
  saveFatSyncToSupabase,
  clearFatSyncFromSupabase,
} from '../helpers/fatStorage';

export type { FatRecord };

interface IndexedFatRecord extends FatRecord {
  fatLower: string;
  fatCompact: string;
}

const DEFAULT_FAT_RECORDS: FatRecord[] = (fatDataRaw as FatRecord[]).filter(
  (r) => r.has1 || r.has2
);
const DEFAULT_FAT_KEY_SET = new Set(
  DEFAULT_FAT_RECORDS.map((r) => r.fat.trim().toUpperCase())
);

function buildRecordsFromSync(mode: FatDatasetMode, syncedFats: string[]): FatRecord[] {
  const seen = new Set<string>();
  if (mode === 'replace') {
    const replaced: FatRecord[] = [];
    for (const raw of syncedFats) {
      const fat = raw.trim();
      if (!fat) continue;
      const key = fat.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      replaced.push({ fat, cluster: '', has1: true, has2: false });
    }
    return replaced;
  }

  const added: FatRecord[] = [];
  for (const raw of syncedFats) {
    const fat = raw.trim();
    if (!fat) continue;
    const key = fat.toUpperCase();
    if (seen.has(key) || DEFAULT_FAT_KEY_SET.has(key)) continue;
    seen.add(key);
    added.push({ fat, cluster: '', has1: true, has2: false });
  }
  return added.length > 0 ? [...added, ...DEFAULT_FAT_RECORDS] : DEFAULT_FAT_RECORDS;
}

function extractFatsForSupabase(records: FatRecord[], mode: FatDatasetMode): string[] {
  const seen = new Set<string>();
  const fats: string[] = [];
  for (const r of records) {
    if (!r.has1 && !r.has2) continue;
    const fat = r.fat.trim();
    if (!fat) continue;
    const key = fat.toUpperCase();
    if (seen.has(key)) continue;
    if (mode === 'default' && DEFAULT_FAT_KEY_SET.has(key)) continue;
    seen.add(key);
    fats.push(fat);
  }
  return fats;
}

interface FatOxyliteViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onGoHome: () => void;
  isFullScreen: boolean;
  isAdmin: boolean;
  onAdminClick: () => void;
}

type ImportMode = 'append' | 'replace';

interface ParseFatResult {
  records: FatRecord[];
  sheetName?: string;
  error?: string;
}

function normalizeHeaderCell(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function isKodeFatHeader(h: string): boolean {
  return (
    h === 'kode fat' ||
    h === 'kodefat' ||
    h === 'fat' ||
    h === 'fat code' ||
    h === 'id fat' ||
    h === 'fat id' ||
    h === 'nama fat'
  );
}

function isLooseFatHeader(h: string): boolean {
  return /\bfat\b/.test(h) && !h.includes('manfaat') && !h.includes('sifat');
}

function isClusterHeader(h: string): boolean {
  return h === 'cluster' || h === 'nama cluster' || h === 'area';
}

function isLevelHeader(h: string): boolean {
  return (
    h === 'level' ||
    h === 'oxylite level' ||
    h === 'paket' ||
    h === 'jenis' ||
    h === 'status' ||
    h === 'oxylite'
  );
}

function isOxylite1Header(h: string): boolean {
  return h === 'oxylite 1' || h === 'oxylite1' || h === 'oxy 1' || h === 'oxy1' || h === 'has1';
}

function isOxylite2Header(h: string): boolean {
  return h === 'oxylite 2' || h === 'oxylite2' || h === 'oxy 2' || h === 'oxy2' || h === 'has2';
}

function parseCellBoolean(val: unknown): boolean | null {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') {
    if (val === 1) return true;
    if (val === 0) return false;
  }
  const s = String(val ?? '')
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (
    s === 'ada' ||
    s === 'ya' ||
    s === 'yes' ||
    s === 'true' ||
    s === '1' ||
    s === 'v' ||
    s === '✓' ||
    s === '✔' ||
    s === 'ok' ||
    s === 'tersedia' ||
    s === 'aktif' ||
    s === 'active' ||
    s === 'y' ||
    s.startsWith('oxylite')
  ) {
    return true;
  }
  if (
    s === 'tidak' ||
    s === 'no' ||
    s === 'false' ||
    s === '0' ||
    s === '-' ||
    s === '✗' ||
    s === '✘' ||
    s === 'none' ||
    s === 'null' ||
    s === 'n/a' ||
    s === 'na' ||
    s === 'kosong'
  ) {
    return false;
  }
  return null;
}

function looksLikeFatCode(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 5 || /\s/.test(trimmed)) return false;
  return /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+){2,}$/.test(trimmed);
}

function detectCsvDelimiter(text: string): string {
  const sampleLines = text.split(/\r?\n/).slice(0, 5).join('\n');
  const commaCount = (sampleLines.match(/,/g) || []).length;
  const semiCount = (sampleLines.match(/;/g) || []).length;
  const tabCount = (sampleLines.match(/\t/g) || []).length;
  if (semiCount > commaCount && semiCount >= tabCount) return ';';
  if (tabCount > commaCount && tabCount > semiCount) return '\t';
  return ',';
}

function extractSheetRows(
  workbook: XLSX.WorkBook,
  preferredSheetNames: string[]
): { sheetName: string; rows: unknown[][] }[] {
  const orderedNames = [...workbook.SheetNames].sort((a, b) => {
    const aPref = preferredSheetNames.includes(a.trim().toLowerCase()) ? 0 : 1;
    const bPref = preferredSheetNames.includes(b.trim().toLowerCase()) ? 0 : 1;
    return aPref - bPref;
  });

  return orderedNames
    .map((name) => {
      const sheet = workbook.Sheets[name];
      if (!sheet) return { sheetName: name, rows: [] };
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        blankrows: false,
      });
      return { sheetName: name, rows };
    })
    .filter((entry) => entry.rows.length > 0);
}

async function parseFatSpreadsheet(file: File): Promise<ParseFatResult> {
  const isCsv = file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';

  let workbook: XLSX.WorkBook;
  if (isCsv) {
    const text = await file.text();
    if (!text.trim()) {
      return { records: [], error: 'File CSV kosong.' };
    }
    const delimiter = detectCsvDelimiter(text);
    workbook = XLSX.read(text, { type: 'string', FS: delimiter, raw: false });
  } else {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array', raw: false });
  }

  const sheets = extractSheetRows(workbook, ['fat oxylite', 'fat_oxylite', 'fat']);
  if (sheets.length === 0) {
    return {
      records: [],
      error: 'File tidak memiliki data yang dapat dibaca.',
    };
  }

  // Find best sheet + header row containing Kode FAT / FAT column
  let chosenSheetName = sheets[0].sheetName;
  let chosenRows = sheets[0].rows;
  let headerRowIdx = -1;
  let fatIdx = -1;
  let clusterIdx = -1;
  let levelIdx = -1;
  let oxy1Idx = -1;
  let oxy2Idx = -1;
  let headlessKodeOnly = false;

  for (const sheet of sheets) {
    const scanLimit = Math.min(sheet.rows.length, 15);
    for (let r = 0; r < scanLimit; r++) {
      const row = sheet.rows[r] || [];
      const headers = row.map(normalizeHeaderCell);
      let candidateFatIdx = headers.findIndex(isKodeFatHeader);
      if (candidateFatIdx === -1) {
        candidateFatIdx = headers.findIndex(isLooseFatHeader);
      }
      if (candidateFatIdx !== -1) {
        chosenSheetName = sheet.sheetName;
        chosenRows = sheet.rows;
        headerRowIdx = r;
        fatIdx = candidateFatIdx;
        clusterIdx = headers.findIndex(isClusterHeader);
        levelIdx = headers.findIndex(isLevelHeader);
        oxy1Idx = headers.findIndex(isOxylite1Header);
        oxy2Idx = headers.findIndex(isOxylite2Header);
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  // Fallback: single-column or headerless list of FAT codes (e.g. "BDG-ANR-D01-S01-A01")
  if (headerRowIdx === -1) {
    for (const sheet of sheets) {
      const firstRow = sheet.rows[0] || [];
      const matchCol = firstRow.findIndex((cell) => looksLikeFatCode(String(cell ?? '')));
      if (matchCol !== -1) {
        chosenSheetName = sheet.sheetName;
        chosenRows = sheet.rows;
        headerRowIdx = -1;
        fatIdx = matchCol;
        headlessKodeOnly = true;
        break;
      }
    }
  }

  if (fatIdx === -1) {
    return {
      records: [],
      error:
        'Kolom "Kode FAT" / "FAT" tidak ditemukan di file Excel/CSV. Pastikan ada header kolom "Kode FAT" atau "FAT".',
    };
  }

  const startRow = headlessKodeOnly ? 0 : headerRowIdx + 1;
  const hasExplicitOxyCols = oxy1Idx !== -1 || oxy2Idx !== -1;
  const hasLevelCol = levelIdx !== -1;

  interface TempEntry {
    fat: string;
    cluster: string;
    available: boolean;
    hasExplicitValue: boolean;
  }

  const byFatKey = new Map<string, TempEntry>();

  for (let i = startRow; i < chosenRows.length; i++) {
    const row = chosenRows[i];
    if (!row || row.length === 0) continue;

    const rawFat = String(row[fatIdx] ?? '').trim();
    if (!rawFat) continue;

    const fatCheck = rawFat.toLowerCase();
    if (
      fatCheck === 'kode fat' ||
      fatCheck === 'fat' ||
      fatCheck === 'total' ||
      fatCheck === 'grand total'
    ) {
      continue;
    }

    const fatKey = rawFat.toUpperCase();
    const cluster = clusterIdx >= 0 ? String(row[clusterIdx] ?? '').trim() : '';

    let entry = byFatKey.get(fatKey);
    if (!entry) {
      entry = {
        fat: rawFat,
        cluster,
        available: false,
        hasExplicitValue: false,
      };
      byFatKey.set(fatKey, entry);
    } else if (!entry.cluster && cluster) {
      entry.cluster = cluster;
    }

    if (hasExplicitOxyCols) {
      const v1 = oxy1Idx >= 0 ? parseCellBoolean(row[oxy1Idx]) : null;
      const v2 = oxy2Idx >= 0 ? parseCellBoolean(row[oxy2Idx]) : null;
      if (v1 === true || v2 === true) {
        entry.available = true;
      }
      if (v1 !== null || v2 !== null) {
        entry.hasExplicitValue = true;
      }
    } else if (hasLevelCol) {
      const rawLvl = String(row[levelIdx] ?? '').trim();
      const lowerLvl = rawLvl.toLowerCase();
      const compactLvl = lowerLvl.replace(/[\s_-]+/g, '');
      if (compactLvl) {
        const boolParsed = parseCellBoolean(rawLvl);
        const isOxylite =
          boolParsed === true ||
          compactLvl.includes('oxylite') ||
          compactLvl.includes('oxy1') ||
          compactLvl.includes('oxy2') ||
          compactLvl === '1' ||
          compactLvl === '2';

        if (isOxylite) {
          entry.available = true;
          entry.hasExplicitValue = true;
        } else if (boolParsed === false || compactLvl.includes('non')) {
          entry.hasExplicitValue = true;
        }
      }
    }
  }

  const anyExplicitValues =
    hasExplicitOxyCols ||
    (hasLevelCol && Array.from(byFatKey.values()).some((e) => e.hasExplicitValue));

  const records: FatRecord[] = [];
  for (const entry of byFatKey.values()) {
    if (anyExplicitValues && !entry.available) continue;
    records.push({
      fat: entry.fat,
      cluster: entry.cluster,
      has1: true,
      has2: false,
    });
  }

  if (records.length === 0) {
    return {
      records: [],
      sheetName: chosenSheetName,
      error: 'Tidak ada baris Kode FAT Oxylite yang valid ditemukan di file tersebut.',
    };
  }

  return {
    records,
    sheetName: chosenSheetName,
  };
}

export const FatOxyliteView: React.FC<FatOxyliteViewProps> = ({
  darkMode,
  onToggleDarkMode,
  onGoHome,
  isFullScreen,
  isAdmin,
  onAdminClick,
}) => {
  const [records, setRecords] = useState<FatRecord[]>(DEFAULT_FAT_RECORDS);
  const [datasetMode, setDatasetMode] = useState<FatDatasetMode>('default');
  const [isCustomData, setIsCustomData] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [displayLimit, setDisplayLimit] = useState<number>(100);
  const [copiedFat, setCopiedFat] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );

  // Import & SQL modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState<boolean>(false);
  const [importMode, setImportMode] = useState<ImportMode>('append');
  const [isImporting, setIsImporting] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const hasUserMutatedRef = useRef<boolean>(false);

  // Hydrate from local IndexedDB cache immediately, then sync authoritative state from Supabase
  useEffect(() => {
    let cancelled = false;

    const initDataset = async () => {
      const localSaved = await loadCustomFatDataset();
      if (!cancelled && !hasUserMutatedRef.current && localSaved && localSaved.records.length > 0) {
        const mergedLocal =
          localSaved.mode === 'replace'
            ? localSaved.records
            : buildRecordsFromSync(
                'default',
                localSaved.records.map((r) => r.fat)
              );
        setRecords(mergedLocal);
        setDatasetMode(localSaved.mode);
        setIsCustomData(
          localSaved.mode === 'replace' || mergedLocal.length !== DEFAULT_FAT_RECORDS.length
        );
      }

      try {
        const remoteSync = await loadFatSyncFromSupabase();
        if (cancelled || hasUserMutatedRef.current) return;

        if (remoteSync) {
          const syncedRecords = buildRecordsFromSync(remoteSync.mode, remoteSync.fats);
          setRecords(syncedRecords);
          setDatasetMode(remoteSync.mode);
          setIsCustomData(
            remoteSync.mode === 'replace' || syncedRecords.length !== DEFAULT_FAT_RECORDS.length
          );
          await saveCustomFatDataset(syncedRecords, remoteSync.mode);
        } else if (localSaved && localSaved.records.length > 0) {
          // One-time migration if this browser had local custom FAT additions prior to Supabase sync
          const localFatsToSync = extractFatsForSupabase(localSaved.records, localSaved.mode);
          if (localSaved.mode === 'replace' || localFatsToSync.length > 0) {
            await saveFatSyncToSupabase(localFatsToSync, localSaved.mode);
          }
        }
      } catch (err) {
        console.warn('FAT Supabase initial sync warning:', err);
      }
    };

    initDataset();
    return () => {
      cancelled = true;
    };
  }, []);

  // Only list FATs that have Oxylite available, pre-indexed for instant (<3ms) search
  const indexedRecords = useMemo<IndexedFatRecord[]>(() => {
    const result: IndexedFatRecord[] = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (!r.has1 && !r.has2) continue;
      result.push({
        ...r,
        fatLower: r.fat.toLowerCase(),
        fatCompact: r.fat.toLowerCase().replace(/[-\s]/g, ''),
      });
    }
    return result;
  }, [records]);

  // Searches ALL 58,050+ records immediately on the very first character, prioritized by Exact -> Prefix -> Contains
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qCompact = q.replace(/[-\s]/g, '');
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    if (!q) {
      return indexedRecords;
    }

    const exactMatches: IndexedFatRecord[] = [];
    const prefixMatches: IndexedFatRecord[] = [];
    const substringMatches: IndexedFatRecord[] = [];

    for (let i = 0; i < indexedRecords.length; i++) {
      const r = indexedRecords[i];

      if (r.fatLower === q || (qCompact.length > 0 && r.fatCompact === qCompact)) {
        exactMatches.push(r);
      } else if (r.fatLower.startsWith(q) || (qCompact.length > 0 && r.fatCompact.startsWith(qCompact))) {
        prefixMatches.push(r);
      } else if (
        r.fatLower.includes(q) ||
        (qCompact.length > 0 && r.fatCompact.includes(qCompact)) ||
        (tokens.length > 1 && tokens.every((t) => r.fatLower.includes(t)))
      ) {
        substringMatches.push(r);
      }
    }

    return [...exactMatches, ...prefixMatches, ...substringMatches];
  }, [indexedRecords, searchQuery]);

  const displayedRecords = useMemo(() => {
    return filteredRecords.slice(0, displayLimit);
  }, [filteredRecords, displayLimit]);

  const totalAvailable = indexedRecords.length;

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setDisplayLimit(100);
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTop = 0;
    }
  };

  const handleCopyFat = (fat: string) => {
    navigator.clipboard.writeText(fat);
    setCopiedFat(fat);
    setTimeout(() => {
      setCopiedFat((prev) => (prev === fat ? null : prev));
    }, 1500);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    hasUserMutatedRef.current = true;
    setIsImporting(true);
    try {
      const parsed = await parseFatSpreadsheet(file);

      if (parsed.error) {
        setUploadNotice({ type: 'error', text: parsed.error });
        setIsImportModalOpen(false);
        return;
      }

      if (importMode === 'replace') {
        const nextMode: FatDatasetMode = 'replace';
        const fatsToSave = extractFatsForSupabase(parsed.records, nextMode);
        await saveCustomFatDataset(parsed.records, nextMode);
        setRecords(parsed.records);
        setDatasetMode(nextMode);
        setIsCustomData(true);
        setSearchQuery('');
        setDisplayLimit(100);
        if (tableScrollRef.current) {
          tableScrollRef.current.scrollTop = 0;
        }

        try {
          await saveFatSyncToSupabase(fatsToSave, nextMode);
          setUploadNotice({
            type: 'success',
            text: `Berhasil mengganti semua data dengan ${parsed.records.length.toLocaleString()} kode FAT dari ${file.name} & tersimpan ke database Supabase.`,
          });
        } catch (dbErr) {
          const msg = dbErr instanceof Error ? dbErr.message : 'Gagal sinkronisasi ke Supabase.';
          setUploadNotice({
            type: 'error',
            text: `Data diganti di perangkat ini, namun gagal simpan ke Supabase: ${msg}`,
          });
        }
      } else {
        // Pull latest Supabase state before merging so concurrent admin uploads aren't overwritten
        let baseRecords = records;
        let baseMode: FatDatasetMode = datasetMode;
        try {
          const latestRemote = await loadFatSyncFromSupabase();
          if (latestRemote) {
            baseMode = latestRemote.mode;
            baseRecords = buildRecordsFromSync(latestRemote.mode, latestRemote.fats);
          }
        } catch {
          // Proceed using current records if offline
        }

        const nextRecords = [...baseRecords];
        const existingIndexByKey = new Map<string, number>();
        for (let i = 0; i < nextRecords.length; i++) {
          existingIndexByKey.set(nextRecords[i].fat.trim().toUpperCase(), i);
        }

        const newlyAdded: FatRecord[] = [];
        let updatedCount = 0;
        let duplicateCount = 0;

        for (const incoming of parsed.records) {
          const key = incoming.fat.trim().toUpperCase();
          const existingIdx = existingIndexByKey.get(key);
          if (existingIdx !== undefined && existingIdx >= 0) {
            const existing = nextRecords[existingIdx];
            const wasAvailable = existing.has1 || existing.has2;
            const mergedCluster = existing.cluster || incoming.cluster;
            if (!wasAvailable || mergedCluster !== existing.cluster) {
              nextRecords[existingIdx] = {
                ...existing,
                cluster: mergedCluster,
                has1: true,
              };
              if (!wasAvailable) {
                updatedCount++;
              } else {
                duplicateCount++;
              }
            } else {
              duplicateCount++;
            }
          } else if (existingIdx === undefined) {
            newlyAdded.push(incoming);
            existingIndexByKey.set(key, -1);
          }
        }

        const merged = newlyAdded.length > 0 ? [...newlyAdded, ...nextRecords] : nextRecords;
        const fatsToSave = extractFatsForSupabase(merged, baseMode);
        await saveCustomFatDataset(merged, baseMode);
        setRecords(merged);
        setDatasetMode(baseMode);
        setIsCustomData(baseMode === 'replace' || fatsToSave.length > 0);
        setSearchQuery('');
        setDisplayLimit(100);
        if (tableScrollRef.current) {
          tableScrollRef.current.scrollTop = 0;
        }

        const parts: string[] = [];
        if (newlyAdded.length > 0) {
          parts.push(`${newlyAdded.length.toLocaleString()} kode FAT baru ditambahkan`);
        }
        if (updatedCount > 0) {
          parts.push(`${updatedCount.toLocaleString()} FAT diperbarui menjadi Tersedia`);
        }
        if (newlyAdded.length === 0 && updatedCount === 0 && duplicateCount > 0) {
          parts.push(`Semua ${duplicateCount.toLocaleString()} kode FAT sudah ada di daftar`);
        }
        const activeCount = merged.filter((r) => r.has1 || r.has2).length;

        try {
          await saveFatSyncToSupabase(fatsToSave, baseMode);
          setUploadNotice({
            type: 'success',
            text: `${parts.join(', ')} dari ${file.name} & tersimpan ke database Supabase. Total: ${activeCount.toLocaleString()} FAT.`,
          });
        } catch (dbErr) {
          const msg = dbErr instanceof Error ? dbErr.message : 'Gagal sinkronisasi ke Supabase.';
          setUploadNotice({
            type: 'error',
            text: `${parts.join(', ')} secara lokal, namun gagal simpan ke Supabase: ${msg}`,
          });
        }
      }

      setIsImportModalOpen(false);
    } catch {
      setUploadNotice({
        type: 'error',
        text: 'Gagal membaca file Excel / CSV. Pastikan format file valid (.xlsx, .xls, atau .csv).',
      });
      setIsImportModalOpen(false);
    } finally {
      setIsImporting(false);
    }
  };

  const handleResetDefaultData = async () => {
    hasUserMutatedRef.current = true;
    setIsImporting(true);
    try {
      await clearCustomFatDataset();
      await clearFatSyncFromSupabase();
      setRecords(DEFAULT_FAT_RECORDS);
      setDatasetMode('default');
      setIsCustomData(false);
      setSearchQuery('');
      setDisplayLimit(100);
      setIsImportModalOpen(false);
      setUploadNotice({
        type: 'success',
        text: `Data FAT dikembalikan ke data awal (${DEFAULT_FAT_RECORDS.length.toLocaleString()} FAT) & database Supabase diperbarui.`,
      });
    } catch (dbErr) {
      setRecords(DEFAULT_FAT_RECORDS);
      setDatasetMode('default');
      setIsCustomData(false);
      setIsImportModalOpen(false);
      const msg = dbErr instanceof Error ? dbErr.message : 'Gagal mereset data Supabase.';
      setUploadNotice({
        type: 'error',
        text: `Data lokal direset, namun gagal mereset database Supabase: ${msg}`,
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className={`flex-1 min-h-0 w-full flex flex-col overflow-hidden isolate bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative ${
        isFullScreen ? 'rounded-none' : 'rounded-none sm:rounded-[1.2rem]'
      }`}
    >
      {/* TOP BAR */}
      <header className="shrink-0 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Kembali ke Beranda Tablet"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Beranda</span>
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-500 shrink-0" />
              <span>Tabel FAT Oxylite</span>
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
              Daftar kode FAT yang tersedia layanan Oxylite
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden md:inline px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            Total: {totalAvailable.toLocaleString()} FAT
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
            title="Tambah atau Import Excel / CSV FAT Oxylite"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">Import FAT</span>
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="hidden sm:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title={darkMode ? 'Mode Terang' : 'Mode Gelap'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onAdminClick}
            className={`hidden sm:inline-flex min-h-[36px] px-2.5 items-center gap-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isAdmin
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
            title={isAdmin ? 'Admin Aktif' : 'Login Admin'}
          >
            {isAdmin ? <UserCheck className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* UPLOAD FEEDBACK BANNER */}
      {uploadNotice && (
        <div
          className={`shrink-0 px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2 border-b ${
            uploadNotice.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{uploadNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadNotice(null)}
            className="p-1 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* SEARCH & SUMMARY BAR */}
      <div className="shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 text-white text-[11px] sm:text-xs font-bold shadow-xs whitespace-nowrap">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>FAT Tersedia ({totalAvailable.toLocaleString()})</span>
            </span>
          </div>

          {/* Search input + match count */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="relative flex-1 sm:flex-none sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Ketik kode FAT (langsung cari)..."
                autoComplete="off"
                spellCheck={false}
                className="w-full pl-9 pr-8 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums hidden md:block">
              {searchQuery.trim()
                ? `${filteredRecords.length.toLocaleString()} cocok (${displayedRecords.length.toLocaleString()} tampil)`
                : `${displayedRecords.length.toLocaleString()} / ${filteredRecords.length.toLocaleString()} FAT`}
            </div>
          </div>
        </div>
      </div>

      {/* TABLE CONTENT */}
      <div ref={tableScrollRef} className="flex-1 min-h-0 overflow-auto p-3 sm:p-4">
        {filteredRecords.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400 text-xs py-16 text-center px-4">
            <Database className="w-10 h-10 opacity-40 text-cyan-500" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">
              Tidak ada FAT Oxylite yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;.
            </p>
          </div>
        ) : (
          <div className="w-full max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3 sm:px-4 w-14 sm:w-20 text-center">No</th>
                    <th className="py-3 px-3 sm:px-4">Kode FAT</th>
                    <th className="py-3 px-3 sm:px-4 text-center w-32 sm:w-44">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium">
                  {displayedRecords.map((r, idx) => (
                    <tr
                      key={`${r.fat}-${idx}`}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {r.fat}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyFat(r.fat)}
                            className="p-1 rounded-md text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Salin kode FAT"
                            aria-label={`Salin ${r.fat}`}
                          >
                            {copiedFat === r.fat ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                          <Check className="w-3 h-3 shrink-0" />
                          <span>Tersedia</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredRecords.length > displayedRecords.length && (
              <div className="py-3 px-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setDisplayLimit((prev) => prev + 100)}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer shadow-sm transition-all"
                >
                  Muat Lebih Banyak ({Math.min(100, filteredRecords.length - displayedRecords.length)} lagi)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* IMPORT EXCEL / CSV MODAL */}
      {isImportModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => !isImporting && setIsImportModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-cyan-500 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Import Data FAT (Excel / CSV)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !isImporting && setIsImportModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Mode selection */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Pilih Mode Import:
                </p>

                <button
                  type="button"
                  onClick={() => setImportMode('append')}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                    importMode === 'append'
                      ? 'bg-cyan-50 dark:bg-cyan-500/10 border-cyan-500 ring-1 ring-cyan-500/30'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <PlusCircle
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      importMode === 'append' ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Tambah FAT (Gabung Data)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Menambahkan kode FAT baru dari Excel/CSV tanpa menghapus data yang sudah ada. Penggabungan otomatis berdasarkan Kode FAT.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                    importMode === 'replace'
                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-500 ring-1 ring-amber-500/30'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <RefreshCw
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      importMode === 'replace' ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Import Ganti Semua
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Mengganti seluruh daftar FAT saat ini dengan data baru dari file Excel/CSV yang dipilih.
                    </div>
                  </div>
                </button>
              </div>

              {/* Info */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Kode FAT yang diimpor dari Excel / CSV otomatis berstatus <span className="font-bold text-emerald-600 dark:text-emerald-400">Tersedia</span> dan langsung disimpan ke database Supabase agar tetap sinkron di semua perangkat.
                </p>
              </div>

              {/* Action buttons */}
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {isImporting
                      ? 'Menyimpan ke Supabase...'
                      : importMode === 'append'
                        ? 'Pilih File Excel / CSV untuk Tambah FAT'
                        : 'Pilih File Excel / CSV untuk Ganti Semua'}
                  </span>
                </button>

                {isCustomData && (
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={handleResetDefaultData}
                    className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset ke Data Awal ({DEFAULT_FAT_RECORDS.length.toLocaleString()} FAT)</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => setIsSqlModalOpen(true)}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Salin Skrip SQL Supabase (fat_oxylite)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SupabaseSqlModal
        isOpen={isSqlModalOpen}
        onClose={() => setIsSqlModalOpen(false)}
      />
    </div>
  );
};
