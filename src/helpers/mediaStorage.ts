import { supabase } from '../lib/supabase';

export type MediaKind = 'image' | 'video' | 'document' | 'template';
export type MediaCategory = string;
export type TemplateCategory = string;

export const DEFAULT_MEDIA_CATEGORIES: string[] = ['Promo', 'Reguler'];

export const TEMPLATE_CATEGORIES: string[] = [
  'Promo',
  'Tagihan',
  'Follow Up',
  'Lainnya',
];

export const TEMPLATE_MIME_TYPE = 'text/oxykal-template';
const LOCAL_TEMPLATE_CATEGORIES_KEY = 'oxykal_custom_template_categories_v1';
const LOCAL_TEMPLATE_RENAMES_KEY = 'oxykal_template_category_renames_v1';
const LOCAL_MEDIA_CATEGORIES_KEY = 'oxykal_custom_media_categories_v1';
const MEDIA_CATEGORY_DB_PREFIX = '__media__:';
const LOCAL_MEDIA_COLORS_KEY = 'oxykal_media_color_variants_v1';

export interface MediaColorVariant {
  id: string;
  label: string;
  color: string;
  url: string;
}

export function normalizeDirectImageUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    // Convert imgur.com/XXXX.jpg -> i.imgur.com/XXXX.jpg for direct CORS-friendly loading
    if ((host === 'imgur.com' || host === 'www.imgur.com') && /^\/[a-zA-Z0-9]+\.(jpg|jpeg|png|webp|gif)$/i.test(parsed.pathname)) {
      return `https://i.imgur.com${parsed.pathname}`;
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

interface StoredColorVariantsPayload {
  __oxykalColors: 1;
  baseColor?: string;
  baseLabel?: string;
  variants?: MediaColorVariant[];
  isNew?: boolean;
}

function readLocalMediaColorsMap(): Record<string, StoredColorVariantsPayload> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_MEDIA_COLORS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredColorVariantsPayload>;
  } catch {
    return {};
  }
}

function writeLocalMediaColorsEntry(itemId: string, payload: StoredColorVariantsPayload | null): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalMediaColorsMap();
    if (payload) {
      map[itemId] = payload;
    } else {
      delete map[itemId];
    }
    window.localStorage.setItem(LOCAL_MEDIA_COLORS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function parseColorVariantsNote(raw?: string | null): StoredColorVariantsPayload | null {
  const value = (raw || '').trim();
  if (!value || !value.startsWith('{') || !value.includes('"__oxykalColors"')) return null;
  try {
    const parsed = JSON.parse(value);
    if (parsed && parsed.__oxykalColors === 1) {
      const hasVariantsArray = Array.isArray(parsed.variants);
      const cleanVariants: MediaColorVariant[] | undefined = hasVariantsArray
        ? parsed.variants
            .filter(
              (v: unknown): v is MediaColorVariant =>
                Boolean(v) &&
                typeof v === 'object' &&
                typeof (v as MediaColorVariant).url === 'string' &&
                (v as MediaColorVariant).url.trim().length > 0
            )
            .map((v: MediaColorVariant, idx: number) => ({
              id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `var-${idx + 1}`,
              label: typeof v.label === 'string' && v.label.trim() ? v.label.trim().slice(0, 30) : `Warna ${idx + 1}`,
              color: typeof v.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.color.trim()) ? v.color.trim() : '#F97316',
              url: normalizeDirectImageUrl(v.url),
            }))
        : undefined;
      return {
        __oxykalColors: 1,
        ...(typeof parsed.baseColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.baseColor.trim())
          ? { baseColor: parsed.baseColor.trim() }
          : {}),
        ...(typeof parsed.baseLabel === 'string' && parsed.baseLabel.trim()
          ? { baseLabel: parsed.baseLabel.trim().slice(0, 30) }
          : {}),
        ...(cleanVariants !== undefined ? { variants: cleanVariants } : {}),
        ...(typeof parsed.isNew === 'boolean' ? { isNew: parsed.isNew } : {}),
      };
    }
  } catch {
    // ignore malformed note JSON
  }
  return null;
}

function sanitizeBrochureColorVariants(variants: MediaColorVariant[]): MediaColorVariant[] {
  const result: MediaColorVariant[] = [];
  const seenUrls = new Set<string>();
  const seenColors = new Set<string>();

  for (const variant of variants) {
    const cleanUrl = normalizeDirectImageUrl(variant.url);
    const cleanColor = /^#[0-9a-fA-F]{6}$/.test((variant.color || '').trim())
      ? variant.color.trim().toUpperCase()
      : '#F97316';
    if (!cleanUrl) continue;
    const urlKey = cleanUrl.toLowerCase();
    const colorKey = cleanColor.toLowerCase();
    if (seenUrls.has(urlKey) || seenColors.has(colorKey)) continue;
    seenUrls.add(urlKey);
    seenColors.add(colorKey);
    result.push({
      id: variant.id,
      label: (variant.label || 'Warna').trim().slice(0, 30),
      color: cleanColor,
      url: cleanUrl,
    });
  }

  return result.length > 1 ? result : [];
}

function getDefaultBrochureColorVariants(title: string, baseUrl: string): MediaColorVariant[] {
  const lower = (title || '').toLowerCase();
  if (
    lower.includes('oxylite') &&
    lower.includes('akhir tahun') &&
    !lower.includes('tanpa') &&
    !lower.includes('20, 30') &&
    !lower.includes('20,30')
  ) {
    return [
      { id: 'default', label: 'Oren', color: '#F97316', url: baseUrl },
      { id: 'ungu', label: 'Ungu', color: '#8B5CF6', url: 'https://i.imgur.com/nBJCvcR.jpg' },
      { id: 'hijau', label: 'Hijau', color: '#22C55E', url: 'https://i.imgur.com/aVF01os.jpg' },
    ];
  }
  if (lower.includes('oxylite') && lower.includes('stream') && lower.includes('desember')) {
    return [
      { id: 'default', label: 'Biru', color: '#4F46E5', url: baseUrl },
      { id: 'oren', label: 'Oren', color: '#F97316', url: 'https://i.imgur.com/E9we7sV.jpg' },
      { id: 'hijau', label: 'Hijau', color: '#22C55E', url: 'https://i.imgur.com/48pn7TM.jpg' },
    ];
  }
  if (lower.includes('stream') && lower.includes('desember') && !lower.includes('oxylite')) {
    return [
      { id: 'default', label: 'Biru', color: '#4F46E5', url: baseUrl },
      { id: 'oren', label: 'Oren', color: '#F97316', url: 'https://i.imgur.com/wX0Wjt3.jpg' },
    ];
  }
  return [];
}

function resolveBrochureColorVariants(
  itemId: string,
  title: string,
  baseUrl: string,
  note?: string | null
): MediaColorVariant[] {
  const dbPayload = parseColorVariantsNote(note);
  const localMap = readLocalMediaColorsMap();
  const localPayload = localMap[itemId] ?? null;
  const payload =
    dbPayload && dbPayload.variants !== undefined
      ? dbPayload
      : localPayload && localPayload.variants !== undefined
        ? localPayload
        : null;
  const defaults = getDefaultBrochureColorVariants(title, baseUrl);
  const defaultBase = defaults.find((v) => v.id === 'default');

  if (payload && payload.variants !== undefined) {
    if (payload.variants.length === 0) return [];
    const hasLegacyPlaceholderBase =
      (!payload.baseColor || payload.baseColor.toLowerCase() === '#4f46e5') &&
      (!payload.baseLabel || payload.baseLabel.toLowerCase() === 'utama');
    const resolvedBaseLabel = hasLegacyPlaceholderBase
      ? defaultBase?.label || 'Oren'
      : payload.baseLabel || defaultBase?.label || 'Oren';
    const resolvedBaseColor = hasLegacyPlaceholderBase
      ? defaultBase?.color || '#F97316'
      : payload.baseColor || defaultBase?.color || '#F97316';

    return sanitizeBrochureColorVariants([
      {
        id: 'default',
        label: resolvedBaseLabel,
        color: resolvedBaseColor,
        url: baseUrl,
      },
      ...payload.variants.filter((v) => v.id !== 'default'),
    ]);
  }

  return sanitizeBrochureColorVariants(defaults);
}

function resolveBrochureIsNew(itemId: string, note?: string | null): boolean {
  const dbPayload = parseColorVariantsNote(note);
  if (dbPayload && typeof dbPayload.isNew === 'boolean') {
    return dbPayload.isNew;
  }
  const localMap = readLocalMediaColorsMap();
  const localPayload = localMap[itemId];
  if (localPayload && typeof localPayload.isNew === 'boolean') {
    return localPayload.isNew;
  }
  return false;
}

export function isDefaultTemplateCategory(category: string): boolean {
  const lower = category.trim().toLowerCase();
  return TEMPLATE_CATEGORIES.some((def) => def.toLowerCase() === lower);
}

export function isDefaultMediaCategory(category: string): boolean {
  const lower = category.trim().toLowerCase();
  return DEFAULT_MEDIA_CATEGORIES.some((def) => def.toLowerCase() === lower);
}

export function normalizeMediaCategory(category?: string, title?: string): MediaCategory {
  const cleaned = (category || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  const lower = cleaned.toLowerCase();
  if (lower === 'reguler') return 'Reguler';
  if (lower === 'promo') return 'Promo';
  if (cleaned) return cleaned;
  const t = (title || '').trim().toLowerCase();
  if (t.includes('reguler')) return 'Reguler';
  return 'Promo';
}

export function normalizeTemplateCategory(category?: string): string {
  const cleaned = (category || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!cleaned) return 'Promo';
  const lower = cleaned.toLowerCase();
  const matchedDefault = TEMPLATE_CATEGORIES.find((def) => def.toLowerCase() === lower);
  if (matchedDefault) return matchedDefault;
  return cleaned;
}

function readCategoryRenameMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_TEMPLATE_RENAMES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
        result[k.trim().toLowerCase()] = v.trim().replace(/\s+/g, ' ').slice(0, 50);
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeCategoryRenameMap(map: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_TEMPLATE_RENAMES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function resolveCategoryRename(name: string, renameMap: Record<string, string>): string {
  let current = normalizeTemplateCategory(name);
  for (let i = 0; i < 6; i += 1) {
    const next = renameMap[current.toLowerCase()];
    if (!next || next.toLowerCase() === current.toLowerCase()) break;
    current = next;
  }
  return current;
}

function readLocalCustomCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_TEMPLATE_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => normalizeTemplateCategory(v));
  } catch {
    return [];
  }
}

function writeLocalCustomCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = categories.filter((c) => !isDefaultTemplateCategory(c));
    window.localStorage.setItem(LOCAL_TEMPLATE_CATEGORIES_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeTemplateCategoryLists(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const clean = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      if (!clean) continue;
      const normalized = normalizeTemplateCategory(clean);
      const key = normalized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(normalized);
      }
    }
  }
  return result;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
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

export async function loadTemplateCategories(): Promise<string[]> {
  const renameMap = readCategoryRenameMap();
  const resolvedDefaults = TEMPLATE_CATEGORIES.map((c) => resolveCategoryRename(c, renameMap));
  const localCustom = readLocalCustomCategories().map((c) => resolveCategoryRename(c, renameMap));
  try {
    const { data, error } = await supabase
      .from('template_categories')
      .select('name')
      .order('created_at', { ascending: true });

    if (error) {
      if (isMissingTableError(error)) {
        return mergeTemplateCategoryLists(resolvedDefaults, localCustom);
      }
      console.warn('Failed loading template_categories:', error.message);
      return mergeTemplateCategoryLists(resolvedDefaults, localCustom);
    }

    const dbNames = Array.isArray(data)
      ? data
          .map((row: { name?: string }) => (typeof row.name === 'string' ? row.name : ''))
          .filter((name) => Boolean(name) && !name.startsWith(MEDIA_CATEGORY_DB_PREFIX))
          .map((name) => resolveCategoryRename(name, renameMap))
      : [];

    const merged = mergeTemplateCategoryLists(resolvedDefaults, dbNames, localCustom);
    writeLocalCustomCategories(merged);
    return merged;
  } catch {
    return mergeTemplateCategoryLists(resolvedDefaults, localCustom);
  }
}

export async function createTemplateCategory(
  rawName: string
): Promise<{ name: string; savedToDatabase: boolean }> {
  const trimmed = rawName.trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!trimmed) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const cleanName = normalizeTemplateCategory(trimmed);

  // If this name had previously been renamed away, clear its stale redirect
  const renameMap = readCategoryRenameMap();
  if (renameMap[cleanName.toLowerCase()]) {
    delete renameMap[cleanName.toLowerCase()];
    writeCategoryRenameMap(renameMap);
  }

  const localBefore = readLocalCustomCategories();
  const nextLocal = mergeTemplateCategoryLists(TEMPLATE_CATEGORIES, localBefore, [cleanName]);
  writeLocalCustomCategories(nextLocal);

  if (isDefaultTemplateCategory(cleanName)) {
    return { name: cleanName, savedToDatabase: true };
  }

  const { error } = await supabase
    .from('template_categories')
    .insert({ name: cleanName });

  if (!error || error.code === '23505') {
    return { name: cleanName, savedToDatabase: true };
  }

  if (isMissingTableError(error)) {
    return { name: cleanName, savedToDatabase: false };
  }

  throw new Error(`Gagal menyimpan kategori ke database: ${error.message}`);
}

export async function renameTemplateCategory(
  oldName: string,
  newRawName: string
): Promise<{ oldName: string; newName: string }> {
  const cleanOld = normalizeTemplateCategory(oldName);
  const cleanNew = newRawName.trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!cleanNew) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  if (cleanOld.toLowerCase() === cleanNew.toLowerCase()) {
    return { oldName: cleanOld, newName: cleanNew };
  }

  // Update local rename map so renamed defaults & custom categories persist cleanly
  const renameMap = readCategoryRenameMap();
  delete renameMap[cleanNew.toLowerCase()];
  renameMap[cleanOld.toLowerCase()] = cleanNew;
  // Also re-point any prior alias that pointed to cleanOld
  for (const [k, v] of Object.entries(renameMap)) {
    if (v.toLowerCase() === cleanOld.toLowerCase()) {
      renameMap[k] = cleanNew;
    }
  }
  writeCategoryRenameMap(renameMap);

  const localBefore = readLocalCustomCategories();
  const nextLocal = mergeTemplateCategoryLists(
    localBefore.map((c) => (c.toLowerCase() === cleanOld.toLowerCase() ? cleanNew : c)),
    [cleanNew]
  );
  writeLocalCustomCategories(nextLocal);

  // 1. Update all existing templates in media_items that use oldName
  const { error: mediaUpdateError } = await supabase
    .from('media_items')
    .update({ category: cleanNew })
    .eq('mime_type', TEMPLATE_MIME_TYPE)
    .ilike('category', cleanOld);

  if (mediaUpdateError) {
    console.warn('Template category media_items rename warning:', mediaUpdateError.message);
  }

  // 2. Try updating template_categories row directly; if RLS blocks UPDATE, insert new + remove old custom
  const { data: updatedRows, error: catUpdateError } = await supabase
    .from('template_categories')
    .update({ name: cleanNew })
    .ilike('name', cleanOld)
    .select('name');

  if (catUpdateError || !Array.isArray(updatedRows) || updatedRows.length === 0) {
    if (!isMissingTableError(catUpdateError)) {
      await supabase.from('template_categories').insert({ name: cleanNew });
      if (!isDefaultTemplateCategory(cleanOld)) {
        await supabase.from('template_categories').delete().ilike('name', cleanOld);
      }
    }
  }

  return { oldName: cleanOld, newName: cleanNew };
}

export async function deleteTemplateCategory(name: string): Promise<void> {
  const cleanName = normalizeTemplateCategory(name);
  if (isDefaultTemplateCategory(cleanName)) {
    throw new Error('Kategori bawaan tidak dapat dihapus.');
  }

  const localBefore = readLocalCustomCategories();
  writeLocalCustomCategories(
    localBefore.filter((c) => c.toLowerCase() !== cleanName.toLowerCase())
  );

  const { error } = await supabase
    .from('template_categories')
    .delete()
    .ilike('name', cleanName);

  if (error && !isMissingTableError(error)) {
    throw new Error(`Gagal menghapus kategori dari database: ${error.message}`);
  }
}

function readLocalCustomMediaCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_MEDIA_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => normalizeMediaCategory(v));
  } catch {
    return [];
  }
}

function writeLocalCustomMediaCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = categories.filter((c) => !isDefaultMediaCategory(c));
    window.localStorage.setItem(LOCAL_MEDIA_CATEGORIES_KEY, JSON.stringify(customOnly));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeMediaCategoryLists(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const clean = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      if (!clean) continue;
      const normalized = normalizeMediaCategory(clean);
      const key = normalized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(normalized);
      }
    }
  }
  return result;
}

export async function loadMediaCategories(): Promise<string[]> {
  const localCustom = readLocalCustomMediaCategories();
  try {
    const { data, error } = await supabase
      .from('template_categories')
      .select('name')
      .order('created_at', { ascending: true });

    if (error) {
      return mergeMediaCategoryLists(DEFAULT_MEDIA_CATEGORIES, localCustom);
    }

    const dbNames = Array.isArray(data)
      ? data
          .map((row: { name?: string }) => (typeof row.name === 'string' ? row.name : ''))
          .filter((name) => name.startsWith(MEDIA_CATEGORY_DB_PREFIX))
          .map((name) => name.slice(MEDIA_CATEGORY_DB_PREFIX.length))
          .filter(Boolean)
      : [];

    const merged = mergeMediaCategoryLists(DEFAULT_MEDIA_CATEGORIES, dbNames, localCustom);
    writeLocalCustomMediaCategories(merged);
    return merged;
  } catch {
    return mergeMediaCategoryLists(DEFAULT_MEDIA_CATEGORIES, localCustom);
  }
}

export async function createMediaCategory(
  rawName: string
): Promise<{ name: string; savedToDatabase: boolean }> {
  const trimmed = rawName.trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!trimmed) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  const cleanName = normalizeMediaCategory(trimmed);
  const localBefore = readLocalCustomMediaCategories();
  const nextLocal = mergeMediaCategoryLists(DEFAULT_MEDIA_CATEGORIES, localBefore, [cleanName]);
  writeLocalCustomMediaCategories(nextLocal);

  if (isDefaultMediaCategory(cleanName)) {
    return { name: cleanName, savedToDatabase: true };
  }

  const { error } = await supabase
    .from('template_categories')
    .insert({ name: `${MEDIA_CATEGORY_DB_PREFIX}${cleanName}` });

  if (!error || error.code === '23505') {
    return { name: cleanName, savedToDatabase: true };
  }

  if (isMissingTableError(error)) {
    return { name: cleanName, savedToDatabase: false };
  }

  return { name: cleanName, savedToDatabase: false };
}

export async function renameMediaCategory(
  oldName: string,
  newRawName: string
): Promise<{ oldName: string; newName: string }> {
  const cleanOld = normalizeMediaCategory(oldName);
  const cleanNew = newRawName.trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!cleanNew) {
    throw new Error('Nama kategori tidak boleh kosong.');
  }
  if (isDefaultMediaCategory(cleanOld)) {
    throw new Error('Kategori bawaan tidak dapat diubah.');
  }
  if (cleanOld.toLowerCase() === cleanNew.toLowerCase()) {
    return { oldName: cleanOld, newName: cleanNew };
  }

  const localBefore = readLocalCustomMediaCategories();
  const nextLocal = mergeMediaCategoryLists(
    localBefore.map((c) => (c.toLowerCase() === cleanOld.toLowerCase() ? cleanNew : c)),
    [cleanNew]
  );
  writeLocalCustomMediaCategories(nextLocal);

  await supabase
    .from('media_items')
    .update({ category: cleanNew })
    .neq('mime_type', TEMPLATE_MIME_TYPE)
    .ilike('category', cleanOld);

  const dbOld = `${MEDIA_CATEGORY_DB_PREFIX}${cleanOld}`;
  const dbNew = `${MEDIA_CATEGORY_DB_PREFIX}${cleanNew}`;
  const { data: updatedRows, error: catUpdateError } = await supabase
    .from('template_categories')
    .update({ name: dbNew })
    .ilike('name', dbOld)
    .select('name');

  if (catUpdateError || !Array.isArray(updatedRows) || updatedRows.length === 0) {
    if (!isMissingTableError(catUpdateError)) {
      await supabase.from('template_categories').insert({ name: dbNew });
      await supabase.from('template_categories').delete().ilike('name', dbOld);
    }
  }

  return { oldName: cleanOld, newName: cleanNew };
}

export async function deleteMediaCategory(name: string): Promise<void> {
  const cleanName = normalizeMediaCategory(name);
  if (isDefaultMediaCategory(cleanName)) {
    throw new Error('Kategori bawaan tidak dapat dihapus.');
  }

  const localBefore = readLocalCustomMediaCategories();
  writeLocalCustomMediaCategories(
    localBefore.filter((c) => c.toLowerCase() !== cleanName.toLowerCase())
  );

  // Move any items in this custom category back to 'Promo' so nothing disappears
  await supabase
    .from('media_items')
    .update({ category: 'Promo' })
    .neq('mime_type', TEMPLATE_MIME_TYPE)
    .ilike('category', cleanName);

  await supabase
    .from('template_categories')
    .delete()
    .ilike('name', `${MEDIA_CATEGORY_DB_PREFIX}${cleanName}`);
}

export interface MediaItem {
  id: string;
  title: string;
  category: string;
  kind: MediaKind;
  mimeType: string;
  fileName: string;
  templateText?: string;
  templateNote?: string;
  colorVariants?: MediaColorVariant[];
  isNew?: boolean;
  size: number;
  createdAt: string;
  url: string;
  storagePath: string;
}

function serializeTemplatePayload(text: string, note?: string): string {
  const cleanNote = (note || '').trim();
  if (!cleanNote) return text;
  return JSON.stringify({
    __oxykalTpl: 1,
    text,
    note: cleanNote,
  });
}

function parseTemplatePayload(raw?: string): { text: string; note: string } {
  const value = raw || '';
  if (value.startsWith('{') && value.includes('"__oxykalTpl"')) {
    try {
      const parsed = JSON.parse(value);
      if (parsed && parsed.__oxykalTpl === 1 && typeof parsed.text === 'string') {
        return {
          text: parsed.text,
          note: typeof parsed.note === 'string' ? parsed.note : '',
        };
      }
    } catch {
      // fall through to plain text
    }
  }
  return { text: value, note: '' };
}

interface LegacyLocalMediaRecord {
  id: string;
  title: string;
  category: string;
  kind: 'image' | 'video' | 'document';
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
  kind: 'image' | 'video' | 'document';
  mime_type: string;
  file_name: string;
  note?: string | null;
  size: number;
  storage_path: string;
  public_url: string;
  created_at: string;
}

const MEDIA_SELECT_WITH_NOTE =
  'id, title, category, kind, mime_type, file_name, note, size, storage_path, public_url, created_at';
const MEDIA_SELECT_LEGACY =
  'id, title, category, kind, mime_type, file_name, size, storage_path, public_url, created_at';

function isMissingNoteColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    (msg.includes('note') && (msg.includes('column') || msg.includes('schema cache')))
  );
}

const LEGACY_DB_NAME = 'oxykal_media_db';
const LEGACY_STORE_NAME = 'media_items';
const SUPABASE_BUCKET = 'media-promo';
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export function detectMediaKind(mimeType: string, fileName: string): 'image' | 'video' | 'document' {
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

function extractImageFileName(storagePath: string, fallbackTitle: string): string {
  if (!storagePath) return '';
  const base = storagePath.split('/').pop() || '';
  const extMatch = base.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  const cleanTitle = sanitizeFileName(fallbackTitle).replace(/\.[^/.]+$/, '');
  return `${cleanTitle || 'template_image'}.${ext}`;
}

function mapSupabaseRow(row: SupabaseMediaRow): MediaItem {
  const isTemplate = row.mime_type === TEMPLATE_MIME_TYPE || row.id.startsWith('tpl-');
  if (isTemplate) {
    const parsed = parseTemplatePayload(row.file_name);
    const columnNote = typeof row.note === 'string' ? row.note.trim() : '';
    return {
      id: row.id,
      title: row.title,
      category: normalizeTemplateCategory(row.category),
      kind: 'template',
      mimeType: TEMPLATE_MIME_TYPE,
      fileName: row.storage_path
        ? extractImageFileName(row.storage_path, row.title)
        : extractFileNameFromUrl(row.public_url || '', row.title),
      templateText: parsed.text,
      templateNote: columnNote || parsed.note,
      size: Number(row.size) || 0,
      createdAt: row.created_at,
      url: row.public_url || '',
      storagePath: row.storage_path || '',
    };
  }

  const colorVariants =
    row.kind === 'image'
      ? resolveBrochureColorVariants(row.id, row.title, row.public_url, row.note)
      : undefined;
  const isNew =
    row.kind === 'image' ? resolveBrochureIsNew(row.id, row.note) : false;

  return {
    id: row.id,
    title: row.title,
    category: normalizeMediaCategory(row.category, row.title),
    kind: row.kind,
    mimeType: row.mime_type,
    fileName: row.file_name,
    ...(colorVariants && colorVariants.length > 0 ? { colorVariants } : {}),
    ...(isNew ? { isNew: true } : {}),
    size: Number(row.size) || 0,
    createdAt: row.created_at,
    url: row.public_url,
    storagePath: row.storage_path,
  };
}

let legacyMigrationPromise: Promise<void> | null = null;

async function migrateLegacyLocalMediaToSupabase(existingIds: Set<string>): Promise<void> {
  if (typeof indexedDB === 'undefined') return;

  try {
    const db = await new Promise<IDBDatabase | null>((resolve) => {
      const req = indexedDB.open(LEGACY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          database.createObjectStore(LEGACY_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });

    if (!db) return;

    const records = await new Promise<LegacyLocalMediaRecord[]>((resolve) => {
      try {
        const tx = db.transaction(LEGACY_STORE_NAME, 'readonly');
        const store = tx.objectStore(LEGACY_STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as LegacyLocalMediaRecord[]) || []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });

    for (const rec of records) {
      let migrated = existingIds.has(rec.id);

      if (!migrated && rec.blob) {
        const safeFileName = sanitizeFileName(rec.fileName);
        const storagePath = `uploads/${rec.id}-${safeFileName}`;
        const resolvedCategory = normalizeMediaCategory(rec.category, rec.title);
        const mimeType = rec.mimeType || 'application/octet-stream';

        const { error: uploadError } = await supabase.storage
          .from(SUPABASE_BUCKET)
          .upload(storagePath, rec.blob, {
            contentType: mimeType,
            upsert: true,
          });

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from(SUPABASE_BUCKET)
            .getPublicUrl(storagePath);

          const { error: insertError } = await supabase.from('media_items').upsert({
            id: rec.id,
            title: rec.title,
            category: resolvedCategory,
            kind: rec.kind,
            mime_type: mimeType,
            file_name: rec.fileName,
            size: rec.size,
            storage_path: storagePath,
            public_url: urlData.publicUrl,
            created_at: rec.createdAt,
          });

          if (!insertError) {
            migrated = true;
          } else {
            await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
          }
        }
      }

      if (migrated) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(LEGACY_STORE_NAME, 'readwrite');
            const store = tx.objectStore(LEGACY_STORE_NAME);
            const req = store.delete(rec.id);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }

    db.close();
  } catch {
    // ignore legacy cleanup issues
  }
}

const FAT_SYNC_MIME_TYPE = 'application/x-oxykal-fat-sync';

async function fetchMediaRows(): Promise<SupabaseMediaRow[]> {
  const withNote = await supabase
    .from('media_items')
    .select(MEDIA_SELECT_WITH_NOTE)
    .neq('mime_type', FAT_SYNC_MIME_TYPE)
    .order('created_at', { ascending: false })
    .limit(100);

  if (!withNote.error) {
    return (withNote.data as SupabaseMediaRow[]) || [];
  }

  if (isMissingNoteColumnError(withNote.error)) {
    const legacy = await supabase
      .from('media_items')
      .select(MEDIA_SELECT_LEGACY)
      .neq('mime_type', FAT_SYNC_MIME_TYPE)
      .order('created_at', { ascending: false })
      .limit(100);

    if (legacy.error) {
      throw new Error(`Gagal memuat media dari Supabase: ${legacy.error.message}`);
    }
    return (legacy.data as SupabaseMediaRow[]) || [];
  }

  throw new Error(`Gagal memuat media dari Supabase: ${withNote.error.message}`);
}

export async function loadAllMediaItems(): Promise<MediaItem[]> {
  const initialRows = await fetchMediaRows();
  const existingIds = new Set(initialRows.map((row) => row.id));

  // One-time silent migration if any old browser-local files still exist on this device
  if (!legacyMigrationPromise) {
    legacyMigrationPromise = migrateLegacyLocalMediaToSupabase(existingIds);
  }
  await legacyMigrationPromise;

  try {
    const finalRows = await fetchMediaRows();
    return finalRows.map(mapSupabaseRow);
  } catch {
    return initialRows.map(mapSupabaseRow);
  }
}

export interface SaveMediaFileColorVariantInput {
  label: string;
  color: string;
  file?: File;
  url?: string;
}

export async function uploadBrochureVariantImage(
  file: File,
  parentId?: string
): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file gambar maksimal 50 MB.');
  }
  if (detectMediaKind(file.type, file.name) !== 'image') {
    throw new Error('File tema warna harus berupa gambar (JPG, PNG, WebP, GIF).');
  }

  const prefix = parentId ? sanitizeFileName(parentId) : 'variant';
  const rand = Math.random().toString(36).slice(2, 7);
  const safeName = sanitizeFileName(file.name);
  const storagePath = `uploads/${prefix}-var-${Date.now()}-${rand}-${safeName}`;
  const mimeType = file.type || 'image/jpeg';

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Gagal upload gambar tema warna: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from(SUPABASE_BUCKET)
    .getPublicUrl(storagePath);

  return urlData.publicUrl;
}

export async function saveMediaFile(
  file: File,
  customTitle?: string,
  category?: string,
  options?: {
    isNew?: boolean;
    baseColor?: string;
    baseLabel?: string;
    extraColorVariants?: SaveMediaFileColorVariantInput[];
  }
): Promise<MediaItem> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file maksimal 50 MB.');
  }

  const kind = detectMediaKind(file.type, file.name);
  const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const title = (customTitle || cleanName || file.name).trim().slice(0, 200);
  const resolvedCategory: MediaCategory = normalizeMediaCategory(category, title);
  const id = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = new Date().toISOString();
  const safeFileName = sanitizeFileName(file.name);
  const storagePath = `uploads/${id}-${safeFileName}`;
  const mimeType = file.type || 'application/octet-stream';
  const markAsNew = kind === 'image' && Boolean(options?.isNew);
  const rawExtras = kind === 'image' ? options?.extraColorVariants || [] : [];

  for (const extra of rawExtras) {
    if (extra.file) {
      if (extra.file.size > MAX_UPLOAD_BYTES) {
        throw new Error(`Ukuran file "${extra.file.name}" maksimal 50 MB.`);
      }
      if (detectMediaKind(extra.file.type, extra.file.name) !== 'image') {
        throw new Error(`File "${extra.file.name}" harus berupa gambar.`);
      }
    }
  }

  const uploadedPaths: string[] = [];

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(storagePath, file, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Gagal upload file ke Supabase Storage: ${uploadError.message}`);
  }
  uploadedPaths.push(storagePath);

  const { data: urlData } = supabase.storage
    .from(SUPABASE_BUCKET)
    .getPublicUrl(storagePath);

  const publicUrl = urlData.publicUrl;

  const uploadedExtras: MediaColorVariant[] = [];
  if (rawExtras.length > 0) {
    try {
      for (let i = 0; i < rawExtras.length; i += 1) {
        const extra = rawExtras[i];
        let variantUrl = '';
        if (extra.file) {
          const extraSafeName = sanitizeFileName(extra.file.name);
          const extraPath = `uploads/${id}-var-${i + 1}-${Math.random().toString(36).slice(2, 6)}-${extraSafeName}`;
          const { error: extraUploadErr } = await supabase.storage
            .from(SUPABASE_BUCKET)
            .upload(extraPath, extra.file, {
              contentType: extra.file.type || 'image/jpeg',
              upsert: false,
            });
          if (extraUploadErr) {
            throw new Error(`Gagal upload gambar warna "${extra.label}": ${extraUploadErr.message}`);
          }
          uploadedPaths.push(extraPath);
          const { data: extraUrlData } = supabase.storage
            .from(SUPABASE_BUCKET)
            .getPublicUrl(extraPath);
          variantUrl = extraUrlData.publicUrl;
        } else if (extra.url && extra.url.trim()) {
          variantUrl = normalizeDirectImageUrl(normalizeSafeHttpUrl(extra.url));
        }

        if (variantUrl) {
          uploadedExtras.push({
            id: `color-${Date.now()}-${i + 1}`,
            label: (extra.label || `Warna ${i + 2}`).trim().slice(0, 30),
            color: /^#[0-9a-fA-F]{6}$/.test((extra.color || '').trim())
              ? extra.color.trim()
              : '#8B5CF6',
            url: variantUrl,
          });
        }
      }
    } catch (err) {
      await supabase.storage.from(SUPABASE_BUCKET).remove(uploadedPaths);
      throw err;
    }
  }

  const resolvedBaseColor =
    options?.baseColor && /^#[0-9a-fA-F]{6}$/.test(options.baseColor.trim())
      ? options.baseColor.trim()
      : '#F97316';
  const resolvedBaseLabel = (options?.baseLabel || 'Oren').trim().slice(0, 30) || 'Oren';

  const sanitizedVariants =
    uploadedExtras.length > 0
      ? sanitizeBrochureColorVariants([
          {
            id: 'default',
            label: resolvedBaseLabel,
            color: resolvedBaseColor,
            url: publicUrl,
          },
          ...uploadedExtras,
        ])
      : [];
  const storedExtraVariants = sanitizedVariants.filter((v) => v.id !== 'default');

  let notePayload: StoredColorVariantsPayload | null = null;
  if (markAsNew || storedExtraVariants.length > 0) {
    notePayload = {
      __oxykalColors: 1,
      ...(storedExtraVariants.length > 0
        ? {
            baseColor: resolvedBaseColor,
            baseLabel: resolvedBaseLabel,
            variants: storedExtraVariants,
          }
        : {}),
      ...(markAsNew ? { isNew: true } : {}),
    };
    writeLocalMediaColorsEntry(id, notePayload);
  }

  const insertBody: Record<string, unknown> = {
    id,
    title,
    category: resolvedCategory,
    kind,
    mime_type: mimeType,
    file_name: file.name,
    size: file.size,
    storage_path: storagePath,
    public_url: publicUrl,
    created_at: createdAt,
  };
  if (notePayload) {
    insertBody.note = JSON.stringify(notePayload);
  }

  let { error: insertError } = await supabase.from('media_items').insert(insertBody);

  if (insertError && notePayload && isMissingNoteColumnError(insertError)) {
    const fallbackBody = { ...insertBody };
    delete fallbackBody.note;
    const fallback = await supabase.from('media_items').insert(fallbackBody);
    insertError = fallback.error;
  }

  if (insertError) {
    if (notePayload) {
      writeLocalMediaColorsEntry(id, null);
    }
    await supabase.storage.from(SUPABASE_BUCKET).remove(uploadedPaths);
    throw new Error(`Gagal menyimpan data media ke Supabase: ${insertError.message}`);
  }

  return {
    id,
    title,
    category: resolvedCategory,
    kind,
    mimeType,
    fileName: file.name,
    ...(sanitizedVariants.length > 1 ? { colorVariants: sanitizedVariants } : {}),
    ...(markAsNew ? { isNew: true } : {}),
    size: file.size,
    createdAt,
    url: publicUrl,
    storagePath,
  };
}

export async function updateMediaMetadata(
  item: MediaItem,
  updates: {
    title?: string;
    category?: MediaCategory;
    extraColorVariants?: MediaColorVariant[];
    isNew?: boolean;
  }
): Promise<{
  title: string;
  category: MediaCategory;
  colorVariants?: MediaColorVariant[];
  isNew?: boolean;
}> {
  const cleanTitle = (updates.title ?? item.title).trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('Judul media tidak boleh kosong.');
  }
  const cleanCategory: MediaCategory = normalizeMediaCategory(
    updates.category ?? item.category,
    cleanTitle
  );

  let nextColorVariants = item.colorVariants;
  let nextIsNew = Boolean(item.isNew);
  let noteToSave: string | undefined;

  const shouldUpdateNote =
    item.kind === 'image' &&
    (updates.extraColorVariants !== undefined || updates.isNew !== undefined);

  if (shouldUpdateNote) {
    const existingLocal = readLocalMediaColorsMap()[item.id] ?? null;
    const defaults = getDefaultBrochureColorVariants(cleanTitle, item.url);
    const defaultBase = defaults.find((v) => v.id === 'default');
    const existingDefault = item.colorVariants?.find((v) => v.id === 'default');
    const localHasLegacyPlaceholderBase =
      (!existingLocal?.baseColor || existingLocal.baseColor.toLowerCase() === '#4f46e5') &&
      (!existingLocal?.baseLabel || existingLocal.baseLabel.toLowerCase() === 'utama');
    const resolvedBaseLabel =
      existingDefault?.label ||
      defaultBase?.label ||
      (!localHasLegacyPlaceholderBase && existingLocal?.baseLabel ? existingLocal.baseLabel : 'Oren');
    const resolvedBaseColor =
      existingDefault?.color ||
      defaultBase?.color ||
      (!localHasLegacyPlaceholderBase && existingLocal?.baseColor ? existingLocal.baseColor : '#F97316');

    nextIsNew = updates.isNew !== undefined ? Boolean(updates.isNew) : Boolean(item.isNew);

    let variantsToStore: MediaColorVariant[] | undefined = existingLocal?.variants;

    if (updates.extraColorVariants !== undefined) {
      const cleanedExtras: MediaColorVariant[] = updates.extraColorVariants
        .filter((v) => v.url && v.url.trim().length > 0)
        .map((v, idx) => ({
          id: v.id && v.id !== 'default' ? v.id : `color-${Date.now()}-${idx}`,
          label: (v.label || `Warna ${idx + 1}`).trim().slice(0, 30),
          color: /^#[0-9a-fA-F]{6}$/.test((v.color || '').trim()) ? v.color.trim() : '#F97316',
          url: normalizeDirectImageUrl(normalizeSafeHttpUrl(v.url)),
        }));

      const sanitized =
        cleanedExtras.length > 0
          ? sanitizeBrochureColorVariants([
              {
                id: 'default',
                label: resolvedBaseLabel,
                color: resolvedBaseColor,
                url: item.url,
              },
              ...cleanedExtras,
            ])
          : [];

      variantsToStore = sanitized.filter((v) => v.id !== 'default');
      nextColorVariants = sanitized;
    } else if (variantsToStore === undefined && item.colorVariants && item.colorVariants.length > 1) {
      const currentExtras = item.colorVariants.filter((v) => v.id !== 'default');
      const defaultExtras = defaults.filter((v) => v.id !== 'default');
      const matchesDefault =
        JSON.stringify(currentExtras.map((v) => [v.label, v.color, v.url])) ===
        JSON.stringify(defaultExtras.map((v) => [v.label, v.color, v.url]));
      if (!matchesDefault) {
        variantsToStore = currentExtras;
      }
    }

    const payload: StoredColorVariantsPayload = {
      __oxykalColors: 1,
      baseColor: resolvedBaseColor,
      baseLabel: resolvedBaseLabel,
      ...(variantsToStore !== undefined ? { variants: variantsToStore } : {}),
      isNew: nextIsNew,
    };

    writeLocalMediaColorsEntry(item.id, payload);
    noteToSave = JSON.stringify(payload);
  }

  const updateBody: Record<string, unknown> = {
    title: cleanTitle,
    category: cleanCategory,
  };
  if (noteToSave !== undefined) {
    updateBody.note = noteToSave;
  }

  let { data, error } = await supabase
    .from('media_items')
    .update(updateBody)
    .eq('id', item.id)
    .select('id');

  if (error && noteToSave !== undefined && isMissingNoteColumnError(error)) {
    const fallback = await supabase
      .from('media_items')
      .update({ title: cleanTitle, category: cleanCategory })
      .eq('id', item.id)
      .select('id');
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !Array.isArray(data) || data.length === 0) {
    throw new Error(
      `Gagal memperbarui media di Supabase${error ? `: ${error.message}` : '.'}`
    );
  }

  return {
    title: cleanTitle,
    category: cleanCategory,
    colorVariants: nextColorVariants,
    isNew: nextIsNew,
  };
}

export async function persistMediaSectionOrder(
  orderedItems: MediaItem[]
): Promise<MediaItem[]> {
  if (orderedItems.length <= 1) return orderedItems;

  const parsedTimes = orderedItems
    .map((it) => Date.parse(it.createdAt))
    .filter((ms) => Number.isFinite(ms));
  const nowMs = Date.now();
  const baseMs = Math.min(
    nowMs,
    parsedTimes.length > 0 ? Math.max(...parsedTimes) : nowMs
  );

  // Assign strictly descending timestamps (1s apart) so Supabase ORDER BY created_at DESC
  // preserves the exact admin-defined order without modifying category or kind.
  const updatedItems = orderedItems.map((item, idx) => ({
    ...item,
    createdAt: new Date(baseMs - idx * 1000).toISOString(),
  }));

  const results = await Promise.all(
    updatedItems.map((item) =>
      supabase
        .from('media_items')
        .update({ created_at: item.createdAt })
        .eq('id', item.id)
        .select('id')
    )
  );

  const failed = results.find(
    (res) => res.error || !Array.isArray(res.data) || res.data.length === 0
  );
  if (failed) {
    throw new Error(
      `Gagal menyimpan urutan ke Supabase${failed.error ? `: ${failed.error.message}` : '.'}`
    );
  }

  return updatedItems;
}

function normalizeSafeHttpUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Link gambar harus diawali http:// atau https://');
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof Error && err.message.includes('http://')) {
      throw err;
    }
    throw new Error('Format link gambar tidak valid. Gunakan link lengkap (https://...).');
  }
}

function extractFileNameFromUrl(url: string, fallbackTitle: string): string {
  if (!url) return '';
  try {
    const pathname = new URL(url).pathname;
    const base = pathname.split('/').pop() || '';
    const extMatch = base.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const cleanTitle = sanitizeFileName(fallbackTitle).replace(/\.[^/.]+$/, '');
    return `${cleanTitle || 'template_image'}.${ext}`;
  } catch {
    return `${sanitizeFileName(fallbackTitle) || 'template_image'}.jpg`;
  }
}

export async function saveTemplateItem(params: {
  title: string;
  category: TemplateCategory;
  text: string;
  note?: string;
  imageFile?: File | null;
  imageUrl?: string;
}): Promise<MediaItem> {
  const cleanTitle = params.title.trim().slice(0, 200);
  const cleanText = params.text.trim();
  const cleanNote = (params.note || '').trim().slice(0, 500);
  if (!cleanTitle) {
    throw new Error('Judul template tidak boleh kosong.');
  }
  if (!cleanText) {
    throw new Error('Isi teks template tidak boleh kosong.');
  }

  const resolvedCategory = normalizeTemplateCategory(params.category);
  const id = `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const createdAt = new Date().toISOString();

  let storagePath = '';
  let publicUrl = '';
  let imageSize = 0;

  if (params.imageFile) {
    if (params.imageFile.size > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran gambar maksimal 50 MB.');
    }
    const kindCheck = detectMediaKind(params.imageFile.type, params.imageFile.name);
    if (kindCheck !== 'image') {
      throw new Error('File pendukung template harus berupa gambar (JPG, PNG, WebP, GIF).');
    }

    const safeName = sanitizeFileName(params.imageFile.name);
    storagePath = `templates/${id}-${safeName}`;
    const mimeType = params.imageFile.type || 'image/jpeg';

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(storagePath, params.imageFile, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Gagal upload gambar template: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
      .from(SUPABASE_BUCKET)
      .getPublicUrl(storagePath);
    publicUrl = urlData.publicUrl;
    imageSize = params.imageFile.size;
  } else if (params.imageUrl && params.imageUrl.trim()) {
    publicUrl = normalizeSafeHttpUrl(params.imageUrl);
  }

  const textSize = new Blob([cleanText, cleanNote]).size;
  const totalSize = Math.min(MAX_UPLOAD_BYTES, textSize + imageSize);

  let { error: insertError } = await supabase.from('media_items').insert({
    id,
    title: cleanTitle,
    category: resolvedCategory,
    kind: 'document',
    mime_type: TEMPLATE_MIME_TYPE,
    file_name: cleanText,
    note: cleanNote,
    size: totalSize,
    storage_path: storagePath,
    public_url: publicUrl,
    created_at: createdAt,
  });

  if (insertError && isMissingNoteColumnError(insertError)) {
    const fallbackPayload = serializeTemplatePayload(cleanText, cleanNote);
    const fallback = await supabase.from('media_items').insert({
      id,
      title: cleanTitle,
      category: resolvedCategory,
      kind: 'document',
      mime_type: TEMPLATE_MIME_TYPE,
      file_name: fallbackPayload,
      size: totalSize,
      storage_path: storagePath,
      public_url: publicUrl,
      created_at: createdAt,
    });
    insertError = fallback.error;
  }

  if (insertError) {
    if (storagePath) {
      await supabase.storage.from(SUPABASE_BUCKET).remove([storagePath]);
    }
    throw new Error(`Gagal menyimpan template ke Supabase: ${insertError.message}`);
  }

  return {
    id,
    title: cleanTitle,
    category: resolvedCategory,
    kind: 'template',
    mimeType: TEMPLATE_MIME_TYPE,
    fileName: storagePath
      ? extractImageFileName(storagePath, cleanTitle)
      : extractFileNameFromUrl(publicUrl, cleanTitle),
    templateText: cleanText,
    templateNote: cleanNote,
    size: totalSize,
    createdAt,
    url: publicUrl,
    storagePath,
  };
}

export async function updateTemplateItem(
  item: MediaItem,
  updates: {
    title: string;
    category: TemplateCategory;
    text: string;
    note?: string;
    newImageFile?: File | null;
    imageUrl?: string;
    removeImage?: boolean;
  }
): Promise<MediaItem> {
  const cleanTitle = updates.title.trim().slice(0, 200);
  const cleanText = updates.text.trim();
  const cleanNote = (updates.note ?? '').trim().slice(0, 500);
  if (!cleanTitle) {
    throw new Error('Judul template tidak boleh kosong.');
  }
  if (!cleanText) {
    throw new Error('Isi teks template tidak boleh kosong.');
  }

  const resolvedCategory = normalizeTemplateCategory(updates.category);
  let nextStoragePath = item.storagePath;
  let nextPublicUrl = item.url;
  let uploadedNewPath = '';
  let oldPathToRemove = '';

  if (updates.newImageFile) {
    if (updates.newImageFile.size > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran gambar maksimal 50 MB.');
    }
    const kindCheck = detectMediaKind(updates.newImageFile.type, updates.newImageFile.name);
    if (kindCheck !== 'image') {
      throw new Error('File pendukung template harus berupa gambar (JPG, PNG, WebP, GIF).');
    }

    const safeName = sanitizeFileName(updates.newImageFile.name);
    uploadedNewPath = `templates/${item.id}-${Date.now()}-${safeName}`;
    const mimeType = updates.newImageFile.type || 'image/jpeg';

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(uploadedNewPath, updates.newImageFile, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Gagal upload gambar baru: ${uploadError.message}`);
    }

    const { data: urlData } = supabase.storage
      .from(SUPABASE_BUCKET)
      .getPublicUrl(uploadedNewPath);

    oldPathToRemove = item.storagePath;
    nextStoragePath = uploadedNewPath;
    nextPublicUrl = urlData.publicUrl;
  } else if (updates.removeImage) {
    oldPathToRemove = item.storagePath;
    nextStoragePath = '';
    nextPublicUrl = '';
  } else if (typeof updates.imageUrl === 'string' && updates.imageUrl.trim() !== item.url) {
    const normalized = normalizeSafeHttpUrl(updates.imageUrl);
    if (item.storagePath) {
      oldPathToRemove = item.storagePath;
    }
    nextStoragePath = '';
    nextPublicUrl = normalized;
  }

  const textSize = new Blob([cleanText, cleanNote]).size;
  const nextSize = updates.newImageFile
    ? Math.min(MAX_UPLOAD_BYTES, textSize + updates.newImageFile.size)
    : updates.removeImage || !nextStoragePath
      ? textSize
      : Math.max(textSize, item.size);

  let { data, error } = await supabase
    .from('media_items')
    .update({
      title: cleanTitle,
      category: resolvedCategory,
      file_name: cleanText,
      note: cleanNote,
      size: nextSize,
      storage_path: nextStoragePath,
      public_url: nextPublicUrl,
    })
    .eq('id', item.id)
    .select('id');

  if (error && isMissingNoteColumnError(error)) {
    const fallbackPayload = serializeTemplatePayload(cleanText, cleanNote);
    const fallback = await supabase
      .from('media_items')
      .update({
        title: cleanTitle,
        category: resolvedCategory,
        file_name: fallbackPayload,
        size: nextSize,
        storage_path: nextStoragePath,
        public_url: nextPublicUrl,
      })
      .eq('id', item.id)
      .select('id');
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !Array.isArray(data) || data.length === 0) {
    if (uploadedNewPath) {
      await supabase.storage.from(SUPABASE_BUCKET).remove([uploadedNewPath]);
    }
    throw new Error(
      `Gagal memperbarui template di Supabase${error ? `: ${error.message}` : '.'}`
    );
  }

  if (oldPathToRemove) {
    const { error: cleanupError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .remove([oldPathToRemove]);
    if (cleanupError) {
      console.warn('Old template image cleanup warning:', cleanupError.message);
    }
  }

  return {
    ...item,
    title: cleanTitle,
    category: resolvedCategory,
    fileName: nextStoragePath
      ? extractImageFileName(nextStoragePath, cleanTitle)
      : extractFileNameFromUrl(nextPublicUrl, cleanTitle),
    templateText: cleanText,
    templateNote: cleanNote,
    size: nextSize,
    url: nextPublicUrl,
    storagePath: nextStoragePath,
  };
}

function extractBucketStoragePath(publicUrl: string): string | null {
  const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const idx = (publicUrl || '').indexOf(marker);
  if (idx === -1) return null;
  const raw = publicUrl.slice(idx + marker.length).split('?')[0];
  return raw ? decodeURIComponent(raw) : null;
}

export async function deleteMediaItem(item: MediaItem): Promise<void> {
  const pathsToRemove = new Set<string>();
  if (item.storagePath) {
    pathsToRemove.add(item.storagePath);
  }
  if (item.colorVariants && item.colorVariants.length > 0) {
    for (const variant of item.colorVariants) {
      const p = extractBucketStoragePath(variant.url);
      if (p) pathsToRemove.add(p);
    }
  }

  if (pathsToRemove.size > 0) {
    const { error: storageError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .remove(Array.from(pathsToRemove));
    if (storageError) {
      console.warn('Supabase storage cleanup warning:', storageError.message);
    }
  }

  writeLocalMediaColorsEntry(item.id, null);

  const { error } = await supabase.from('media_items').delete().eq('id', item.id);
  if (error) {
    throw new Error(`Gagal menghapus media dari Supabase: ${error.message}`);
  }
}

export async function downloadMediaItem(
  item: MediaItem,
  overrideUrl?: string,
  variantLabel?: string
): Promise<void> {
  const targetUrl = normalizeDirectImageUrl(overrideUrl || item.url);
  if (!targetUrl) return;

  const baseFileName = item.fileName || `${item.title}.jpg`;
  const resolvedDownloadName =
    variantLabel && variantLabel.trim()
      ? (() => {
          const cleanLabel = sanitizeFileName(variantLabel.trim());
          const match = baseFileName.match(/^(.*?)(\.[a-zA-Z0-9]+)$/);
          if (match) {
            return `${match[1]}_${cleanLabel}${match[2]}`;
          }
          return `${baseFileName}_${cleanLabel}.jpg`;
        })()
      : baseFileName;

  try {
    const response = await fetch(targetUrl, {
      mode: 'cors',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = resolvedDownloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  } catch (err) {
    console.error('Download failed:', err);
    const link = document.createElement('a');
    link.href = targetUrl;
    link.download = resolvedDownloadName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
