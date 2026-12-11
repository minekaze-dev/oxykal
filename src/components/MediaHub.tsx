import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  Home,
  Sun,
  Moon,
  Upload,
  Download,
  Trash2,
  Search,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Film,
  FileText,
  Play,
  Plus,
  FolderOpen,
  Check,
  Pencil,
  User,
  UserCheck,
} from 'lucide-react';
import {
  MediaItem,
  MediaKind,
  MediaCategory,
  normalizeMediaCategory,
  loadAllMediaItems,
  saveMediaFile,
  updateMediaMetadata,
  deleteMediaItem,
  downloadMediaItem,
  formatFileSize,
  detectMediaKind,
} from '../helpers/mediaStorage';

interface MediaHubProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onGoHome: () => void;
  onMediaCountChange?: (count: number) => void;
  isAdmin: boolean;
  onAdminClick: () => void;
}

type KindFilterType = 'all' | MediaKind;
type CategoryFilterType = 'all' | MediaCategory;

const MEDIA_CATEGORIES: MediaCategory[] = ['Promo', 'Reguler'];

export const MediaHub: React.FC<MediaHubProps> = ({
  darkMode,
  onToggleDarkMode,
  onGoHome,
  onMediaCountChange,
  isAdmin,
  onAdminClick,
}) => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [kindFilter, setKindFilter] = useState<KindFilterType>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Lightbox popup state
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>('Promo');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Toast feedback
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTitleInputRef = useRef<HTMLInputElement | null>(null);
  const lightboxBackdropDownRef = useRef<boolean>(false);

  // Inline rename & category edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [editingCategory, setEditingCategory] = useState<MediaCategory>('Promo');
  const [isRenaming, setIsRenaming] = useState<boolean>(false);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    let active = true;

    loadAllMediaItems()
      .then((loaded) => {
        if (!active) return;
        setItems(loaded);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Failed loading media from Supabase:', err);
        setLoading(false);
        showFeedback(err instanceof Error ? err.message : 'Gagal memuat media dari Supabase.');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      onMediaCountChange?.(items.length);
    }
  }, [items.length, loading, onMediaCountChange]);

  useEffect(() => {
    if (!isAdmin) {
      setShowUploadModal(false);
      setPendingFiles([]);
      setEditingId(null);
      setEditingTitle('');
      setIsDragging(false);
    }
  }, [isAdmin]);

  const kindScopedItems = useMemo(() => {
    return items.filter((item) => kindFilter === 'all' || item.kind === kindFilter);
  }, [items, kindFilter]);

  const filteredItems = useMemo(() => {
    return kindScopedItems.filter((item) => {
      const isVideo = item.kind === 'video';
      const cat = isVideo ? 'Video' : normalizeMediaCategory(item.category, item.title);
      if (categoryFilter !== 'all') {
        if (isVideo || cat !== categoryFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          item.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [kindScopedItems, categoryFilter, searchQuery]);

  const activeItem = activeIndex !== null ? filteredItems[activeIndex] ?? null : null;

  // Keyboard navigation in lightbox popup
  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingId !== null) return;
      if (e.key === 'Escape') {
        setActiveIndex(null);
        setZoom(1);
      } else if (e.key === 'ArrowRight' && filteredItems.length > 1) {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % filteredItems.length));
        setZoom(1);
      } else if (e.key === 'ArrowLeft' && filteredItems.length > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + filteredItems.length) % filteredItems.length
        );
        setZoom(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, filteredItems.length, editingId]);

  // Reliably focus upload title input after OS file dialog returns focus to window
  useEffect(() => {
    if (!showUploadModal || pendingFiles.length !== 1) return;

    const focusInput = () => {
      const input = uploadTitleInputRef.current;
      if (input && document.activeElement !== input) {
        input.focus();
      }
    };

    const timer = window.setTimeout(focusInput, 120);
    const onWindowFocus = () => {
      window.setTimeout(focusInput, 30);
    };
    window.addEventListener('focus', onWindowFocus, { once: true });

    const cleanupFocusListener = window.setTimeout(() => {
      window.removeEventListener('focus', onWindowFocus);
    }, 500);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(cleanupFocusListener);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [showUploadModal, pendingFiles.length]);

  const kindCounts = useMemo(() => {
    return {
      all: items.length,
      image: items.filter((i) => i.kind === 'image').length,
      video: items.filter((i) => i.kind === 'video').length,
      document: items.filter((i) => i.kind === 'document').length,
    };
  }, [items]);

  const categoryCounts = useMemo(() => {
    return {
      all: kindScopedItems.length,
      Promo: kindScopedItems.filter(
        (i) => i.kind !== 'video' && normalizeMediaCategory(i.category, i.title) === 'Promo'
      ).length,
      Reguler: kindScopedItems.filter(
        (i) => i.kind !== 'video' && normalizeMediaCategory(i.category, i.title) === 'Reguler'
      ).length,
    };
  }, [kindScopedItems]);

  const hasNonVideoPending = useMemo(
    () => pendingFiles.some((f) => detectMediaKind(f.type, f.name) !== 'video'),
    [pendingFiles]
  );

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!isAdmin) return;
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    setPendingFiles(arr);
    if (arr.length === 1) {
      const clean = arr[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      setUploadTitle(clean);
      const lower = clean.toLowerCase();
      if (lower.includes('reguler')) {
        setUploadCategory('Reguler');
      } else if (lower.includes('promo')) {
        setUploadCategory('Promo');
      } else {
        setUploadCategory(categoryFilter === 'Reguler' ? 'Reguler' : 'Promo');
      }
    } else {
      setUploadTitle('');
      setUploadCategory(categoryFilter === 'Reguler' ? 'Reguler' : 'Promo');
    }
    setShowUploadModal(true);
  };

  const handleConfirmUpload = async () => {
    if (!isAdmin) return;
    if (pendingFiles.length === 0) return;
    setIsSaving(true);
    try {
      const created: MediaItem[] = [];
      for (const file of pendingFiles) {
        const savedItem = await saveMediaFile(
          file,
          pendingFiles.length === 1 ? uploadTitle : undefined,
          uploadCategory
        );
        created.push(savedItem);
      }
      setItems((prev) => [...created, ...prev]);
      setShowUploadModal(false);
      setPendingFiles([]);
      setUploadTitle('');
      showFeedback(`${created.length} media berhasil tersimpan di Supabase.`);
    } catch (err) {
      console.error('Failed saving media:', err);
      const message = err instanceof Error ? err.message : 'Gagal menyimpan media ke Supabase.';
      showFeedback(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartRename = (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isAdmin) return;
    setEditingId(item.id);
    setEditingTitle(item.title);
    setEditingCategory(normalizeMediaCategory(item.category, item.title));
  };

  const handleCancelRename = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingId(null);
    setEditingTitle('');
  };

  const handleSaveRename = async (item: MediaItem, e?: React.MouseEvent | React.FormEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    if (!isAdmin) return;
    const trimmed = editingTitle.trim();
    const currentCat = normalizeMediaCategory(item.category, item.title);
    if (!trimmed) {
      showFeedback('Judul media tidak boleh kosong.');
      return;
    }
    const nextCategory = item.kind === 'video' ? currentCat : editingCategory;
    if (trimmed === item.title && nextCategory === currentCat) {
      setEditingId(null);
      return;
    }

    setIsRenaming(true);
    try {
      const result = await updateMediaMetadata(item, {
        title: trimmed,
        category: nextCategory,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? { ...it, title: result.title, category: result.category }
            : it
        )
      );
      setEditingId(null);
      setEditingTitle('');
      showFeedback('Info media berhasil diperbarui.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui media.';
      showFeedback(msg);
    } finally {
      setIsRenaming(false);
    }
  };

  const handleDelete = async (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isAdmin) return;
    try {
      await deleteMediaItem(item);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      if (activeItem?.id === item.id) {
        setActiveIndex(null);
        setZoom(1);
      }
      showFeedback(`"${item.title}" dihapus dari Supabase.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus media.';
      showFeedback(msg);
    }
  };

  const handleDownload = async (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    await downloadMediaItem(item);
    showFeedback(`Mengunduh "${item.fileName}"...`);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isAdmin) return;
    handleFilesSelected(e.dataTransfer.files);
  };

  const formatDateShort = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (!isAdmin) return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!isAdmin) return;
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className="flex-1 min-h-0 w-full flex flex-col rounded-none sm:rounded-[1.2rem] overflow-hidden isolate bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative"
    >
      {/* Drag overlay (Admin only) */}
      {isAdmin && isDragging && (
        <div className="absolute inset-0 z-40 bg-blue-600/20 backdrop-blur-xs border-2 border-dashed border-blue-500 rounded-2xl flex flex-col items-center justify-center gap-2 pointer-events-none">
          <Upload className="w-10 h-10 text-blue-600 dark:text-blue-400" />
          <p className="text-base font-bold text-blue-700 dark:text-blue-300">
            Lepaskan gambar, brosur, atau video untuk menyimpan
          </p>
        </div>
      )}

      {/* Hidden multi-file input (Admin only) */}
      {isAdmin && (
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,.pdf"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      )}

      {/* TOP BAR */}
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Kembali ke Beranda Tablet"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Beranda</span>
          </button>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
              Media Promo
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden xs:block">
              {isAdmin
                ? 'Simpan brosur promo, gambar, video & dokumen siap kirim'
                : 'Lihat dan unduh brosur promo, gambar, video & dokumen'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                fileInputRef.current?.click();
              }}
              className="min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-orange-500 hover:bg-orange-400 active:scale-95 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Upload Media</span>
            </button>
          )}

          <button
            type="button"
            onClick={onAdminClick}
            className={`hidden sm:flex min-h-[40px] min-w-[40px] rounded-xl items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isAdmin
                ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
            title={isAdmin ? 'Mode Admin Aktif (Klik untuk kelola)' : 'Login Admin'}
            aria-label={isAdmin ? 'Mode Admin Aktif' : 'Login Admin'}
          >
            {isAdmin ? <UserCheck className="w-4 h-4" /> : <User className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="hidden sm:flex min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Ganti Tema"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* FILTER & SEARCH BAR */}
      <div className="shrink-0 px-4 py-2.5 bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Primary segmented tabs: Semua / Gambar / Video / Dokumen */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 overflow-x-auto scrollbar-none">
            {(
              [
                { key: 'all', label: 'Semua', count: kindCounts.all },
                { key: 'image', label: 'Gambar', count: kindCounts.image },
                { key: 'video', label: 'Video', count: kindCounts.video },
                { key: 'document', label: 'Dokumen', count: kindCounts.document },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setKindFilter(tab.key);
                  if (tab.key === 'video') {
                    setCategoryFilter('all');
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  kindFilter === tab.key
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative sm:w-64 shrink-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari brosur atau video..."
              className="w-full pl-9 pr-3 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
        </div>

        {/* Sub-filter row: Semua / Promo / Reguler (hidden on Video tab because videos are uncategorized) */}
        {kindFilter !== 'video' && (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              Kategori:
            </span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: 'all', label: 'Semua', count: categoryCounts.all },
                  { key: 'Promo', label: 'Promo', count: categoryCounts.Promo },
                  { key: 'Reguler', label: 'Reguler', count: categoryCounts.Reguler },
                ] as const
              ).map((sub) => {
                const isActive = categoryFilter === sub.key;
                const activeStyle =
                  sub.key === 'Promo'
                    ? 'bg-orange-500 text-slate-950 border-orange-500'
                    : sub.key === 'Reguler'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100';
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => setCategoryFilter(sub.key)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? activeStyle
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    {sub.label} ({sub.count})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* GALLERY CONTENT */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Memuat galeri media...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40">
            <FolderOpen className="w-10 h-10 text-slate-400" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Belum ada media di kategori ini
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {isAdmin
                  ? 'Upload gambar brosur promo, video pendek, atau file PDF agar selalu siap diunduh dan dibagikan ke pelanggan.'
                  : 'Belum ada media yang tersedia di kategori ini.'}
              </p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    fileInputRef.current?.click();
                  }}
                  className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Media</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredItems.map((item, idx) => (
              <article
                key={item.id}
                onClick={() => {
                  setActiveIndex(idx);
                  setZoom(1);
                }}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md hover:border-orange-400/60 transition-all cursor-pointer flex flex-col"
              >
                {/* Thumbnail Preview */}
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  {item.kind === 'image' ? (
                    <img
                      src={item.url}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : item.kind === 'video' ? (
                    <div className="relative w-full h-full bg-slate-900 flex items-center justify-center">
                      <video
                        src={item.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-center justify-center">
                        <div className="w-12 h-12 rounded-full bg-white/90 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-slate-950 ml-0.5" />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 p-4">
                      <FileText className="w-10 h-10 text-orange-500" />
                      <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 uppercase">
                        {item.fileName.split('.').pop() || 'FILE'}
                      </span>
                    </div>
                  )}

                  {/* Hover scrim hint */}
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between text-white text-[11px] font-semibold">
                    <span>Klik untuk perbesar</span>
                    <ZoomIn className="w-4 h-4" />
                  </div>
                </div>

                {/* Details + Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="min-w-0">
                    {isAdmin && editingId === item.id ? (
                      <form
                        onSubmit={(e) => handleSaveRename(item, e)}
                        onClick={(e) => e.stopPropagation()}
                        className="space-y-2"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            maxLength={200}
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                handleCancelRename();
                              }
                            }}
                            disabled={isRenaming}
                            className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-orange-400 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                            placeholder="Nama judul media..."
                          />
                          <button
                            type="submit"
                            disabled={isRenaming || !editingTitle.trim()}
                            className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                            title="Simpan perubahan"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelRename}
                            disabled={isRenaming}
                            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {item.kind !== 'video' && (
                          <div className="grid grid-cols-2 gap-1.5">
                            {MEDIA_CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setEditingCategory(cat)}
                                className={`py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                  editingCategory === cat
                                    ? 'bg-orange-500 text-slate-950 border-orange-500'
                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                        )}
                      </form>
                    ) : (
                      <div className="flex items-start justify-between gap-1.5">
                        <h2
                          className="text-xs font-bold leading-snug text-slate-900 dark:text-white line-clamp-2 min-h-[2.2rem] break-words"
                          title={item.title}
                        >
                          {item.title}
                        </h2>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => handleStartRename(item, e)}
                            className="p-1 -mt-0.5 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer shrink-0"
                            title={item.kind === 'video' ? 'Edit judul' : 'Edit judul & kategori'}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.kind === 'video' ? (
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Video
                        </span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            normalizeMediaCategory(item.category, item.title) === 'Promo'
                              ? 'text-orange-600 dark:text-orange-400'
                              : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {normalizeMediaCategory(item.category, item.title)}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatFileSize(item.size)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateShort(item.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={(e) => handleDownload(item, e)}
                      className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-400 text-white dark:text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Download</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => handleDelete(item, e)}
                        className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                        title="Hapus media"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* TOAST FEEDBACK */}
      {feedback && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shadow-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* UPLOAD MODAL (Admin only) */}
      {isAdmin && showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simpan ke Media Promo"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isSaving) handleConfirmUpload();
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Simpan ke Media Promo
              </h2>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setShowUploadModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-2 max-h-40 overflow-y-auto">
              {pendingFiles.map((file, i) => {
                const kind = detectMediaKind(file.type, file.name);
                return (
                  <div key={`${file.name}-${i}`} className="flex items-center gap-2.5 text-xs">
                    {kind === 'image' ? (
                      <ImageIcon className="w-4 h-4 text-blue-500 shrink-0" />
                    ) : kind === 'video' ? (
                      <Film className="w-4 h-4 text-orange-500 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate flex-1">
                      {file.name}
                    </span>
                    <span className="text-slate-500 tabular-nums shrink-0">
                      {formatFileSize(file.size)}
                    </span>
                  </div>
                );
              })}
            </div>

            {pendingFiles.length === 1 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="upload-media-title"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Judul Media
                </label>
                <input
                  ref={uploadTitleInputRef}
                  id="upload-media-title"
                  type="text"
                  maxLength={200}
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Contoh: Brosur Promo Desember"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
            )}

            {hasNonVideoPending && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Kategori
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {MEDIA_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setUploadCategory(cat)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        uploadCategory === cat
                          ? 'bg-orange-500 text-slate-950 border-orange-500'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setShowUploadModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : `Simpan (${pendingFiles.length})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FULL-SCREEN POPUP LIGHTBOX VIEWER ("saat diklik pop besar") */}
      {activeItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onPointerDown={(e) => {
            lightboxBackdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (
              editingId === null &&
              lightboxBackdropDownRef.current &&
              e.target === e.currentTarget
            ) {
              setActiveIndex(null);
              setZoom(1);
            }
            lightboxBackdropDownRef.current = false;
          }}
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex flex-col p-3 sm:p-6 animate-in fade-in duration-150"
        >
          {/* Popup Header */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10 text-white"
          >
            <div className="min-w-0 flex-1 max-w-xl">
              {isAdmin && editingId === activeItem.id ? (
                <form
                  onSubmit={(e) => handleSaveRename(activeItem, e)}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={200}
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        handleCancelRename();
                      }
                    }}
                    disabled={isRenaming}
                    className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-white/15 border border-orange-400 text-sm font-bold text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                    placeholder="Nama judul media..."
                  />
                  {activeItem.kind !== 'video' && (
                    <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl">
                      {MEDIA_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEditingCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            editingCategory === cat
                              ? 'bg-orange-500 text-slate-950'
                              : 'text-white/80 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isRenaming || !editingTitle.trim()}
                    className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 disabled:opacity-50 cursor-pointer shrink-0"
                    title="Simpan perubahan"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelRename}
                    disabled={isRenaming}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                    title="Batal"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-sm sm:text-base font-bold truncate">{activeItem.title}</h2>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={(e) => handleStartRename(activeItem, e)}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
                      title={activeItem.kind === 'video' ? 'Edit judul' : 'Edit judul & kategori'}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-white/70 mt-0.5">
                {activeItem.kind === 'video' ? (
                  <span className="font-semibold text-white/90">Video</span>
                ) : (
                  <span
                    className={`font-semibold ${
                      normalizeMediaCategory(activeItem.category, activeItem.title) === 'Promo'
                        ? 'text-orange-300'
                        : 'text-sky-300'
                    }`}
                  >
                    {normalizeMediaCategory(activeItem.category, activeItem.title)}
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatFileSize(activeItem.size)}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDateShort(activeItem.createdAt)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeItem.kind === 'image' && (
                <div className="hidden sm:flex items-center gap-1 bg-white/10 rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                    className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                    title="Perkecil"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-2 text-xs font-mono tabular-nums">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                    className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                    title="Perbesar"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  {zoom !== 1 && (
                    <button
                      type="button"
                      onClick={() => setZoom(1)}
                      className="p-2 rounded-lg hover:bg-white/15 text-white cursor-pointer"
                      title="Reset Zoom"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={(e) => handleDownload(activeItem, e)}
                className="min-h-[40px] px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveIndex(null);
                  setZoom(1);
                }}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                title="Tutup (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Popup Media Stage */}
          <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-auto py-4">
            {filteredItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((prev) =>
                      prev === null
                        ? null
                        : (prev - 1 + filteredItems.length) % filteredItems.length
                    );
                    setZoom(1);
                  }}
                  className="fixed left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                  title="Sebelumnya"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((prev) =>
                      prev === null ? null : (prev + 1) % filteredItems.length
                    );
                    setZoom(1);
                  }}
                  className="fixed right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                  title="Berikutnya"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full flex items-center justify-center"
            >
              {activeItem.kind === 'image' ? (
                <img
                  src={activeItem.url}
                  alt={activeItem.title}
                  referrerPolicy="no-referrer"
                  onClick={() => setZoom((z) => (z === 1 ? 1.75 : 1))}
                  style={{ transform: `scale(${zoom})` }}
                  className="max-h-[78vh] max-w-[90vw] w-auto h-auto object-contain rounded-2xl shadow-2xl transition-transform duration-200 cursor-zoom-in"
                />
              ) : activeItem.kind === 'video' ? (
                <video
                  src={activeItem.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[78vh] max-w-[90vw] rounded-2xl shadow-2xl bg-black"
                />
              ) : activeItem.mimeType === 'application/pdf' ? (
                <iframe
                  src={activeItem.url}
                  title={activeItem.title}
                  className="w-[86vw] max-w-4xl h-[75vh] rounded-2xl bg-white shadow-2xl"
                />
              ) : (
                <div className="p-8 rounded-3xl bg-slate-900 border border-white/15 text-center text-white space-y-4 max-w-md">
                  <FileText className="w-14 h-14 text-orange-400 mx-auto" />
                  <div>
                    <p className="font-bold text-base">{activeItem.fileName}</p>
                    <p className="text-xs text-white/70 mt-1">
                      Preview langsung tidak tersedia untuk format file ini. Klik tombol Download untuk membuka file.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDownload(activeItem, e)}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
