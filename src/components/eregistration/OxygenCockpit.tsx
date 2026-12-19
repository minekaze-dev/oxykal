import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AlertCircle,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Home,
  Info,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  LogOut,
  Maximize2,
  Menu,
  MessageCircle,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Tablet,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { OxygenLogo } from '../OxygenLogo';
import { RegistrationDetailModal } from './RegistrationDetailModal';
import {
  CockpitSession,
  CoverageConfig,
  OxyliteRegion,
  PackageCategory,
  PackageRegion,
  RegistrationDocumentMeta,
  RegistrationLink,
  RegistrationPackage,
  RegistrationRecord,
  RegistrationStatus,
  RegistrationStatusHistory,
} from '../../types/eregistration';
import {
  authenticateAdminCockpit,
  buildWhatsappRegistrationMessage,
  createRegistrationLink,
  deleteRegistrationLink,
  fetchDocumentsMeta,
  fetchLinks,
  fetchPackages,
  fetchRegistrations,
  fetchStatusHistory,
  filterEligiblePackages,
  formatIdr,
  formatPhoneToWa,
  getCockpitSession,
  getStatusBadgeStyle,
  saveCockpitSession,
  savePackageToDb,
  togglePackageActiveInDb,
  updateRegistrationStatus,
} from '../../helpers/eregistrationService';

type CockpitTab =
  | 'overview'
  | 'registrations'
  | 'create-link'
  | 'packages'
  | 'settings';

const NAV_ITEMS: { id: CockpitTab; path: string; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', path: '/cockpit', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'registrations', path: '/cockpit/registrations', label: 'Customer Terdaftar', icon: <Users className="w-4 h-4" /> },
  { id: 'create-link', path: '/cockpit/create-link', label: 'Buat Link Registrasi', icon: <Link2 className="w-4 h-4" /> },
  { id: 'packages', path: '/cockpit/packages', label: 'Data Paket', icon: <Package className="w-4 h-4" /> },
  { id: 'settings', path: '/cockpit/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

const ALL_STATUSES: RegistrationStatus[] = [
  'Link Created',
  'Link Opened',
  'Form Submitted',
  'Under Verification',
  'Approved',
  'Rejected',
  'Installation Scheduled',
  'Installed / Activated',
  'Cancelled',
];

interface OxygenCockpitProps {
  isTabletAdmin: boolean;
  tabletAdminUser: string | null;
  onReturnToTablet: () => void;
  embeddedInTablet?: boolean;
  isFullScreen?: boolean;
  onGoHome?: () => void;
  onOpenFullscreen?: (path: string) => void;
}

export const OxygenCockpit: React.FC<OxygenCockpitProps> = ({
  isTabletAdmin,
  tabletAdminUser,
  onReturnToTablet,
  embeddedInTablet = false,
  isFullScreen = false,
  onGoHome,
  onOpenFullscreen,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [embeddedTab, setEmbeddedTab] = useState<CockpitTab>('overview');

  const [session, setSession] = useState<CockpitSession | null>(() => {
    if (isTabletAdmin) {
      return {
        userId: 'usr-admin-01',
        name: tabletAdminUser || 'Admin Oxygen',
        username: 'admin',
        role: 'admin',
      };
    }
    const stored = getCockpitSession();
    return stored?.role === 'admin' ? stored : null;
  });

  // Auto-sync when opened from Tablet Admin mode
  useEffect(() => {
    if (isTabletAdmin) {
      const adminSession: CockpitSession = {
        userId: 'usr-admin-01',
        name: tabletAdminUser || 'Admin Oxygen',
        username: 'admin',
        role: 'admin',
      };
      setSession(adminSession);
      saveCockpitSession(adminSession);
    }
  }, [isTabletAdmin, tabletAdminUser]);

  // Live Supabase data state (no dummy data)
  const [packages, setPackages] = useState<RegistrationPackage[]>([]);
  const [allLinks, setAllLinks] = useState<RegistrationLink[]>([]);
  const [allRegistrations, setAllRegistrations] = useState<RegistrationRecord[]>([]);
  const [allDocuments, setAllDocuments] = useState<RegistrationDocumentMeta[]>([]);
  const [allHistory, setAllHistory] = useState<RegistrationStatusHistory[]>([]);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [dbError, setDbError] = useState<string>('');

  const loadCockpitData = async (): Promise<RegistrationRecord[]> => {
    setIsLoadingData(true);
    const [pkgRes, lnkRes, regRes, docRes, histRes] = await Promise.all([
      fetchPackages(),
      fetchLinks(),
      fetchRegistrations(),
      fetchDocumentsMeta(),
      fetchStatusHistory(),
    ]);

    setPackages(pkgRes.packages);
    setAllLinks(lnkRes.links);
    setAllRegistrations(regRes.registrations);
    setAllDocuments(docRes.documents);
    setAllHistory(histRes.history);

    const firstError =
      regRes.error || lnkRes.error || pkgRes.error || docRes.error || histRes.error || '';
    setDbError(firstError);
    setIsLoadingData(false);
    return regRes.registrations;
  };

  useEffect(() => {
    if (session) {
      loadCockpitData();
    }
  }, [session]);

  // Admin-only view: sees all submitted customer registrations and generated links
  const visibleLinks = allLinks;
  const visibleRegistrations = allRegistrations;

  // Active tab resolved from local state (when embedded in tablet) or URL path (when fullscreen)
  const activeTab: CockpitTab = useMemo(() => {
    if (embeddedInTablet) return embeddedTab;
    const p = location.pathname.toLowerCase();
    if (p.startsWith('/cockpit/registrations')) return 'registrations';
    if (p.startsWith('/cockpit/create-link')) return 'create-link';
    if (p.startsWith('/cockpit/packages')) return 'packages';
    if (p.startsWith('/cockpit/settings')) return 'settings';
    return 'overview';
  }, [embeddedInTablet, embeddedTab, location.pathname]);

  const currentTabPath = useMemo(() => {
    return NAV_ITEMS.find((n) => n.id === activeTab)?.path || '/cockpit';
  }, [activeTab]);

  const navigateTab = (tab: CockpitTab) => {
    if (embeddedInTablet) {
      setEmbeddedTab(tab);
    } else {
      const targetPath = NAV_ITEMS.find((n) => n.id === tab)?.path || '/cockpit';
      navigate(targetPath);
    }
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Login gate state
  const [loginUsername, setLoginUsername] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Simplified overview stats (Admin-only)
  const overviewStats = useMemo(() => {
    const totalRegistered = visibleRegistrations.length;
    const linksPending = visibleLinks.filter(
      (l) => l.status === 'Created' || l.status === 'Opened'
    ).length;
    const needVerification = visibleRegistrations.filter(
      (r) =>
        r.approvalStatus === 'Form Submitted' ||
        r.approvalStatus === 'Under Verification'
    ).length;
    const approvedOrActive = visibleRegistrations.filter((r) =>
      ['Approved', 'Installation Scheduled', 'Installed / Activated'].includes(
        r.approvalStatus
      )
    ).length;

    return {
      totalRegistered,
      linksPending,
      needVerification,
      approvedOrActive,
    };
  }, [visibleLinks, visibleRegistrations]);

  // Daily registration chart filter & chronological aggregation
  const [chartDateFrom, setChartDateFrom] = useState<string>('');
  const [chartDateTo, setChartDateTo] = useState<string>('');

  const dailyChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of visibleRegistrations) {
      const isoDate = r.submittedAt.slice(0, 10);
      if (chartDateFrom && isoDate < chartDateFrom) continue;
      if (chartDateTo && isoDate > chartDateTo) continue;
      map.set(isoDate, (map.get(isoDate) || 0) + 1);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([isoDate, count]) => {
        const d = new Date(`${isoDate}T00:00:00`);
        return {
          isoDate,
          label: d.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
          }),
          fullDate: d.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
          count,
        };
      });
  }, [visibleRegistrations, chartDateFrom, chartDateTo]);

  const dailyChartTotal = useMemo(
    () => dailyChartData.reduce((sum, item) => sum + item.count, 0),
    [dailyChartData]
  );

  // Customer Terdaftar table state
  const [regSearch, setRegSearch] = useState<string>('');
  const [regStatusFilter, setRegStatusFilter] = useState<string>('ALL');
  const [regCategoryFilter, setRegCategoryFilter] = useState<string>('ALL');
  const [regDateFilter, setRegDateFilter] = useState<string>('');
  const [regSortDesc, setRegSortDesc] = useState<boolean>(true);
  const [regPage, setRegPage] = useState<number>(1);
  const PAGE_SIZE = 8;
  const [selectedDetailReg, setSelectedDetailReg] = useState<RegistrationRecord | null>(null);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    const list = visibleRegistrations.filter((r) => {
      if (q) {
        const matches =
          r.customerName.toLowerCase().includes(q) ||
          r.phone1.toLowerCase().includes(q) ||
          r.phone2.toLowerCase().includes(q) ||
          r.registrationNumber.toLowerCase().includes(q);
        if (!matches) return false;
      }
      if (regStatusFilter !== 'ALL' && r.approvalStatus !== regStatusFilter) return false;
      if (regCategoryFilter !== 'ALL' && r.packageCategory !== regCategoryFilter) return false;
      if (regDateFilter && !r.submittedAt.startsWith(regDateFilter)) return false;
      return true;
    });

    return list.sort((a, b) => {
      const diff = new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      return regSortDesc ? diff : -diff;
    });
  }, [
    visibleRegistrations,
    regSearch,
    regStatusFilter,
    regCategoryFilter,
    regDateFilter,
    regSortDesc,
  ]);

  const totalRegPages = Math.max(1, Math.ceil(filteredRegistrations.length / PAGE_SIZE));
  const paginatedRegistrations = useMemo(() => {
    const safePage = Math.min(regPage, totalRegPages);
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRegistrations.slice(start, start + PAGE_SIZE);
  }, [filteredRegistrations, regPage, totalRegPages]);

  useEffect(() => {
    setRegPage(1);
  }, [regSearch, regStatusFilter, regCategoryFilter, regDateFilter]);

  const handleExportRegistrationsExcel = () => {
    const rows = filteredRegistrations.map((r) => ({
      'No Registrasi': r.registrationNumber,
      'Tanggal Pengajuan': new Date(r.submittedAt).toLocaleString('id-ID'),
      'Nama Customer': r.customerName,
      'No HP 1': r.phone1,
      'No WhatsApp': r.phone2,
      'Kategori Paket': r.packageCategory,
      'Kecepatan (Mbps)': r.packageSpeed,
      'Wilayah': r.packageRegion,
      'Metode Pembayaran': r.paymentMethod,
      'Harga': r.priceSnapshot,
      'Masa Layanan (Bulan)': r.serviceDuration,
      'Promo': r.promoName || '-',
      'Status': r.approvalStatus,
      'Alamat': `${r.address}, RT ${r.rt}/RW ${r.rw}, ${r.kelurahan}, ${r.kecamatan}, ${r.city}, ${r.province} ${r.postalCode}`,
      'Google Maps': r.mapsUrl,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Customer Terdaftar');
    XLSX.writeFile(wb, `Oxygen_Customer_Terdaftar_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Create Link state
  const [linkCustomerName, setLinkCustomerName] = useState<string>('');
  const [linkCustomerPhone, setLinkCustomerPhone] = useState<string>('');
  const [linkCategoryConfig, setLinkCategoryConfig] =
    useState<CoverageConfig>('OXYLITE_STREAM');
  const [linkRegion, setLinkRegion] = useState<OxyliteRegion>('Jawa');
  const [linkError, setLinkError] = useState<string>('');
  const [isCreatingLink, setIsCreatingLink] = useState<boolean>(false);
  const [generatedLink, setGeneratedLink] = useState<RegistrationLink | null>(null);
  const [copiedLinkToken, setCopiedLinkToken] = useState<string | null>(null);
  const [confirmDeleteLinkId, setConfirmDeleteLinkId] = useState<string | null>(null);
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null);
  const [linkTableError, setLinkTableError] = useState<string>('');

  const linkPreviewPackages = useMemo(() => {
    return filterEligiblePackages(packages, {
      categoryConfig: linkCategoryConfig,
      region: linkCategoryConfig === 'STREAM_ONLY' ? null : linkRegion,
    });
  }, [linkCategoryConfig, linkRegion, packages]);

  const handleGenerateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingLink) return;
    setLinkError('');
    setIsCreatingLink(true);
    const adminPicName = session?.name || 'Admin Oxygen';

    const res = await createRegistrationLink({
      customerName: linkCustomerName,
      customerPhone: linkCustomerPhone,
      salesName: adminPicName,
      categoryConfig: linkCategoryConfig,
      region: linkCategoryConfig === 'STREAM_ONLY' ? null : linkRegion,
    });

    setIsCreatingLink(false);

    if (res.error || !res.link) {
      setLinkError(res.error || 'Gagal membuat link registrasi.');
      return;
    }

    setGeneratedLink(res.link);
    setLinkCustomerName('');
    setLinkCustomerPhone('');
    await loadCockpitData();
  };

  const handleDeleteLink = async (linkId: string) => {
    if (deletingLinkId) return;
    setDeletingLinkId(linkId);
    setLinkTableError('');

    const res = await deleteRegistrationLink(linkId);
    setDeletingLinkId(null);

    if (!res.success) {
      setLinkTableError(res.error || 'Gagal menghapus link registrasi.');
      setConfirmDeleteLinkId(null);
      return;
    }

    if (generatedLink?.id === linkId) {
      setGeneratedLink(null);
    }
    setConfirmDeleteLinkId(null);
    await loadCockpitData();
  };

  const getAbsoluteRegisterUrl = (token: string) =>
    `${window.location.origin}/register/${token}`;

  const handleCopyRegistrationUrl = (token: string) => {
    navigator.clipboard.writeText(getAbsoluteRegisterUrl(token));
    setCopiedLinkToken(token);
    window.setTimeout(() => setCopiedLinkToken(null), 1800);
  };

  const handleSendLinkWa = (link: { token: string; customerName: string; customerPhone: string }) => {
    const url = getAbsoluteRegisterUrl(link.token);
    const msg = buildWhatsappRegistrationMessage(url, link.customerName);
    const waPhone = formatPhoneToWa(link.customerPhone);
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  // Package management state (§18)
  const [editingPkg, setEditingPkg] = useState<RegistrationPackage | null>(null);
  const [pkgCategory, setPkgCategory] = useState<PackageCategory>('OxyLite');
  const [pkgSpeed, setPkgSpeed] = useState<string>('100');
  const [pkgRegion, setPkgRegion] = useState<PackageRegion>('Jawa');
  const [pkgMonthly, setPkgMonthly] = useState<string>('150000');
  const [pkgAnnualEnabled, setPkgAnnualEnabled] = useState<boolean>(false);
  const [pkgAnnualPrice, setPkgAnnualPrice] = useState<string>('');
  const [pkgAnnualDuration, setPkgAnnualDuration] = useState<string>('24');
  const [pkgPromoName, setPkgPromoName] = useState<string>('BAYAR 12 BULAN, GET 24 BULAN');
  const [pkgFormOpen, setPkgFormOpen] = useState<boolean>(false);
  const [isSavingPkg, setIsSavingPkg] = useState<boolean>(false);

  const openNewPkgForm = () => {
    setEditingPkg(null);
    setPkgCategory('OxyLite');
    setPkgSpeed('100');
    setPkgRegion('Jawa');
    setPkgMonthly('150000');
    setPkgAnnualEnabled(false);
    setPkgAnnualPrice('');
    setPkgAnnualDuration('24');
    setPkgPromoName('BAYAR 12 BULAN, GET 24 BULAN');
    setPkgFormOpen(true);
  };

  const openEditPkgForm = (pkg: RegistrationPackage) => {
    setEditingPkg(pkg);
    setPkgCategory(pkg.category);
    setPkgSpeed(String(pkg.speedMbps));
    setPkgRegion(pkg.region);
    setPkgMonthly(String(pkg.monthlyPrice));
    setPkgAnnualEnabled(pkg.annualPromoEnabled);
    setPkgAnnualPrice(pkg.annualPrice ? String(pkg.annualPrice) : '');
    setPkgAnnualDuration(pkg.annualDurationMonths ? String(pkg.annualDurationMonths) : '24');
    setPkgPromoName(pkg.promoName || 'BAYAR 12 BULAN, GET 24 BULAN');
    setPkgFormOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPkg) return;
    setIsSavingPkg(true);

    const speedNum = Math.max(1, parseInt(pkgSpeed, 10) || 10);
    const monthlyNum = Math.max(1000, parseInt(pkgMonthly, 10) || 100000);
    const cleanRegion: PackageRegion = pkgCategory === 'Stream' ? 'All' : pkgRegion === 'All' ? 'Jawa' : pkgRegion;
    const allowAnnual = pkgCategory === 'Stream' && pkgAnnualEnabled;
    const annualNum = allowAnnual ? parseInt(pkgAnnualPrice, 10) || null : null;
    const durNum = allowAnnual && annualNum ? parseInt(pkgAnnualDuration, 10) || 24 : null;
    const now = new Date().toISOString();

    const pkgToSave: RegistrationPackage = editingPkg
      ? {
          ...editingPkg,
          category: pkgCategory,
          speedMbps: speedNum,
          region: cleanRegion,
          monthlyPrice: monthlyNum,
          annualPromoEnabled: Boolean(allowAnnual && annualNum),
          annualPrice: annualNum,
          annualDurationMonths: durNum,
          promoName: allowAnnual && annualNum ? pkgPromoName.trim() || 'BAYAR 12 BULAN, GET 24 BULAN' : null,
          updatedAt: now,
        }
      : {
          id: `pkg-${pkgCategory.toLowerCase()}-${Date.now().toString(36)}`,
          category: pkgCategory,
          speedMbps: speedNum,
          region: cleanRegion,
          monthlyPrice: monthlyNum,
          annualPromoEnabled: Boolean(allowAnnual && annualNum),
          annualPrice: annualNum,
          annualDurationMonths: durNum,
          promoName: allowAnnual && annualNum ? pkgPromoName.trim() || 'BAYAR 12 BULAN, GET 24 BULAN' : null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        };

    const res = await savePackageToDb(pkgToSave);
    setIsSavingPkg(false);

    if (res.error) {
      setDbError(res.error);
      return;
    }

    setPkgFormOpen(false);
    await loadCockpitData();
  };

  const handleTogglePkgActive = async (pkg: RegistrationPackage) => {
    const res = await togglePackageActiveInDb(pkg.id, !pkg.isActive);
    if (res.error) {
      setDbError(res.error);
      return;
    }
    await loadCockpitData();
  };

  const handleInlineStatusChange = async (
    registrationId: string,
    newStatus: RegistrationStatus
  ) => {
    if (!session) return;
    const res = await updateRegistrationStatus(registrationId, newStatus, session.name);
    if (res.error) {
      setDbError(res.error);
      return;
    }
    await loadCockpitData();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setLoginError('');
    setIsLoggingIn(true);
    const res = await authenticateAdminCockpit(loginUsername, loginPassword);
    setIsLoggingIn(false);

    if (res.success === false) {
      setLoginError(res.error);
      return;
    }
    setSession(res.session);
  };

  const handleQuickAdminLogin = async () => {
    if (isLoggingIn) return;
    setLoginError('');
    setIsLoggingIn(true);
    const res = await authenticateAdminCockpit('admin', 'admin123');
    setIsLoggingIn(false);
    if (res.success === false) {
      setLoginError(res.error);
      return;
    }
    setSession(res.session);
  };

  const handleLogoutCockpit = () => {
    saveCockpitSession(null);
    setSession(null);
  };

  // ---------- COCKPIT LOGIN SCREEN (ADMIN ONLY) ----------
  if (!session) {
    return (
      <div
        className={
          embeddedInTablet
            ? 'flex-1 min-h-0 overflow-y-auto bg-[#F7F8FA] text-[#202124] font-ereg flex flex-col items-center justify-center p-4'
            : 'min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg flex flex-col items-center justify-center p-4'
        }
      >
        <div className="w-full max-w-md bg-white border border-[#E8E8E8] rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-4">
            <OxygenLogo subtitle="ADMIN DASHBOARD" />
            <button
              type="button"
              onClick={onGoHome || onReturnToTablet}
              className="text-xs font-semibold text-slate-600 hover:text-[#202124] inline-flex items-center gap-1 cursor-pointer"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Kembali ke Tablet</span>
            </button>
          </div>

          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-[#F36B21] shrink-0 mt-0.5" />
            <span>
              <strong>Akses Admin:</strong> Masuk sebagai Admin untuk mengelola link registrasi dan memantau customer terdaftar.
            </span>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Username Admin</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm focus:outline-none focus:border-[#F36B21]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="admin123"
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm focus:outline-none focus:border-[#F36B21]"
                />
              </div>
            </div>

            {loginError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full min-h-[44px] rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {isLoggingIn ? 'Memeriksa...' : 'Masuk Admin Dashboard'}
            </button>
          </form>

          <div className="pt-2 border-t border-[#E8E8E8]">
            <button
              type="button"
              disabled={isLoggingIn}
              onClick={handleQuickAdminLogin}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-[#F36B21]/40 text-xs font-semibold text-[#C84E0E] cursor-pointer"
            >
              Masuk Cepat Admin Oxygen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- MAIN COCKPIT SHELL ----------
  return (
    <div
      className={
        embeddedInTablet
          ? `flex-1 min-h-0 w-full bg-[#F7F8FA] text-[#202124] font-ereg flex flex-col md:flex-row overflow-hidden ${
              isFullScreen ? 'rounded-none' : 'rounded-none sm:rounded-[1.2rem]'
            }`
          : 'min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg flex flex-col lg:flex-row'
      }
    >
      {/* LEFT COMPACT SIDEBAR (Desktop / Tablet) */}
      <aside
        className={`hidden ${
          embeddedInTablet ? 'md:flex w-52' : 'lg:flex w-60'
        } shrink-0 flex-col bg-white border-r border-[#E8E8E8]`}
      >
        <div className="p-3.5 border-b border-[#E8E8E8]">
          <OxygenLogo compact subtitle="REGISTRATION COCKPIT" />
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-orange-50 text-[#F36B21] border border-[#F36B21]/30'
                    : 'text-slate-600 hover:bg-[#F7F8FA] hover:text-[#202124]'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#E8E8E8] space-y-1.5">
          <div className="px-2.5 py-1.5 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8]">
            <div className="text-xs font-bold text-[#202124] truncate">{session.name}</div>
            <div className="text-[11px] text-slate-500">Administrator</div>
          </div>
          {embeddedInTablet ? (
            <>
              <button
                type="button"
                onClick={() => onOpenFullscreen?.(currentTabPath)}
                className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-[#F36B21]/30 text-[#C84E0E] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Layar Penuh</span>
              </button>
              <button
                type="button"
                onClick={onGoHome || onReturnToTablet}
                className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#202124] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onReturnToTablet}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#202124] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Kembali ke Tablet</span>
            </button>
          )}
          {!isTabletAdmin && (
            <button
              type="button"
              onClick={handleLogoutCockpit}
              className="w-full min-h-[36px] px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar Cockpit</span>
            </button>
          )}
        </div>
      </aside>

      {/* MOBILE / COMPACT TOP BAR + DRAWER */}
      <header
        className={`${
          embeddedInTablet ? 'md:hidden' : 'lg:hidden'
        } sticky top-0 z-30 shrink-0 bg-white border-b border-[#E8E8E8] px-3.5 py-2.5 flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] text-[#202124] cursor-pointer shrink-0"
            aria-label="Buka Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <OxygenLogo compact subtitle="COCKPIT" />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {embeddedInTablet ? (
            <>
              <button
                type="button"
                onClick={() => onOpenFullscreen?.(currentTabPath)}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 border border-[#F36B21]/30 text-xs font-semibold text-[#C84E0E] inline-flex items-center gap-1.5 cursor-pointer"
                title="Buka tampilan Fullscreen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fullscreen</span>
              </button>
              <button
                type="button"
                onClick={onGoHome || onReturnToTablet}
                className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onReturnToTablet}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Tablet</span>
            </button>
          )}
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className={`${embeddedInTablet ? 'md:hidden' : 'lg:hidden'} fixed inset-0 z-50 bg-slate-950/50 flex`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-64 max-w-[80vw] h-full bg-white border-r border-[#E8E8E8] p-4 flex flex-col justify-between"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E8E8E8]">
                <OxygenLogo compact subtitle="COCKPIT" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        navigateTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 cursor-pointer ${
                        isActive
                          ? 'bg-orange-50 text-[#F36B21] border border-[#F36B21]/30'
                          : 'text-slate-600 hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 pt-3 border-t border-[#E8E8E8]">
              <div className="text-xs font-semibold text-[#202124]">{session.name}</div>
              {embeddedInTablet ? (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenFullscreen?.(currentTabPath);
                    }}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-orange-50 border border-[#F36B21]/30 text-[#C84E0E] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Buka Fullscreen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      (onGoHome || onReturnToTablet)();
                    }}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Beranda Tablet</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onReturnToTablet}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Kembali ke Tablet
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT VIEWPORT (Max ~1200px) */}
      <main
        className={
          embeddedInTablet
            ? 'flex-1 min-w-0 min-h-0 overflow-y-auto p-3.5 sm:p-5'
            : 'flex-1 min-w-0 p-4 sm:p-6'
        }
      >
        <div className="max-w-[1200px] mx-auto space-y-5">
          {/* Top Breadcrumb + Quick Create Link Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">
                OXYGEN REGISTRATION COCKPIT ·{' '}
                <span className="font-medium text-[#202124]">
                  {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[#202124] mt-0.5">
                {activeTab === 'overview' && 'Ringkasan Dashboard'}
                {activeTab === 'registrations' && 'Customer Terdaftar'}
                {activeTab === 'create-link' && 'Buat Link Registrasi'}
                {activeTab === 'packages' && 'Data Paket & Harga'}
                {activeTab === 'settings' && 'Pengaturan'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isLoadingData}
                onClick={() => loadCockpitData()}
                className="min-h-[38px] px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-[#E8E8E8] text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                title="Muat ulang data dari database"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isLoadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Sync DB</span>
              </button>

              {embeddedInTablet ? (
                <button
                  type="button"
                  onClick={() => onOpenFullscreen?.(currentTabPath)}
                  className="hidden md:inline-flex min-h-[38px] px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-[#E8E8E8] text-xs font-semibold text-[#202124] items-center gap-1.5 cursor-pointer"
                  title="Buka Dashboard versi Layar Penuh"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#F36B21]" />
                  <span>Fullscreen</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onReturnToTablet}
                  className="hidden lg:inline-flex min-h-[38px] px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-[#E8E8E8] text-xs font-semibold text-[#202124] items-center gap-1.5 cursor-pointer"
                  title="Buka Dashboard di dalam Tablet"
                >
                  <Tablet className="w-3.5 h-3.5 text-slate-600" />
                  <span>Mode Tablet</span>
                </button>
              )}

              {activeTab !== 'create-link' && (
                <button
                  type="button"
                  onClick={() => navigateTab('create-link')}
                  className="min-h-[38px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Link Registrasi</span>
                </button>
              )}
            </div>
          </div>

          {dbError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{dbError}</span>
              </div>
              <button
                type="button"
                onClick={() => setDbError('')}
                className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. OVERVIEW TAB (SIMPLE & FOCUSED) */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* 4 Clean KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    label: 'Customer Terdaftar',
                    sub: 'Sudah isi link & kirim',
                    value: overviewStats.totalRegistered,
                    accent: 'text-[#F36B21]',
                  },
                  {
                    label: 'Link Belum Submit',
                    sub: 'Menunggu customer isi',
                    value: overviewStats.linksPending,
                    accent: 'text-[#202124]',
                  },
                  {
                    label: 'Perlu Verifikasi',
                    sub: 'Baru masuk / dicek',
                    value: overviewStats.needVerification,
                    accent: 'text-amber-700',
                  },
                  {
                    label: 'Approved / Aktif',
                    sub: 'Siap pasang / aktif',
                    value: overviewStats.approvedOrActive,
                    accent: 'text-[#269B63]',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white border border-[#E8E8E8] rounded-xl p-4"
                  >
                    <div className="text-xs font-semibold text-[#202124]">{stat.label}</div>
                    <div className={`text-2xl font-bold mt-1 tabular-nums ${stat.accent}`}>
                      {stat.value}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{stat.sub}</div>
                  </div>
                ))}
              </div>

              {/* Grafik Harian Customer Terdaftar */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E8] pb-3.5">
                  <div>
                    <h2 className="text-sm font-bold text-[#202124]">
                      Grafik Harian Customer Terdaftar
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Total {dailyChartTotal} customer · {dailyChartData.length} tanggal tercatat
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="flex items-center gap-1.5 text-slate-600">
                      <span>Dari</span>
                      <input
                        type="date"
                        value={chartDateFrom}
                        onChange={(e) => setChartDateFrom(e.target.value)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs text-[#202124] tabular-nums focus:outline-none focus:border-[#F36B21]"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-600">
                      <span>Sampai</span>
                      <input
                        type="date"
                        value={chartDateTo}
                        onChange={(e) => setChartDateTo(e.target.value)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs text-[#202124] tabular-nums focus:outline-none focus:border-[#F36B21]"
                      />
                    </label>
                    {(chartDateFrom || chartDateTo) && (
                      <button
                        type="button"
                        onClick={() => {
                          setChartDateFrom('');
                          setChartDateTo('');
                        }}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E8E8E8] bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {dailyChartData.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-center text-xs text-slate-500">
                    <p>Belum ada customer terdaftar pada rentang tanggal ini.</p>
                  </div>
                ) : (
                  <div className="h-64 sm:h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={dailyChartData}
                        margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E8" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12, fill: '#475569' }}
                          tickLine={false}
                          axisLine={{ stroke: '#E8E8E8' }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: '#475569' }}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: '#F7F8FA' }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const item = payload[0].payload as {
                              fullDate: string;
                              count: number;
                            };
                            return (
                              <div className="bg-white border border-[#E8E8E8] rounded-lg px-3 py-2 shadow-sm text-xs">
                                <div className="font-semibold text-[#202124]">
                                  {item.fullDate}
                                </div>
                                <div className="text-[#F36B21] font-bold tabular-nums mt-0.5">
                                  {item.count} Customer Terdaftar
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Customer Terdaftar"
                          fill="#F36B21"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={48}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. CUSTOMER TERDAFTAR TAB */}
          {activeTab === 'registrations' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <div className="relative lg:col-span-2">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      placeholder="Cari nama customer / no WA / nomor registrasi..."
                      className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <input
                    type="date"
                    value={regDateFilter}
                    onChange={(e) => setRegDateFilter(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs"
                    title="Filter Tanggal"
                  />

                  <select
                    value={regCategoryFilter}
                    onChange={(e) => setRegCategoryFilter(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs"
                  >
                    <option value="ALL">Semua Kategori</option>
                    <option value="OxyLite">OxyLite</option>
                    <option value="Stream">Stream</option>
                  </select>

                  <select
                    value={regStatusFilter}
                    onChange={(e) => setRegStatusFilter(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-xs"
                  >
                    <option value="ALL">Semua Status</option>
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    Menampilkan {paginatedRegistrations.length} dari {filteredRegistrations.length} registrasi
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRegSortDesc((prev) => !prev)}
                      className="px-3 py-1.5 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] font-medium hover:bg-slate-200/60 cursor-pointer"
                    >
                      Urut Tanggal: {regSortDesc ? 'Terbaru' : 'Terlama'}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportRegistrationsExcel}
                      className="px-3 py-1.5 rounded-lg bg-[#269B63] hover:bg-[#1f8353] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Monitoring Table */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#E8E8E8] text-slate-500 whitespace-nowrap">
                        <th className="py-3 px-3 font-semibold">Nomor Registrasi</th>
                        <th className="py-3 px-3 font-semibold">Tanggal Pengajuan</th>
                        <th className="py-3 px-3 font-semibold">Nama Customer</th>
                        <th className="py-3 px-3 font-semibold">No WhatsApp</th>
                        <th className="py-3 px-3 font-semibold">Kategori</th>
                        <th className="py-3 px-3 font-semibold">Kecepatan</th>
                        <th className="py-3 px-3 font-semibold">Pembayaran</th>
                        <th className="py-3 px-3 font-semibold">Status</th>
                        <th className="py-3 px-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {paginatedRegistrations.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-slate-500">
                            Belum ada customer terdaftar yang cocok dengan filter.
                          </td>
                        </tr>
                      ) : (
                        paginatedRegistrations.map((r) => {
                          const st = getStatusBadgeStyle(r.approvalStatus);
                          return (
                            <tr key={r.id} className="hover:bg-[#F7F8FA]/80">
                              <td className="py-2.5 px-3 font-mono font-semibold tabular-nums whitespace-nowrap">
                                {r.registrationNumber}
                              </td>
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                                {new Date(r.submittedAt).toLocaleDateString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </td>
                              <td className="py-2.5 px-3 font-semibold whitespace-nowrap">{r.customerName}</td>
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">{r.phone2}</td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {r.packageCategory}
                                {r.packageCategory === 'OxyLite' ? ` (${r.packageRegion})` : ''}
                              </td>
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                                {r.packageSpeed} Mbps
                              </td>
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                                {r.paymentMethod} · {formatIdr(r.priceSnapshot)}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <select
                                  value={r.approvalStatus}
                                  onChange={(e) =>
                                    handleInlineStatusChange(
                                      r.id,
                                      e.target.value as RegistrationStatus
                                    )
                                  }
                                  className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${st.bg} ${st.text} ${st.border}`}
                                >
                                  {ALL_STATUSES.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedDetailReg(r)}
                                  className="px-2.5 py-1 rounded bg-[#F7F8FA] hover:bg-slate-200/70 border border-[#E8E8E8] font-semibold cursor-pointer"
                                >
                                  Lihat Detail
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalRegPages > 1 && (
                  <div className="px-4 py-3 border-t border-[#E8E8E8] flex items-center justify-between text-xs">
                    <span className="text-slate-500 tabular-nums">
                      Halaman {regPage} dari {totalRegPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={regPage <= 1}
                        onClick={() => setRegPage((p) => Math.max(1, p - 1))}
                        className="px-3 py-1 rounded border border-[#E8E8E8] disabled:opacity-40 cursor-pointer"
                      >
                        Sebelumnya
                      </button>
                      <button
                        type="button"
                        disabled={regPage >= totalRegPages}
                        onClick={() => setRegPage((p) => Math.min(totalRegPages, p + 1))}
                        className="px-3 py-1 rounded border border-[#E8E8E8] disabled:opacity-40 cursor-pointer"
                      >
                        Berikutnya
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. BUAT LINK REGISTRASI TAB (§14 & §15) */}
          {activeTab === 'create-link' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Form */}
              <div className="lg:col-span-7 bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
                <form onSubmit={handleGenerateLink} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        1. Nama Customer <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={linkCustomerName}
                        onChange={(e) => setLinkCustomerName(e.target.value)}
                        placeholder="Nama calon pelanggan"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        2. Nomor WhatsApp Customer <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={linkCustomerPhone}
                        onChange={(e) => setLinkCustomerPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      3. Pilih Kategori Coverage <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'OXYLITE_STREAM', label: 'OxyLite + Stream' },
                          { id: 'STREAM_ONLY', label: 'Stream Only' },
                          { id: 'OXYLITE_ONLY', label: 'OxyLite Only' },
                        ] as { id: CoverageConfig; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLinkCategoryConfig(opt.id)}
                          className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            linkCategoryConfig === opt.id
                              ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                              : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {linkCategoryConfig !== 'STREAM_ONLY' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-slate-700">
                        4. Pilih Wilayah Harga OxyLite <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(['Jawa', 'Luar Jawa'] as OxyliteRegion[]).map((reg) => (
                          <button
                            key={reg}
                            type="button"
                            onClick={() => setLinkRegion(reg)}
                            className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              linkRegion === reg
                                ? 'bg-emerald-50 border-[#269B63] text-[#196E45]'
                                : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                            }`}
                          >
                            {reg}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {linkError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{linkError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isCreatingLink}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {isCreatingLink ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                    <span>
                      {isCreatingLink
                        ? 'MENYIMPAN LINK KE DATABASE...'
                        : 'GENERATE REGISTRATION LINK'}
                    </span>
                  </button>
                </form>

                {/* Generated Link Result */}
                {generatedLink && (
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#196E45]">
                        Link Registrasi Siap Dikirim ({generatedLink.registrationId})
                      </span>
                      <span className="font-mono text-slate-600">{generatedLink.token}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-[#E8E8E8] font-mono text-xs text-[#202124] break-all">
                      {getAbsoluteRegisterUrl(generatedLink.token)}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyRegistrationUrl(generatedLink.token)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLinkToken === generatedLink.token ? (
                          <Check className="w-3.5 h-3.5 text-[#269B63]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedLinkToken === generatedLink.token ? 'Link Tersalin' : 'Copy Link'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate(`/register/${generatedLink.token}?preview=1`)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendLinkWa(generatedLink)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#269B63] hover:bg-[#1f8353] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Kirim WhatsApp</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Live Customer Package Preview (§8 & §14) */}
              <div className="lg:col-span-5 bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-3">
                <h2 className="text-xs font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                  Preview Paket yang Terlihat oleh Customer
                </h2>
                <div className="p-2.5 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] text-[11px] text-slate-700 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-[#F36B21] shrink-0 mt-0.5" />
                  <span>
                    INFORMASI: Paket dengan STB TV sedang tidak tersedia untuk sementara waktu. Silakan pilih paket internet reguler yang tersedia.
                  </span>
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {linkPreviewPackages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="p-2.5 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#202124]">
                          {pkg.category} {pkg.speedMbps} Mbps
                          {pkg.category === 'OxyLite' ? ` (${pkg.region})` : ''}
                        </div>
                        {pkg.annualPromoEnabled && pkg.annualPrice && (
                          <div className="text-[11px] text-[#269B63] font-medium">
                            Tahunan: {formatIdr(pkg.annualPrice)} ({pkg.promoName})
                          </div>
                        )}
                      </div>
                      <div className="font-bold text-[#F36B21] tabular-nums">
                        {formatIdr(pkg.monthlyPrice)}/bln
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Links List (§15) */}
              <div className="lg:col-span-12 bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E8E8E8] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-[#202124]">
                    Riwayat Link Registrasi ({visibleLinks.length})
                  </h2>
                  {linkTableError && (
                    <span className="text-xs text-rose-600 font-medium">{linkTableError}</span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#E8E8E8] text-slate-500 whitespace-nowrap">
                        <th className="py-2.5 px-3 font-semibold">Token</th>
                        <th className="py-2.5 px-3 font-semibold">Customer</th>
                        <th className="py-2.5 px-3 font-semibold">WhatsApp</th>
                        <th className="py-2.5 px-3 font-semibold">Coverage & Wilayah</th>
                        <th className="py-2.5 px-3 font-semibold">Status Link</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {visibleLinks.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500">
                            Belum ada riwayat link registrasi. Buat link baru melalui formulir di atas.
                          </td>
                        </tr>
                      ) : (
                        visibleLinks.map((lnk) => {
                          const isConfirmingDelete = confirmDeleteLinkId === lnk.id;
                          const isDeletingThis = deletingLinkId === lnk.id;

                          return (
                            <tr key={lnk.id} className="hover:bg-[#F7F8FA]/70">
                              <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                                {lnk.token}
                              </td>
                              <td className="py-2.5 px-3 font-medium whitespace-nowrap">
                                {lnk.customerName}
                              </td>
                              <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                                {lnk.customerPhone}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                {lnk.categoryConfig.replace('_', ' + ')}
                                {lnk.region ? ` (${lnk.region})` : ''}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    lnk.status === 'Submitted'
                                      ? 'bg-emerald-50 text-[#196E45] border-emerald-200'
                                      : lnk.status === 'Opened'
                                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                                        : lnk.status === 'Expired'
                                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                                          : 'bg-slate-100 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {lnk.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={lnk.status === 'Expired'}
                                    onClick={() => handleCopyRegistrationUrl(lnk.token)}
                                    className="px-2 py-1 rounded border border-[#E8E8E8] bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                  >
                                    {copiedLinkToken === lnk.token ? 'Tersalin' : 'Copy'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/register/${lnk.token}?preview=1`)}
                                    className="px-2 py-1 rounded border border-[#E8E8E8] bg-white hover:bg-slate-100 cursor-pointer"
                                  >
                                    Preview
                                  </button>
                                  <button
                                    type="button"
                                    disabled={lnk.status === 'Expired'}
                                    onClick={() => handleSendLinkWa(lnk)}
                                    className="px-2 py-1 rounded bg-[#269B63] text-white disabled:opacity-40 cursor-pointer"
                                  >
                                    WA
                                  </button>

                                  {isConfirmingDelete ? (
                                    <div className="inline-flex items-center gap-1 pl-1 border-l border-[#E8E8E8]">
                                      <button
                                        type="button"
                                        disabled={isDeletingThis}
                                        onClick={() => handleDeleteLink(lnk.id)}
                                        className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold cursor-pointer inline-flex items-center gap-1"
                                      >
                                        {isDeletingThis && (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        )}
                                        <span>Ya, Hapus</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isDeletingThis}
                                        onClick={() => setConfirmDeleteLinkId(null)}
                                        className="px-2 py-1 rounded border border-[#E8E8E8] bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteLinkId(lnk.id)}
                                      className="px-2 py-1 rounded border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                                      title="Hapus link registrasi"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Hapus</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. DATA PAKET TAB (§18) */}
          {activeTab === 'packages' && (
            <div className="space-y-4">
              {/* STB TV Product Status Notice (§18) */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <Info className="w-4 h-4 text-[#F36B21] shrink-0" />
                  <div>
                    <span className="font-bold text-[#202124]">STB TV: SEMENTARA TIDAK TERSEDIA</span>
                    <span className="text-slate-500 ml-2">
                      Status ketersediaan produk (bukan gangguan layanan).
                    </span>
                  </div>
                </div>
                {session.role === 'admin' && (
                  <button
                    type="button"
                    onClick={openNewPkgForm}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Paket</span>
                  </button>
                )}
              </div>

              {/* Add / Edit Package Modal / Drawer Inline */}
              {pkgFormOpen && session.role === 'admin' && (
                <form
                  onSubmit={handleSavePackage}
                  className="bg-white border border-[#F36B21]/40 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-2">
                    <h2 className="text-sm font-bold text-[#202124]">
                      {editingPkg ? 'Edit Paket & Harga' : 'Tambah Paket Baru'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setPkgFormOpen(false)}
                      className="text-slate-400 hover:text-[#202124] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700">Kategori</label>
                      <select
                        value={pkgCategory}
                        onChange={(e) => {
                          const cat = e.target.value as PackageCategory;
                          setPkgCategory(cat);
                          if (cat === 'Stream') setPkgRegion('All');
                          else if (pkgRegion === 'All') setPkgRegion('Jawa');
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E8E8E8] bg-white"
                      >
                        <option value="OxyLite">OxyLite</option>
                        <option value="Stream">Stream</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700">Kecepatan (Mbps)</label>
                      <input
                        type="number"
                        min={1}
                        value={pkgSpeed}
                        onChange={(e) => setPkgSpeed(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700">Wilayah</label>
                      <select
                        value={pkgCategory === 'Stream' ? 'All' : pkgRegion}
                        disabled={pkgCategory === 'Stream'}
                        onChange={(e) => setPkgRegion(e.target.value as PackageRegion)}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E8E8E8] bg-white disabled:bg-[#F7F8FA]"
                      >
                        {pkgCategory === 'Stream' ? (
                          <option value="All">All</option>
                        ) : (
                          <>
                            <option value="Jawa">Jawa</option>
                            <option value="Luar Jawa">Luar Jawa</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-slate-700">Harga Bulanan (Rp)</label>
                      <input
                        type="number"
                        min={1000}
                        value={pkgMonthly}
                        onChange={(e) => setPkgMonthly(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                      />
                    </div>
                  </div>

                  {pkgCategory === 'Stream' && (
                    <div className="p-3.5 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] space-y-3 text-xs">
                      <label className="flex items-center gap-2 font-semibold text-[#202124] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pkgAnnualEnabled}
                          onChange={(e) => setPkgAnnualEnabled(e.target.checked)}
                          className="w-4 h-4 accent-[#269B63]"
                        />
                        <span>Aktifkan Harga Promo Tahunan (diinput terpisah, tidak dihitung otomatis)</span>
                      </label>

                      {pkgAnnualEnabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="font-semibold text-slate-700">Harga Tahunan (Rp)</label>
                            <input
                              type="number"
                              min={1000}
                              value={pkgAnnualPrice}
                              onChange={(e) => setPkgAnnualPrice(e.target.value)}
                              placeholder="Contoh: 3672000"
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="font-semibold text-slate-700">Masa Layanan (Bulan)</label>
                            <input
                              type="number"
                              min={1}
                              value={pkgAnnualDuration}
                              onChange={(e) => setPkgAnnualDuration(e.target.value)}
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="font-semibold text-slate-700">Nama Promo</label>
                            <input
                              type="text"
                              value={pkgPromoName}
                              onChange={(e) => setPkgPromoName(e.target.value)}
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#E8E8E8] bg-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPkgFormOpen(false)}
                      className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingPkg}
                      className="px-4 py-2 rounded-lg bg-[#F36B21] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                    >
                      {isSavingPkg ? 'Menyimpan...' : 'Simpan Paket'}
                    </button>
                  </div>
                </form>
              )}

              {/* Packages Table */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F7F8FA] border-b border-[#E8E8E8] text-slate-500 whitespace-nowrap">
                        <th className="py-3 px-3 font-semibold">Kategori</th>
                        <th className="py-3 px-3 font-semibold">Kecepatan</th>
                        <th className="py-3 px-3 font-semibold">Wilayah</th>
                        <th className="py-3 px-3 font-semibold text-right">Harga Bulanan</th>
                        <th className="py-3 px-3 font-semibold text-right">Harga Tahunan</th>
                        <th className="py-3 px-3 font-semibold">Promo Tahunan</th>
                        <th className="py-3 px-3 font-semibold">Status</th>
                        {session.role === 'admin' && (
                          <th className="py-3 px-3 font-semibold text-right">Aksi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {packages.map((pkg) => (
                        <tr key={pkg.id} className="hover:bg-[#F7F8FA]/80">
                          <td className="py-2.5 px-3 font-bold whitespace-nowrap">{pkg.category}</td>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">{pkg.speedMbps} Mbps</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">{pkg.region}</td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                            {formatIdr(pkg.monthlyPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {pkg.annualPrice ? formatIdr(pkg.annualPrice) : '-'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {pkg.annualPromoEnabled && pkg.annualPrice ? (
                              <span className="text-[#269B63] font-semibold">
                                Aktif ({pkg.annualDurationMonths} bln)
                              </span>
                            ) : (
                              <span className="text-slate-400">Tidak tersedia</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                pkg.isActive
                                  ? 'bg-emerald-50 text-[#196E45] border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {pkg.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          {session.role === 'admin' && (
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditPkgForm(pkg)}
                                  className="px-2.5 py-1 rounded border border-[#E8E8E8] bg-white hover:bg-slate-100 font-semibold cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePkgActive(pkg)}
                                  className="px-2.5 py-1 rounded border border-[#E8E8E8] bg-white hover:bg-slate-100 cursor-pointer"
                                >
                                  {pkg.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5. SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="max-w-xl">
              <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#F36B21]" />
                  <h2 className="text-sm font-bold text-[#202124]">Sinkronisasi Database Supabase</h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Seluruh link registrasi, pengajuan formulir customer, dokumen identitas, dan konfigurasi paket internet tersimpan langsung di database Supabase.
                </p>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8]">
                    <div className="text-lg font-bold text-[#F36B21] tabular-nums">
                      {allRegistrations.length}
                    </div>
                    <div className="text-[11px] text-slate-500">Customer Terdaftar</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8]">
                    <div className="text-lg font-bold text-[#202124] tabular-nums">
                      {allLinks.length}
                    </div>
                    <div className="text-[11px] text-slate-500">Link Registrasi</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8]">
                    <div className="text-lg font-bold text-[#269B63] tabular-nums">
                      {packages.filter((p) => p.isActive).length}
                    </div>
                    <div className="text-[11px] text-slate-500">Paket Aktif</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isLoadingData}
                  onClick={() => loadCockpitData()}
                  className="min-h-[38px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                  <span>{isLoadingData ? 'Menyinkronkan...' : 'Sinkronkan Ulang Database'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* DETAIL REGISTRATION MODAL */}
      {selectedDetailReg && (
        <RegistrationDetailModal
          registration={selectedDetailReg}
          documents={allDocuments.filter((d) => d.registrationId === selectedDetailReg.id)}
          history={allHistory.filter((h) => h.registrationId === selectedDetailReg.id)}
          actorName={session.name}
          canManageDocuments={true}
          onClose={() => setSelectedDetailReg(null)}
          onUpdated={async () => {
            const latestRegs = await loadCockpitData();
            const updated = latestRegs.find((r) => r.id === selectedDetailReg.id);
            if (updated) setSelectedDetailReg(updated);
          }}
        />
      )}
    </div>
  );
};
