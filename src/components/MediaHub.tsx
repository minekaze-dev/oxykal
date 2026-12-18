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
  Copy,
  StickyNote,
  MessageSquareText,
  Link2,
  Phone,
  GripVertical,
  Sparkles,
  Palette,
} from 'lucide-react';
import {
  MediaItem,
  MediaKind,
  MediaCategory,
  MediaColorVariant,
  TemplateCategory,
  DEFAULT_MEDIA_CATEGORIES,
  TEMPLATE_CATEGORIES,
  isDefaultMediaCategory,
  isDefaultTemplateCategory,
  mergeMediaCategoryLists,
  mergeTemplateCategoryLists,
  loadMediaCategories,
  createMediaCategory,
  renameMediaCategory,
  deleteMediaCategory,
  loadTemplateCategories,
  createTemplateCategory,
  renameTemplateCategory,
  deleteTemplateCategory,
  normalizeMediaCategory,
  normalizeTemplateCategory,
  normalizeDirectImageUrl,
  loadAllMediaItems,
  saveMediaFile,
  uploadBrochureVariantImage,
  saveTemplateItem,
  updateTemplateItem,
  updateMediaMetadata,
  persistMediaSectionOrder,
  deleteMediaItem,
  downloadMediaItem,
  formatFileSize,
  detectMediaKind,
} from '../helpers/mediaStorage';
import { BrochureContactEditor } from './BrochureContactEditor';
import { CustomBrochureStudio } from './CustomBrochureStudio';

const BROCHURE_COLOR_PRESETS = [
  { label: 'Oren', color: '#F97316' },
  { label: 'Ungu', color: '#8B5CF6' },
  { label: 'Hijau', color: '#22C55E' },
  { label: 'Biru', color: '#3B82F6' },
  { label: 'Merah', color: '#EF4444' },
  { label: 'Kuning', color: '#EAB308' },
] as const;

interface PendingColorImage {
  id: string;
  file: File;
  previewUrl: string;
  color: string;
  label: string;
}

interface MediaHubProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onGoHome: () => void;
  onMediaCountChange?: (count: number) => void;
  isAdmin: boolean;
  onAdminClick: () => void;
  isFullScreen?: boolean;
}

type KindFilterType = 'all' | MediaKind;
type CategoryFilterType = 'all' | MediaCategory;
type TemplateCategoryFilterType = 'all' | TemplateCategory;

const CUSTOM_CATEGORY_PALETTES = [
  {
    text: 'text-violet-600 dark:text-violet-400',
    lightText: 'text-violet-300',
    bar: 'bg-violet-500',
    activeBtn: 'bg-violet-600 text-white border-violet-600',
  },
  {
    text: 'text-cyan-600 dark:text-cyan-400',
    lightText: 'text-cyan-300',
    bar: 'bg-cyan-500',
    activeBtn: 'bg-cyan-600 text-white border-cyan-600',
  },
  {
    text: 'text-amber-600 dark:text-amber-400',
    lightText: 'text-amber-300',
    bar: 'bg-amber-500',
    activeBtn: 'bg-amber-500 text-slate-950 border-amber-500',
  },
  {
    text: 'text-pink-600 dark:text-pink-400',
    lightText: 'text-pink-300',
    bar: 'bg-pink-500',
    activeBtn: 'bg-pink-600 text-white border-pink-600',
  },
  {
    text: 'text-indigo-600 dark:text-indigo-400',
    lightText: 'text-indigo-300',
    bar: 'bg-indigo-500',
    activeBtn: 'bg-indigo-600 text-white border-indigo-600',
  },
  {
    text: 'text-teal-600 dark:text-teal-400',
    lightText: 'text-teal-300',
    bar: 'bg-teal-500',
    activeBtn: 'bg-teal-600 text-white border-teal-600',
  },
];

const getTemplateCategoryColor = (category: TemplateCategory) => {
  switch (category.trim().toLowerCase()) {
    case 'promo':
      return {
        text: 'text-orange-600 dark:text-orange-400',
        lightText: 'text-orange-300',
        bar: 'bg-orange-500',
        activeBtn: 'bg-orange-500 text-slate-950 border-orange-500',
      };
    case 'tagihan':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        lightText: 'text-rose-300',
        bar: 'bg-rose-500',
        activeBtn: 'bg-rose-500 text-white border-rose-500',
      };
    case 'follow up':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        lightText: 'text-emerald-300',
        bar: 'bg-emerald-500',
        activeBtn: 'bg-emerald-600 text-white border-emerald-600',
      };
    case 'lainnya':
      return {
        text: 'text-blue-600 dark:text-blue-400',
        lightText: 'text-sky-300',
        bar: 'bg-blue-500',
        activeBtn: 'bg-blue-600 text-white border-blue-600',
      };
    default: {
      let hash = 0;
      const key = category.trim().toLowerCase();
      for (let i = 0; i < key.length; i += 1) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
      }
      return CUSTOM_CATEGORY_PALETTES[hash % CUSTOM_CATEGORY_PALETTES.length];
    }
  }
};

const getMediaCategoryColor = (category: MediaCategory) => {
  switch (category.trim().toLowerCase()) {
    case 'promo':
      return {
        text: 'text-orange-600 dark:text-orange-400',
        lightText: 'text-orange-300',
        activeBtn: 'bg-orange-500 text-slate-950 border-orange-500',
      };
    case 'reguler':
      return {
        text: 'text-blue-600 dark:text-blue-400',
        lightText: 'text-sky-300',
        activeBtn: 'bg-blue-600 text-white border-blue-600',
      };
    default: {
      let hash = 0;
      const key = category.trim().toLowerCase();
      for (let i = 0; i < key.length; i += 1) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
      }
      return CUSTOM_CATEGORY_PALETTES[hash % CUSTOM_CATEGORY_PALETTES.length];
    }
  }
};

export const MediaHub: React.FC<MediaHubProps> = ({
  darkMode,
  onToggleDarkMode,
  onGoHome,
  onMediaCountChange,
  isAdmin,
  onAdminClick,
  isFullScreen = false,
}) => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [kindFilter, setKindFilter] = useState<KindFilterType>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilterType>('all');
  const [templateCategoryFilter, setTemplateCategoryFilter] =
    useState<TemplateCategoryFilterType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Lightbox popup state
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadColorImages, setUploadColorImages] = useState<PendingColorImage[]>([]);
  const [uploadGroupAsColors, setUploadGroupAsColors] = useState<boolean>(true);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadCategory, setUploadCategory] = useState<MediaCategory>('Promo');
  const [uploadIsNew, setUploadIsNew] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Template create / edit modal state
  const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
  const [editingTemplate, setEditingTemplate] = useState<MediaItem | null>(null);
  const [templateTitle, setTemplateTitle] = useState<string>('');
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>('Promo');
  const [templateText, setTemplateText] = useState<string>('');
  const [templateNote, setTemplateNote] = useState<string>('');
  const [templateImageMode, setTemplateImageMode] = useState<'upload' | 'link'>('upload');
  const [templateImageFile, setTemplateImageFile] = useState<File | null>(null);
  const [templateImageUrlInput, setTemplateImageUrlInput] = useState<string>('');
  const [templateImageUrlError, setTemplateImageUrlError] = useState<boolean>(false);
  const [templateImagePreview, setTemplateImagePreview] = useState<string>('');
  const [templateRemoveImage, setTemplateRemoveImage] = useState<boolean>(false);
  const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);

  // Custom template categories state
  const [storedTemplateCategories, setStoredTemplateCategories] =
    useState<string[]>(TEMPLATE_CATEGORIES);
  const [showAddCategoryInput, setShowAddCategoryInput] = useState<boolean>(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false);
  const [editingCategoryName, setEditingCategoryName] = useState<string | null>(null);
  const [editingCategoryDraft, setEditingCategoryDraft] = useState<string>('');
  const [isRenamingCategory, setIsRenamingCategory] = useState<boolean>(false);

  // Custom media categories state
  const [storedMediaCategories, setStoredMediaCategories] =
    useState<string[]>(DEFAULT_MEDIA_CATEGORIES);
  const [showAddMediaCategoryInput, setShowAddMediaCategoryInput] = useState<boolean>(false);
  const [newMediaCategoryName, setNewMediaCategoryName] = useState<string>('');
  const [isAddingMediaCategory, setIsAddingMediaCategory] = useState<boolean>(false);
  const [editingMediaCategoryName, setEditingMediaCategoryName] = useState<string | null>(null);
  const [editingMediaCategoryDraft, setEditingMediaCategoryDraft] = useState<string>('');
  const [isRenamingMediaCategory, setIsRenamingMediaCategory] = useState<boolean>(false);
  const [showUploadAddCategory, setShowUploadAddCategory] = useState<boolean>(false);

  // Brochure WhatsApp Contact Editor state
  const [editingContactItem, setEditingContactItem] = useState<MediaItem | null>(null);
  // Custom Brochure Studio state (available for all users)
  const [showCustomBrochureStudio, setShowCustomBrochureStudio] = useState<boolean>(false);

  // Toast feedback
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const extraUploadInputRef = useRef<HTMLInputElement | null>(null);
  const editVariantFileInputRef = useRef<HTMLInputElement | null>(null);
  const templateImageInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTitleInputRef = useRef<HTMLInputElement | null>(null);
  const lightboxBackdropDownRef = useRef<boolean>(false);
  const previewObjectUrlRef = useRef<string | null>(null);
  const uploadPreviewUrlsRef = useRef<string[]>([]);

  // Inline rename, category, New!!! tag & brochure color variant edit state (for non-template media)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>('');
  const [editingCategory, setEditingCategory] = useState<MediaCategory>('Promo');
  const [editingIsNew, setEditingIsNew] = useState<boolean>(false);
  const [editingColorVariants, setEditingColorVariants] = useState<MediaColorVariant[]>([]);
  const [newVariantColor, setNewVariantColor] = useState<string>('#F97316');
  const [newVariantLabel, setNewVariantLabel] = useState<string>('Oren');
  const [newVariantUrl, setNewVariantUrl] = useState<string>('');
  const [isUploadingEditVariant, setIsUploadingEditVariant] = useState<boolean>(false);
  const [isRenaming, setIsRenaming] = useState<boolean>(false);

  // Active selected color variant per brochure item ID
  const [selectedVariantByItemId, setSelectedVariantByItemId] = useState<Record<string, string>>({});

  // Admin card reorder state (drag-and-drop + quick arrow nudge within same section)
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [draggingCardKind, setDraggingCardKind] = useState<MediaKind | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState<boolean>(false);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const revokePreviewObjectUrl = () => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  };

  const revokeAllUploadPreviews = () => {
    for (const url of uploadPreviewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    uploadPreviewUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      revokePreviewObjectUrl();
      revokeAllUploadPreviews();
    };
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([loadAllMediaItems(), loadTemplateCategories(), loadMediaCategories()])
      .then(([loaded, loadedCategories, loadedMediaCats]) => {
        if (!active) return;
        setItems(loaded);
        setStoredTemplateCategories(loadedCategories);
        setStoredMediaCategories(loadedMediaCats);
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
      setDraggingCardId(null);
      setDraggingCardKind(null);
      setDragOverCardId(null);
      setShowAddMediaCategoryInput(false);
      setNewMediaCategoryName('');
      setEditingMediaCategoryName(null);
      setEditingMediaCategoryDraft('');
      setShowUploadAddCategory(false);
    }
  }, [isAdmin]);

  const kindScopedItems = useMemo(() => {
    return items.filter((item) => {
      if (item.kind === 'document') return false;
      return kindFilter === 'all' || item.kind === kindFilter;
    });
  }, [items, kindFilter]);

  const filteredItems = useMemo(() => {
    const matched = kindScopedItems.filter((item) => {
      if (kindFilter === 'template') {
        const tplCat = normalizeTemplateCategory(item.category);
        if (
          templateCategoryFilter !== 'all' &&
          tplCat.toLowerCase() !== templateCategoryFilter.toLowerCase()
        ) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            item.title.toLowerCase().includes(q) ||
            tplCat.toLowerCase().includes(q) ||
            (item.templateText || '').toLowerCase().includes(q) ||
            (item.templateNote || '').toLowerCase().includes(q)
          );
        }
        return true;
      }

      const isVideo = item.kind === 'video';
      const isTemplate = item.kind === 'template';
      const cat = isVideo
        ? 'Video'
        : isTemplate
          ? normalizeTemplateCategory(item.category)
          : normalizeMediaCategory(item.category, item.title);

      if (categoryFilter !== 'all') {
        if (isVideo || cat.toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          item.fileName.toLowerCase().includes(q) ||
          (item.templateText || '').toLowerCase().includes(q) ||
          (item.templateNote || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (kindFilter === 'all') {
      const order: Record<MediaKind, number> = {
        image: 0,
        video: 1,
        template: 2,
        document: 3,
      };
      return [...matched].sort((a, b) => order[a.kind] - order[b.kind]);
    }

    return matched;
  }, [kindScopedItems, kindFilter, categoryFilter, templateCategoryFilter, searchQuery]);

  const activeItem = activeIndex !== null ? filteredItems[activeIndex] ?? null : null;

  // Keyboard navigation in lightbox popup
  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingId !== null || showTemplateModal) return;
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
  }, [activeIndex, filteredItems.length, editingId, showTemplateModal]);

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
    const visibleItems = items.filter((i) => i.kind !== 'document');
    return {
      all: visibleItems.length,
      image: visibleItems.filter((i) => i.kind === 'image').length,
      video: visibleItems.filter((i) => i.kind === 'video').length,
      template: visibleItems.filter((i) => i.kind === 'template').length,
    };
  }, [items]);

  const allMediaCategories = useMemo(() => {
    const itemCategories = items
      .filter((i) => i.kind !== 'template' && i.kind !== 'video' && i.kind !== 'document')
      .map((i) => normalizeMediaCategory(i.category, i.title));
    return mergeMediaCategoryLists(storedMediaCategories, itemCategories);
  }, [items, storedMediaCategories]);

  const categoryCounts = useMemo(() => {
    const byCategory: Record<string, number> = {};
    for (const cat of allMediaCategories) {
      byCategory[cat] = kindScopedItems.filter((i) => {
        if (i.kind === 'video') return false;
        if (i.kind === 'template') {
          return normalizeTemplateCategory(i.category).toLowerCase() === cat.toLowerCase();
        }
        return normalizeMediaCategory(i.category, i.title).toLowerCase() === cat.toLowerCase();
      }).length;
    }
    return {
      all: kindScopedItems.length,
      byCategory,
    };
  }, [kindScopedItems, allMediaCategories]);

  const allTemplateCategories = useMemo(() => {
    const itemCategories = items
      .filter((i) => i.kind === 'template')
      .map((i) => normalizeTemplateCategory(i.category));
    return mergeTemplateCategoryLists(storedTemplateCategories, itemCategories);
  }, [items, storedTemplateCategories]);

  const templateCategoryCounts = useMemo(() => {
    const templates = items.filter((i) => i.kind === 'template');
    const byCategory: Record<string, number> = {};
    for (const cat of allTemplateCategories) {
      byCategory[cat] = templates.filter(
        (i) => normalizeTemplateCategory(i.category).toLowerCase() === cat.toLowerCase()
      ).length;
    }
    return {
      all: templates.length,
      byCategory,
    };
  }, [items, allTemplateCategories]);

  const hasNonVideoPending = useMemo(
    () => pendingFiles.some((f) => detectMediaKind(f.type, f.name) !== 'video'),
    [pendingFiles]
  );

  const hasImagePending = useMemo(
    () => pendingFiles.some((f) => detectMediaKind(f.type, f.name) === 'image'),
    [pendingFiles]
  );

  const allPendingAreImages = useMemo(
    () => pendingFiles.length > 0 && pendingFiles.every((f) => detectMediaKind(f.type, f.name) === 'image'),
    [pendingFiles]
  );

  const isMultiColorUploadMode = allPendingAreImages && (uploadColorImages.length <= 1 || uploadGroupAsColors);

  const createPendingColorImages = (
    files: File[],
    existing: PendingColorImage[] = []
  ): PendingColorImage[] => {
    const usedColors = new Set(existing.map((e) => e.color.toLowerCase()));
    return files.map((file, idx) => {
      const preset =
        BROCHURE_COLOR_PRESETS.find((p) => !usedColors.has(p.color.toLowerCase())) ??
        BROCHURE_COLOR_PRESETS[(existing.length + idx) % BROCHURE_COLOR_PRESETS.length];
      usedColors.add(preset.color.toLowerCase());
      const previewUrl = URL.createObjectURL(file);
      uploadPreviewUrlsRef.current.push(previewUrl);
      return {
        id: `pending-color-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl,
        color: preset.color,
        label: preset.label,
      };
    });
  };

  const closeUploadModal = () => {
    if (isSaving) return;
    revokeAllUploadPreviews();
    setShowUploadModal(false);
    setPendingFiles([]);
    setUploadColorImages([]);
    setUploadGroupAsColors(true);
    setUploadTitle('');
    setUploadIsNew(false);
    setShowUploadAddCategory(false);
    setNewMediaCategoryName('');
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!isAdmin) return;
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    revokeAllUploadPreviews();
    setPendingFiles(arr);
    setUploadIsNew(false);
    setShowUploadAddCategory(false);
    setNewMediaCategoryName('');

    const allImages = arr.every((f) => detectMediaKind(f.type, f.name) === 'image');
    const colorEntries = allImages ? createPendingColorImages(arr) : [];
    setUploadColorImages(colorEntries);
    setUploadGroupAsColors(true);

    const firstClean = arr[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (arr.length === 1 || allImages) {
      setUploadTitle(firstClean);
      const lower = firstClean.toLowerCase();
      if (categoryFilter !== 'all') {
        setUploadCategory(categoryFilter);
      } else if (lower.includes('reguler')) {
        setUploadCategory('Reguler');
      } else if (lower.includes('promo')) {
        setUploadCategory('Promo');
      } else {
        setUploadCategory('Promo');
      }
    } else {
      setUploadTitle('');
      setUploadCategory(categoryFilter !== 'all' ? categoryFilter : 'Promo');
    }
    setShowUploadModal(true);
  };

  const handleAddExtraUploadImages = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const picked = Array.from(fileList);
    const imageFiles = picked.filter((f) => detectMediaKind(f.type, f.name) === 'image');
    if (imageFiles.length === 0) {
      showFeedback('Pilih file gambar (JPG, PNG, WebP, atau GIF).');
      return;
    }
    if (imageFiles.length < picked.length) {
      showFeedback('Hanya file gambar yang ditambahkan sebagai tema warna.');
    }
    const newEntries = createPendingColorImages(imageFiles, uploadColorImages);
    setUploadColorImages((prev) => [...prev, ...newEntries]);
    setPendingFiles((prev) => [...prev, ...imageFiles]);
    setUploadGroupAsColors(true);
  };

  const handleRemoveUploadColorImage = (entryId: string) => {
    const target = uploadColorImages.find((e) => e.id === entryId);
    if (!target) return;
    URL.revokeObjectURL(target.previewUrl);
    uploadPreviewUrlsRef.current = uploadPreviewUrlsRef.current.filter((u) => u !== target.previewUrl);
    const nextEntries = uploadColorImages.filter((e) => e.id !== entryId);
    if (nextEntries.length === 0) {
      closeUploadModal();
      return;
    }
    setUploadColorImages(nextEntries);
    setPendingFiles(nextEntries.map((e) => e.file));
  };

  const handleSelectUploadImageColor = (entryId: string, color: string, label: string) => {
    setUploadColorImages((prev) => {
      const target = prev.find((e) => e.id === entryId);
      if (!target) return prev;
      const conflict = prev.find(
        (e) => e.id !== entryId && e.color.toLowerCase() === color.toLowerCase()
      );
      return prev.map((entry) => {
        if (entry.id === entryId) {
          return { ...entry, color, label };
        }
        if (conflict && entry.id === conflict.id) {
          return { ...entry, color: target.color, label: target.label };
        }
        return entry;
      });
    });
  };

  const handleConfirmUpload = async () => {
    if (!isAdmin) return;
    if (pendingFiles.length === 0) return;
    setIsSaving(true);
    try {
      const created: MediaItem[] = [];
      if (allPendingAreImages && uploadGroupAsColors && uploadColorImages.length > 1) {
        const [primary, ...extras] = uploadColorImages;
        const savedItem = await saveMediaFile(
          primary.file,
          uploadTitle.trim() || undefined,
          uploadCategory,
          {
            isNew: uploadIsNew,
            baseColor: primary.color,
            baseLabel: primary.label,
            extraColorVariants: extras.map((entry) => ({
              label: entry.label,
              color: entry.color,
              file: entry.file,
            })),
          }
        );
        created.push(savedItem);
        setItems((prev) => [savedItem, ...prev]);
        revokeAllUploadPreviews();
        setShowUploadModal(false);
        setPendingFiles([]);
        setUploadColorImages([]);
        setUploadGroupAsColors(true);
        setUploadTitle('');
        setUploadIsNew(false);
        showFeedback(`Brosur dengan ${uploadColorImages.length} tema warna berhasil tersimpan.`);
      } else {
        for (const file of pendingFiles) {
          const savedItem = await saveMediaFile(
            file,
            pendingFiles.length === 1 ? uploadTitle : undefined,
            uploadCategory,
            { isNew: uploadIsNew }
          );
          created.push(savedItem);
        }
        setItems((prev) => [...created, ...prev]);
        revokeAllUploadPreviews();
        setShowUploadModal(false);
        setPendingFiles([]);
        setUploadColorImages([]);
        setUploadGroupAsColors(true);
        setUploadTitle('');
        setUploadIsNew(false);
        showFeedback(`${created.length} media berhasil tersimpan di Supabase.`);
      }
    } catch (err) {
      console.error('Failed saving media:', err);
      const message = err instanceof Error ? err.message : 'Gagal menyimpan media ke Supabase.';
      showFeedback(message);
    } finally {
      setIsSaving(false);
    }
  };

  const openCreateTemplateModal = () => {
    revokePreviewObjectUrl();
    setEditingTemplate(null);
    setTemplateTitle('');
    setTemplateCategory(
      templateCategoryFilter !== 'all' ? templateCategoryFilter : 'Promo'
    );
    setTemplateText('');
    setTemplateNote('');
    setTemplateImageMode('upload');
    setTemplateImageFile(null);
    setTemplateImageUrlInput('');
    setTemplateImageUrlError(false);
    setTemplateImagePreview('');
    setTemplateRemoveImage(false);
    setShowAddCategoryInput(false);
    setNewCategoryName('');
    setShowTemplateModal(true);
  };

  const openEditTemplateModal = (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isAdmin) return;
    revokePreviewObjectUrl();
    setEditingTemplate(item);
    setTemplateTitle(item.title);
    setTemplateCategory(normalizeTemplateCategory(item.category));
    setTemplateText(item.templateText || '');
    setTemplateNote(item.templateNote || '');
    const isExternalLink = Boolean(item.url && !item.storagePath);
    setTemplateImageMode(isExternalLink ? 'link' : 'upload');
    setTemplateImageFile(null);
    setTemplateImageUrlInput(isExternalLink ? item.url : '');
    setTemplateImageUrlError(false);
    setTemplateImagePreview(item.url || '');
    setTemplateRemoveImage(false);
    setShowAddCategoryInput(false);
    setNewCategoryName('');
    setShowTemplateModal(true);
  };

  const closeTemplateModal = () => {
    if (isSavingTemplate) return;
    revokePreviewObjectUrl();
    setShowTemplateModal(false);
    setEditingTemplate(null);
    setTemplateNote('');
    setTemplateImageFile(null);
    setTemplateImageUrlInput('');
    setTemplateImageUrlError(false);
    setTemplateImagePreview('');
    setTemplateRemoveImage(false);
    setShowAddCategoryInput(false);
    setNewCategoryName('');
  };

  const handleAddTemplateCategory = async () => {
    const trimmed = newCategoryName.trim().replace(/\s+/g, ' ');
    if (!trimmed || isAddingCategory) return;

    const existing = allTemplateCategories.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setTemplateCategory(existing);
      setShowAddCategoryInput(false);
      setNewCategoryName('');
      showFeedback(`Kategori "${existing}" dipilih.`);
      return;
    }

    setIsAddingCategory(true);
    try {
      const { name, savedToDatabase } = await createTemplateCategory(trimmed);
      setStoredTemplateCategories((prev) => mergeTemplateCategoryLists(prev, [name]));
      setTemplateCategory(name);
      setShowAddCategoryInput(false);
      setNewCategoryName('');
      showFeedback(
        savedToDatabase
          ? `Kategori "${name}" tersimpan ke database.`
          : `Kategori "${name}" ditambahkan (jalankan SQL agar tersimpan ke database).`
      );
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setIsAddingCategory(false);
    }
  };

  const handleStartEditCategory = (cat: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setShowAddCategoryInput(false);
    setEditingCategoryName(cat);
    setEditingCategoryDraft(cat);
  };

  const handleCancelEditCategory = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingCategoryName(null);
    setEditingCategoryDraft('');
  };

  const handleConfirmRenameCategory = async () => {
    if (!editingCategoryName || isRenamingCategory) return;
    const trimmed = editingCategoryDraft.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      showFeedback('Nama kategori tidak boleh kosong.');
      return;
    }
    if (trimmed.toLowerCase() === editingCategoryName.toLowerCase()) {
      setEditingCategoryName(null);
      setEditingCategoryDraft('');
      return;
    }

    const duplicate = allTemplateCategories.find(
      (cat) =>
        cat.toLowerCase() === trimmed.toLowerCase() &&
        cat.toLowerCase() !== editingCategoryName.toLowerCase()
    );
    if (duplicate) {
      showFeedback(`Kategori "${duplicate}" sudah ada.`);
      return;
    }

    setIsRenamingCategory(true);
    try {
      const { oldName, newName } = await renameTemplateCategory(editingCategoryName, trimmed);
      setStoredTemplateCategories((prev) =>
        mergeTemplateCategoryLists(
          prev.map((c) => (c.toLowerCase() === oldName.toLowerCase() ? newName : c))
        )
      );
      setItems((prev) =>
        prev.map((it) =>
          it.kind === 'template' &&
          normalizeTemplateCategory(it.category).toLowerCase() === oldName.toLowerCase()
            ? { ...it, category: newName }
            : it
        )
      );
      if (templateCategoryFilter.toLowerCase() === oldName.toLowerCase()) {
        setTemplateCategoryFilter(newName);
      }
      if (templateCategory.toLowerCase() === oldName.toLowerCase()) {
        setTemplateCategory(newName);
      }
      setEditingCategoryName(null);
      setEditingCategoryDraft('');
      showFeedback(`Kategori "${oldName}" diubah menjadi "${newName}".`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal mengubah nama kategori.');
    } finally {
      setIsRenamingCategory(false);
    }
  };

  const handleDeleteCustomCategory = async (cat: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDefaultTemplateCategory(cat) || isAddingCategory) return;
    try {
      await deleteTemplateCategory(cat);
      setStoredTemplateCategories((prev) =>
        prev.filter((c) => c.toLowerCase() !== cat.toLowerCase())
      );
      if (templateCategory.toLowerCase() === cat.toLowerCase()) {
        setTemplateCategory('Promo');
      }
      if (templateCategoryFilter.toLowerCase() === cat.toLowerCase()) {
        setTemplateCategoryFilter('all');
      }
      showFeedback(`Kategori "${cat}" dihapus.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    }
  };

  const handleAddMediaCategory = async (assignToUpload = false) => {
    if (!isAdmin) return;
    const trimmed = newMediaCategoryName.trim().replace(/\s+/g, ' ');
    if (!trimmed || isAddingMediaCategory) return;

    const existing = allMediaCategories.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      if (assignToUpload) {
        setUploadCategory(existing);
        setShowUploadAddCategory(false);
      } else {
        setCategoryFilter(existing);
        setShowAddMediaCategoryInput(false);
      }
      setNewMediaCategoryName('');
      showFeedback(`Kategori "${existing}" dipilih.`);
      return;
    }

    setIsAddingMediaCategory(true);
    try {
      const { name } = await createMediaCategory(trimmed);
      setStoredMediaCategories((prev) => mergeMediaCategoryLists(prev, [name]));
      if (assignToUpload) {
        setUploadCategory(name);
        setShowUploadAddCategory(false);
      } else {
        setCategoryFilter(name);
        setShowAddMediaCategoryInput(false);
      }
      setNewMediaCategoryName('');
      showFeedback(`Kategori media "${name}" berhasil dibuat.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal menambah kategori media.');
    } finally {
      setIsAddingMediaCategory(false);
    }
  };

  const handleStartEditMediaCategory = (cat: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!isAdmin || isDefaultMediaCategory(cat)) return;
    setShowAddMediaCategoryInput(false);
    setEditingMediaCategoryName(cat);
    setEditingMediaCategoryDraft(cat);
  };

  const handleCancelEditMediaCategory = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingMediaCategoryName(null);
    setEditingMediaCategoryDraft('');
  };

  const handleConfirmRenameMediaCategory = async () => {
    if (!isAdmin || !editingMediaCategoryName || isRenamingMediaCategory) return;
    const trimmed = editingMediaCategoryDraft.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      showFeedback('Nama kategori tidak boleh kosong.');
      return;
    }
    if (trimmed.toLowerCase() === editingMediaCategoryName.toLowerCase()) {
      setEditingMediaCategoryName(null);
      setEditingMediaCategoryDraft('');
      return;
    }

    const duplicate = allMediaCategories.find(
      (cat) =>
        cat.toLowerCase() === trimmed.toLowerCase() &&
        cat.toLowerCase() !== editingMediaCategoryName.toLowerCase()
    );
    if (duplicate) {
      showFeedback(`Kategori "${duplicate}" sudah ada.`);
      return;
    }

    setIsRenamingMediaCategory(true);
    try {
      const { oldName, newName } = await renameMediaCategory(editingMediaCategoryName, trimmed);
      setStoredMediaCategories((prev) =>
        mergeMediaCategoryLists(
          prev.map((c) => (c.toLowerCase() === oldName.toLowerCase() ? newName : c))
        )
      );
      setItems((prev) =>
        prev.map((it) =>
          it.kind !== 'template' &&
          it.kind !== 'video' &&
          normalizeMediaCategory(it.category, it.title).toLowerCase() === oldName.toLowerCase()
            ? { ...it, category: newName }
            : it
        )
      );
      if (categoryFilter.toLowerCase() === oldName.toLowerCase()) {
        setCategoryFilter(newName);
      }
      if (uploadCategory.toLowerCase() === oldName.toLowerCase()) {
        setUploadCategory(newName);
      }
      setEditingMediaCategoryName(null);
      setEditingMediaCategoryDraft('');
      showFeedback(`Kategori "${oldName}" diubah menjadi "${newName}".`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal mengubah nama kategori.');
    } finally {
      setIsRenamingMediaCategory(false);
    }
  };

  const handleDeleteCustomMediaCategory = async (cat: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin || isDefaultMediaCategory(cat) || isAddingMediaCategory) return;
    try {
      await deleteMediaCategory(cat);
      setStoredMediaCategories((prev) =>
        prev.filter((c) => c.toLowerCase() !== cat.toLowerCase())
      );
      setItems((prev) =>
        prev.map((it) =>
          it.kind !== 'template' &&
          it.kind !== 'video' &&
          normalizeMediaCategory(it.category, it.title).toLowerCase() === cat.toLowerCase()
            ? { ...it, category: 'Promo' }
            : it
        )
      );
      if (categoryFilter.toLowerCase() === cat.toLowerCase()) {
        setCategoryFilter('all');
      }
      if (uploadCategory.toLowerCase() === cat.toLowerCase()) {
        setUploadCategory('Promo');
      }
      showFeedback(`Kategori "${cat}" dihapus.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    }
  };

  const handleTemplateImageChange = (file: File | null) => {
    if (!file) return;
    if (detectMediaKind(file.type, file.name) !== 'image') {
      showFeedback('Pilih file gambar (JPG, PNG, WebP, atau GIF).');
      return;
    }
    revokePreviewObjectUrl();
    const objUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = objUrl;
    setTemplateImageMode('upload');
    setTemplateImageFile(file);
    setTemplateImageUrlInput('');
    setTemplateImageUrlError(false);
    setTemplateImagePreview(objUrl);
    setTemplateRemoveImage(false);
  };

  const handleRemoveTemplateImage = () => {
    revokePreviewObjectUrl();
    setTemplateImageFile(null);
    setTemplateImageUrlInput('');
    setTemplateImageUrlError(false);
    setTemplateImagePreview('');
    setTemplateRemoveImage(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingTemplate) return;
    if (editingTemplate && !isAdmin) return;
    if (!templateTitle.trim()) {
      showFeedback('Judul template tidak boleh kosong.');
      return;
    }
    if (!templateText.trim()) {
      showFeedback('Isi teks template tidak boleh kosong.');
      return;
    }

    const useLinkMode = templateImageMode === 'link';
    const trimmedImageUrl = useLinkMode ? templateImageUrlInput.trim() : '';

    setIsSavingTemplate(true);
    try {
      if (editingTemplate) {
        const updated = await updateTemplateItem(editingTemplate, {
          title: templateTitle,
          category: templateCategory,
          text: templateText,
          note: templateNote,
          newImageFile: useLinkMode ? null : templateImageFile,
          imageUrl: useLinkMode ? trimmedImageUrl : undefined,
          removeImage:
            templateRemoveImage || (useLinkMode && !trimmedImageUrl && Boolean(editingTemplate.url)),
        });
        setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
        showFeedback('Template berhasil diperbarui.');
      } else {
        const created = await saveTemplateItem({
          title: templateTitle,
          category: templateCategory,
          text: templateText,
          note: templateNote,
          imageFile: useLinkMode ? null : templateImageFile,
          imageUrl: useLinkMode ? trimmedImageUrl : undefined,
        });
        setItems((prev) => [created, ...prev]);
        setKindFilter('template');
        showFeedback('Template baru berhasil disimpan.');
      }
      revokePreviewObjectUrl();
      setShowTemplateModal(false);
      setEditingTemplate(null);
      setTemplateNote('');
      setTemplateImageFile(null);
      setTemplateImageUrlInput('');
      setTemplateImageUrlError(false);
      setTemplateImagePreview('');
      setTemplateRemoveImage(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan template.';
      showFeedback(msg);
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleCopyTemplateText = async (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const text = item.templateText || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(item.id);
    showFeedback(`Teks "${item.title}" disalin.`);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === item.id ? null : prev));
    }, 2000);
  };

  const getActiveBrochureVariant = (item: MediaItem) => {
    const rawVariants =
      item.kind === 'image' && item.colorVariants && item.colorVariants.length > 1
        ? item.colorVariants
        : [];
    const distinctColors = new Set(rawVariants.map((v) => v.color.trim().toLowerCase()));
    const variants = rawVariants.length > 1 && distinctColors.size > 1 ? rawVariants : [];
    if (variants.length <= 1) {
      return {
        variants: [] as MediaColorVariant[],
        activeVariant: null as MediaColorVariant | null,
        activeUrl: item.url,
      };
    }
    const selectedId = selectedVariantByItemId[item.id];
    const orangeDefault = variants.find(
      (v) =>
        v.id.toLowerCase() === 'oren' ||
        v.label.toLowerCase().includes('oren') ||
        v.label.toLowerCase().includes('orange') ||
        v.color.toLowerCase() === '#f97316'
    );
    const activeVariant =
      variants.find((v) => v.id === selectedId) ?? orangeDefault ?? variants[0];
    return {
      variants,
      activeVariant,
      activeUrl: normalizeDirectImageUrl(activeVariant.url || item.url),
    };
  };

  const handleStartRename = (item: MediaItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (item.kind === 'template') {
      openEditTemplateModal(item, e);
      return;
    }
    if (!isAdmin) return;
    setEditingId(item.id);
    setEditingTitle(item.title);
    setEditingCategory(normalizeMediaCategory(item.category, item.title));
    setEditingIsNew(Boolean(item.isNew));
    setEditingColorVariants(
      (item.colorVariants || []).filter((v) => v.id !== 'default')
    );
    const usedColors = new Set(
      (item.colorVariants || []).map((v) => v.color.trim().toLowerCase())
    );
    const nextPreset =
      BROCHURE_COLOR_PRESETS.find((p) => !usedColors.has(p.color.toLowerCase())) ??
      BROCHURE_COLOR_PRESETS[0];
    setNewVariantColor(nextPreset.color);
    setNewVariantLabel(nextPreset.label);
    setNewVariantUrl('');
  };

  const handleCancelRename = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingId(null);
    setEditingTitle('');
    setEditingIsNew(false);
    setEditingColorVariants([]);
    setNewVariantUrl('');
  };

  const handleAddEditingColorVariant = (e: React.MouseEvent) => {
    e.stopPropagation();
    const cleanedUrl = normalizeDirectImageUrl(newVariantUrl);
    if (!cleanedUrl || (!cleanedUrl.startsWith('http://') && !cleanedUrl.startsWith('https://'))) {
      showFeedback('Masukkan link gambar yang valid (https://...).');
      return;
    }
    const cleanLabel = newVariantLabel.trim().slice(0, 30) || 'Warna';
    setEditingColorVariants((prev) => [
      ...prev,
      {
        id: `color-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: cleanLabel,
        color: newVariantColor,
        url: cleanedUrl,
      },
    ]);
    setNewVariantUrl('');
  };

  const handleUploadEditVariantFiles = async (item: MediaItem, fileList: FileList | null) => {
    if (!isAdmin || !fileList || fileList.length === 0 || isUploadingEditVariant) return;
    const picked = Array.from(fileList).filter((f) => detectMediaKind(f.type, f.name) === 'image');
    if (picked.length === 0) {
      showFeedback('Pilih file gambar (JPG, PNG, WebP, atau GIF).');
      return;
    }

    setIsUploadingEditVariant(true);
    try {
      const baseColor = item.colorVariants?.find((v) => v.id === 'default')?.color || '#F97316';
      const usedColors = new Set<string>([
        baseColor.toLowerCase(),
        ...editingColorVariants.map((v) => v.color.toLowerCase()),
      ]);
      const added: MediaColorVariant[] = [];

      for (let i = 0; i < picked.length; i += 1) {
        const file = picked[i];
        const publicUrl = await uploadBrochureVariantImage(file, item.id);
        let chosenColor = newVariantColor;
        let chosenLabel = newVariantLabel.trim().slice(0, 30) || 'Warna';

        if (i > 0 || usedColors.has(chosenColor.toLowerCase())) {
          const nextPreset =
            BROCHURE_COLOR_PRESETS.find((p) => !usedColors.has(p.color.toLowerCase())) ??
            BROCHURE_COLOR_PRESETS[(usedColors.size + i) % BROCHURE_COLOR_PRESETS.length];
          chosenColor = nextPreset.color;
          chosenLabel = nextPreset.label;
        }
        usedColors.add(chosenColor.toLowerCase());

        added.push({
          id: `color-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          label: chosenLabel,
          color: chosenColor,
          url: publicUrl,
        });
      }

      setEditingColorVariants((prev) => [...prev, ...added]);
      const nextPreset =
        BROCHURE_COLOR_PRESETS.find((p) => !usedColors.has(p.color.toLowerCase())) ??
        BROCHURE_COLOR_PRESETS[0];
      setNewVariantColor(nextPreset.color);
      setNewVariantLabel(nextPreset.label);
      showFeedback(`${added.length} gambar warna siap disimpan. Klik centang hijau untuk simpan.`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Gagal upload gambar warna.');
    } finally {
      setIsUploadingEditVariant(false);
    }
  };

  const handleRemoveEditingColorVariant = (variantId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingColorVariants((prev) => prev.filter((v) => v.id !== variantId));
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

    // Auto-include pending URL typed in the color box if admin clicked Save directly
    let finalExtraVariants = editingColorVariants;
    if (item.kind === 'image' && newVariantUrl.trim()) {
      const pendingUrl = normalizeDirectImageUrl(newVariantUrl);
      if (pendingUrl.startsWith('http://') || pendingUrl.startsWith('https://')) {
        finalExtraVariants = [
          ...editingColorVariants,
          {
            id: `color-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: newVariantLabel.trim().slice(0, 30) || 'Warna',
            color: newVariantColor,
            url: pendingUrl,
          },
        ];
      }
    }

    const existingExtras = (item.colorVariants || []).filter((v) => v.id !== 'default');
    const colorsChanged =
      item.kind === 'image' &&
      JSON.stringify(existingExtras.map((v) => [v.label, v.color, v.url])) !==
        JSON.stringify(finalExtraVariants.map((v) => [v.label, v.color, v.url]));
    const isNewChanged = item.kind === 'image' && editingIsNew !== Boolean(item.isNew);

    if (
      trimmed === item.title &&
      nextCategory === currentCat &&
      !colorsChanged &&
      !isNewChanged
    ) {
      setEditingId(null);
      setEditingIsNew(false);
      setEditingColorVariants([]);
      setNewVariantUrl('');
      return;
    }

    setIsRenaming(true);
    try {
      const result = await updateMediaMetadata(item, {
        title: trimmed,
        category: nextCategory,
        ...(item.kind === 'image' && colorsChanged
          ? { extraColorVariants: finalExtraVariants }
          : {}),
        ...(item.kind === 'image' && isNewChanged ? { isNew: editingIsNew } : {}),
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                title: result.title,
                category: result.category,
                ...(result.colorVariants !== undefined
                  ? { colorVariants: result.colorVariants }
                  : {}),
                ...(item.kind === 'image' ? { isNew: Boolean(result.isNew) } : {}),
              }
            : it
        )
      );
      setEditingId(null);
      setEditingTitle('');
      setEditingIsNew(false);
      setEditingColorVariants([]);
      setNewVariantUrl('');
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
    const { activeVariant, activeUrl } = getActiveBrochureVariant(item);
    const targetUrl = activeUrl || item.url;
    if (!targetUrl) return;
    const variantLabel =
      activeVariant && activeVariant.id !== 'default' ? activeVariant.label : undefined;
    await downloadMediaItem(item, targetUrl, variantLabel);
    showFeedback(
      `Mengunduh "${item.title}${variantLabel ? ` (${variantLabel})` : ''}"...`
    );
  };

  const canReorderMedia =
    isAdmin &&
    !searchQuery.trim() &&
    (kindFilter === 'all'
      ? categoryFilter === 'all'
      : kindFilter === 'template'
        ? templateCategoryFilter === 'all'
        : categoryFilter === 'all');

  const reorderWithinSameKind = async (
    targetKind: MediaKind,
    sourceId: string,
    targetId: string
  ) => {
    if (!isAdmin || isSavingOrder || sourceId === targetId) return;

    const kindItems = items.filter((it) => it.kind === targetKind);
    const fromIdx = kindItems.findIndex((it) => it.id === sourceId);
    const toIdx = kindItems.findIndex((it) => it.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const reorderedKind = [...kindItems];
    const [moved] = reorderedKind.splice(fromIdx, 1);
    reorderedKind.splice(toIdx, 0, moved);

    const previousItems = items;
    // Replace targetKind slots in-place so other kinds stay untouched and item categories never change
    let cursor = 0;
    const optimisticItems = items.map((it) => {
      if (it.kind === targetKind) {
        const nextItem = reorderedKind[cursor];
        cursor += 1;
        return nextItem;
      }
      return it;
    });

    setItems(optimisticItems);
    setIsSavingOrder(true);
    try {
      const persistedKind = await persistMediaSectionOrder(reorderedKind);
      const persistedById = new Map(persistedKind.map((it) => [it.id, it]));
      setItems((prev) => prev.map((it) => persistedById.get(it.id) ?? it));
      showFeedback('Urutan posisi berhasil disimpan.');
    } catch (err) {
      setItems(previousItems);
      showFeedback(err instanceof Error ? err.message : 'Gagal menyimpan urutan posisi.');
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleNudgeCardOrder = (
    item: MediaItem,
    direction: -1 | 1,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (!canReorderMedia || isSavingOrder) return;
    const kindItems = items.filter((it) => it.kind === item.kind);
    const currentIdx = kindItems.findIndex((it) => it.id === item.id);
    const targetIdx = currentIdx + direction;
    if (currentIdx === -1 || targetIdx < 0 || targetIdx >= kindItems.length) return;
    void reorderWithinSameKind(item.kind, item.id, kindItems[targetIdx].id);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isAdmin || draggingCardId) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelected(e.dataTransfer.files);
    }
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
        if (!isAdmin || draggingCardId) return;
        if (!Array.from(e.dataTransfer.types || []).includes('Files')) return;
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!isAdmin || draggingCardId) return;
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      className={`flex-1 min-h-0 w-full flex flex-col overflow-hidden isolate bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative ${
        isFullScreen ? 'rounded-none' : 'rounded-none sm:rounded-[1.2rem]'
      }`}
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
          accept="image/*,video/*"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      )}

      {/* TOP BAR */}
      <header className="shrink-0 flex items-center justify-between gap-2 sm:gap-3 px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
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
                ? 'Simpan brosur, gambar, video & template siap kirim'
                : 'Lihat, salin template, dan unduh brosur & video'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {kindFilter !== 'template' && isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                fileInputRef.current?.click();
              }}
              className="min-h-[40px] px-3 sm:px-4 rounded-xl bg-orange-500 hover:bg-orange-400 active:scale-95 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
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
      <div className="shrink-0 px-4 py-2 bg-white/80 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
        {/* Row 1: Primary tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Primary segmented tabs: Semua / Gambar / Video / Template */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 overflow-x-auto scrollbar-none">
            {(
              [
                { key: 'all', label: 'Semua', count: kindCounts.all },
                { key: 'image', label: 'Gambar', count: kindCounts.image },
                { key: 'video', label: 'Video', count: kindCounts.video },
                { key: 'template', label: 'Template', count: kindCounts.template },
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
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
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
              placeholder={
                kindFilter === 'template'
                  ? 'Cari template promo, tagihan...'
                  : 'Cari brosur, video, atau template...'
              }
              className="w-full pl-9 pr-3 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
        </div>

        {/* Row 2: Sub-filter Kategori (left) + compact Custom Brosur button (right) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            {kindFilter === 'template' ? (
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              Kategori:
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTemplateCategoryFilter('all');
                  handleCancelEditCategory();
                }}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  templateCategoryFilter === 'all'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                Semua ({templateCategoryCounts.all})
              </button>
              {allTemplateCategories.map((cat) => {
                const isActive = templateCategoryFilter.toLowerCase() === cat.toLowerCase();
                const isEditingThis =
                  editingCategoryName !== null &&
                  editingCategoryName.toLowerCase() === cat.toLowerCase();
                const count = templateCategoryCounts.byCategory[cat] ?? 0;

                if (isEditingThis) {
                  return (
                    <div
                      key={cat}
                      className="inline-flex items-center gap-1 p-0.5 pl-2 rounded-lg bg-white dark:bg-slate-900 border border-orange-400 shadow-xs shrink-0"
                    >
                      <input
                        type="text"
                        autoFocus
                        maxLength={50}
                        value={editingCategoryDraft}
                        onChange={(e) => setEditingCategoryDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleConfirmRenameCategory();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            handleCancelEditCategory();
                          }
                        }}
                        disabled={isRenamingCategory}
                        className="w-28 bg-transparent text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none"
                        placeholder="Nama kategori..."
                      />
                      <button
                        type="button"
                        disabled={isRenamingCategory || !editingCategoryDraft.trim()}
                        onClick={handleConfirmRenameCategory}
                        className="p-1 rounded-md bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 cursor-pointer"
                        title="Simpan nama kategori"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isRenamingCategory}
                        onClick={handleCancelEditCategory}
                        className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 cursor-pointer"
                        title="Batal"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={cat}
                    className={`group/cat inline-flex items-center rounded-lg border transition-all whitespace-nowrap shrink-0 ${
                      isActive
                        ? getTemplateCategoryColor(cat).activeBtn
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setTemplateCategoryFilter(cat)}
                      className="pl-3 pr-1.5 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      {cat} ({count})
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleStartEditCategory(cat, e)}
                      className={`mr-1 p-1 rounded-md transition-colors cursor-pointer ${
                        isActive
                          ? 'text-current/80 hover:text-current hover:bg-black/15'
                          : 'text-slate-400 hover:text-orange-500 hover:bg-orange-500/10'
                      }`}
                      title={`Edit nama kategori "${cat}"`}
                      aria-label={`Edit nama kategori ${cat}`}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          kindFilter !== 'video' && (
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                Kategori:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    handleCancelEditMediaCategory();
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  Semua ({categoryCounts.all})
                </button>

                {allMediaCategories.map((cat) => {
                  const isActive = categoryFilter.toLowerCase() === cat.toLowerCase();
                  const count = categoryCounts.byCategory[cat] ?? 0;
                  const isCustom = !isDefaultMediaCategory(cat);
                  const isEditingThis =
                    editingMediaCategoryName !== null &&
                    editingMediaCategoryName.toLowerCase() === cat.toLowerCase();

                  if (isEditingThis && isAdmin) {
                    return (
                      <div
                        key={cat}
                        className="inline-flex items-center gap-1 p-0.5 pl-2 rounded-lg bg-white dark:bg-slate-900 border border-orange-400 shadow-xs shrink-0"
                      >
                        <input
                          type="text"
                          autoFocus
                          maxLength={50}
                          value={editingMediaCategoryDraft}
                          onChange={(e) => setEditingMediaCategoryDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmRenameMediaCategory();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              handleCancelEditMediaCategory();
                            }
                          }}
                          disabled={isRenamingMediaCategory}
                          className="w-28 bg-transparent text-[11px] font-bold text-slate-900 dark:text-white focus:outline-none"
                          placeholder="Nama kategori..."
                        />
                        <button
                          type="button"
                          disabled={isRenamingMediaCategory || !editingMediaCategoryDraft.trim()}
                          onClick={handleConfirmRenameMediaCategory}
                          className="p-1 rounded-md bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 cursor-pointer"
                          title="Simpan nama kategori"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isRenamingMediaCategory}
                          onClick={handleCancelEditMediaCategory}
                          className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 cursor-pointer"
                          title="Batal"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={cat}
                      className={`inline-flex items-center rounded-lg border transition-all whitespace-nowrap shrink-0 ${
                        isActive
                          ? getMediaCategoryColor(cat).activeBtn
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`${isAdmin && isCustom ? 'pl-3 pr-1.5' : 'px-3'} py-1 text-[11px] font-bold cursor-pointer`}
                      >
                        {cat} ({count})
                      </button>
                      {isAdmin && isCustom && (
                        <div className="flex items-center pr-1 gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => handleStartEditMediaCategory(cat, e)}
                            className={`p-0.5 rounded transition-colors cursor-pointer ${
                              isActive
                                ? 'text-current/80 hover:text-current hover:bg-black/15'
                                : 'text-slate-400 hover:text-orange-500 hover:bg-orange-500/10'
                            }`}
                            title={`Edit nama kategori "${cat}"`}
                            aria-label={`Edit nama kategori ${cat}`}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteCustomMediaCategory(cat, e)}
                            className={`p-0.5 rounded transition-colors cursor-pointer ${
                              isActive
                                ? 'text-current/80 hover:text-current hover:bg-black/15'
                                : 'text-slate-400 hover:text-rose-500 hover:bg-rose-500/10'
                            }`}
                            title={`Hapus kategori "${cat}"`}
                            aria-label={`Hapus kategori ${cat}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Admin-only Create New Category button & inline input */}
                {isAdmin && (
                  showAddMediaCategoryInput ? (
                    <div className="inline-flex items-center gap-1 p-0.5 pl-2.5 rounded-lg bg-white dark:bg-slate-900 border border-orange-400 shadow-xs shrink-0">
                      <input
                        type="text"
                        autoFocus
                        maxLength={50}
                        value={newMediaCategoryName}
                        onChange={(e) => setNewMediaCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMediaCategory(false);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setShowAddMediaCategoryInput(false);
                            setNewMediaCategoryName('');
                          }
                        }}
                        disabled={isAddingMediaCategory}
                        placeholder="Nama kategori baru..."
                        className="w-32 bg-transparent text-[11px] font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isAddingMediaCategory || !newMediaCategoryName.trim()}
                        onClick={() => handleAddMediaCategory(false)}
                        className="p-1 rounded-md bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 cursor-pointer"
                        title="Simpan kategori baru"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isAddingMediaCategory}
                        onClick={() => {
                          setShowAddMediaCategoryInput(false);
                          setNewMediaCategoryName('');
                        }}
                        className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 cursor-pointer"
                        title="Batal"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleCancelEditMediaCategory();
                        setNewMediaCategoryName('');
                        setShowAddMediaCategoryInput(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border border-dashed border-orange-400/80 dark:border-orange-500/60 bg-orange-50/70 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-500/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      title="Buat kategori media baru"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Kategori Baru</span>
                    </button>
                  )
                )}
              </div>
            </div>
          )
        )}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomBrochureStudio(true)}
            className="self-start sm:self-auto px-3 py-1 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 active:scale-[0.99] text-slate-950 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            title="Buat brosur harga custom dengan pilihan tema, stiker WiFi & foto + hapus background"
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>Custom Brosur</span>
          </button>
        </div>
      </div>

      {/* GALLERY CONTENT */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Memuat galeri media...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-3 p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40">
            {kindFilter === 'template' ? (
              <MessageSquareText className="w-10 h-10 text-slate-400" />
            ) : (
              <FolderOpen className="w-10 h-10 text-slate-400" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {kindFilter === 'template'
                  ? 'Belum ada template di kategori ini'
                  : 'Belum ada media di kategori ini'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {kindFilter === 'template'
                  ? 'Tambahkan template teks promo, pengingat tagihan, atau follow up—bisa dilengkapi gambar upload atau link agar siap salin dan kirim.'
                  : isAdmin
                    ? 'Upload gambar brosur promo, video pendek, atau file PDF agar selalu siap diunduh dan dibagikan ke pelanggan.'
                    : 'Belum ada media yang tersedia di kategori ini.'}
              </p>
            </div>
            {(kindFilter === 'template' || isAdmin) && (
              <div className="flex items-center gap-2 mt-1">
                {kindFilter === 'template' ? (
                  <button
                    type="button"
                    onClick={openCreateTemplateModal}
                    className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Template Baru</span>
                  </button>
                ) : (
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
                )}
              </div>
            )}
          </div>
        ) : (
          (() => {
            const renderMediaCard = (
              item: MediaItem,
              idx: number,
              sectionPos?: number,
              sectionTotal?: number
            ) => {
              const isTemplate = item.kind === 'template';
              const tplCat = isTemplate ? normalizeTemplateCategory(item.category) : null;
              const tplColors = tplCat ? getTemplateCategoryColor(tplCat) : null;
              const {
                variants: brochureVariants,
                activeVariant,
                activeUrl,
              } = getActiveBrochureVariant(item);
              const isReorderableCard =
                canReorderMedia &&
                typeof sectionPos === 'number' &&
                typeof sectionTotal === 'number' &&
                sectionTotal > 1;
              const isBeingDragged = draggingCardId === item.id;
              const isValidDropTarget =
                isReorderableCard &&
                dragOverCardId === item.id &&
                draggingCardId !== null &&
                draggingCardId !== item.id &&
                draggingCardKind === item.kind;

              return (
                <article
                  key={item.id}
                  draggable={isReorderableCard && editingId !== item.id && !isSavingOrder}
                  onDragStart={(e) => {
                    if (!isReorderableCard || editingId === item.id || isSavingOrder) {
                      e.preventDefault();
                      return;
                    }
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', item.id);
                    setDraggingCardId(item.id);
                    setDraggingCardKind(item.kind);
                    setDragOverCardId(null);
                  }}
                  onDragOver={(e) => {
                    if (!isReorderableCard || !draggingCardId || draggingCardKind !== item.kind) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverCardId !== item.id) {
                      setDragOverCardId(item.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (dragOverCardId === item.id && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setDragOverCardId(null);
                    }
                  }}
                  onDrop={(e) => {
                    if (!isReorderableCard || !draggingCardId || draggingCardKind !== item.kind) {
                      return;
                    }
                    e.preventDefault();
                    e.stopPropagation();
                    const sourceId = draggingCardId;
                    setDraggingCardId(null);
                    setDraggingCardKind(null);
                    setDragOverCardId(null);
                    if (sourceId && sourceId !== item.id) {
                      void reorderWithinSameKind(item.kind, sourceId, item.id);
                    }
                  }}
                  onDragEnd={() => {
                    setDraggingCardId(null);
                    setDraggingCardKind(null);
                    setDragOverCardId(null);
                  }}
                  onClick={() => {
                    setActiveIndex(idx);
                    setZoom(1);
                  }}
                  className={`group rounded-2xl bg-white dark:bg-slate-900 border overflow-hidden shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col ${
                    isBeingDragged
                      ? 'opacity-45 scale-[0.98] border-orange-400 ring-2 ring-orange-400/50'
                      : isValidDropTarget
                        ? 'border-orange-500 ring-2 ring-orange-500 shadow-lg scale-[1.02]'
                        : 'border-slate-200 dark:border-slate-800 hover:border-orange-400/60'
                  }`}
                >
                  {/* Thumbnail Preview */}
                  <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                    {isReorderableCard && (
                      <>
                        {/* Admin drag handle + position badge */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2 left-2 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/75 backdrop-blur-sm border border-white/15 text-white text-[10px] font-bold shadow-sm cursor-grab active:cursor-grabbing select-none"
                          title="Seret untuk mengubah posisi urutan"
                        >
                          <GripVertical className="w-3 h-3 text-orange-400 shrink-0" />
                          <span className="tabular-nums">#{sectionPos + 1}</span>
                        </div>

                        {/* Quick left / right order nudge buttons */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute top-2 right-2 z-20 inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950/75 backdrop-blur-sm border border-white/15 shadow-sm"
                        >
                          <button
                            type="button"
                            disabled={sectionPos === 0 || isSavingOrder}
                            onClick={(e) => handleNudgeCardOrder(item, -1, e)}
                            className="p-1 rounded-md text-white hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title="Geser ke kiri (lebih awal)"
                            aria-label="Geser ke kiri"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={sectionPos === sectionTotal - 1 || isSavingOrder}
                            onClick={(e) => handleNudgeCardOrder(item, 1, e)}
                            className="p-1 rounded-md text-white hover:bg-white/20 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            title="Geser ke kanan (lebih akhir)"
                            aria-label="Geser ke kanan"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                    {item.kind === 'image' &&
                      (editingId === item.id ? editingIsNew : Boolean(item.isNew)) && (
                        <div
                          className={`absolute z-20 pointer-events-none select-none ${
                            isReorderableCard ? 'bottom-2 left-2' : 'top-2 left-2'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white text-[11px] font-black tracking-wide shadow-md ring-1 ring-white/70">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>New!!!</span>
                          </span>
                        </div>
                      )}
                    {isTemplate ? (
                      item.url ? (
                        <img
                          src={item.url}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950">
                          <div className={`h-1.5 w-full shrink-0 ${tplColors?.bar || 'bg-orange-500'}`} />
                          <div className="flex-1 p-2.5 flex flex-col gap-1.5 overflow-hidden">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold truncate">
                              <MessageSquareText
                                className={`w-3.5 h-3.5 shrink-0 ${tplColors?.text || 'text-orange-500'}`}
                              />
                              <span className={`truncate ${tplColors?.text || 'text-orange-600'}`}>
                                {tplCat}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line line-clamp-5 break-words">
                              {item.templateText}
                            </p>
                          </div>
                        </div>
                      )
                    ) : item.kind === 'image' ? (
                      <img
                        src={activeUrl}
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
                          <div className="w-10 h-10 rounded-full bg-white/90 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                            <Play className="w-4 h-4 fill-slate-950 ml-0.5" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 p-3">
                        <FileText className="w-8 h-8 text-orange-500" />
                        <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 uppercase">
                          {item.fileName.split('.').pop() || 'FILE'}
                        </span>
                      </div>
                    )}

                    {/* Hover scrim hint */}
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between text-white text-[11px] font-semibold">
                      <span className="truncate">{isTemplate ? 'Lihat lengkap' : 'Perbesar'}</span>
                      <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                    </div>
                  </div>

                  {/* Details + Actions */}
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div className="min-w-0">
                      {!isTemplate && isAdmin && editingId === item.id ? (
                        <form
                          onSubmit={(e) => handleSaveRename(item, e)}
                          onClick={(e) => e.stopPropagation()}
                          className="space-y-1.5"
                        >
                          <div className="flex items-center gap-1">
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
                              className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-orange-400 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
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
                            <div className="flex flex-wrap gap-1">
                              {allMediaCategories.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={() => setEditingCategory(cat)}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                    editingCategory.toLowerCase() === cat.toLowerCase()
                                      ? 'bg-orange-500 text-slate-950 border-orange-500'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  {cat}
                                </button>
                              ))}
                            </div>
                          )}

                          {item.kind === 'image' && (
                            <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                  Tag Brosur Baru
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingIsNew((prev) => !prev)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${
                                    editingIsNew
                                      ? 'bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white border-rose-500 shadow-xs'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400'
                                  }`}
                                  title="Aktifkan atau matikan tag New!!! di preview brosur"
                                >
                                  <Sparkles className="w-2.5 h-2.5 shrink-0" />
                                  <span>{editingIsNew ? 'New!!! Aktif' : 'Kasih Tag New!!!'}</span>
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                  Warna Brosur (Opsional)
                                </span>
                              {editingColorVariants.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {editingColorVariants.map((variant) => (
                                    <span
                                      key={variant.id}
                                      className="inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                                    >
                                      <span
                                        style={{ backgroundColor: variant.color }}
                                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                      />
                                      <span>{variant.label}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => handleRemoveEditingColorVariant(variant.id, e)}
                                        className="p-0.5 rounded-full hover:bg-rose-500/20 hover:text-rose-500 cursor-pointer"
                                        title={`Hapus tema ${variant.label}`}
                                      >
                                        <X className="w-2.5 h-2.5" />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                              <div className="flex items-center gap-1 flex-wrap">
                                {BROCHURE_COLOR_PRESETS.map((preset) => (
                                  <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                      setNewVariantColor(preset.color);
                                      setNewVariantLabel(preset.label);
                                    }}
                                    style={{ backgroundColor: preset.color }}
                                    title={preset.label}
                                    className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                                      newVariantColor.toLowerCase() === preset.color.toLowerCase()
                                        ? 'border-white dark:border-slate-900 ring-2 ring-slate-900 dark:ring-white scale-110'
                                        : 'border-black/20 opacity-80 hover:opacity-100'
                                    }`}
                                  />
                                ))}
                              </div>
                              <div className="flex items-center gap-1">
                                <input
                                  ref={editVariantFileInputRef}
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                                  multiple
                                  onChange={(e) => {
                                    handleUploadEditVariantFiles(item, e.target.files);
                                    e.target.value = '';
                                  }}
                                  className="hidden"
                                />
                                <input
                                  type="url"
                                  value={newVariantUrl}
                                  onChange={(e) => setNewVariantUrl(e.target.value)}
                                  disabled={isUploadingEditVariant}
                                  placeholder={`Link gambar ${newVariantLabel}...`}
                                  className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500/50"
                                />
                                <button
                                  type="button"
                                  disabled={isUploadingEditVariant || isRenaming}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    editVariantFileInputRef.current?.click();
                                  }}
                                  className="px-1.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-orange-500 hover:text-slate-950 text-slate-700 dark:text-slate-200 text-[10px] font-bold cursor-pointer shrink-0 disabled:opacity-50 flex items-center justify-center"
                                  title="Upload file gambar warna (bisa pilih banyak)"
                                >
                                  <Upload className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isUploadingEditVariant || isRenaming}
                                  onClick={handleAddEditingColorVariant}
                                  className="px-2 py-1 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-orange-500 hover:text-slate-950 text-white text-[10px] font-bold cursor-pointer shrink-0 disabled:opacity-50"
                                  title="Tambah warna dari link"
                                >
                                  +
                                </button>
                              </div>
                              </div>
                            </div>
                          )}
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-1.5">
                          <h2
                            className="text-xs font-bold leading-snug text-slate-900 dark:text-white line-clamp-2 min-h-[2rem] break-words"
                            title={item.title}
                          >
                            {item.title}
                          </h2>
                          {!isTemplate && isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => handleStartRename(item, e)}
                              className="p-1 -mt-0.5 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer shrink-0"
                              title={
                                item.kind === 'video'
                                  ? 'Edit judul'
                                  : 'Edit judul, kategori & warna brosur'
                              }
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      {isTemplate && item.url && item.templateText && (
                        <p className="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-400 line-clamp-2 whitespace-pre-line break-words">
                          {item.templateText}
                        </p>
                      )}

                      {isTemplate && item.templateNote && (
                        <div className="mt-1.5 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 flex items-start gap-1.5">
                          <StickyNote className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <p className="text-[11px] leading-snug text-amber-900 dark:text-amber-200 line-clamp-2 break-words">
                            {item.templateNote}
                          </p>
                        </div>
                      )}

                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          {isTemplate ? (
                            <>
                              <span className={`font-semibold truncate ${tplColors?.text || 'text-orange-600'}`}>
                                {tplCat}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.url ? 'Teks + Gambar' : 'Teks'}</span>
                            </>
                          ) : (
                            <>
                              {item.kind === 'video' ? (
                                <span className="font-semibold text-slate-600 dark:text-slate-300">
                                  Video
                                </span>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    getMediaCategoryColor(normalizeMediaCategory(item.category, item.title)).text
                                  }`}
                                >
                                  {normalizeMediaCategory(item.category, item.title)}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums truncate">{formatFileSize(item.size)}</span>
                            </>
                          )}
                        </div>

                        {brochureVariants.length > 1 && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="ml-auto flex items-center gap-1.5 shrink-0"
                            title="Pilih warna brosur"
                          >
                            {brochureVariants.map((variant) => {
                              const isSelected = activeVariant?.id === variant.id;
                              return (
                                <button
                                  key={variant.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedVariantByItemId((prev) => ({
                                      ...prev,
                                      [item.id]: variant.id,
                                    }));
                                  }}
                                  style={{ backgroundColor: variant.color }}
                                  title={`Tema ${variant.label}`}
                                  aria-label={`Pilih warna brosur ${variant.label}`}
                                  className={`w-3.5 h-3.5 rounded-full transition-all cursor-pointer border ${
                                    isSelected
                                      ? 'border-white dark:border-slate-900 ring-2 ring-slate-900 dark:ring-white scale-110 shadow-xs'
                                      : 'border-black/20 dark:border-white/30 opacity-80 hover:opacity-100 hover:scale-110'
                                  }`}
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {isTemplate ? (
                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={(e) => handleCopyTemplateText(item, e)}
                          className={`flex-1 min-w-0 min-h-[34px] px-2.5 py-1.5 rounded-xl font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            copiedId === item.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-400 text-white dark:text-slate-950'
                          }`}
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{copiedId === item.id ? 'Tersalin' : 'Salin Teks'}</span>
                        </button>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => openEditTemplateModal(item, e)}
                            className="min-h-[34px] min-w-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-orange-500/20 text-slate-600 hover:text-orange-600 dark:text-slate-300 dark:hover:text-orange-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Edit template"
                            aria-label="Edit template"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {item.url && (
                          <button
                            type="button"
                            onClick={(e) => handleDownload(item, e)}
                            className="min-h-[34px] min-w-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Download gambar template"
                            aria-label="Download gambar template"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => handleDelete(item, e)}
                            className="min-h-[34px] min-w-[34px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Hapus template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {item.kind === 'image' ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => handleDownload(item, e)}
                              className="min-h-[34px] min-w-[30px] px-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-600 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-xs"
                              title="Download media"
                              aria-label="Download media"
                            >
                              <Download className="w-3.5 h-3.5 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingContactItem(item);
                              }}
                              className="flex-1 min-w-0 min-h-[34px] px-1.5 py-1 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-400 text-white dark:text-slate-950 font-bold text-[10px] leading-[1.15] tracking-tight flex items-center justify-center gap-1 transition-colors cursor-pointer text-center"
                              title="Tambah nama & nomor HP ke brosur"
                            >
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>Tambah Nomor HP</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => handleDownload(item, e)}
                            className="flex-1 min-w-0 min-h-[34px] px-2.5 py-1.5 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-400 text-white dark:text-slate-950 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            title="Download media"
                          >
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">Download</span>
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => handleDelete(item, e)}
                            className="min-h-[34px] min-w-[30px] px-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title="Hapus media"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            };

            if (kindFilter === 'all') {
              const sections = [
                {
                  key: 'image',
                  label: 'Gambar',
                  Icon: ImageIcon,
                  accent: 'text-orange-500',
                  entries: filteredItems
                    .map((item, idx) => ({ item, idx }))
                    .filter(({ item }) => item.kind === 'image'),
                },
                {
                  key: 'video',
                  label: 'Video',
                  Icon: Film,
                  accent: 'text-blue-500',
                  entries: filteredItems
                    .map((item, idx) => ({ item, idx }))
                    .filter(({ item }) => item.kind === 'video'),
                },
                {
                  key: 'template',
                  label: 'Template',
                  Icon: MessageSquareText,
                  accent: 'text-emerald-500',
                  entries: filteredItems
                    .map((item, idx) => ({ item, idx }))
                    .filter(({ item }) => item.kind === 'template'),
                },
              ].filter((section) => section.entries.length > 0);

              return (
                <div className="space-y-6">
                  {sections.map((section, sIdx) => {
                    const SectionIcon = section.Icon;
                    return (
                      <section
                        key={section.key}
                        className={
                          sIdx > 0
                            ? 'pt-5 border-t border-slate-200 dark:border-slate-800'
                            : ''
                        }
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <SectionIcon className={`w-4 h-4 shrink-0 ${section.accent}`} />
                            <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                              {section.label}
                            </h3>
                            <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                              ({section.entries.length})
                            </span>
                          </div>
                          {canReorderMedia && section.entries.length > 1 && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              <GripVertical className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                              <span>
                                {isSavingOrder
                                  ? 'Menyimpan urutan...'
                                  : 'Seret kartu atau pakai panah untuk atur urutan'}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                          {section.entries.map(({ item, idx }, sectionPos) =>
                            renderMediaCard(item, idx, sectionPos, section.entries.length)
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                {filteredItems.map((item, idx) =>
                  renderMediaCard(item, idx, idx, filteredItems.length)
                )}
                {kindFilter === 'template' && (
                  <button
                    type="button"
                    onClick={openCreateTemplateModal}
                    className="min-h-[200px] rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-500 dark:hover:border-orange-400 bg-white/60 dark:bg-slate-900/40 hover:bg-orange-500/5 flex flex-col items-center justify-center gap-2 p-4 text-center transition-all cursor-pointer group"
                  >
                    <span className="w-10 h-10 rounded-xl bg-orange-500 group-hover:bg-orange-400 text-slate-950 flex items-center justify-center shadow-xs transition-transform group-hover:scale-105">
                      <Plus className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                      Tambah Template Baru
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Tulis teks, note & gambar
                    </span>
                  </button>
                )}
              </div>
            );
          })()
        )}
      </div>

      {/* TOAST FEEDBACK */}
      {feedback && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shadow-xl flex items-center gap-2 whitespace-nowrap max-w-[90vw]">
          <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span className="truncate">{feedback}</span>
        </div>
      )}

      {/* UPLOAD MODAL (Admin only) */}
      {isAdmin && showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simpan ke Media Promo"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isSaving) handleConfirmUpload();
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Simpan ke Media Promo
              </h2>
              <button
                type="button"
                disabled={isSaving}
                onClick={closeUploadModal}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              {allPendingAreImages && (
                <input
                  ref={extraUploadInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  multiple
                  onChange={(e) => {
                    handleAddExtraUploadImages(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              )}

              {allPendingAreImages && uploadColorImages.length > 1 && (
                <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setUploadGroupAsColors(true)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      uploadGroupAsColors
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    1 Brosur ({uploadColorImages.length} Warna)
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setUploadGroupAsColors(false)}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      !uploadGroupAsColors
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    Terpisah ({uploadColorImages.length} Brosur)
                  </button>
                </div>
              )}

              {allPendingAreImages && isMultiColorUploadMode ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {uploadColorImages.length > 1
                        ? `Gambar & Tema Warna (${uploadColorImages.length})`
                        : 'Gambar Brosur'}
                    </span>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => extraUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-500/12 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Warna Lain</span>
                    </button>
                  </div>

                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 space-y-2 max-h-56 overflow-y-auto">
                    {uploadColorImages.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                      >
                        <img
                          src={entry.previewUrl}
                          alt={entry.file.name}
                          className="w-11 h-14 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {idx === 0 && uploadColorImages.length > 1 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 text-[9px] font-bold shrink-0">
                                Utama
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {entry.file.name}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0 ml-auto">
                              {formatFileSize(entry.file.size)}
                            </span>
                          </div>

                          {uploadColorImages.length > 1 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                {entry.label}:
                              </span>
                              {BROCHURE_COLOR_PRESETS.map((preset) => {
                                const isChosen =
                                  entry.color.toLowerCase() === preset.color.toLowerCase();
                                return (
                                  <button
                                    key={preset.label}
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      handleSelectUploadImageColor(
                                        entry.id,
                                        preset.color,
                                        preset.label
                                      )
                                    }
                                    style={{ backgroundColor: preset.color }}
                                    title={`Pilih warna ${preset.label}`}
                                    aria-label={`Pilih warna ${preset.label}`}
                                    className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                                      isChosen
                                        ? 'border-white dark:border-slate-900 ring-2 ring-slate-900 dark:ring-white scale-110'
                                        : 'border-black/20 opacity-75 hover:opacity-100 hover:scale-105'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          )}
                        </div>
                        {uploadColorImages.length > 1 && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleRemoveUploadColorImage(entry.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                            title="Hapus gambar ini"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {uploadColorImages.length === 1 && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => extraUploadInputRef.current?.click()}
                      className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-500 dark:hover:border-orange-400 bg-slate-50/70 dark:bg-slate-950/50 hover:bg-orange-500/5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Tambah Multiple Gambar untuk Tema Warna Lain (Opsional)</span>
                    </button>
                  )}
                </div>
              ) : (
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
              )}

              {(pendingFiles.length === 1 || isMultiColorUploadMode) && (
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
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Kategori
                    </label>
                    {isAdmin && !showUploadAddCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewMediaCategoryName('');
                          setShowUploadAddCategory(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Kategori Baru</span>
                      </button>
                    )}
                  </div>

                  {showUploadAddCategory && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        autoFocus
                        maxLength={50}
                        value={newMediaCategoryName}
                        onChange={(e) => setNewMediaCategoryName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMediaCategory(true);
                          }
                        }}
                        placeholder="Nama kategori baru..."
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-orange-400 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isAddingMediaCategory || !newMediaCategoryName.trim()}
                        onClick={() => handleAddMediaCategory(true)}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowUploadAddCategory(false);
                          setNewMediaCategoryName('');
                        }}
                        className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {allMediaCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setUploadCategory(cat)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          uploadCategory.toLowerCase() === cat.toLowerCase()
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

              {hasImagePending && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Tandai Brosur Baru
                      </span>
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white text-[10px] font-black">
                        New!!!
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Tampilkan badge New!!! di preview brosur (manual)
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={uploadIsNew}
                    onClick={() => setUploadIsNew((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      uploadIsNew
                        ? 'bg-gradient-to-r from-rose-600 to-orange-500'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    title={uploadIsNew ? 'Matikan tag New!!!' : 'Aktifkan tag New!!!'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                        uploadIsNew ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900">
              <button
                type="button"
                disabled={isSaving}
                onClick={closeUploadModal}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSaving
                  ? 'Menyimpan...'
                  : allPendingAreImages && uploadGroupAsColors && uploadColorImages.length > 1
                    ? `Simpan Brosur (${uploadColorImages.length} Warna)`
                    : `Simpan (${pendingFiles.length})`}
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
              {activeItem.kind !== 'template' && isAdmin && editingId === activeItem.id ? (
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
                    <div className="flex flex-wrap items-center gap-1 bg-white/10 p-1 rounded-xl">
                      {allMediaCategories.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEditingCategory(cat)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            editingCategory.toLowerCase() === cat.toLowerCase()
                              ? 'bg-orange-500 text-slate-950'
                              : 'text-white/80 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  )}
                  {activeItem.kind === 'image' && (
                    <button
                      type="button"
                      onClick={() => setEditingIsNew((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer shrink-0 ${
                        editingIsNew
                          ? 'bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white border-rose-400 shadow-sm'
                          : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20 hover:text-white'
                      }`}
                      title="Aktifkan atau matikan tag New!!!"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>New!!!</span>
                    </button>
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
                  {activeItem.kind === 'image' && activeItem.isNew && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-rose-600 via-red-500 to-orange-500 text-white text-[11px] font-black tracking-wide shadow-sm ring-1 ring-white/50 shrink-0">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>New!!!</span>
                    </span>
                  )}
                  <h2 className="text-sm sm:text-base font-bold truncate">{activeItem.title}</h2>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={(e) => handleStartRename(activeItem, e)}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0"
                      title={
                        activeItem.kind === 'template'
                          ? 'Edit template'
                          : activeItem.kind === 'video'
                            ? 'Edit judul'
                            : 'Edit judul & kategori'
                      }
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-white/70 mt-0.5">
                {activeItem.kind === 'template' ? (
                  <>
                    <span
                      className={`font-semibold ${
                        getTemplateCategoryColor(normalizeTemplateCategory(activeItem.category))
                          .lightText
                      }`}
                    >
                      Template {normalizeTemplateCategory(activeItem.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeItem.url ? 'Teks + Gambar' : 'Teks'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateShort(activeItem.createdAt)}</span>
                  </>
                ) : (
                  <>
                    {activeItem.kind === 'video' ? (
                      <span className="font-semibold text-white/90">Video</span>
                    ) : (
                      <span
                        className={`font-semibold ${
                          getMediaCategoryColor(
                            normalizeMediaCategory(activeItem.category, activeItem.title)
                          ).lightText
                        }`}
                      >
                        {normalizeMediaCategory(activeItem.category, activeItem.title)}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFileSize(activeItem.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateShort(activeItem.createdAt)}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(() => {
                const { variants: activeVariants, activeVariant: currentVariant } =
                  getActiveBrochureVariant(activeItem);
                if (activeVariants.length <= 1) return null;
                return (
                  <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/10 border border-white/15">
                    <span className="text-[11px] font-semibold text-white/75 hidden sm:inline">
                      Warna:
                    </span>
                    {activeVariants.map((variant) => {
                      const isSelected = currentVariant?.id === variant.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() =>
                            setSelectedVariantByItemId((prev) => ({
                              ...prev,
                              [activeItem.id]: variant.id,
                            }))
                          }
                          style={{ backgroundColor: variant.color }}
                          title={`Tema ${variant.label}`}
                          aria-label={`Pilih warna brosur ${variant.label}`}
                          className={`w-4 h-4 rounded-full transition-all cursor-pointer border ${
                            isSelected
                              ? 'border-slate-950 ring-2 ring-white scale-115 shadow-sm'
                              : 'border-white/40 opacity-80 hover:opacity-100 hover:scale-110'
                          }`}
                        />
                      );
                    })}
                  </div>
                );
              })()}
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

              {activeItem.kind === 'template' ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => handleCopyTemplateText(activeItem, e)}
                    className={`min-h-[40px] px-3.5 sm:px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors ${
                      copiedId === activeItem.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                    }`}
                  >
                    {copiedId === activeItem.id ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <Copy className="w-4 h-4 shrink-0" />
                    )}
                    <span>{copiedId === activeItem.id ? 'Tersalin!' : 'Salin Teks'}</span>
                  </button>
                  {activeItem.url && (
                    <button
                      type="button"
                      onClick={(e) => handleDownload(activeItem, e)}
                      className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                      title="Download gambar template"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Gambar</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  {activeItem.kind === 'image' ? (
                    <>
                      <button
                        type="button"
                        onClick={(e) => handleDownload(activeItem, e)}
                        className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer shadow-xs"
                        title="Download media"
                        aria-label="Download media"
                      >
                        <Download className="w-4 h-4 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingContactItem(activeItem);
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                        title="Tambah nama & nomor HP ke brosur"
                      >
                        <Phone className="w-4 h-4 shrink-0" />
                        <span>Tambah Nomor HP</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleDownload(activeItem, e)}
                      className="min-h-[40px] px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Download</span>
                    </button>
                  )}
                </>
              )}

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
              className="max-w-full max-h-full flex items-center justify-center w-full"
            >
              {activeItem.kind === 'template' ? (
                <div className="w-full max-w-2xl max-h-[78vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col">
                  {activeItem.url && (
                    <div className="relative bg-slate-950 flex items-center justify-center max-h-[40vh] overflow-hidden border-b border-slate-200 dark:border-slate-800">
                      <img
                        src={activeItem.url}
                        alt={activeItem.title}
                        referrerPolicy="no-referrer"
                        className="max-h-[40vh] w-auto object-contain"
                      />
                    </div>
                  )}

                  <div className="p-4 sm:p-6 space-y-4 overflow-y-auto">
                    {activeItem.templateNote && (
                      <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3.5 flex items-start gap-2.5">
                        <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-0.5">
                          <span className="block text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                            Note
                          </span>
                          <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words text-amber-950 dark:text-amber-100">
                            {activeItem.templateNote}
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4">
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words select-all text-slate-800 dark:text-slate-100">
                        {activeItem.templateText}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleCopyTemplateText(activeItem, e)}
                        className={`flex-1 min-w-[140px] min-h-[42px] px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          copiedId === activeItem.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                        }`}
                      >
                        {copiedId === activeItem.id ? (
                          <Check className="w-4 h-4 shrink-0" />
                        ) : (
                          <Copy className="w-4 h-4 shrink-0" />
                        )}
                        <span>{copiedId === activeItem.id ? 'Teks Tersalin!' : 'Salin Teks'}</span>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => openEditTemplateModal(activeItem, e)}
                          className="min-h-[42px] px-4 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4 shrink-0" />
                          <span>Edit Template</span>
                        </button>
                      )}

                      {activeItem.url && (
                        <button
                          type="button"
                          onClick={(e) => handleDownload(activeItem, e)}
                          className="min-h-[42px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>Download Gambar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : activeItem.kind === 'image' ? (
                <img
                  src={getActiveBrochureVariant(activeItem).activeUrl}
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

      {/* CREATE / EDIT TEMPLATE MODAL */}
      {showTemplateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingTemplate ? 'Edit Template' : 'Tambah Template Baru'}
          onClick={closeTemplateModal}
          className="fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onSubmit={handleSaveTemplate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <MessageSquareText className="w-5 h-5 text-orange-500 shrink-0" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingTemplate ? 'Edit Template' : 'Tambah Template Baru'}
                </h2>
              </div>
              <button
                type="button"
                disabled={isSavingTemplate}
                onClick={closeTemplateModal}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer disabled:opacity-50"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="template-title-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Judul Template
                </label>
                <input
                  id="template-title-input"
                  type="text"
                  autoFocus
                  required
                  maxLength={200}
                  value={templateTitle}
                  onChange={(e) => setTemplateTitle(e.target.value)}
                  disabled={isSavingTemplate}
                  placeholder="Contoh: Promo Internet 100 Mbps / Pengingat Tagihan"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Kategori
                </span>

                <div className="flex flex-wrap gap-2">
                  {allTemplateCategories.map((cat) => {
                    const isSelected = templateCategory.toLowerCase() === cat.toLowerCase();
                    const isCustom = !isDefaultTemplateCategory(cat);
                    const isEditingThis =
                      editingCategoryName !== null &&
                      editingCategoryName.toLowerCase() === cat.toLowerCase();

                    if (isEditingThis) {
                      return (
                        <div
                          key={cat}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-orange-400"
                        >
                          <input
                            type="text"
                            autoFocus
                            maxLength={50}
                            value={editingCategoryDraft}
                            onChange={(e) => setEditingCategoryDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleConfirmRenameCategory();
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                handleCancelEditCategory();
                              }
                            }}
                            disabled={isRenamingCategory || isSavingTemplate}
                            className="w-28 bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                            placeholder="Nama kategori..."
                          />
                          <button
                            type="button"
                            disabled={isRenamingCategory || !editingCategoryDraft.trim()}
                            onClick={handleConfirmRenameCategory}
                            className="p-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 cursor-pointer"
                            title="Simpan nama kategori"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isRenamingCategory}
                            onClick={handleCancelEditCategory}
                            className="p-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="Batal"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={cat}
                        className={`inline-flex items-center rounded-xl border transition-colors ${
                          isSelected
                            ? getTemplateCategoryColor(cat).activeBtn
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={isSavingTemplate}
                          onClick={() => setTemplateCategory(cat)}
                          className="pl-3 pr-1.5 py-2 text-xs font-bold cursor-pointer"
                        >
                          {cat}
                        </button>
                        <button
                          type="button"
                          disabled={isSavingTemplate || isAddingCategory}
                          onClick={(e) => handleStartEditCategory(cat, e)}
                          title={`Edit nama kategori ${cat}`}
                          aria-label={`Edit nama kategori ${cat}`}
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            isCustom && isAdmin ? 'mr-0.5' : 'mr-1.5'
                          } ${
                            isSelected
                              ? 'text-current/80 hover:bg-black/15'
                              : 'text-slate-400 hover:text-orange-500 hover:bg-orange-500/10'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        {isCustom && isAdmin && (
                          <button
                            type="button"
                            disabled={isSavingTemplate || isAddingCategory}
                            onClick={(e) => handleDeleteCustomCategory(cat, e)}
                            title={`Hapus kategori ${cat}`}
                            aria-label={`Hapus kategori ${cat}`}
                            className={`mr-1.5 p-1 rounded-md transition-colors cursor-pointer ${
                              isSelected
                                ? 'text-current/80 hover:bg-black/15'
                                : 'text-slate-400 hover:text-rose-500 hover:bg-rose-500/10'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {!showAddCategoryInput && (
                    <button
                      type="button"
                      disabled={isSavingTemplate}
                      onClick={() => {
                        setShowAddCategoryInput(true);
                        setNewCategoryName('');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-bold border border-dashed border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-orange-500 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-500/5 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Baru</span>
                    </button>
                  )}
                </div>

                {showAddCategoryInput && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <input
                      type="text"
                      autoFocus
                      maxLength={50}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTemplateCategory();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setShowAddCategoryInput(false);
                          setNewCategoryName('');
                        }
                      }}
                      disabled={isAddingCategory || isSavingTemplate}
                      placeholder="Nama kategori baru (misal: Gangguan, Pemasangan...)"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-orange-400 dark:border-orange-500/70 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                    />
                    <button
                      type="button"
                      disabled={isAddingCategory || isSavingTemplate || !newCategoryName.trim()}
                      onClick={handleAddTemplateCategory}
                      className="px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isAddingCategory ? '...' : 'Simpan'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isAddingCategory}
                      onClick={() => {
                        setShowAddCategoryInput(false);
                        setNewCategoryName('');
                      }}
                      className="p-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                      title="Batal"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="template-body-input"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Isi Teks Template
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {templateText.length} karakter
                  </span>
                </div>
                <textarea
                  id="template-body-input"
                  rows={6}
                  required
                  value={templateText}
                  onChange={(e) => setTemplateText(e.target.value)}
                  disabled={isSavingTemplate}
                  placeholder={
                    'Halo Kak, ada promo spesial Oxygen bulan ini...\n\nAtau tulis format pengingat tagihan, follow up pelanggan, dll.'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="template-note-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>Note / Catatan (Opsional)</span>
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {templateNote.length}/500
                  </span>
                </div>
                <textarea
                  id="template-note-input"
                  rows={2}
                  maxLength={500}
                  value={templateNote}
                  onChange={(e) => setTemplateNote(e.target.value)}
                  disabled={isSavingTemplate}
                  placeholder="Catatan pengingat (tidak ikut tersalin), misal: Ganti nama & jam pembayaran sebelum kirim..."
                  className="w-full px-3.5 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-amber-200/50 focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-y"
                />
              </div>

              {/* Optional Image Attachment: Upload File OR Link URL */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Gambar Pendukung (Opsional)
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      disabled={isSavingTemplate}
                      onClick={() => {
                        setTemplateImageMode('upload');
                        setTemplateImageUrlError(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                        templateImageMode === 'upload'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      <span>Upload</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSavingTemplate}
                      onClick={() => {
                        setTemplateImageMode('link');
                        setTemplateImageUrlError(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                        templateImageMode === 'link'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      <span>Link URL</span>
                    </button>
                  </div>
                </div>

                <input
                  ref={templateImageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={(e) => {
                    handleTemplateImageChange(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                {templateImageMode === 'link' ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Link2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          type="url"
                          value={templateImageUrlInput}
                          onChange={(e) => {
                            setTemplateImageUrlInput(e.target.value);
                            setTemplateImageUrlError(false);
                            setTemplateRemoveImage(false);
                          }}
                          disabled={isSavingTemplate}
                          placeholder="https://i.imgur.com/contoh-brosur.jpg"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                        />
                      </div>
                      {templateImageUrlInput.trim() && (
                        <button
                          type="button"
                          disabled={isSavingTemplate}
                          onClick={handleRemoveTemplateImage}
                          className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 cursor-pointer shrink-0"
                          title="Hapus link gambar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {templateImageUrlInput.trim() && (
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                        {templateImageUrlError ? (
                          <div className="p-4 text-center text-xs text-rose-500">
                            Preview gambar tidak dapat dimuat dari link tersebut. Pastikan link mengarah langsung ke file gambar (JPG/PNG/WebP).
                          </div>
                        ) : (
                          <div className="relative aspect-[16/9] bg-slate-900/5 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                            <img
                              src={templateImageUrlInput.trim()}
                              alt="Preview link gambar template"
                              referrerPolicy="no-referrer"
                              onError={() => setTemplateImageUrlError(true)}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : templateImagePreview ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                    <div className="relative aspect-[16/9] bg-slate-900/5 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                      <img
                        src={templateImagePreview}
                        alt="Preview gambar template"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2.5 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={isSavingTemplate}
                        onClick={() => templateImageInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Ganti Gambar</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingTemplate}
                        onClick={handleRemoveTemplateImage}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Gambar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSavingTemplate}
                    onClick={() => templateImageInputRef.current?.click()}
                    className="w-full py-4 px-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-orange-400 dark:hover:border-orange-500 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
                  >
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span>Upload Gambar Brosur / Pendukung (Opsional)</span>
                  </button>
                )}
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
              <button
                type="button"
                disabled={isSavingTemplate}
                onClick={closeTemplateModal}
                className="flex-1 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingTemplate || !templateTitle.trim() || !templateText.trim()}
                className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isSavingTemplate
                  ? 'Menyimpan...'
                  : editingTemplate
                    ? 'Simpan Perubahan'
                    : 'Simpan Template'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BROCHURE WHATSAPP CONTACT EDITOR MODAL */}
      {editingContactItem && (
        <BrochureContactEditor
          item={editingContactItem}
          selectedVariantId={selectedVariantByItemId[editingContactItem.id]}
          onSelectVariant={(variantId) =>
            setSelectedVariantByItemId((prev) => ({
              ...prev,
              [editingContactItem.id]: variantId,
            }))
          }
          onClose={() => setEditingContactItem(null)}
          onNotify={showFeedback}
        />
      )}

      {/* CUSTOM BROCHURE STUDIO MODAL */}
      {showCustomBrochureStudio && (
        <CustomBrochureStudio
          mediaCategories={allMediaCategories}
          defaultCategory={categoryFilter !== 'all' ? categoryFilter : 'Promo'}
          onClose={() => setShowCustomBrochureStudio(false)}
          onSavedToMedia={(newItem) => {
            setItems((prev) => [newItem, ...prev]);
            if (kindFilter === 'video' || kindFilter === 'template') {
              setKindFilter('image');
            }
          }}
          onNotify={showFeedback}
        />
      )}
    </div>
  );
};
