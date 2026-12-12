import React, { useState, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import fatDataRaw from '../data/fatOxyliteData.json';

export interface FatRecord {
  fat: string;
  cluster: string;
  has1: boolean;
  has2: boolean;
}

interface IndexedFatRecord extends FatRecord {
  fatLower: string;
  fatCompact: string;
  clusterLower: string;
}

const DEFAULT_FAT_RECORDS: FatRecord[] = fatDataRaw as FatRecord[];

interface FatOxyliteViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onGoHome: () => void;
  isFullScreen: boolean;
  isAdmin: boolean;
  onAdminClick: () => void;
}

type StatusFilter = 'all' | 'oxylite1' | 'oxylite2';

function parseFatCsv(text: string): { records: FatRecord[]; error?: string } {
  const lines = text.split(/\r?\n/);
  if (lines.length < 2) {
    return { records: [], error: 'File CSV kosong atau tidak memiliki baris data.' };
  }

  const headerCols = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const fatIdx = headerCols.findIndex((h) => h === 'fat' || h === 'kode fat');
  const clusterIdx = headerCols.findIndex((h) => h === 'cluster');
  const levelIdx = headerCols.findIndex((h) => h === 'level');

  if (fatIdx === -1 || levelIdx === -1) {
    return {
      records: [],
      error:
        'Kolom "FAT" dan "Level" tidak ditemukan. Pastikan Anda mengupload tab sheet "FAT OXYLITE" (bukan tab absensi/performa).',
    };
  }

  const byFat = new Map<string, { fat: string; cluster: string; lvls: Set<string> }>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.trim()) continue;
    const cols = line.split(',');
    const fat = (cols[fatIdx] || '').trim();
    if (!fat) continue;
    const cluster = clusterIdx >= 0 ? (cols[clusterIdx] || '').trim() : '';
    const lvl = (cols[levelIdx] || '').trim();

    let entry = byFat.get(fat);
    if (!entry) {
      entry = { fat, cluster, lvls: new Set<string>() };
      byFat.set(fat, entry);
    }
    if (!entry.cluster && cluster) entry.cluster = cluster;
    if (lvl) entry.lvls.add(lvl);
  }

  const records: FatRecord[] = [];
  for (const entry of byFat.values()) {
    const lowerLvls = Array.from(entry.lvls).map((l) => l.toLowerCase());
    const has1 = lowerLvls.some((l) => l === 'oxylite1' || l.startsWith('oxylite1_'));
    const has2 = lowerLvls.some((l) => l === 'oxylite2' || l.startsWith('oxylite2_'));
    if (!has1 && !has2) continue;
    records.push({
      fat: entry.fat,
      cluster: entry.cluster,
      has1,
      has2,
    });
  }

  return { records };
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
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [clusterFilter, setClusterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [displayLimit, setDisplayLimit] = useState<number>(100);
  const [copiedFat, setCopiedFat] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  // Pre-index lowercase & compact strings once for instant (<3ms) search across all 58k+ FATs
  const indexedRecords = useMemo<IndexedFatRecord[]>(() => {
    return records.map((r) => ({
      ...r,
      fatLower: r.fat.toLowerCase(),
      fatCompact: r.fat.toLowerCase().replace(/[-\s]/g, ''),
      clusterLower: r.cluster.toLowerCase(),
    }));
  }, [records]);

  const clusterList = useMemo(() => {
    const set = new Set<string>();
    for (const r of records) {
      if (r.cluster) set.add(r.cluster);
    }
    return Array.from(set).sort();
  }, [records]);

  // Searches ALL 58,050+ records immediately on the very first character, prioritized by Exact -> Prefix -> Contains -> Cluster
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qCompact = q.replace(/[-\s]/g, '');
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    if (!q) {
      return indexedRecords.filter((r) => {
        if (clusterFilter !== 'all' && r.cluster !== clusterFilter) return false;
        if (statusFilter === 'oxylite1' && !r.has1) return false;
        if (statusFilter === 'oxylite2' && !r.has2) return false;
        return true;
      });
    }

    const exactMatches: IndexedFatRecord[] = [];
    const prefixMatches: IndexedFatRecord[] = [];
    const substringMatches: IndexedFatRecord[] = [];
    const clusterMatches: IndexedFatRecord[] = [];

    for (let i = 0; i < indexedRecords.length; i++) {
      const r = indexedRecords[i];
      if (clusterFilter !== 'all' && r.cluster !== clusterFilter) continue;
      if (statusFilter === 'oxylite1' && !r.has1) continue;
      if (statusFilter === 'oxylite2' && !r.has2) continue;

      if (r.fatLower === q || (qCompact.length > 0 && r.fatCompact === qCompact)) {
        exactMatches.push(r);
      } else if (r.fatLower.startsWith(q) || (qCompact.length > 0 && r.fatCompact.startsWith(qCompact))) {
        prefixMatches.push(r);
      } else if (
        r.fatLower.includes(q) ||
        (qCompact.length > 0 && r.fatCompact.includes(qCompact)) ||
        (tokens.length > 1 && tokens.every((t) => r.fatLower.includes(t) || r.clusterLower.includes(t)))
      ) {
        substringMatches.push(r);
      } else if (r.clusterLower.includes(q)) {
        clusterMatches.push(r);
      }
    }

    return [...exactMatches, ...prefixMatches, ...substringMatches, ...clusterMatches];
  }, [indexedRecords, searchQuery, clusterFilter, statusFilter]);

  const displayedRecords = useMemo(() => {
    return filteredRecords.slice(0, displayLimit);
  }, [filteredRecords, displayLimit]);

  const stats = useMemo(() => {
    let count1 = 0;
    let count2 = 0;
    for (const r of records) {
      if (r.has1) count1++;
      if (r.has2) count2++;
    }
    return {
      total: records.length,
      oxylite1: count1,
      oxylite2: count2,
    };
  }, [records]);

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

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseFatCsv(text);
      if (parsed.error) {
        setUploadNotice({ type: 'error', text: parsed.error });
        return;
      }
      setRecords(parsed.records);
      setClusterFilter('all');
      setStatusFilter('all');
      setSearchQuery('');
      setDisplayLimit(100);
      setUploadNotice({
        type: 'success',
        text: `Berhasil memuat ${parsed.records.length.toLocaleString()} kode FAT Oxylite dari ${file.name}.`,
      });
    } catch {
      setUploadNotice({ type: 'error', text: 'Gagal membaca file CSV.' });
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
              Daftar kode FAT yang tersedia Oxylite 1 / Oxylite 2
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="hidden md:inline px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            Total: {stats.total.toLocaleString()} FAT
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
            title="Import ulang CSV FAT Oxylite"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">Import CSV</span>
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

      {/* SEARCH & FILTERS BAR */}
      <div className="shrink-0 px-3 sm:px-4 py-2.5 sm:py-3 bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Status filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0">
            {(
              [
                { key: 'all', label: 'Semua Oxylite', count: stats.total },
                { key: 'oxylite1', label: 'Oxylite 1', count: stats.oxylite1 },
                { key: 'oxylite2', label: 'Oxylite 2', count: stats.oxylite2 },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setDisplayLimit(100);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-cyan-600 text-white border-cyan-600 shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {tab.label} ({tab.count.toLocaleString()})
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative sm:w-80 shrink-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Ketik kode FAT / cluster (langsung cari)..."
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
        </div>

        {/* Cluster dropdown filter */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
            Cluster:
          </span>
          <select
            value={clusterFilter}
            onChange={(e) => {
              setClusterFilter(e.target.value);
              setDisplayLimit(100);
            }}
            className="max-w-[200px] sm:max-w-xs px-2.5 py-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/40 cursor-pointer"
          >
            <option value="all">Semua Cluster ({clusterList.length})</option>
            {clusterList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {clusterFilter !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setClusterFilter('all');
                setDisplayLimit(100);
              }}
              className="text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}

          <div className="ml-auto text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
            {searchQuery.trim()
              ? `Ditemukan ${filteredRecords.length.toLocaleString()} FAT cocok (tampil ${displayedRecords.length.toLocaleString()})`
              : `${displayedRecords.length.toLocaleString()} / ${filteredRecords.length.toLocaleString()} FAT`}
          </div>
        </div>
      </div>

      {/* TABLE CONTENT */}
      <div ref={tableScrollRef} className="flex-1 min-h-0 overflow-auto p-3 sm:p-4">
        {filteredRecords.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400 text-xs py-16 text-center px-4">
            <Database className="w-10 h-10 opacity-40 text-cyan-500" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">
              Tidak ada FAT Oxylite yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;
              {clusterFilter !== 'all' || statusFilter !== 'all' ? ' pada filter aktif' : ''}.
            </p>
            {(clusterFilter !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setClusterFilter('all');
                  setStatusFilter('all');
                  setDisplayLimit(100);
                }}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Cari di Semua Cluster &amp; Oxylite
              </button>
            )}
          </div>
        ) : (
          <div className="w-full max-w-6xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3 sm:px-4 w-12 sm:w-16 text-center">No</th>
                    <th className="py-3 px-3 sm:px-4">Kode FAT</th>
                    <th className="py-3 px-3 sm:px-4">Cluster</th>
                    <th className="py-3 px-3 sm:px-4 text-center w-28 sm:w-36">Oxylite 1</th>
                    <th className="py-3 px-3 sm:px-4 text-center w-28 sm:w-36">Oxylite 2</th>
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
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {r.cluster || '-'}
                      </td>
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                        {r.has1 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                            <Check className="w-3 h-3 shrink-0" />
                            <span>Ada</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 text-[11px]">
                            <X className="w-3 h-3 shrink-0" />
                            <span>Tidak</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 sm:py-3 px-3 sm:px-4 text-center whitespace-nowrap">
                        {r.has2 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-bold text-[11px]">
                            <Check className="w-3 h-3 shrink-0" />
                            <span>Ada</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 text-[11px]">
                            <X className="w-3 h-3 shrink-0" />
                            <span>Tidak</span>
                          </span>
                        )}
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
    </div>
  );
};
