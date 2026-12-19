import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Calculator,
  Trash2,
  Share2,
  Printer,
  AlertCircle,
  Copy,
  Check,
  Award,
  Sun,
  Moon,
  Search,
  Target,
  Package,
  Smile,
  Receipt,
  ShoppingCart,
  Send,
  User,
  Sparkles,
  Home,
  Loader2,
  RotateCcw,
  Plus,
  FileSpreadsheet,
  Upload,
  Image as ImageIcon,
  Images,
  UserCheck,
  Settings,
  X,
  Radio,
  LayoutDashboard,
} from 'lucide-react';
import { BillingPeriod, ISPPackage } from '../types/customer';
import { MASTER_PACKAGES } from '../data/packages';
import { calculateRevenue } from '../helpers/revenueCalculator';
import { getCurrentTier, getTierProgress } from '../helpers/tierCalculator';
import { formatRupiah } from '../helpers/currency';
import { loadAllMediaItems } from '../helpers/mediaStorage';
import { TabletHomeScreen } from './TabletHomeScreen';
import { AdminLoginModal } from './AdminLoginModal';
import { MediaHub } from './MediaHub';
import { FatOxyliteView } from './FatOxyliteView';
import { OxygenCockpit } from './eregistration/OxygenCockpit';

export interface SelectedItem {
  id: string;
  packageId?: string;
  name: string;
  speed: string;
  category: string;
  price: number;
  period: BillingPeriod;
  qty: number;
}

interface RevenueCalculatorMainProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isAdmin: boolean;
  adminUser: string | null;
  onAdminLoginSuccess: (userId: string) => void;
  onAdminLogout: () => void;
  onOpenCockpit: (subPath?: string) => void;
}

const PERIOD_OPTIONS: BillingPeriod[] = ['Bulanan', '3 Bulan', '6 Bulan', 'Tahunan'];
const CATEGORIES = ['Semua', 'Reguler', 'SMT', 'Plus TV', 'Oxylite Nov', 'Promo 11.11', 'Promo Desember'];

export const RevenueCalculatorMain: React.FC<RevenueCalculatorMainProps> = ({
  darkMode,
  onToggleDarkMode,
  isAdmin,
  adminUser,
  onAdminLoginSuccess,
  onAdminLogout,
  onOpenCockpit,
}) => {
  const [showAdminModal, setShowAdminModal] = useState<boolean>(false);
  const [showMobileSettings, setShowMobileSettings] = useState<boolean>(false);

  // Clean up any legacy browser lockscreen flag
  useEffect(() => {
    try {
      localStorage.removeItem('oxykal_remember_device_access');
    } catch {
      // ignore storage errors
    }
  }, []);

  // Navigation View Mode: 'home' (Tablet Home Screen) | 'cockpit' | 'calculator' | 'media' | 'fat'
  const [viewMode, setViewMode] = useState<'home' | 'cockpit' | 'calculator' | 'media' | 'fat'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'cockpit' && isAdmin) {
        return 'cockpit';
      }
    } catch {
      // ignore URL parsing error
    }
    return 'home';
  });
  const [mediaCount, setMediaCount] = useState<number>(0);

  // Clean up optional ?view=cockpit query param after mounting and guard admin logout
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('view')) {
        window.history.replaceState({}, '', '/');
      }
    } catch {
      // ignore history errors
    }
  }, []);

  useEffect(() => {
    if (!isAdmin && viewMode === 'cockpit') {
      setViewMode('home');
    }
  }, [isAdmin, viewMode]);

  // Full Screen Web Mode (hides virtual tablet chassis & bezels completely)
  const [isFullScreen, setIsFullScreen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('oxykal_fullscreen_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('oxykal_fullscreen_mode', String(isFullScreen));
    } catch {
      // ignore storage errors
    }
  }, [isFullScreen]);

  useEffect(() => {
    let active = true;
    loadAllMediaItems()
      .then((items) => {
        if (!active) return;
        setMediaCount(items.length);
      })
      .catch((err) => {
        console.error('Failed to fetch media count from Supabase:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // 1. Sales Rep Info & Goal (Saved to LocalStorage)
  const [salesName, setSalesName] = useState<string>(() => {
    return localStorage.getItem('oxykal_sales_name') || localStorage.getItem('oxycalc_sales_name') || 'Sales Executive';
  });

  const [targetSa, setTargetSa] = useState<number>(() => {
    const saved = localStorage.getItem('oxykal_target_sa') || localStorage.getItem('oxycalc_target_sa');
    return saved ? parseInt(saved, 10) : 15;
  });

  // 2. Draft Selected Packages in Receipt (Struk Kasir)
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>(() => {
    try {
      const saved = localStorage.getItem('oxykal_selected_items') || localStorage.getItem('oxycalc_selected_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Failed to parse saved items from localStorage', e);
    }
    return [];
  });

  // 3. Committed Items for Display Screen (Only updated when user clicks "HITUNG")
  const [committedItems, setCommittedItems] = useState<SelectedItem[]>(() => {
    try {
      const saved = localStorage.getItem('oxykal_committed_items') || localStorage.getItem('oxycalc_committed_items');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Failed to parse committed items from localStorage', e);
    }
    return [];
  });

  // Track if HITUNG has been pressed
  const [hasCalculatedOnce, setHasCalculatedOnce] = useState<boolean>(() => {
    return committedItems.length > 0;
  });

  // Active calculation animation states
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [calcProgress, setCalcProgress] = useState<number>(0);

  // Save selectedItems & committedItems to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem('oxykal_selected_items', JSON.stringify(selectedItems));
    } catch (e) {
      console.error('Failed to save selected items to localStorage', e);
    }
  }, [selectedItems]);

  useEffect(() => {
    try {
      localStorage.setItem('oxykal_committed_items', JSON.stringify(committedItems));
    } catch (e) {
      console.error('Failed to save committed items to localStorage', e);
    }
  }, [committedItems]);

  // Search & Category Filters
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);
  const [calcNotification, setCalcNotification] = useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (message: string, type: 'error' | 'success' = 'error', duration = 3500) => {
    setCalcNotification({ message, type });
    setTimeout(() => {
      setCalcNotification((prev) => (prev?.message === message ? null : prev));
    }, duration);
  };

  const handleCetakClick = () => {
    if (!hasCalculatedOnce || calculations.totalClosing === 0) {
      showToast('Silakan hitung hasil terlebih dahulu!', 'error');
      return;
    }
    setShowShareModal(true);
  };

  const handleExportExcel = () => {
    if (!hasCalculatedOnce || calculations.totalClosing === 0) {
      showToast('Silakan hitung hasil terlebih dahulu sebelum export Excel!', 'error');
      return;
    }

    const csvRows = [];
    csvRows.push(['OxyKal Revenue & Komisi Report']);
    csvRows.push([`Sales Executive:,${salesName || 'Sales'}`]);
    csvRows.push([`Target SA:,${targetSa}`]);
    csvRows.push([`Total Closing:,${calculations.totalClosing} SA`]);
    csvRows.push([`Gross Kontrak:,${calculations.totalGrossContract}`]);
    csvRows.push([`Total Net Revenue / Bln:,${calculations.totalMonthlyNetRevenue}`]);
    csvRows.push([`Total PPN:,${calculations.totalPpn}`]);
    csvRows.push([`Tiering:,${calculations.currentTier.name} (${calculations.inc1Percent}%)`]);
    csvRows.push([`Komisi Bersih:,${calculations.totalKomisi}`]);
    csvRows.push([]);
    csvRows.push(['No', 'Nama Paket', 'Kategori', 'Periode', 'Qty (SA)', 'Harga Satuan (Rp)', 'Gross Kontrak (Rp)', 'Net Revenue / Bln (Rp)']);

    calculations.itemsCalculated.forEach((item, idx) => {
      csvRows.push([
        idx + 1,
        `"${item.name}"`,
        `"${item.category}"`,
        `"${item.period}"`,
        item.qty,
        item.price,
        item.itemGross,
        item.itemMonthlyNet,
      ]);
    });

    const csvContent = '\uFEFF' + csvRows.map(e => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `OxyKal_Revenue_Report_${salesName.replace(/\s+/g, '_') || 'Sales'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        showToast('File Excel kosong atau tidak valid.', 'error');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      let rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

      const findHeaderIndex = (grid: unknown[][]) =>
        grid.findIndex((row) =>
          row.some((cell) => String(cell ?? '').toLowerCase().includes('nama paket'))
        );

      let headerRowIdx = findHeaderIndex(rows);

      // Fallback for semicolon-delimited CSV saved by Indonesian locale Excel
      if (headerRowIdx === -1 && file.name.toLowerCase().endsWith('.csv')) {
        const text = new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, '');
        const splitCsvRow = (line: string, delimiter: string) => {
          const result: string[] = [];
          let current = '';
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
              inQuotes = !inQuotes;
            } else if (ch === delimiter && !inQuotes) {
              result.push(current.trim());
              current = '';
            } else {
              current += ch;
            }
          }
          result.push(current.trim());
          return result;
        };

        const semicolonRows = text
          .split(/\r?\n/)
          .filter((line) => line.trim().length > 0)
          .map((line) => splitCsvRow(line, ';'));

        if (findHeaderIndex(semicolonRows) !== -1) {
          rows = semicolonRows;
          headerRowIdx = findHeaderIndex(rows);
        }
      }

      if (headerRowIdx === -1) {
        showToast('Format file tidak sesuai. Gunakan file hasil export Excel OxyKal.', 'error');
        return;
      }

      // Parse optional metadata before header row
      for (let i = 0; i < headerRowIdx; i++) {
        const row = rows[i];
        const label = String(row[0] ?? '').toLowerCase();
        const val = String(row[1] ?? '').trim();
        if (label.includes('sales executive') && val) {
          handleNameChange(val);
        } else if (label.includes('target sa') && val) {
          const parsedTarget = parseInt(val.replace(/[^\d]/g, ''), 10);
          if (parsedTarget > 0) handleTargetChange(parsedTarget);
        }
      }

      const headerRow = rows[headerRowIdx].map((cell) => String(cell ?? '').toLowerCase().trim());
      const nameIdx = headerRow.findIndex((h) => h.includes('nama paket'));
      const catIdx = headerRow.findIndex((h) => h.includes('kategori'));
      const periodIdx = headerRow.findIndex((h) => h.includes('periode'));
      const qtyIdx = headerRow.findIndex((h) => h.includes('qty'));
      const priceIdx = headerRow.findIndex((h) => h.includes('harga'));

      if (nameIdx === -1 || qtyIdx === -1 || priceIdx === -1) {
        showToast('Kolom Nama Paket, Qty, atau Harga tidak ditemukan di file.', 'error');
        return;
      }

      const importedItems: SelectedItem[] = [];

      for (let i = headerRowIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const name = String(row[nameIdx] ?? '').trim();
        if (!name || name.toLowerCase().startsWith('total')) continue;

        const category = catIdx !== -1 ? String(row[catIdx] ?? '').trim() || 'Custom' : 'Custom';

        const rawPeriod = periodIdx !== -1 ? String(row[periodIdx] ?? '').toLowerCase().trim() : 'bulanan';
        let period: BillingPeriod = 'Bulanan';
        if (rawPeriod.includes('3')) period = '3 Bulan';
        else if (rawPeriod.includes('6')) period = '6 Bulan';
        else if (rawPeriod.includes('tahun') || rawPeriod.includes('12') || rawPeriod.includes('thn')) period = 'Tahunan';

        const rawQty = row[qtyIdx];
        const qty =
          typeof rawQty === 'number'
            ? Math.max(1, Math.round(rawQty))
            : Math.max(1, parseInt(String(rawQty ?? '').replace(/[^\d]/g, ''), 10) || 1);

        const rawPrice = row[priceIdx];
        let price = 0;
        if (typeof rawPrice === 'number') {
          price = Math.round(rawPrice);
        } else {
          const str = String(rawPrice ?? '').trim().replace(/rp/gi, '').trim();
          if (/^\d{1,3}(\.\d{3})+$/.test(str)) {
            price = parseInt(str.replace(/\./g, ''), 10) || 0;
          } else if (/^\d{1,3}(,\d{3})+$/.test(str)) {
            price = parseInt(str.replace(/,/g, ''), 10) || 0;
          } else {
            price = parseInt(str.replace(/[^\d]/g, ''), 10) || 0;
          }
        }

        if (price <= 0) continue;

        const matchedPkg =
          MASTER_PACKAGES.find((p) => p.name.toLowerCase() === name.toLowerCase() && p.price === price) ||
          MASTER_PACKAGES.find((p) => p.name.toLowerCase() === name.toLowerCase());

        importedItems.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`,
          packageId: matchedPkg?.id,
          name: matchedPkg?.name || name,
          speed: matchedPkg?.speed || 'Custom',
          category: matchedPkg?.category || category,
          price,
          period,
          qty,
        });
      }

      if (importedItems.length === 0) {
        showToast('Tidak ada data paket valid ditemukan di dalam file.', 'error');
        return;
      }

      setSelectedItems(importedItems);
      setCommittedItems(importedItems);
      setHasCalculatedOnce(true);

      const totalImportedSa = importedItems.reduce((sum, item) => sum + item.qty, 0);
      showToast(`Berhasil load ${importedItems.length} paket (${totalImportedSa} SA) dari Excel!`, 'success', 4000);
    } catch (err) {
      console.error('Failed to import Excel/CSV:', err);
      showToast('Gagal membaca file Excel/CSV. Pastikan file tidak rusak.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  // Custom Package Form
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('Paket Custom');
  const [customPrice, setCustomPrice] = useState<number>(250000);
  const [customPeriod, setCustomPeriod] = useState<BillingPeriod>('Bulanan');
  const [customQty, setCustomQty] = useState<number>(1);

  // Handlers for Sales Info
  const handleNameChange = (val: string) => {
    setSalesName(val);
    localStorage.setItem('oxykal_sales_name', val);
  };

  const handleTargetChange = (val: number) => {
    const num = Math.max(1, val);
    setTargetSa(num);
    localStorage.setItem('oxykal_target_sa', num.toString());
  };

  // Item Operations on Receipt Draft
  const handleAddFromCatalog = (pkg: ISPPackage, period: BillingPeriod = 'Bulanan') => {
    setSelectedItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.packageId === pkg.id && item.period === period
      );
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex].qty += 1;
        return updated;
      } else {
        return [
          ...prev,
          {
            id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
            packageId: pkg.id,
            name: pkg.name,
            speed: pkg.speed,
            category: pkg.category,
            price: pkg.price,
            period,
            qty: 1,
          },
        ];
      }
    });
  };

  const handleAddCustom = () => {
    if (!customPrice || customPrice <= 0 || customQty <= 0) return;
    setSelectedItems((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        name: customName || 'Paket Custom',
        speed: 'Custom',
        category: 'Custom',
        price: customPrice,
        period: customPeriod,
        qty: customQty,
      },
    ]);
    setShowCustomForm(false);
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setSelectedItems((prev) =>
      prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.qty + delta;
            return newQty > 0 ? { ...item, qty: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as SelectedItem[]
    );
  };

  const handleUpdatePeriod = (id: string, period: BillingPeriod) => {
    setSelectedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, period } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    setSelectedItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleResetAll = () => {
    setSelectedItems([]);
    setCommittedItems([]);
    setHasCalculatedOnce(false);
    localStorage.removeItem('oxykal_selected_items');
    localStorage.removeItem('oxykal_committed_items');
    localStorage.removeItem('oxycalc_selected_items');
    localStorage.removeItem('oxycalc_committed_items');
  };

  // Check if draft in receipt differs from calculated screen items
  const hasPendingChanges = useMemo(() => {
    return JSON.stringify(selectedItems) !== JSON.stringify(committedItems);
  }, [selectedItems, committedItems]);

  // HITUNG BUTTON ACTION: Triggers live calculation animation before updating LED screen
  const handleHitung = () => {
    if (selectedItems.length === 0) return;
    setIsCalculating(true);
    setCalcProgress(15);

    const interval = setInterval(() => {
      setCalcProgress((prev) => {
        if (prev >= 85) {
          clearInterval(interval);
          return 85;
        }
        return prev + 25;
      });
    }, 200);

    setTimeout(() => {
      clearInterval(interval);
      setCalcProgress(100);
      setCommittedItems([...selectedItems]);
      setHasCalculatedOnce(true);

      setTimeout(() => {
        setIsCalculating(false);
      }, 150);
    }, 1100);
  };

  // Commission Calculations Engine ONLY based on committedItems (what's on screen)
  const calculations = useMemo(() => {
    let totalClosing = 0;
    let totalMonthlyNetRevenue = 0;
    let totalGrossContract = 0;
    let totalYearlyCount = 0;
    let totalPpn = 0;

    const itemsCalculated = committedItems.map((item) => {
      const rev = calculateRevenue(item.price, item.period);
      const itemClosing = item.qty;
      const itemMonthlyNet = rev.monthlyNetRevenue * item.qty;
      const itemGross = rev.grossContract * item.qty;

      totalClosing += itemClosing;
      totalMonthlyNetRevenue += itemMonthlyNet;
      totalGrossContract += itemGross;
      totalPpn += rev.ppn * item.qty;

      if (item.period === 'Tahunan') {
        totalYearlyCount += item.qty;
      }

      return {
        ...item,
        rev,
        itemMonthlyNet,
        itemGross,
      };
    });

    const currentTier = getCurrentTier(totalClosing, totalMonthlyNetRevenue);
    const tierProgress = getTierProgress(totalClosing, totalMonthlyNetRevenue);
    const inc1Percent = currentTier.inc1Percent;

    const baseKomisi =
      currentTier.level > 0
        ? Math.round((totalMonthlyNetRevenue * inc1Percent) / 100)
        : 0;

    const totalKomisiTahunan = totalYearlyCount * 200000;
    const totalKomisi = baseKomisi + totalKomisiTahunan;

    return {
      itemsCalculated,
      totalClosing,
      totalMonthlyNetRevenue,
      totalGrossContract,
      totalYearlyCount,
      totalPpn,
      currentTier,
      tierProgress,
      inc1Percent,
      baseKomisi,
      totalKomisiTahunan,
      totalKomisi,
    };
  }, [committedItems]);

  // Catalog filtered items
  const filteredCatalog = useMemo(() => {
    return MASTER_PACKAGES.filter((pkg) => {
      const matchesCategory =
        categoryFilter === 'Semua' ||
        pkg.category.toLowerCase().includes(categoryFilter.toLowerCase());
      const matchesSearch =
        pkg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.speed.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.price.toString().includes(searchQuery);
      return matchesCategory && matchesSearch;
    });
  }, [categoryFilter, searchQuery]);

  // Generate WhatsApp Share Text
  const shareText = useMemo(() => {
    const lines = [
      `📟 *STRUK SIMULASI MESIN KASIR REVENUE OXYKAL*`,
      `👤 *Sales Executive:* ${salesName || 'Sales'}`,
      `🎯 *Target SA:* ${targetSa} SA (${Math.round(
        (calculations.totalClosing / targetSa) * 100
      )}% tercapai)`,
      `----------------------------------------`,
      `📦 *Total Closing:* ${calculations.totalClosing} SA`,
      `💰 *Net Revenue / Bln:* ${formatRupiah(calculations.totalMonthlyNetRevenue)}`,
      `📜 *Gross Nilai Kontrak:* ${formatRupiah(calculations.totalGrossContract)}`,
      `🏆 *Status Tier:* ${calculations.currentTier.name} (Rate INC1: ${calculations.inc1Percent}%)`,
      `----------------------------------------`,
      `💵 *ESTIMASI KOMISI TOTAL:* ${formatRupiah(calculations.totalKomisi)}`,
      `----------------------------------------`,
      `*Rincian Paket Kasir:*`,
    ];

    if (calculations.itemsCalculated.length === 0) {
      lines.push(`(Belum ada paket dihitung)`);
    } else {
      calculations.itemsCalculated.forEach((item, idx) => {
        lines.push(
          `${idx + 1}. ${item.name} (${item.period}) - ${item.qty} SA @ ${formatRupiah(item.price)}`
        );
      });
    }

    lines.push(`----------------------------------------`);
    lines.push(`Dibuat via *OxyKal Sales Revenue Simulator*`);

    return lines.join('\n');
  }, [salesName, targetSa, calculations]);

  const handleCopyShareText = () => {
    navigator.clipboard.writeText(shareText);
    setCopiedSuccess(true);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  return (
    <div
      className={`h-[100dvh] max-h-[100dvh] overflow-hidden overscroll-none flex flex-col items-center bg-slate-100 dark:bg-[#020617] text-slate-900 dark:text-slate-100 font-sans ${
        isFullScreen
          ? 'justify-start p-0'
          : 'justify-between sm:justify-center sm:bg-slate-200 sm:dark:bg-[#020617] p-0 sm:px-4 sm:py-5 lg:px-6 lg:py-6'
      }`}
    >
      {/* ALL-IN-ONE TABLET CHASSIS (completely flat & edge-to-edge in Full Screen Web mode) */}
      <div
        className={
          isFullScreen
            ? 'relative w-full flex-1 min-h-0 flex flex-col'
            : 'relative w-full max-w-7xl flex-1 sm:flex-none sm:h-[82dvh] sm:max-h-[700px] lg:h-[80dvh] lg:max-h-[680px] min-h-0 flex flex-col sm:p-[4px] lg:p-[5px] sm:rounded-[2rem] sm:bg-gradient-to-b sm:from-slate-300 sm:via-zinc-200 sm:to-slate-400 sm:dark:from-zinc-400 sm:dark:via-zinc-500 sm:dark:to-zinc-700 sm:ring-1 sm:ring-slate-400/90 sm:dark:ring-zinc-400/50 sm:shadow-[0_24px_60px_rgba(0,0,0,0.32)] sm:dark:shadow-[0_24px_64px_rgba(0,0,0,0.65)]'
        }
      >
        {/* AYPED HARDWARE BRAND LOGO EMBEDDED ON THIN TOP BLACK BEZEL (TABLET MODE ONLY) */}
        {!isFullScreen && (
          <div className="hidden sm:flex absolute top-[3px] left-1/2 -translate-x-1/2 z-30 pointer-events-none items-center gap-1.5 select-none px-2.5 py-[1px] rounded-full bg-[#09090b] border border-zinc-700/80 shadow-sm">
            <div className="w-1 h-1 rounded-full bg-cyan-400 animate-pulse"></div>
            <span className="font-black tracking-[0.28em] text-[9px] text-zinc-200 font-mono uppercase">
              OXYPAD
            </span>
            <div className="w-1 h-1 rounded-full bg-zinc-500"></div>
          </div>
        )}

        {/* MAIN CONTAINER: FULL-SCREEN ON MOBILE OR FULL-WEB MODE, SLIM MATTE BLACK BEZEL IN TABLET MODE */}
        <main
          className={`flex-1 min-h-0 w-full p-0 flex flex-col relative overflow-hidden transition-all duration-300 bg-slate-100 dark:bg-slate-950 ${
            isFullScreen
              ? 'rounded-none border-0 ring-0'
              : 'rounded-none sm:rounded-[1.72rem] sm:bg-[#09090b] sm:dark:bg-[#09090b] border-0 sm:border-[8px] lg:border-[10px] sm:border-[#09090b] sm:dark:border-[#09090b] ring-0 sm:ring-1 sm:ring-black/70'
          }`}
        >

        <AdminLoginModal
          isOpen={showAdminModal}
          isAdmin={isAdmin}
          adminUser={adminUser}
          onClose={() => setShowAdminModal(false)}
          onLoginSuccess={(matchedUser) => {
            onAdminLoginSuccess(matchedUser);
            setShowAdminModal(false);
          }}
          onLogout={() => {
            onAdminLogout();
          }}
        />

        {viewMode === 'home' ? (
          <TabletHomeScreen
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
            onOpenCockpit={() => setViewMode('cockpit')}
            onOpenCalculator={() => setViewMode('calculator')}
            onOpenMedia={() => setViewMode('media')}
            onOpenFat={() => setViewMode('fat')}
            isAdmin={isAdmin}
            onAdminClick={() => setShowAdminModal(true)}
            savedItemCount={selectedItems.length}
            targetSa={targetSa}
            mediaCount={mediaCount}
            isFullScreen={isFullScreen}
            onToggleFullScreen={() => setIsFullScreen((prev) => !prev)}
          />
        ) : viewMode === 'cockpit' ? (
          <OxygenCockpit
            embeddedInTablet
            isFullScreen={isFullScreen}
            isTabletAdmin={isAdmin}
            tabletAdminUser={adminUser}
            onGoHome={() => setViewMode('home')}
            onOpenFullscreen={(path) => onOpenCockpit(path)}
            onReturnToTablet={() => setViewMode('home')}
          />
        ) : viewMode === 'media' ? (
          <MediaHub
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
            onGoHome={() => setViewMode('home')}
            onMediaCountChange={setMediaCount}
            isAdmin={isAdmin}
            onAdminClick={() => setShowAdminModal(true)}
            isFullScreen={isFullScreen}
          />
        ) : viewMode === 'fat' ? (
          <FatOxyliteView
            darkMode={darkMode}
            onToggleDarkMode={onToggleDarkMode}
            onGoHome={() => setViewMode('home')}
            isFullScreen={isFullScreen}
            isAdmin={isAdmin}
            onAdminClick={() => setShowAdminModal(true)}
          />
        ) : (
          /* MAIN CALCULATOR WORKSPACE */
          <div
            className={`flex-1 min-h-0 w-full flex flex-col gap-2 lg:gap-3 p-0 sm:p-2.5 lg:p-3 bg-slate-100 dark:bg-slate-950 overflow-y-auto lg:overflow-hidden ${
              isFullScreen ? 'rounded-none' : 'rounded-none sm:rounded-[1.2rem]'
            }`}
          >
            {/* MESIN KASIR DIGITAL DISPLAY SCREEN */}
            <div className="shrink-0 bg-pos-screen border-b sm:border-3 border-slate-200 dark:border-slate-900 rounded-none sm:rounded-xl p-2 sm:p-3 shadow-none sm:shadow-xl relative overflow-hidden space-y-2">
              {/* Top Integrated Bar: Target SA + Tier Badges + Quick Actions */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 sm:gap-2 border-b border-slate-200 dark:border-slate-800/80 pb-2 max-w-full">
                {/* Left: Target SA Box & Tier Reference */}
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap">
                  {/* Target SA Box */}
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                    <Target className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 font-mono">Target:</span>
                    <input
                      type="number"
                      min={1}
                      value={targetSa}
                      onChange={(e) => handleTargetChange(parseInt(e.target.value, 10) || 1)}
                      className="w-9 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 text-amber-600 dark:text-amber-300 font-mono font-black text-xs px-0.5 py-0 text-center rounded-xs"
                    />
                    <span className="text-[10px] sm:text-[11px] font-mono font-black text-slate-600 dark:text-slate-400">
                      SA ({hasCalculatedOnce ? Math.round((calculations.totalClosing / targetSa) * 100) : 0}%)
                    </span>
                  </div>

                  {/* Tier Reference Badges (T1: 3.75Jt, T2: 4.5Jt, T3: 5.5Jt) */}
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 px-1.5 py-0.5 rounded-md shrink-0">
                    <Award className="w-3 h-3 text-orange-500 shrink-0" />
                    <div className="flex items-center gap-1 font-mono text-[9px] font-bold">
                      <span className={`px-1.5 py-0.5 rounded-xs border transition-all ${
                        hasCalculatedOnce && calculations.currentTier.level === 1
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs font-black'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`} title="Tier 1: Rp 3.750.000">
                        Tier 1: {formatRupiah(3750000)}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-xs border transition-all ${
                        hasCalculatedOnce && calculations.currentTier.level === 2
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs font-black'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`} title="Tier 2: Rp 4.500.000">
                        Tier 2: {formatRupiah(4500000)}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-xs border transition-all ${
                        hasCalculatedOnce && calculations.currentTier.level === 3
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-2xs font-black'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`} title="Tier 3: Rp 5.500.000">
                        Tier 3: {formatRupiah(5500000)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Actions (Reset, Import, Excel, Cetak, Home & Theme Toggle) */}
                <div className="flex items-center gap-1 sm:gap-1.5 ml-auto shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleImportExcel}
                    className="hidden"
                  />

                  {(selectedItems.length > 0 || hasCalculatedOnce) && (
                    <button
                      onClick={() => {
                        handleResetAll();
                        showToast('Hitungan & komisi di-reset kembali ke Rp0.', 'success', 3000);
                      }}
                      className="px-2 py-1 bg-rose-500 hover:bg-rose-600 active:scale-95 text-white font-black text-[10px] sm:text-[11px] rounded-md transition-all flex items-center gap-1 cursor-pointer shadow-sm shrink-0"
                      title="Reset Semua Hitungan Ke 0"
                    >
                      <RotateCcw className="w-3 h-3 shrink-0" />
                      <span className="uppercase">Reset</span>
                    </button>
                  )}

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2 py-1 sm:px-2.5 sm:py-1 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-black text-[10px] sm:text-[11px] rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-sm shrink-0"
                    title="Load / Import dari File Hasil Export Excel (.csv / .xlsx)"
                  >
                    <Upload className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="uppercase">Import</span>
                  </button>

                  <button
                    onClick={handleExportExcel}
                    className="px-2 py-1 sm:px-2.5 sm:py-1 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-[10px] sm:text-[11px] rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-sm shrink-0"
                    title="Export Rekapitulasi ke Excel / CSV"
                  >
                    <FileSpreadsheet className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="uppercase">Export</span>
                  </button>

                  <button
                    onClick={handleCetakClick}
                    className="px-2 py-1 sm:px-2.5 sm:py-1 bg-orange-500 hover:bg-orange-400 active:scale-95 text-slate-950 font-black text-[10px] sm:text-[11px] rounded-md transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-sm shrink-0"
                    title="Cetak Struk & Export Hasil"
                  >
                    <Printer className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                    <span className="uppercase">Cetak</span>
                  </button>

                  <button
                    onClick={() => setViewMode('home')}
                    className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0 shadow-xs"
                    title="Kembali ke Beranda"
                  >
                    <Home className="w-4 h-4 shrink-0" />
                    <span>Beranda</span>
                  </button>
                </div>
              </div>

              {/* TOAST NOTIFICATION */}
              {calcNotification && (
                <div
                  className={`text-white font-bold text-xs sm:text-sm px-3.5 py-2 rounded-lg shadow-lg flex items-center justify-between gap-2 border animate-in fade-in slide-in-from-top-2 duration-200 shrink-0 ${
                    calcNotification.type === 'success'
                      ? 'bg-emerald-600 dark:bg-emerald-700 border-emerald-400'
                      : 'bg-rose-500 dark:bg-rose-600 border-rose-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {calcNotification.type === 'success' ? (
                      <Check className="w-4 h-4 text-white shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-white shrink-0 animate-bounce" />
                    )}
                    <span>{calcNotification.message}</span>
                  </div>
                  <button
                    onClick={() => setCalcNotification(null)}
                    className="text-white/80 hover:text-white font-bold text-xs px-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* MAIN DIGITAL LED COMMISSION DISPLAY */}
              <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800/90 rounded-lg p-2 sm:p-2.5 space-y-1.5 relative shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-orange-500 dark:text-orange-400" />
                    ESTIMASI KOMISI SALES
                  </span>
                  <span className="text-[10px] font-black uppercase font-mono px-1.5 py-0.2 bg-slate-100 dark:bg-slate-900 text-orange-600 dark:text-orange-400 border border-slate-300 dark:border-slate-800 rounded-xs">
                    RATE INC1: {hasCalculatedOnce ? `${calculations.inc1Percent}%` : '0%'}
                  </span>
                </div>

                {/* ANIMATED CALCULATION LOADER ON SCREEN */}
                {isCalculating ? (
                  <div className="py-2.5 flex flex-col items-center justify-center space-y-2 text-orange-600 dark:text-orange-400 font-mono animate-in fade-in duration-200">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
                      <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-orange-600 dark:text-orange-300">
                        MENGHITUNG REVENUE & TIER KOMISI... {calcProgress}%
                      </span>
                    </div>
                    <div className="w-full max-w-md bg-slate-100 dark:bg-slate-900/90 rounded-full h-2 overflow-hidden border border-orange-500/40 p-0.5">
                      <div
                        className="bg-orange-500 h-full rounded-full transition-all duration-200 shadow-[0_0_12px_rgba(249,115,22,0.8)]"
                        style={{ width: `${calcProgress}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-orange-600 dark:text-orange-500/80 font-mono font-bold tracking-widest animate-pulse">
                      [ MEMPROSES {selectedItems.length} ITEM PAKET SA ]
                    </div>
                  </div>
                ) : (
                  <>
                    {/* BIG GREEN POS NUMBERS (Shows committed calculation after clicking HITUNG) */}
                    <div className="text-2xl sm:text-4xl font-black font-pos text-pos-green tracking-tight leading-none animate-in zoom-in-95 duration-200">
                      {hasCalculatedOnce ? formatRupiah(calculations.totalKomisi) : 'Rp0'}
                    </div>

                    {/* DYNAMIC RESULT NOTIFICATION BOX (ONLY SHOWN WHEN HITUNG WAS CLICKED AND HAS RESULTS) */}
                    {hasCalculatedOnce && calculations.totalClosing > 0 && (() => {
                      const netRev = calculations.totalMonthlyNetRevenue;
                      const tierTargets = [
                        { level: 1, label: 'Tier 1', shortage: Math.max(0, 3750000 - netRev) },
                        { level: 2, label: 'Tier 2', shortage: Math.max(0, 4500000 - netRev) },
                        { level: 3, label: 'Tier 3', shortage: Math.max(0, 5500000 - netRev) },
                      ].filter((t) => t.shortage > 0);

                      const shortageText = tierTargets
                        .map((t) => `${formatRupiah(t.shortage)} untuk capai ${t.label}`)
                        .join(', ');

                      return calculations.currentTier.level > 0 ? (
                        /* CONGRATULATIONS CARD (TIER 1+) */
                        <div className="px-2.5 py-1 bg-orange-100 dark:bg-orange-950/70 border border-orange-300 dark:border-orange-500/60 rounded-md text-orange-900 dark:text-orange-200 flex items-center gap-2 animate-in fade-in duration-200">
                          <Smile className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                          <div className="text-[11px] font-mono text-orange-800 dark:text-orange-300 leading-snug">
                            <strong>🎉 Selamat!</strong> Anda Kualifikasi {calculations.currentTier.name}!
                            <span className="text-orange-600 dark:text-orange-400 ml-1">
                              (Base: {formatRupiah(calculations.baseKomisi)}
                              {calculations.totalKomisiTahunan > 0 && ` + Bonus Thn: ${formatRupiah(calculations.totalKomisiTahunan)}`})
                            </span>
                            {tierTargets.length > 0 && (
                              <span className="text-orange-700 dark:text-orange-200 font-bold ml-1.5">
                                • Kurang {shortageText}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        /* TIER PROGRESS CARD (TIER 0 STATUS WHEN HAS ITEMS) */
                        <div className="px-2.5 py-1.5 bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/50 rounded-md text-amber-900 dark:text-amber-200 flex items-center gap-2 animate-in fade-in duration-200">
                          <div className="text-[11px] font-mono text-amber-800 dark:text-amber-300 leading-snug">
                            <strong>Terkumpul {formatRupiah(netRev)} Net.</strong>
                            {tierTargets.length > 0 && (
                              <span className="text-amber-900 dark:text-amber-200 font-bold ml-1">
                                (Kurang {shortageText})
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </>
                )}

                {/* METERS BAR */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-800/80">
                  <div className="bg-slate-100/90 dark:bg-slate-900/80 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] sm:text-xs font-black uppercase text-slate-500 dark:text-slate-400 font-mono block mb-1">
                      TOTAL CLOSING
                    </span>
                    <span className="text-base sm:text-xl font-black font-pos text-slate-900 dark:text-slate-100">
                      {hasCalculatedOnce ? `${calculations.totalClosing} SA` : '0 SA'}
                    </span>
                  </div>

                  <div className="bg-slate-100/90 dark:bg-slate-900/80 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] sm:text-xs font-black uppercase text-slate-500 dark:text-slate-400 font-mono block mb-1">
                      NET REVENUE/BLN
                    </span>
                    <span className="text-base sm:text-xl font-black font-pos text-orange-600 dark:text-orange-400">
                      {hasCalculatedOnce ? formatRupiah(calculations.totalMonthlyNetRevenue) : 'Rp0'}
                    </span>
                  </div>

                  <div className="bg-slate-100/90 dark:bg-slate-900/80 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] sm:text-xs font-black uppercase text-slate-500 dark:text-slate-400 font-mono block mb-1">
                      GROSS KONTRAK
                    </span>
                    <span className="text-base sm:text-xl font-black font-pos text-slate-900 dark:text-slate-100">
                      {hasCalculatedOnce ? formatRupiah(calculations.totalGrossContract) : 'Rp0'}
                    </span>
                  </div>

                  <div className="bg-slate-100/90 dark:bg-slate-900/80 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800">
                    <span className="text-[11px] sm:text-xs font-black uppercase text-slate-500 dark:text-slate-400 font-mono block mb-1">
                      BONUS TAHUNAN
                    </span>
                    <span className="text-base sm:text-xl font-black font-pos text-amber-600 dark:text-amber-400">
                      {hasCalculatedOnce ? formatRupiah(calculations.totalKomisiTahunan) : 'Rp0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* LOWER CALCULATOR SPLIT VIEW */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch overflow-visible lg:overflow-hidden">
              {/* LEFT: PAKET PENJUALAN GRID (LG:COL-SPAN-7) */}
              <div className="lg:col-span-7 bg-white dark:bg-[#0f172a] rounded-none sm:rounded-xl p-2 sm:p-2.5 border-y sm:border border-slate-200 dark:border-slate-800 shadow-none sm:shadow-xs flex flex-col h-[540px] sm:h-[580px] lg:h-full overflow-hidden space-y-1.5 shrink-0 lg:shrink">
                <div className="shrink-0 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                  <div className="flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-blue-600" />
                    <h2 className="font-black text-xs uppercase tracking-wide text-slate-900 dark:text-white">
                      PILIH PAKET PENJUALAN
                    </h2>
                  </div>

                  <button
                    onClick={() => setShowCustomForm(!showCustomForm)}
                    className="text-[11px] font-black text-blue-600 dark:text-blue-400 hover:underline uppercase cursor-pointer"
                  >
                    + Custom
                  </button>
                </div>

                {/* Custom Form Toggle */}
                {showCustomForm && (
                  <div className="shrink-0 p-2 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg space-y-1.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      <div>
                        <label className="block text-[9px] font-black text-slate-500 uppercase">Nama</label>
                        <input
                          type="text"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                          className="w-full px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-black text-slate-500 uppercase">Harga (Rp)</label>
                        <input
                          type="number"
                          value={customPrice}
                          onChange={(e) => setCustomPrice(Number(e.target.value))}
                          className="w-full px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-black text-slate-500 uppercase">Periode</label>
                        <select
                          value={customPeriod}
                          onChange={(e) => setCustomPeriod(e.target.value as BillingPeriod)}
                          className="w-full px-1 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] font-bold"
                        >
                          {PERIOD_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9px] font-black text-slate-500 uppercase">SA</label>
                        <input
                          type="number"
                          min={1}
                          value={customQty}
                          onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value)))}
                          className="w-full px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-[11px] font-mono font-bold"
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleAddCustom}
                      className="w-full py-0.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-[10px] uppercase rounded-md cursor-pointer"
                    >
                      Tambahkan Ke Struk
                    </button>
                  </div>
                )}


                {/* Search & Category Pills */}
                <div className="shrink-0 space-y-1">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Cari kecepatan/nama..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-7 pr-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden"
                    />
                  </div>

                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-2 py-0.5 rounded-md font-black text-[10px] uppercase transition-all cursor-pointer whitespace-nowrap ${
                          categoryFilter === cat
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SCROLLABLE INNER PACKAGE BUTTONS GRID WITH 4 BILLING PERIOD BUTTONS (+ BULANAN, + 3 BULAN, + 6 BULAN, + TAHUNAN) */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2 align-content-start">
                  {filteredCatalog.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="p-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-lg transition-all shadow-2xs flex flex-col justify-between gap-1.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                            {pkg.name}
                          </span>
                          <span className="text-[9px] font-black uppercase px-1 py-0.1 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-xs shrink-0">
                            {pkg.speed}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono font-black text-blue-600 dark:text-blue-400 mt-0.5">
                          {formatRupiah(pkg.price)}{' '}
                          <span className="text-[9px] font-sans text-slate-400 font-bold">/bln</span>
                        </div>
                      </div>

                      {/* Calculator Buttons for Billing Options */}
                      {['Oxylite Nov', 'Promo 11.11', 'Promo Desember'].includes(pkg.category) ? (
                        <div className="pt-1 border-t border-slate-200 dark:border-slate-800">
                          <button
                            onClick={() => handleAddFromCatalog(pkg, 'Bulanan')}
                            className="w-full py-1 bg-blue-600 hover:bg-blue-700 text-white font-black text-[9px] uppercase rounded-md transition-transform active:scale-95 cursor-pointer text-center truncate"
                            title="Tambah 1 Bulan"
                          >
                            + Bln
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-200 dark:border-slate-800">
                          <button
                            onClick={() => handleAddFromCatalog(pkg, 'Bulanan')}
                            className="py-1 bg-blue-600 hover:bg-blue-700 text-white font-black text-[9px] uppercase rounded-md transition-transform active:scale-95 cursor-pointer text-center truncate"
                            title="Tambah 1 Bulan"
                          >
                            + Bln
                          </button>
                          <button
                            onClick={() => handleAddFromCatalog(pkg, '3 Bulan')}
                            className="py-1 bg-pink-600 hover:bg-pink-700 text-white font-black text-[9px] uppercase rounded-md transition-transform active:scale-95 cursor-pointer text-center truncate"
                            title="Tambah 3 Bulan"
                          >
                            + 3Bln
                          </button>
                          <button
                            onClick={() => handleAddFromCatalog(pkg, '6 Bulan')}
                            className="py-1 bg-purple-600 hover:bg-purple-700 text-white font-black text-[9px] uppercase rounded-md transition-transform active:scale-95 cursor-pointer text-center truncate"
                            title="Tambah 6 Bulan (Semesterly)"
                          >
                            + 6Bln
                          </button>
                          <button
                            onClick={() => handleAddFromCatalog(pkg, 'Tahunan')}
                            className="py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[9px] uppercase rounded-md transition-transform active:scale-95 cursor-pointer text-center truncate"
                            title="Tambah 1 Tahun"
                          >
                            + Thn
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* RIGHT: STRUK PENJUALAN / RECEIPT LIST (LG:COL-SPAN-5) */}
              <div className="lg:col-span-5 bg-white dark:bg-[#0f172a] rounded-none sm:rounded-xl p-2 sm:p-2.5 border-y sm:border border-slate-200 dark:border-slate-800 shadow-none sm:shadow-xs flex flex-col h-[320px] sm:h-[360px] lg:h-full overflow-hidden space-y-1.5 shrink-0 lg:shrink">
                <div className="shrink-0 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                  <div className="flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-orange-600" />
                    <h2 className="font-black text-xs uppercase tracking-wide text-slate-900 dark:text-white">
                      {selectedItems.length > 0 ? `${selectedItems.length} ITEM` : ''}
                    </h2>
                  </div>

                  {selectedItems.length > 0 && (
                    <button
                      onClick={handleResetAll}
                      className="text-[10px] font-black text-rose-600 dark:text-rose-400 hover:underline uppercase cursor-pointer"
                    >
                      Bersihkan
                    </button>
                  )}
                </div>

                {/* SCROLLABLE RECEIPT ITEMS LIST */}
                {selectedItems.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2.5 py-6 text-center bg-slate-50 dark:bg-slate-900/50 rounded-lg border-2 border-dashed border-slate-200 dark:border-slate-800">
                    <ShoppingCart className="w-6 h-6 text-slate-400 opacity-40" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-lg text-[11px] font-black uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Load dari Excel / CSV</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5">
                    {selectedItems.map((item, idx) => {
                      const rev = calculateRevenue(item.price, item.period);
                      const subTotalNet = rev.monthlyNetRevenue * item.qty;

                      return (
                        <div
                          key={item.id}
                          className="p-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg flex items-center justify-between gap-1.5"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-4 h-4 bg-blue-600 text-white text-[9px] font-black rounded-xs flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="font-black text-xs text-slate-900 dark:text-white truncate">
                                {item.name}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                                Net/bln: <strong className="text-blue-600 dark:text-blue-400 font-mono">{formatRupiah(rev.monthlyNetRevenue)}</strong> &bull; Sub: <strong className="text-orange-600 font-mono">{formatRupiah(subTotalNet)}</strong>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {/* Period */}
                            {['Oxylite Nov', 'Promo 11.11', 'Promo Desember'].includes(item.category) ? (
                              <span className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[10px] font-bold">
                                Bulanan
                              </span>
                            ) : (
                              <select
                                value={item.period}
                                onChange={(e) => handleUpdatePeriod(item.id, e.target.value as BillingPeriod)}
                                className="px-1 py-0.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-[10px] font-bold"
                              >
                                {PERIOD_OPTIONS.map((p) => (
                                  <option key={p} value={p}>
                                    {p}
                                  </option>
                                ))}
                              </select>
                            )}

                            {/* Stepper */}
                            <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800">
                              <button
                                onClick={() => handleUpdateQty(item.id, -1)}
                                className="px-1.5 py-0.2 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                -
                              </button>
                              <span className="px-1.5 py-0.2 text-[11px] font-mono font-black text-slate-900 dark:text-white">
                                {item.qty}
                              </span>
                              <button
                                onClick={() => handleUpdateQty(item.id, 1)}
                                className="px-1.5 py-0.2 text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            {/* Delete */}
                            <button
                              onClick={() => handleRemoveItem(item.id)}
                              className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ACTION SECTION: PROMINENT "HITUNG" BUTTON */}
                <div className="shrink-0 pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  {hasPendingChanges && selectedItems.length > 0 && !isCalculating && (
                    <div className="px-2 py-1 bg-amber-500/15 border border-amber-500/40 rounded-md text-amber-600 dark:text-amber-300 text-[10px] font-bold flex items-center justify-center gap-1.5 animate-pulse">
                      <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>Ada perubahan paket! Tekan "HITUNG" untuk memproses hasil di layar.</span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleHitung}
                      disabled={selectedItems.length === 0 || isCalculating}
                      className={`flex-1 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md ${
                        selectedItems.length === 0 || isCalculating
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          : 'bg-orange-500 hover:bg-orange-400 active:scale-98 text-slate-950 cursor-pointer ring-2 ring-orange-400/50'
                      }`}
                    >
                      {isCalculating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                          <span>MEMPROSES HASIL...</span>
                        </>
                      ) : (
                        <>
                          <Calculator className="w-4 h-4" />
                          <span>HITUNG HASIL DI LAYAR</span>
                        </>
                      )}
                    </button>

                    {(selectedItems.length > 0 || hasCalculatedOnce) && (
                      <button
                        onClick={() => {
                          handleResetAll();
                          showToast('Hitungan & komisi berhasil di-reset ke Rp0.', 'success', 3000);
                        }}
                        disabled={isCalculating}
                        className="py-2.5 px-3 bg-rose-500/15 hover:bg-rose-500/25 dark:bg-rose-950/60 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-800/80 font-black text-xs uppercase rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
                        title="Reset semua item dan hitung ulang dari 0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">RESET</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MOBILE SETTINGS BOTTOM SHEET (Theme switcher inside Settings) */}
        {showMobileSettings && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pengaturan"
            onClick={() => setShowMobileSettings(false)}
            className="sm:hidden absolute inset-0 z-40 bg-slate-950/55 backdrop-blur-xs flex flex-col justify-end"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-5 pt-2.5 pb-[calc(4.5rem+env(safe-area-inset-bottom))] shadow-2xl text-slate-900 dark:text-white animate-in slide-in-from-bottom duration-200"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-3.5" aria-hidden="true" />

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <h2 className="text-sm font-bold tracking-tight">Settings</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileSettings(false)}
                  className="min-w-[36px] min-h-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                  aria-label="Tutup Settings"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tema Tampilan
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (darkMode) onToggleDarkMode();
                    }}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      !darkMode
                        ? 'bg-amber-50 border-amber-400 text-amber-800 shadow-xs'
                        : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Sun className={`w-4 h-4 ${!darkMode ? 'text-amber-500' : 'text-amber-300'}`} />
                    <span>Terang</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!darkMode) onToggleDarkMode();
                    }}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      darkMode
                        ? 'bg-sky-500/15 border-sky-400/70 text-sky-200 shadow-xs'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    <Moon className={`w-4 h-4 ${darkMode ? 'text-sky-300' : 'text-sky-600'}`} />
                    <span>Gelap</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-slate-200/80 dark:border-slate-800/80">
                <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Akses Admin
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileSettings(false);
                    setShowAdminModal(true);
                  }}
                  className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.98] cursor-pointer ${
                    isAdmin
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 text-emerald-800 dark:text-emerald-200'
                      : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isAdmin
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {isAdmin ? (
                        <UserCheck className="w-4 h-4" strokeWidth={2.2} />
                      ) : (
                        <User className="w-4 h-4" strokeWidth={2} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">
                        {isAdmin ? 'Admin Aktif' : 'Login Admin'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 truncate">
                        {isAdmin
                          ? 'Kelola sesi atau keluar dari mode admin'
                          : 'Masuk untuk upload & kelola media'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold shrink-0 px-2.5 py-1 rounded-lg ${
                      isAdmin
                        ? 'bg-emerald-600 text-white'
                        : 'bg-orange-500 text-slate-950'
                    }`}
                  >
                    {isAdmin ? 'Kelola' : 'Masuk'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PERSISTENT MOBILE BOTTOM NAVBAR */}
        <nav
          aria-label="Navigasi Utama Mobile"
          className={`sm:hidden relative z-50 shrink-0 w-full border-t backdrop-blur-2xl px-1 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] transition-colors ${
            viewMode === 'home'
              ? 'border-white/15 bg-slate-950/85 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 text-slate-700 dark:text-white'
          }`}
        >
          <div className={`grid items-center max-w-md mx-auto gap-0.5 ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setShowMobileSettings(false);
                  setViewMode('cockpit');
                }}
                aria-current={viewMode === 'cockpit' ? 'page' : undefined}
                className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 ${
                  viewMode === 'cockpit'
                    ? 'bg-orange-500/15 text-[#F36B21] dark:text-orange-300'
                    : viewMode === 'home'
                      ? 'text-white/90 hover:text-white active:bg-white/10'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
                }`}
                aria-label="Buka Dashboard E-Registration"
              >
                <LayoutDashboard
                  className="w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] text-[#F36B21]"
                  strokeWidth={viewMode === 'cockpit' ? 2.2 : 2}
                />
                <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  Dashboard
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowMobileSettings(false);
                setViewMode('calculator');
              }}
              aria-current={viewMode === 'calculator' ? 'page' : undefined}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                viewMode === 'calculator'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : viewMode === 'home'
                    ? 'text-white/90 hover:text-white active:bg-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Buka Kalkulator"
            >
              <Calculator
                className={`w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] ${
                  viewMode === 'calculator'
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : viewMode === 'home'
                      ? 'text-emerald-300'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
                strokeWidth={viewMode === 'calculator' ? 2.2 : 1.9}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                Kalkulator
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileSettings(false);
                setViewMode('media');
              }}
              aria-current={viewMode === 'media' ? 'page' : undefined}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/70 ${
                viewMode === 'media'
                  ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300'
                  : viewMode === 'home'
                    ? 'text-white/90 hover:text-white active:bg-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Buka Media"
            >
              <Images
                className={`w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] ${
                  viewMode === 'media'
                    ? 'text-orange-600 dark:text-orange-300'
                    : viewMode === 'home'
                      ? 'text-orange-300'
                      : 'text-orange-500 dark:text-orange-400'
                }`}
                strokeWidth={viewMode === 'media' ? 2.2 : 1.9}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                Media
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileSettings(false);
                setViewMode('fat');
              }}
              aria-current={viewMode === 'fat' ? 'page' : undefined}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
                viewMode === 'fat'
                  ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                  : viewMode === 'home'
                    ? 'text-white/90 hover:text-white active:bg-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Buka FAT Oxylite"
            >
              <Radio
                className={`w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] ${
                  viewMode === 'fat'
                    ? 'text-cyan-600 dark:text-cyan-300'
                    : viewMode === 'home'
                      ? 'text-cyan-300'
                      : 'text-cyan-600 dark:text-cyan-400'
                }`}
                strokeWidth={viewMode === 'fat' ? 2.2 : 1.9}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                FAT
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowMobileSettings((prev) => !prev)}
              aria-expanded={showMobileSettings}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                showMobileSettings
                  ? viewMode === 'home'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : viewMode === 'home'
                    ? 'text-white/90 hover:text-white active:bg-white/10'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Buka Settings"
            >
              <Settings
                className={`w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] ${
                  showMobileSettings
                    ? viewMode === 'home'
                      ? 'text-sky-300'
                      : 'text-sky-600 dark:text-sky-300'
                    : viewMode === 'home'
                      ? 'text-sky-300'
                      : 'text-slate-500 dark:text-slate-300'
                }`}
                strokeWidth={showMobileSettings ? 2.2 : 1.9}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                Settings
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMobileSettings(false);
                setViewMode('home');
              }}
              aria-current={viewMode === 'home' ? 'page' : undefined}
              className={`min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl px-0.5 py-1 active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70 ${
                viewMode === 'home'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:bg-slate-100 dark:active:bg-white/10'
              }`}
              aria-label="Ke Beranda"
            >
              <Home
                className={`w-[18px] h-[18px] min-[375px]:w-[20px] min-[375px]:h-[20px] ${
                  viewMode === 'home'
                    ? 'text-white'
                    : 'text-slate-500 dark:text-slate-300'
                }`}
                strokeWidth={viewMode === 'home' ? 2.2 : 1.9}
              />
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                Home
              </span>
            </button>
          </div>
        </nav>
      </main>
      </div>

      {/* PRINT & EXPORT MODAL */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 max-w-lg w-full space-y-3 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="font-black text-sm uppercase text-slate-900 dark:text-white flex items-center gap-2">
                <Printer className="w-4 h-4 text-orange-500" />
                Cetak & Export Struk Revenue
              </h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-base cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Sales Executive Name Config for Share */}
            <div className="space-y-1">
              <label className="block text-[10px] font-black uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <User className="w-3 h-3 text-orange-500" />
                Nama Sales:
              </label>
              <input
                type="text"
                value={salesName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="Contoh: Sales Executive"
                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden"
              />
            </div>

            <textarea
              readOnly
              rows={9}
              value={shareText}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden"
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="px-3 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs uppercase rounded-lg transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-950" />
                <span>Cetak Revenue</span>
              </button>

              <button
                onClick={handleCopyShareText}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-black text-xs uppercase rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSuccess ? <Check className="w-3.5 h-3.5 text-orange-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSuccess ? 'Tersalin!' : 'Salin Teks'}</span>
              </button>

              <button
                onClick={handleWhatsAppShare}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase rounded-lg transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Kirim WA</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
