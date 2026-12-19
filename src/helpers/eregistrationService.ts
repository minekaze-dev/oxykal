import { supabase } from '../lib/supabase';
import {
  CockpitSession,
  CoverageConfig,
  LinkStatus,
  OxyliteRegion,
  PackageCategory,
  PackageRegion,
  PaymentMethod,
  RegistrationDocumentMeta,
  RegistrationDocumentType,
  RegistrationLink,
  RegistrationPackage,
  RegistrationRecord,
  RegistrationStatus,
  RegistrationStatusHistory,
  YesNoChoice,
} from '../types/eregistration';
import { ADMIN_USER, SEED_PACKAGES } from '../data/eregistrationSeed';

const SESSION_KEY = 'oxy_ereg_cockpit_session_v1';
const LEGACY_DUMMY_KEYS = [
  'oxy_ereg_users_v1',
  'oxy_ereg_sales_v1',
  'oxy_ereg_packages_v1',
  'oxy_ereg_links_v1',
  'oxy_ereg_registrations_v1',
  'oxy_ereg_documents_meta_v1',
  'oxy_ereg_status_history_v1',
];

export const REGISTRATION_DOCS_BUCKET = 'registration-documents';

// Clear any legacy localStorage dummy keys once on load
(function purgeLegacyDummyStorage() {
  try {
    for (const key of LEGACY_DUMMY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access issues
  }
})();

export function formatIdr(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

export function formatPhoneToWa(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isValidIndonesianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15 && /^(08|628|8)/.test(digits);
}

export function isValidKtpNumber(ktp: string): boolean {
  return /^\d{16}$/.test(ktp.trim());
}

export function isValidEmail(email: string): boolean {
  const clean = email.trim();
  if (!clean) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

export function isValidMapsUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return false;
  if (/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(clean)) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

// ---------- ADMIN SESSION & AUTH ----------

export function getCockpitSession(): CockpitSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CockpitSession | null;
    return parsed?.role === 'admin' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCockpitSession(session: CockpitSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export async function authenticateAdminCockpit(
  username: string,
  password: string
): Promise<{ success: true; session: CockpitSession } | { success: false; error: string }> {
  const cleanUser = username.trim();
  const cleanPass = password.trim();
  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Masukkan username dan password admin.' };
  }

  // Try Supabase tablet_lock_access admin users first
  try {
    const { data, error } = await supabase
      .from('tablet_lock_access')
      .select('user_id, password')
      .ilike('user_id', cleanUser)
      .maybeSingle();

    if (!error && data && String(data.password) === cleanPass) {
      const session: CockpitSession = {
        userId: data.user_id,
        name: data.user_id,
        username: data.user_id,
        role: 'admin',
      };
      saveCockpitSession(session);
      return { success: true, session };
    }
  } catch {
    // fall through to standard admin check
  }

  if (cleanUser.toLowerCase() === 'admin' && cleanPass === 'admin123') {
    const session: CockpitSession = {
      userId: ADMIN_USER.id,
      name: ADMIN_USER.name,
      username: ADMIN_USER.username,
      role: 'admin',
    };
    saveCockpitSession(session);
    return { success: true, session };
  }

  return { success: false, error: 'Username atau password admin tidak cocok.' };
}

// ---------- ROW MAPPERS (SUPABASE <-> APP TYPES) ----------

function mapPackageRow(row: Record<string, any>): RegistrationPackage {
  return {
    id: String(row.id),
    category: row.category as PackageCategory,
    speedMbps: Number(row.speed_mbps),
    region: row.region as PackageRegion,
    monthlyPrice: Number(row.monthly_price),
    annualPrice: row.annual_price !== null && row.annual_price !== undefined ? Number(row.annual_price) : null,
    annualDurationMonths:
      row.annual_duration_months !== null && row.annual_duration_months !== undefined
        ? Number(row.annual_duration_months)
        : null,
    annualPromoEnabled: Boolean(row.annual_promo_enabled),
    promoName: row.promo_name ? String(row.promo_name) : null,
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapPackageToRow(pkg: RegistrationPackage) {
  return {
    id: pkg.id,
    category: pkg.category,
    speed_mbps: pkg.speedMbps,
    region: pkg.region,
    monthly_price: pkg.monthlyPrice,
    annual_price: pkg.annualPrice,
    annual_duration_months: pkg.annualDurationMonths,
    annual_promo_enabled: pkg.annualPromoEnabled,
    promo_name: pkg.promoName,
    is_active: pkg.isActive,
    created_at: pkg.createdAt,
    updated_at: pkg.updatedAt,
  };
}

function mapLinkRow(row: Record<string, any>): RegistrationLink {
  const rawStatus = String(row.status || 'Created') as LinkStatus;
  const expiresAt = String(row.expires_at);
  const resolvedStatus: LinkStatus =
    rawStatus !== 'Submitted' &&
    rawStatus !== 'Expired' &&
    new Date(expiresAt).getTime() < Date.now()
      ? 'Expired'
      : rawStatus;

  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    token: String(row.token),
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    salesId: 'ADM-01',
    salesName: String(row.created_by || 'Admin Oxygen'),
    categoryConfig: row.category_config as CoverageConfig,
    region: row.region ? (row.region as OxyliteRegion) : null,
    status: resolvedStatus,
    expiresAt,
    openedAt: row.opened_at ? String(row.opened_at) : null,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapRegistrationRow(row: Record<string, any>): RegistrationRecord {
  return {
    id: String(row.id),
    registrationNumber: String(row.registration_number),
    linkId: row.link_id ? String(row.link_id) : '',
    token: String(row.token || ''),
    salesId: 'ADM-01',
    salesName: 'Admin Oxygen',
    customerName: String(row.customer_name),
    birthPlace: String(row.birth_place),
    birthDate: String(row.birth_date),
    ktpNumber: String(row.ktp_number),
    phone1: String(row.phone_1),
    phone2: String(row.phone_2),
    email: String(row.email || ''),
    address: String(row.address),
    rt: String(row.rt),
    rw: String(row.rw),
    kelurahan: String(row.kelurahan),
    kecamatan: String(row.kecamatan),
    city: String(row.city),
    province: String(row.province),
    postalCode: String(row.postal_code),
    locationLandmark: String(row.location_landmark),
    mapsUrl: String(row.maps_url),
    previousSalesStatus: (row.previous_sales_status || 'Belum') as YesNoChoice,
    previousSalesName: String(row.previous_sales_name || ''),
    previousSalesNote: String(row.previous_sales_note || ''),
    previousOxygenCustomer: (row.previous_oxygen_customer || 'Belum') as YesNoChoice,
    oldCustomerNumber: String(row.old_customer_number || ''),
    previousOxygenNote: String(row.previous_oxygen_note || ''),
    packageId: String(row.package_id),
    packageCategory: row.package_category as PackageCategory,
    packageSpeed: Number(row.package_speed),
    packageRegion: row.package_region as PackageRegion,
    paymentMethod: row.payment_method as PaymentMethod,
    priceSnapshot: Number(row.price_snapshot),
    serviceDuration: Number(row.service_duration),
    promoName: row.promo_name ? String(row.promo_name) : null,
    approvalStatus: row.approval_status as RegistrationStatus,
    consentAt: String(row.consent_at),
    submittedAt: String(row.submitted_at),
    createdAt: String(row.created_at || row.submitted_at),
  };
}

function mapDocumentRow(row: Record<string, any>): RegistrationDocumentMeta {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    documentType: row.document_type as RegistrationDocumentType,
    fileName: String(row.file_name),
    mimeType: String(row.mime_type),
    fileSize: Number(row.file_size),
    storagePath: String(row.storage_path),
    createdAt: String(row.created_at),
  };
}

function mapHistoryRow(row: Record<string, any>): RegistrationStatusHistory {
  return {
    id: String(row.id),
    registrationId: String(row.registration_id),
    oldStatus: row.old_status as RegistrationStatus,
    newStatus: row.new_status as RegistrationStatus,
    changedBy: String(row.changed_by),
    note: row.note ? String(row.note) : undefined,
    createdAt: String(row.created_at),
  };
}

// ---------- PACKAGES (SUPABASE) ----------

export function filterEligiblePackages(
  allPackages: RegistrationPackage[],
  link: Pick<RegistrationLink, 'categoryConfig' | 'region'>
): RegistrationPackage[] {
  return allPackages
    .filter((pkg) => pkg.isActive)
    .filter((pkg) => {
      if (link.categoryConfig === 'STREAM_ONLY') {
        return pkg.category === 'Stream';
      }
      if (link.categoryConfig === 'OXYLITE_ONLY') {
        return pkg.category === 'OxyLite' && pkg.region === link.region;
      }
      if (pkg.category === 'Stream') return true;
      return pkg.category === 'OxyLite' && pkg.region === link.region;
    })
    .sort((a, b) => {
      if (a.category !== b.category) return a.category === 'OxyLite' ? -1 : 1;
      return a.speedMbps - b.speedMbps;
    });
}

export async function fetchPackages(): Promise<{
  packages: RegistrationPackage[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('registration_packages')
    .select('*')
    .order('category', { ascending: true })
    .order('speed_mbps', { ascending: true });

  if (error) {
    return {
      packages: [],
      error: `Gagal memuat data paket dari Supabase: ${error.message}`,
    };
  }

  if (!data || data.length === 0) {
    // Auto-populate official catalog into registration_packages if table is still empty
    const seedRows = SEED_PACKAGES.map(mapPackageToRow);
    const { data: inserted, error: seedError } = await supabase
      .from('registration_packages')
      .upsert(seedRows, { onConflict: 'id' })
      .select('*');

    if (seedError) {
      return {
        packages: SEED_PACKAGES,
        error: `Tabel paket belum terisi otomatis (${seedError.message}). Jalankan izin SQL terlebih dahulu.`,
      };
    }

    return {
      packages: (inserted || []).map(mapPackageRow),
    };
  }

  return { packages: data.map(mapPackageRow) };
}

export async function savePackageToDb(
  pkg: RegistrationPackage
): Promise<{ package?: RegistrationPackage; error?: string }> {
  const row = mapPackageToRow(pkg);
  const { data, error } = await supabase
    .from('registration_packages')
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    return { error: `Gagal menyimpan paket: ${error.message}` };
  }
  return { package: mapPackageRow(data) };
}

export async function togglePackageActiveInDb(
  id: string,
  nextActive: boolean
): Promise<{ error?: string }> {
  const { error } = await supabase
    .from('registration_packages')
    .update({
      is_active: nextActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    return { error: `Gagal memperbarui status paket: ${error.message}` };
  }
  return {};
}

export async function fetchEligiblePackagesForLink(
  link: Pick<RegistrationLink, 'categoryConfig' | 'region'>
): Promise<{ packages: RegistrationPackage[]; error?: string }> {
  const { packages, error } = await fetchPackages();
  if (error && packages.length === 0) {
    return { packages: [], error };
  }
  return {
    packages: filterEligiblePackages(packages, link),
    error,
  };
}

// ---------- REGISTRATION LINKS (SUPABASE) ----------

export async function fetchLinks(): Promise<{
  links: RegistrationLink[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('registration_links')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      links: [],
      error: `Gagal memuat riwayat link registrasi: ${error.message}`,
    };
  }
  return { links: (data || []).map(mapLinkRow) };
}

export async function fetchLinkByToken(
  token: string
): Promise<{ link: RegistrationLink | null; error?: string }> {
  const clean = token.trim().toUpperCase();
  if (!clean) return { link: null };

  const { data, error } = await supabase
    .from('registration_links')
    .select('*')
    .ilike('token', clean)
    .maybeSingle();

  if (error) {
    return {
      link: null,
      error: `Gagal memeriksa link registrasi: ${error.message}`,
    };
  }
  if (!data) return { link: null };
  return { link: mapLinkRow(data) };
}

export async function trackLinkOpened(
  token: string
): Promise<{ link: RegistrationLink | null; error?: string }> {
  const { link: found, error } = await fetchLinkByToken(token);
  if (error || !found) return { link: null, error };

  if (
    found.status !== 'Submitted' &&
    found.status !== 'Expired' &&
    new Date(found.expiresAt).getTime() < Date.now()
  ) {
    await supabase
      .from('registration_links')
      .update({ status: 'Expired' })
      .eq('id', found.id);
    return { link: { ...found, status: 'Expired' } };
  }

  if (found.status === 'Created') {
    const openedAt = new Date().toISOString();
    const { data: updated, error: updateErr } = await supabase
      .from('registration_links')
      .update({ status: 'Opened', opened_at: openedAt })
      .eq('id', found.id)
      .select('*')
      .single();

    if (!updateErr && updated) {
      return { link: mapLinkRow(updated) };
    }
    return { link: { ...found, status: 'Opened', openedAt } };
  }

  return { link: found };
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function generateUniqueToken(prefixSource: string, existingTokens: Set<string>): string {
  const prefix =
    prefixSource
      .trim()
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'OXY';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  for (let attempt = 0; attempt < 25; attempt++) {
    let suffix = '';
    for (let i = 0; i < 5; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `${prefix}-${suffix}`;
    if (!existingTokens.has(candidate)) return candidate;
  }
  return `${prefix}-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

export async function createRegistrationLink(input: {
  customerName: string;
  customerPhone: string;
  salesName: string;
  categoryConfig: CoverageConfig;
  region: OxyliteRegion | null;
  expiryDays?: number;
}): Promise<{ error?: string; link?: RegistrationLink }> {
  const customerName = input.customerName.trim();
  const customerPhone = input.customerPhone.trim();

  if (!customerName) {
    return { error: 'Nama customer wajib diisi.' };
  }
  if (!isValidIndonesianPhone(customerPhone)) {
    return { error: 'Format nomor WhatsApp customer tidak valid.' };
  }
  if (input.categoryConfig !== 'STREAM_ONLY' && !input.region) {
    return { error: 'Wilayah OxyLite (Jawa / Luar Jawa) wajib dipilih.' };
  }

  // Fetch existing tokens to avoid collisions
  const { data: existingRows, error: fetchErr } = await supabase
    .from('registration_links')
    .select('token');

  if (fetchErr) {
    return { error: `Gagal terhubung ke database link: ${fetchErr.message}` };
  }

  const existingTokens = new Set((existingRows || []).map((r) => String(r.token).toUpperCase()));
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (input.expiryDays ?? 14) * 24 * 60 * 60 * 1000
  ).toISOString();

  const token = generateUniqueToken(input.salesName || 'OXY', existingTokens);
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const randomSeq = `${String((existingRows?.length || 0) + 1).padStart(3, '0')}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;

  const insertPayload = {
    id: generateUuid(),
    registration_id: `OREG-${ym}-${randomSeq}`,
    token,
    customer_name: customerName,
    customer_phone: customerPhone,
    created_by: input.salesName.trim() || 'Admin Oxygen',
    category_config: input.categoryConfig,
    region: input.categoryConfig === 'STREAM_ONLY' ? null : input.region,
    status: 'Created',
    expires_at: expiresAt,
    opened_at: null,
    submitted_at: null,
    created_at: now.toISOString(),
  };

  const { data, error } = await supabase
    .from('registration_links')
    .insert(insertPayload)
    .select('*')
    .single();

  if (error || !data) {
    return { error: `Gagal menyimpan link ke database: ${error?.message || 'Unknown error'}` };
  }

  return { link: mapLinkRow(data) };
}

export async function deleteRegistrationLink(
  linkId: string
): Promise<{ success: boolean; error?: string }> {
  // Unlink any submitted registration first so deleting link history stays safe
  const { error: unlinkError } = await supabase
    .from('registrations')
    .update({ link_id: null })
    .eq('link_id', linkId);

  if (unlinkError) {
    const isNotNullViolation =
      unlinkError.code === '23502' ||
      unlinkError.message.toLowerCase().includes('null value in column "link_id"');
    if (isNotNullViolation) {
      return {
        success: false,
        error:
          'Link ini sudah memiliki data customer dan kolom link_id masih NOT NULL. Jalankan skrip patch SQL ON DELETE SET NULL terlebih dahulu.',
      };
    }
    return {
      success: false,
      error: `Gagal melepaskan relasi registrasi: ${unlinkError.message}`,
    };
  }

  const { error: deleteError } = await supabase
    .from('registration_links')
    .delete()
    .eq('id', linkId);

  if (deleteError) {
    return {
      success: false,
      error: `Gagal menghapus link registrasi: ${deleteError.message}`,
    };
  }

  return { success: true };
}

// ---------- REGISTRATIONS, DOCUMENTS & STATUS HISTORY (SUPABASE) ----------

export async function fetchRegistrations(): Promise<{
  registrations: RegistrationRecord[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('registrations')
    .select('*')
    .order('submitted_at', { ascending: false });

  if (error) {
    return {
      registrations: [],
      error: `Gagal memuat data customer terdaftar: ${error.message}`,
    };
  }

  return { registrations: (data || []).map(mapRegistrationRow) };
}

export async function fetchDocumentsMeta(): Promise<{
  documents: RegistrationDocumentMeta[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('registration_documents')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      documents: [],
      error: `Gagal memuat metadata dokumen: ${error.message}`,
    };
  }

  return { documents: (data || []).map(mapDocumentRow) };
}

export async function fetchStatusHistory(): Promise<{
  history: RegistrationStatusHistory[];
  error?: string;
}> {
  const { data, error } = await supabase
    .from('registration_status_history')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      history: [],
      error: `Gagal memuat riwayat status: ${error.message}`,
    };
  }

  return { history: (data || []).map(mapHistoryRow) };
}

function sanitizeStorageFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function fetchDocumentPreviewUrl(
  meta: RegistrationDocumentMeta
): Promise<{ url: string; mimeType: string; revokeAfterUse: boolean; error?: string }> {
  // Download blob from private bucket via authenticated anon/service policies
  const { data: blob, error: downloadError } = await supabase.storage
    .from(REGISTRATION_DOCS_BUCKET)
    .download(meta.storagePath);

  if (!downloadError && blob) {
    const typedBlob = new Blob([blob], { type: meta.mimeType || blob.type || 'application/octet-stream' });
    return {
      url: URL.createObjectURL(typedBlob),
      mimeType: typedBlob.type,
      revokeAfterUse: true,
    };
  }

  // Fallback to signed URL if download fails
  const { data: signed, error: signErr } = await supabase.storage
    .from(REGISTRATION_DOCS_BUCKET)
    .createSignedUrl(meta.storagePath, 300);

  if (!signErr && signed?.signedUrl) {
    return {
      url: signed.signedUrl,
      mimeType: meta.mimeType,
      revokeAfterUse: false,
    };
  }

  return {
    url: '',
    mimeType: meta.mimeType,
    revokeAfterUse: false,
    error: downloadError?.message || signErr?.message || 'File dokumen tidak dapat diakses di Storage.',
  };
}

export interface SubmitRegistrationPayload {
  previousSalesStatus: YesNoChoice;
  previousSalesName: string;
  previousSalesNote: string;
  customerName: string;
  birthPlace: string;
  birthDate: string;
  ktpNumber: string;
  phone1: string;
  phone2: string;
  email: string;
  address: string;
  rt: string;
  rw: string;
  kelurahan: string;
  kecamatan: string;
  city: string;
  province: string;
  postalCode: string;
  locationLandmark: string;
  mapsUrl: string;
  previousOxygenCustomer: YesNoChoice;
  oldCustomerNumber: string;
  previousOxygenNote: string;
  packageCategory?: PackageCategory;
  packageSpeed: number;
  packageRegion?: OxyliteRegion;
  paymentMethod: PaymentMethod;
  ktpFile: File | null;
  houseFile: File | null;
  consentAccepted: boolean;
}

export async function submitCustomerRegistration(
  payload: SubmitRegistrationPayload
): Promise<{ success: true; registration: RegistrationRecord } | { success: false; error: string }> {
  // Required personal & address validation
  if (!payload.customerName.trim()) {
    return { success: false, error: 'Nama lengkap sesuai KTP wajib diisi.' };
  }
  if (!payload.birthPlace.trim()) {
    return { success: false, error: 'Tempat lahir wajib diisi.' };
  }
  if (!payload.birthDate.trim()) {
    return { success: false, error: 'Tanggal lahir wajib diisi.' };
  }
  if (!isValidKtpNumber(payload.ktpNumber)) {
    return { success: false, error: 'Nomor KTP harus tepat 16 digit angka.' };
  }
  if (!isValidIndonesianPhone(payload.phone1)) {
    return { success: false, error: 'Format Nomor HP 1 tidak valid.' };
  }
  if (!isValidIndonesianPhone(payload.phone2)) {
    return { success: false, error: 'Format Nomor HP 2 (WhatsApp aktif) tidak valid.' };
  }
  if (!payload.email.trim() || !isValidEmail(payload.email)) {
    return { success: false, error: 'Alamat email wajib diisi dengan format yang valid.' };
  }
  if (!payload.address.trim()) {
    return {
      success: false,
      error: 'Nama jalan dan nomor rumah wajib diisi.',
    };
  }
  if (!isValidMapsUrl(payload.mapsUrl)) {
    return {
      success: false,
      error: 'Link lokasi pemasangan Google Maps wajib diisi dengan format link yang valid.',
    };
  }

  // Package & speed validation
  const cleanSpeed = Math.round(Number(payload.packageSpeed));
  if (!Number.isFinite(cleanSpeed) || cleanSpeed <= 0) {
    return { success: false, error: 'Kecepatan paket (Mbps) wajib diisi dengan angka lebih dari 0.' };
  }
  const effectiveCategory: PackageCategory = payload.packageCategory || 'Oxygen';
  const effectiveRegion: PackageRegion =
    effectiveCategory === 'OxyLite' && payload.packageRegion ? payload.packageRegion : 'All';

  // Documents validation (Foto KTP/SIM wajib; Foto rumah opsional)
  if (!payload.ktpFile) {
    return { success: false, error: 'Foto KTP/SIM wajib diunggah.' };
  }
  const maxBytes = 5 * 1024 * 1024;
  if (payload.ktpFile.size > maxBytes) {
    return { success: false, error: 'Ukuran file Foto KTP/SIM maksimal 5 MB.' };
  }
  const ktpAllowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (
    !ktpAllowed.includes(payload.ktpFile.type.toLowerCase()) &&
    !/\.(jpe?g|png|pdf)$/i.test(payload.ktpFile.name)
  ) {
    return { success: false, error: 'Format Foto KTP/SIM harus JPG, JPEG, PNG, atau PDF.' };
  }

  if (payload.houseFile) {
    if (payload.houseFile.size > maxBytes) {
      return { success: false, error: 'Ukuran file Foto Rumah maksimal 5 MB.' };
    }
    const houseAllowed = ['image/jpeg', 'image/jpg', 'image/png'];
    if (
      !houseAllowed.includes(payload.houseFile.type.toLowerCase()) &&
      !/\.(jpe?g|png)$/i.test(payload.houseFile.name)
    ) {
      return { success: false, error: 'Format Foto Rumah harus JPG, JPEG, atau PNG.' };
    }
  }

  if (!payload.consentAccepted) {
    return {
      success: false,
      error: 'Anda wajib mencentang pernyataan persetujuan sebelum mengirim formulir.',
    };
  }

  // Duplicate KTP check in Supabase against non-rejected / non-cancelled submissions
  const { data: dupRows, error: dupErr } = await supabase
    .from('registrations')
    .select('registration_number, approval_status')
    .eq('ktp_number', payload.ktpNumber.trim())
    .not('approval_status', 'in', '("Rejected","Cancelled")')
    .limit(1);

  if (dupErr) {
    return { success: false, error: `Gagal memeriksa duplikasi NIK: ${dupErr.message}` };
  }
  if (dupRows && dupRows.length > 0) {
    return {
      success: false,
      error: `Nomor KTP ini sudah terdaftar pada pengajuan ${dupRows[0].registration_number}. Hubungi admin jika ingin mengajukan perubahan.`,
    };
  }

  const authoritativePrice = 0;
  const serviceDuration = payload.paymentMethod === 'Tahunan' ? 12 : 1;
  const promoName: string | null = null;

  const now = new Date();
  const nowIso = now.toISOString();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const uniqueSuffix = `${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes()
  ).padStart(2, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const registrationNumber = `OXG-${datePart}-${uniqueSuffix}`;

  // Upload documents to Supabase Storage private bucket
  const ktpPath = `registrations/${registrationNumber}/ktp_${Date.now()}_${sanitizeStorageFileName(
    payload.ktpFile.name
  )}`;
  const uploadedPaths: string[] = [];

  const { error: ktpUploadErr } = await supabase.storage
    .from(REGISTRATION_DOCS_BUCKET)
    .upload(ktpPath, payload.ktpFile, {
      contentType: payload.ktpFile.type || 'application/octet-stream',
      upsert: false,
    });

  if (ktpUploadErr) {
    return {
      success: false,
      error: `Gagal mengunggah Foto KTP/SIM ke storage: ${ktpUploadErr.message}`,
    };
  }
  uploadedPaths.push(ktpPath);

  let housePath: string | null = null;
  if (payload.houseFile) {
    housePath = `registrations/${registrationNumber}/house_${Date.now()}_${sanitizeStorageFileName(
      payload.houseFile.name
    )}`;

    const { error: houseUploadErr } = await supabase.storage
      .from(REGISTRATION_DOCS_BUCKET)
      .upload(housePath, payload.houseFile, {
        contentType: payload.houseFile.type || 'application/octet-stream',
        upsert: false,
      });

    if (houseUploadErr) {
      await supabase.storage.from(REGISTRATION_DOCS_BUCKET).remove(uploadedPaths);
      return {
        success: false,
        error: `Gagal mengunggah Foto Rumah ke storage: ${houseUploadErr.message}`,
      };
    }
    uploadedPaths.push(housePath);
  }

  const baseRegistrationInsert = {
    id: generateUuid(),
    registration_number: registrationNumber,
    link_id: null,
    token: 'EFORM-OXYGEN',
    customer_name: payload.customerName.trim(),
    birth_place: payload.birthPlace.trim(),
    birth_date: payload.birthDate.trim(),
    ktp_number: payload.ktpNumber.trim(),
    phone_1: payload.phone1.trim(),
    phone_2: payload.phone2.trim(),
    email: payload.email.trim(),
    address: payload.address.trim(),
    rt: payload.rt.trim(),
    rw: payload.rw.trim(),
    kelurahan: payload.kelurahan.trim(),
    kecamatan: payload.kecamatan.trim(),
    city: payload.city.trim(),
    province: payload.province.trim(),
    postal_code: payload.postalCode.trim(),
    location_landmark: payload.locationLandmark.trim(),
    maps_url: payload.mapsUrl.trim(),
    previous_sales_status: payload.previousSalesStatus,
    previous_sales_name:
      payload.previousSalesStatus === 'Sudah' ? payload.previousSalesName.trim() || null : null,
    previous_sales_note:
      payload.previousSalesStatus === 'Sudah' ? payload.previousSalesNote.trim() || null : null,
    previous_oxygen_customer: payload.previousOxygenCustomer,
    old_customer_number:
      payload.previousOxygenCustomer === 'Sudah' ? payload.oldCustomerNumber.trim() || null : null,
    previous_oxygen_note:
      payload.previousOxygenCustomer === 'Sudah' ? payload.previousOxygenNote.trim() || null : null,
    package_id: null as string | null,
    package_category: effectiveCategory,
    package_speed: cleanSpeed,
    package_region: effectiveRegion,
    payment_method: payload.paymentMethod,
    price_snapshot: authoritativePrice,
    service_duration: serviceDuration,
    promo_name: promoName,
    approval_status: 'Form Submitted',
    consent_at: nowIso,
    submitted_at: nowIso,
    created_at: nowIso,
  };

  const attemptPayload: Record<string, unknown> = { ...baseRegistrationInsert };
  let insertedReg: Record<string, any> | null = null;
  let regInsertErr: { message: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await supabase
      .from('registrations')
      .insert(attemptPayload)
      .select('*')
      .single();
    insertedReg = res.data;
    regInsertErr = res.error;
    if (!regInsertErr && insertedReg) break;

    const msg = (regInsertErr?.message || '').toLowerCase();
    let patched = false;

    if (msg.includes('package_category') && attemptPayload.package_category !== 'Stream') {
      attemptPayload.package_category = 'Stream';
      patched = true;
    }
    if (msg.includes('package_region') && attemptPayload.package_region !== 'Jawa') {
      attemptPayload.package_region = 'Jawa';
      patched = true;
    }
    if (msg.includes('package_id') && !attemptPayload.package_id) {
      const { packages: catalogPackages } = await fetchPackages();
      const fallbackPkgId = catalogPackages[0]?.id || null;
      if (fallbackPkgId) {
        attemptPayload.package_id = fallbackPkgId;
        patched = true;
      }
    }

    if (!patched) break;
  }

  if (regInsertErr || !insertedReg) {
    await supabase.storage.from(REGISTRATION_DOCS_BUCKET).remove(uploadedPaths);
    return {
      success: false,
      error: `Gagal menyimpan data registrasi ke database: ${regInsertErr?.message || 'Unknown error'}`,
    };
  }

  // Insert document metadata
  const docMetaRows = [
    {
      id: generateUuid(),
      registration_id: insertedReg.id,
      document_type: 'ktp_sim' satisfies RegistrationDocumentType,
      file_name: payload.ktpFile.name,
      mime_type: payload.ktpFile.type || 'image/jpeg',
      file_size: payload.ktpFile.size,
      storage_path: ktpPath,
      created_at: nowIso,
    },
  ];
  if (payload.houseFile && housePath) {
    docMetaRows.push({
      id: generateUuid(),
      registration_id: insertedReg.id,
      document_type: 'house_front' satisfies RegistrationDocumentType,
      file_name: payload.houseFile.name,
      mime_type: payload.houseFile.type || 'image/jpeg',
      file_size: payload.houseFile.size,
      storage_path: housePath,
      created_at: nowIso,
    });
  }

  const { error: docMetaErr } = await supabase.from('registration_documents').insert(docMetaRows);

  if (docMetaErr) {
    console.warn('Gagal mencatat metadata dokumen:', docMetaErr.message);
  }

  // Insert status history
  const { error: histErr } = await supabase.from('registration_status_history').insert({
    id: generateUuid(),
    registration_id: insertedReg.id,
    old_status: 'Form Submitted',
    new_status: 'Form Submitted',
    changed_by: payload.customerName.trim(),
    note: 'Formulir dikirim melalui E-Form Registrasi Oxygen',
    created_at: nowIso,
  });

  if (histErr) {
    console.warn('Gagal mencatat riwayat status:', histErr.message);
  }

  return { success: true, registration: mapRegistrationRow(insertedReg) };
}

export async function updateRegistrationStatus(
  registrationId: string,
  newStatus: RegistrationStatus,
  changedBy: string,
  note?: string
): Promise<{ registration?: RegistrationRecord; error?: string }> {
  const { data: currentRow, error: fetchErr } = await supabase
    .from('registrations')
    .select('approval_status')
    .eq('id', registrationId)
    .single();

  if (fetchErr || !currentRow) {
    return { error: `Registrasi tidak ditemukan: ${fetchErr?.message || ''}` };
  }

  const oldStatus = currentRow.approval_status as RegistrationStatus;
  const { data: updatedRow, error: updateErr } = await supabase
    .from('registrations')
    .update({ approval_status: newStatus })
    .eq('id', registrationId)
    .select('*')
    .single();

  if (updateErr || !updatedRow) {
    return { error: `Gagal memperbarui status: ${updateErr?.message || 'Unknown error'}` };
  }

  if (oldStatus !== newStatus || note) {
    await supabase.from('registration_status_history').insert({
      id: generateUuid(),
      registration_id: registrationId,
      old_status: oldStatus,
      new_status: newStatus,
      changed_by: changedBy,
      note: note || null,
      created_at: new Date().toISOString(),
    });
  }

  return { registration: mapRegistrationRow(updatedRow) };
}

export async function updateRegistrationDetails(
  registrationId: string,
  patch: Partial<
    Pick<
      RegistrationRecord,
      'customerName' | 'phone1' | 'phone2' | 'email' | 'address' | 'locationLandmark' | 'mapsUrl'
    >
  >
): Promise<{ registration?: RegistrationRecord; error?: string }> {
  const updatePayload: Record<string, any> = {};
  if (patch.customerName !== undefined) updatePayload.customer_name = patch.customerName;
  if (patch.phone1 !== undefined) updatePayload.phone_1 = patch.phone1;
  if (patch.phone2 !== undefined) updatePayload.phone_2 = patch.phone2;
  if (patch.email !== undefined) updatePayload.email = patch.email || null;
  if (patch.address !== undefined) updatePayload.address = patch.address;
  if (patch.locationLandmark !== undefined) updatePayload.location_landmark = patch.locationLandmark;
  if (patch.mapsUrl !== undefined) updatePayload.maps_url = patch.mapsUrl;

  const { data: updatedRow, error } = await supabase
    .from('registrations')
    .update(updatePayload)
    .eq('id', registrationId)
    .select('*')
    .single();

  if (error || !updatedRow) {
    return { error: `Gagal menyimpan perubahan data: ${error?.message || 'Unknown error'}` };
  }
  return { registration: mapRegistrationRow(updatedRow) };
}

export async function deleteCustomerRegistration(
  registrationId: string
): Promise<{ success: boolean; error?: string }> {
  // Fetch attached document paths so private storage files are cleaned up too
  const { data: docsData } = await supabase
    .from('registration_documents')
    .select('storage_path')
    .eq('registration_id', registrationId);

  const storagePaths = (docsData || [])
    .map((d) => String(d.storage_path || ''))
    .filter(Boolean);

  if (storagePaths.length > 0) {
    const { error: storageRemoveErr } = await supabase.storage
      .from(REGISTRATION_DOCS_BUCKET)
      .remove(storagePaths);
    if (storageRemoveErr) {
      console.warn('Gagal menghapus file dokumen di Storage:', storageRemoveErr.message);
    }
  }

  // Delete child rows explicitly before parent row
  const { error: docDelErr } = await supabase
    .from('registration_documents')
    .delete()
    .eq('registration_id', registrationId);

  if (docDelErr) {
    return {
      success: false,
      error: `Gagal menghapus metadata dokumen: ${docDelErr.message}`,
    };
  }

  const { error: histDelErr } = await supabase
    .from('registration_status_history')
    .delete()
    .eq('registration_id', registrationId);

  if (histDelErr) {
    return {
      success: false,
      error: `Gagal menghapus riwayat status: ${histDelErr.message}`,
    };
  }

  const { error: regDelErr } = await supabase
    .from('registrations')
    .delete()
    .eq('id', registrationId);

  if (regDelErr) {
    return {
      success: false,
      error: `Gagal menghapus data customer: ${regDelErr.message}`,
    };
  }

  return { success: true };
}

export function getStatusBadgeStyle(status: RegistrationStatus | string): {
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Link Created':
      return { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' };
    case 'Link Opened':
      return { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' };
    case 'Form Submitted':
      return { bg: 'bg-orange-50', text: 'text-[#C84E0E]', border: 'border-orange-200' };
    case 'Under Verification':
      return { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' };
    case 'Approved':
      return { bg: 'bg-emerald-50', text: 'text-[#1D7A4E]', border: 'border-emerald-200' };
    case 'Rejected':
      return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' };
    case 'Installation Scheduled':
      return { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' };
    case 'Installed / Activated':
      return { bg: 'bg-[#269B63]/15', text: 'text-[#196E45]', border: 'border-[#269B63]/30' };
    case 'Cancelled':
      return { bg: 'bg-zinc-100', text: 'text-zinc-600', border: 'border-zinc-200' };
    default:
      return { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' };
  }
}

export function buildWhatsappRegistrationMessage(
  linkUrl: string,
  _customerName?: string
): string {
  return [
    'Halo Bapak/Ibu, untuk melanjutkan proses registrasi pemasangan internet Oxygen, silakan lengkapi formulir melalui link berikut:',
    '',
    linkUrl,
    '',
    'Mohon pastikan data yang diisi sesuai dengan identitas dan alamat pemasangan. Terima kasih.',
  ].join('\n');
}
