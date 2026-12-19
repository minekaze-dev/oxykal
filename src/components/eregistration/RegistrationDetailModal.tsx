import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  History,
  Loader2,
  MapPin,
  MessageCircle,
  Save,
  X,
} from 'lucide-react';
import {
  RegistrationDocumentMeta,
  RegistrationRecord,
  RegistrationStatus,
  RegistrationStatusHistory,
} from '../../types/eregistration';
import {
  fetchDocumentPreviewUrl,
  formatIdr,
  formatPhoneToWa,
  getStatusBadgeStyle,
  updateRegistrationDetails,
  updateRegistrationStatus,
} from '../../helpers/eregistrationService';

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

interface LoadedDocUrl {
  url: string;
  mimeType: string;
  revokeAfterUse: boolean;
}

interface RegistrationDetailModalProps {
  registration: RegistrationRecord;
  documents: RegistrationDocumentMeta[];
  history: RegistrationStatusHistory[];
  actorName: string;
  canManageDocuments: boolean;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export const RegistrationDetailModal: React.FC<RegistrationDetailModalProps> = ({
  registration,
  documents,
  history,
  actorName,
  canManageDocuments,
  onClose,
  onUpdated,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<RegistrationStatus>(
    registration.approvalStatus
  );
  const [statusNote, setStatusNote] = useState<string>('');
  const [statusSavedMsg, setStatusSavedMsg] = useState<string>('');
  const [statusErrorMsg, setStatusErrorMsg] = useState<string>('');
  const [isSavingStatus, setIsSavingStatus] = useState<boolean>(false);

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>(registration.customerName);
  const [editPhone1, setEditPhone1] = useState<string>(registration.phone1);
  const [editPhone2, setEditPhone2] = useState<string>(registration.phone2);
  const [editEmail, setEditEmail] = useState<string>(registration.email);
  const [editAddress, setEditAddress] = useState<string>(registration.address);
  const [editLandmark, setEditLandmark] = useState<string>(registration.locationLandmark);
  const [editMapsUrl, setEditMapsUrl] = useState<string>(registration.mapsUrl);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [editErrorMsg, setEditErrorMsg] = useState<string>('');

  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);
  const [docErrorMsg, setDocErrorMsg] = useState<string>('');
  const [docUrls, setDocUrls] = useState<Record<string, LoadedDocUrl>>({});
  const docUrlsRef = useRef<Record<string, LoadedDocUrl>>({});

  useEffect(() => {
    docUrlsRef.current = docUrls;
  }, [docUrls]);

  useEffect(() => {
    return () => {
      const items = Object.values(docUrlsRef.current) as LoadedDocUrl[];
      for (const item of items) {
        if (item.revokeAfterUse && item.url) {
          URL.revokeObjectURL(item.url);
        }
      }
    };
  }, []);

  const badgeStyle = getStatusBadgeStyle(registration.approvalStatus);

  const ensureDocLoaded = async (
    meta: RegistrationDocumentMeta
  ): Promise<LoadedDocUrl | null> => {
    const cached = docUrls[meta.id];
    if (cached) return cached;

    setLoadingDocId(meta.id);
    setDocErrorMsg('');
    const res = await fetchDocumentPreviewUrl(meta);
    setLoadingDocId(null);

    if (res.error || !res.url) {
      setDocErrorMsg(res.error || 'Gagal memuat file dokumen dari Supabase Storage.');
      return null;
    }

    const entry: LoadedDocUrl = {
      url: res.url,
      mimeType: res.mimeType,
      revokeAfterUse: res.revokeAfterUse,
    };
    setDocUrls((prev) => ({ ...prev, [meta.id]: entry }));
    return entry;
  };

  const handleTogglePreview = async (meta: RegistrationDocumentMeta) => {
    if (previewDocId === meta.id) {
      setPreviewDocId(null);
      return;
    }
    const loaded = await ensureDocLoaded(meta);
    if (loaded) {
      setPreviewDocId(meta.id);
    }
  };

  const handleDownloadDoc = async (meta: RegistrationDocumentMeta) => {
    const loaded = await ensureDocLoaded(meta);
    if (!loaded) return;
    const link = document.createElement('a');
    link.href = loaded.url;
    link.download = meta.fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveStatus = async () => {
    if (isSavingStatus) return;
    setIsSavingStatus(true);
    setStatusErrorMsg('');
    setStatusSavedMsg('');

    const res = await updateRegistrationStatus(
      registration.id,
      selectedStatus,
      actorName,
      statusNote.trim() || undefined
    );
    setIsSavingStatus(false);

    if (res.error) {
      setStatusErrorMsg(res.error);
      return;
    }

    setStatusNote('');
    setStatusSavedMsg(`Status diperbarui ke ${selectedStatus}`);
    await onUpdated();
    window.setTimeout(() => setStatusSavedMsg(''), 2500);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    setEditErrorMsg('');

    const res = await updateRegistrationDetails(registration.id, {
      customerName: editName.trim() || registration.customerName,
      phone1: editPhone1.trim() || registration.phone1,
      phone2: editPhone2.trim() || registration.phone2,
      email: editEmail.trim(),
      address: editAddress.trim() || registration.address,
      locationLandmark: editLandmark.trim() || registration.locationLandmark,
      mapsUrl: editMapsUrl.trim() || registration.mapsUrl,
    });
    setIsSavingEdit(false);

    if (res.error) {
      setEditErrorMsg(res.error);
      return;
    }

    setIsEditing(false);
    await onUpdated();
  };

  const activePreviewMeta = documents.find((d) => d.id === previewDocId) || null;
  const activePreviewUrl = previewDocId ? docUrls[previewDocId] || null : null;

  const waHref = `https://wa.me/${formatPhoneToWa(
    registration.phone2 || registration.phone1
  )}?text=${encodeURIComponent(
    `Halo Bapak/Ibu ${registration.customerName}, kami dari tim Oxygen.id menindaklanjuti registrasi ${registration.registrationNumber}.`
  )}`;

  const mapsHref = /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(registration.mapsUrl.trim())
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(registration.mapsUrl.trim())}`
    : registration.mapsUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Registrasi ${registration.registrationNumber}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 font-ereg"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92dvh] bg-white border border-[#E8E8E8] rounded-xl shadow-2xl flex flex-col overflow-hidden text-[#202124]"
      >
        {/* Top Modal Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-[#E8E8E8] flex flex-wrap items-center justify-between gap-2 bg-[#F7F8FA]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-bold text-[#202124] tabular-nums">
                {registration.registrationNumber}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
              >
                {registration.approvalStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {registration.customerName} ·{' '}
              {registration.token === 'EFORM-OXYGEN'
                ? 'E-Form Universal'
                : `Token ${registration.token || '-'}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs font-semibold text-[#202124] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Batal Edit' : 'Edit Data'}</span>
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#269B63] hover:bg-[#1f8353] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hubungi Customer via WhatsApp</span>
              <span className="sm:hidden">WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
              aria-label="Tutup Detail"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* Quick Status Update Panel */}
          <div className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E8E8E8] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#202124]">
                Update Status Registrasi
              </h3>
              {statusSavedMsg && (
                <span className="text-xs font-semibold text-[#269B63] inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  {statusSavedMsg}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as RegistrationStatus)}
                className="sm:col-span-4 min-h-[40px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-xs font-semibold text-[#202124] focus:outline-none focus:border-[#F36B21]"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Catatan verifikasi / perubahan status (opsional)"
                className="sm:col-span-5 min-h-[40px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-xs text-[#202124] focus:outline-none focus:border-[#F36B21]"
              />
              <button
                type="button"
                disabled={isSavingStatus}
                onClick={handleSaveStatus}
                className="sm:col-span-3 min-h-[40px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSavingStatus ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isSavingStatus ? 'Menyimpan...' : 'Update Status'}</span>
              </button>
            </div>
            {statusErrorMsg && (
              <p className="text-xs text-rose-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{statusErrorMsg}</span>
              </p>
            )}
          </div>

          {/* Inline Edit Form (when Edit Data is toggled) */}
          {isEditing && (
            <form
              onSubmit={handleSaveEdit}
              className="p-4 rounded-xl border border-[#F36B21]/40 bg-orange-50/30 space-y-3"
            >
              <h3 className="text-xs font-bold text-[#F36B21]">
                Edit Data Customer & Alamat
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Nama Lengkap</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Nomor HP 1</label>
                  <input
                    type="text"
                    value={editPhone1}
                    onChange={(e) => setEditPhone1(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Nomor HP 2 (WhatsApp)</label>
                  <input
                    type="text"
                    value={editPhone2}
                    onChange={(e) => setEditPhone2(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-semibold text-slate-600">Alamat Jalan</label>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Patokan Lokasi</label>
                  <input
                    type="text"
                    value={editLandmark}
                    onChange={(e) => setEditLandmark(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600">Link Google Maps</label>
                  <input
                    type="text"
                    value={editMapsUrl}
                    onChange={(e) => setEditMapsUrl(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E8E8E8] bg-white"
                  />
                </div>
              </div>
              {editErrorMsg && (
                <p className="text-xs text-rose-600">{editErrorMsg}</p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E8E8E8] text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-4 py-1.5 rounded-lg bg-[#F36B21] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          )}

          {/* Sections A-E in Clean 2-Column Responsive Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* A. Informasi Registrasi */}
            <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
              <h4 className="font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                A. Informasi Registrasi
              </h4>
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Registration ID</span>
                  <span className="font-mono font-semibold tabular-nums">{registration.registrationNumber}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Sumber Form</span>
                  <span className="font-mono font-semibold">
                    {registration.token === 'EFORM-OXYGEN'
                      ? 'E-Form Universal'
                      : registration.token || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Dibantu Sales Lain?</span>
                  <span className="font-medium">
                    {registration.previousSalesStatus}
                    {registration.previousSalesName ? ` (${registration.previousSalesName})` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Tanggal Submit</span>
                  <span className="tabular-nums">
                    {new Date(registration.submittedAt).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>

            {/* B. Data Pribadi */}
            <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
              <h4 className="font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                B. Data Pribadi
              </h4>
              <div className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nama Lengkap</span>
                  <span className="font-semibold text-right">{registration.customerName}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Tempat, Tgl Lahir</span>
                  <span className="text-right tabular-nums">
                    {registration.birthPlace}, {registration.birthDate}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nomor KTP</span>
                  <span className="font-mono font-semibold tabular-nums">{registration.ktpNumber}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nomor HP 1</span>
                  <span className="tabular-nums font-medium">{registration.phone1}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nomor HP 2 (WA)</span>
                  <span className="tabular-nums font-semibold text-[#269B63]">{registration.phone2}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <span className="truncate">{registration.email || '-'}</span>
                </div>
              </div>
            </div>

            {/* C. Alamat Pemasangan */}
            <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
              <h4 className="font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                C. Alamat Pemasangan
              </h4>
              <div className="space-y-1.5">
                <div>
                  <span className="text-slate-500 block">Alamat Lengkap</span>
                  <span className="font-medium text-[#202124]">{registration.address}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">RT / RW</span>
                  <span className="tabular-nums">
                    {registration.rt || registration.rw
                      ? `${registration.rt || '-'} / ${registration.rw || '-'}`
                      : '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Kelurahan / Kecamatan</span>
                  <span className="text-right">
                    {[registration.kelurahan, registration.kecamatan].filter(Boolean).join(', ') || '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Kota / Provinsi</span>
                  <span className="text-right">
                    {[registration.city, registration.province].filter(Boolean).join(', ') || '-'}
                    {registration.postalCode ? ` (${registration.postalCode})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Patokan Lokasi</span>
                  <span className="text-[#202124]">{registration.locationLandmark || '-'}</span>
                </div>
                <div className="pt-1">
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#F36B21] font-semibold hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Buka Titik Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>

            {/* D & E. Informasi Paket + Riwayat Berlangganan */}
            <div className="space-y-4">
              <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                  D. Informasi Paket
                </h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Kategori & Kecepatan</span>
                    <span className="font-bold text-[#202124]">
                      {registration.packageCategory} {registration.packageSpeed} Mbps
                    </span>
                  </div>
                  {registration.packageCategory === 'OxyLite' && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Wilayah</span>
                      <span className="font-medium">{registration.packageRegion}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Metode Pembayaran</span>
                    <span className="font-semibold">{registration.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Harga (Snapshot)</span>
                    <span className="font-bold text-[#F36B21] tabular-nums">
                      {registration.priceSnapshot > 0
                        ? formatIdr(registration.priceSnapshot)
                        : 'Sesuai Katalog CS (Input Manual)'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Masa Layanan</span>
                    <span className="tabular-nums">{registration.serviceDuration} bulan</span>
                  </div>
                  {registration.promoName && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Promo</span>
                      <span className="font-semibold text-[#269B63] text-right">{registration.promoName}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-[#202124] border-b border-[#E8E8E8] pb-2">
                  E. Riwayat Berlangganan
                </h4>
                <div className="space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Pernah Berlangganan?</span>
                    <span className="font-semibold">{registration.previousOxygenCustomer}</span>
                  </div>
                  {registration.oldCustomerNumber && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Nomor Pelanggan Lama</span>
                      <span className="font-mono font-semibold tabular-nums">{registration.oldCustomerNumber}</span>
                    </div>
                  )}
                  {registration.previousOxygenNote && (
                    <div>
                      <span className="text-slate-500 block">Keterangan</span>
                      <span>{registration.previousOxygenNote}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* F. Dokumen Customer */}
          <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-2">
              <h4 className="text-xs font-bold text-[#202124]">
                F. Dokumen Customer
              </h4>
              <span className="text-[11px] text-slate-500">
                Tersimpan aman di bucket private Supabase
              </span>
            </div>

            {docErrorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{docErrorMsg}</span>
              </div>
            )}

            {documents.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada dokumen terlampir.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {documents.map((meta) => {
                  const isLoadingThis = loadingDocId === meta.id;
                  return (
                    <div
                      key={meta.id}
                      className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-[#F36B21] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#202124]">
                              {meta.documentType === 'ktp_sim' ? 'Foto KTP / SIM' : 'Foto Rumah Tampak Depan'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{meta.fileName}</div>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {(meta.fileSize / 1024).toFixed(0)} KB
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isLoadingThis}
                          onClick={() => handleTogglePreview(meta)}
                          className="flex-1 min-h-[34px] px-3 py-1 rounded-md bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs font-semibold text-[#202124] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {isLoadingThis && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{previewDocId === meta.id ? 'Tutup Preview' : 'Preview Dokumen'}</span>
                        </button>
                        {canManageDocuments && (
                          <button
                            type="button"
                            disabled={isLoadingThis}
                            onClick={() => handleDownloadDoc(meta)}
                            className="min-h-[34px] px-3 py-1 rounded-md bg-[#269B63] hover:bg-[#1f8353] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activePreviewMeta && activePreviewUrl && (
              <div className="mt-2 p-3 rounded-lg border border-[#E8E8E8] bg-white space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#202124]">
                    Preview: {activePreviewMeta.fileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewDocId(null)}
                    className="text-slate-500 hover:text-[#202124] cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
                {activePreviewUrl.mimeType === 'application/pdf' ? (
                  <iframe
                    src={activePreviewUrl.url}
                    title={activePreviewMeta.fileName}
                    className="w-full h-72 rounded border border-[#E8E8E8]"
                  />
                ) : (
                  <img
                    src={activePreviewUrl.url}
                    alt={activePreviewMeta.fileName}
                    className="w-full max-h-72 object-contain rounded border border-[#E8E8E8] bg-[#F7F8FA]"
                  />
                )}
              </div>
            )}
          </div>

          {/* Status History */}
          {history.length > 0 && (
            <div className="border border-[#E8E8E8] rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-[#202124] flex items-center gap-1.5 border-b border-[#E8E8E8] pb-2">
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Riwayat Perubahan Status</span>
              </h4>
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs py-1"
                  >
                    <div>
                      <span className="font-semibold text-[#202124]">{item.newStatus}</span>
                      <span className="text-slate-500"> · oleh {item.changedBy}</span>
                      {item.note && (
                        <p className="text-[11px] text-slate-600 mt-0.5">{item.note}</p>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {new Date(item.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
