import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ExternalLink,
  FilePlus2,
  FileText,
  HelpCircle,
  Info,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  PaymentMethod,
  RegistrationRecord,
  YesNoChoice,
} from '../../types/eregistration';
import {
  isValidEmail,
  isValidIndonesianPhone,
  isValidKtpNumber,
  isValidMapsUrl,
  submitCustomerRegistration,
} from '../../helpers/eregistrationService';

const REGISTRATION_STEPS = [
  'Isi Form Registrasi.',
  'Terbit ID Pelanggan.',
  'Pembayaran (PRABAYAR = BAYAR DI AWAL).',
  'Penjadwalan.',
  'Pemasangan.',
];

const CONSENT_TEXT =
  'Dengan mengisi formulir ini, maka Anda menyatakan telah membaca, memahami, dan menyetujui seluruh syarat dan ketentuan yang berlaku. Terima kasih.';

export const CustomerRegistrationPage: React.FC = () => {
  // Alur Pendaftaran collapsed by default on mobile
  const [isFlowOpen, setIsFlowOpen] = useState<boolean>(false);

  // 1. Sudah dibantu sales lain?
  const [previousSalesStatus, setPreviousSalesStatus] = useState<YesNoChoice>('Belum');
  const [previousSalesName, setPreviousSalesName] = useState<string>('');
  const [previousSalesNote, setPreviousSalesNote] = useState<string>('');

  // 2–4 & 7–10. Data Pribadi & Kontak
  const [customerName, setCustomerName] = useState<string>('');
  const [birthPlace, setBirthPlace] = useState<string>('');
  const [birthDate, setBirthDate] = useState<string>('');
  const [ktpNumber, setKtpNumber] = useState<string>('');
  const [phone1, setPhone1] = useState<string>('');
  const [phone2, setPhone2] = useState<string>('');
  const [email, setEmail] = useState<string>('');

  // 5–6. Alamat Lengkap Pemasangan & Patokan
  const [address, setAddress] = useState<string>('');
  const [rt, setRt] = useState<string>('');
  const [rw, setRw] = useState<string>('');
  const [kelurahan, setKelurahan] = useState<string>('');
  const [kecamatan, setKecamatan] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [province, setProvince] = useState<string>('');
  const [postalCode, setPostalCode] = useState<string>('');
  const [locationLandmark, setLocationLandmark] = useState<string>('');

  // 11. Paket Internet (Kecepatan manual Mbps & Metode bayar Bulanan/Tahunan)
  const [packageSpeedInput, setPackageSpeedInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bulanan');

  // 12. Pernah berlangganan Oxygen sebelumnya?
  const [previousOxygenCustomer, setPreviousOxygenCustomer] = useState<YesNoChoice>('Belum');
  const [oldCustomerNumber, setOldCustomerNumber] = useState<string>('');
  const [previousOxygenNote, setPreviousOxygenNote] = useState<string>('');

  // Upload Dokumen & Google Maps
  const [mapsUrl, setMapsUrl] = useState<string>('');
  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [ktpPreviewUrl, setKtpPreviewUrl] = useState<string | null>(null);
  const [houseFile, setHouseFile] = useState<File | null>(null);
  const [housePreviewUrl, setHousePreviewUrl] = useState<string | null>(null);

  // Persetujuan & Submit State
  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [showAllValidation, setShowAllValidation] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedRecord, setSubmittedRecord] = useState<RegistrationRecord | null>(null);

  const ktpInputRef = useRef<HTMLInputElement | null>(null);
  const houseInputRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  // Revoke blob preview URLs on unmount/change
  useEffect(() => {
    return () => {
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
    };
  }, [ktpPreviewUrl]);

  useEffect(() => {
    return () => {
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
    };
  }, [housePreviewUrl]);

  const parsedSpeedMbps = useMemo(() => {
    const cleaned = packageSpeedInput.replace(/\D/g, '');
    if (!cleaned) return 0;
    const num = parseInt(cleaned, 10);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }, [packageSpeedInput]);

  const mapsPreviewHref = useMemo(() => {
    const clean = mapsUrl.trim();
    if (!isValidMapsUrl(clean)) return null;
    if (/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(clean)) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`;
    }
    return clean;
  }, [mapsUrl]);

  // Real-time field validation
  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!customerName.trim()) errs.customerName = 'Nama lengkap sesuai KTP wajib diisi.';
    if (!birthPlace.trim()) errs.birthPlace = 'Tempat lahir wajib diisi.';
    if (!birthDate.trim()) errs.birthDate = 'Tanggal lahir wajib diisi.';
    if (!address.trim()) errs.address = 'Nama jalan dan nomor rumah wajib diisi.';

    if (!ktpNumber.trim()) {
      errs.ktpNumber = 'Nomor KTP (16 digit) wajib diisi.';
    } else if (!isValidKtpNumber(ktpNumber)) {
      errs.ktpNumber = 'Nomor KTP harus tepat 16 digit angka.';
    }

    if (!phone1.trim()) {
      errs.phone1 = 'Nomor HP 1 wajib diisi.';
    } else if (!isValidIndonesianPhone(phone1)) {
      errs.phone1 = 'Format Nomor HP 1 tidak valid (contoh: 081234567890).';
    }

    if (!phone2.trim()) {
      errs.phone2 = 'Nomor HP 2 (WAJIB AKTIF) wajib diisi.';
    } else if (!isValidIndonesianPhone(phone2)) {
      errs.phone2 = 'Format Nomor HP 2 / WhatsApp tidak valid.';
    }

    if (!email.trim()) {
      errs.email = 'Alamat email wajib diisi.';
    } else if (!isValidEmail(email)) {
      errs.email = 'Format email tidak valid (contoh: nama@email.com).';
    }

    if (parsedSpeedMbps <= 0) {
      errs.packageSpeed = 'Kecepatan paket (Mbps) wajib diisi angka lebih dari 0.';
    }

    if (!mapsUrl.trim()) {
      errs.mapsUrl = 'Link lokasi pemasangan Google Maps wajib diisi.';
    } else if (!isValidMapsUrl(mapsUrl)) {
      errs.mapsUrl =
        'Link Google Maps tidak valid. Masukkan URL Google Maps atau koordinat (lat, lng).';
    }

    if (!ktpFile) errs.ktp_sim = 'Foto KTP / SIM wajib diunggah.';
    if (!consentAccepted) {
      errs.consentAccepted = 'Centang persetujuan syarat dan ketentuan untuk melanjutkan.';
    }

    return errs;
  }, [
    customerName,
    birthPlace,
    birthDate,
    address,
    ktpNumber,
    phone1,
    phone2,
    email,
    parsedSpeedMbps,
    mapsUrl,
    ktpFile,
    consentAccepted,
  ]);

  const missingCount = Object.keys(validationErrors).length;
  const isFormComplete = missingCount === 0;

  // Separate file format/size upload errors so users get instant feedback even before selecting a valid file
  const [fileUploadErrors, setFileUploadErrors] = useState<{
    ktp_sim?: string;
    house_front?: string;
  }>({});

  const markTouched = (field: string) => {
    setTouchedFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const getFieldError = (field: string): string | undefined => {
    if (field === 'ktp_sim' && fileUploadErrors.ktp_sim) return fileUploadErrors.ktp_sim;
    if (field === 'house_front' && fileUploadErrors.house_front) return fileUploadErrors.house_front;
    if (showAllValidation || touchedFields[field]) {
      return validationErrors[field];
    }
    return undefined;
  };

  const handleFileChange = (type: 'ktp_sim' | 'house_front', file: File | undefined) => {
    if (!file) return;
    markTouched(type);
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setFileUploadErrors((prev) => ({
        ...prev,
        [type]: 'Ukuran file maksimal 5 MB. Silakan pilih file yang lebih kecil.',
      }));
      return;
    }

    if (type === 'ktp_sim') {
      const valid =
        /\.(jpe?g|png|pdf)$/i.test(file.name) ||
        ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'].includes(
          file.type.toLowerCase()
        );
      if (!valid) {
        setFileUploadErrors((prev) => ({
          ...prev,
          ktp_sim: 'Format Foto KTP/SIM harus JPG, JPEG, PNG, atau PDF.',
        }));
        return;
      }
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
      setKtpFile(file);
      setKtpPreviewUrl(URL.createObjectURL(file));
      setFileUploadErrors((prev) => ({ ...prev, ktp_sim: undefined }));
    } else {
      const valid =
        /\.(jpe?g|png)$/i.test(file.name) ||
        ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase());
      if (!valid) {
        setFileUploadErrors((prev) => ({
          ...prev,
          house_front: 'Format Foto rumah tampak depan harus JPG, JPEG, atau PNG.',
        }));
        return;
      }
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
      setHouseFile(file);
      setHousePreviewUrl(URL.createObjectURL(file));
      setFileUploadErrors((prev) => ({ ...prev, house_front: undefined }));
    }
  };

  const handleRemoveFile = (type: 'ktp_sim' | 'house_front') => {
    markTouched(type);
    if (type === 'ktp_sim') {
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
      setKtpFile(null);
      setKtpPreviewUrl(null);
      setFileUploadErrors((prev) => ({ ...prev, ktp_sim: undefined }));
      if (ktpInputRef.current) ktpInputRef.current.value = '';
    } else {
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
      setHouseFile(null);
      setHousePreviewUrl(null);
      setFileUploadErrors((prev) => ({ ...prev, house_front: undefined }));
      if (houseInputRef.current) houseInputRef.current.value = '';
    }
  };

  const openGoogleMapsHelper = () => {
    const query = [address, kelurahan, kecamatan, city, province]
      .filter((s) => s.trim())
      .join(', ');
    const targetUrl = query
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
      : 'https://maps.google.com';
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  const handleOpenConfirmModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || submittedRecord) return;
    setShowAllValidation(true);

    if (!isFormComplete) {
      setSubmitError(
        'Mohon lengkapi seluruh kolom wajib, unggah dokumen, isi link Google Maps, dan centang persetujuan.'
      );
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    setSubmitError('');
    setShowConfirmModal(true);
  };

  const handleConfirmAndSubmit = async () => {
    if (isSubmitting || submittedRecord) return;
    setIsSubmitting(true);
    setSubmitError('');

    const result = await submitCustomerRegistration({
      previousSalesStatus,
      previousSalesName,
      previousSalesNote,
      customerName,
      birthPlace,
      birthDate,
      ktpNumber,
      phone1,
      phone2,
      email,
      address,
      rt,
      rw,
      kelurahan,
      kecamatan,
      city,
      province,
      postalCode,
      locationLandmark,
      mapsUrl,
      previousOxygenCustomer,
      oldCustomerNumber,
      previousOxygenNote,
      packageSpeed: parsedSpeedMbps,
      paymentMethod,
      ktpFile,
      houseFile,
      consentAccepted,
    });

    setIsSubmitting(false);

    if (result.success === false) {
      setShowConfirmModal(false);
      setSubmitError(result.error);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    setShowConfirmModal(false);
    setSubmittedRecord(result.registration);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetForNewCustomer = () => {
    if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
    if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
    setPreviousSalesStatus('Belum');
    setPreviousSalesName('');
    setPreviousSalesNote('');
    setCustomerName('');
    setBirthPlace('');
    setBirthDate('');
    setKtpNumber('');
    setPhone1('');
    setPhone2('');
    setEmail('');
    setAddress('');
    setRt('');
    setRw('');
    setKelurahan('');
    setKecamatan('');
    setCity('');
    setProvince('');
    setPostalCode('');
    setLocationLandmark('');
    setPackageSpeedInput('');
    setPaymentMethod('Bulanan');
    setPreviousOxygenCustomer('Belum');
    setOldCustomerNumber('');
    setPreviousOxygenNote('');
    setMapsUrl('');
    setKtpFile(null);
    setKtpPreviewUrl(null);
    setHouseFile(null);
    setHousePreviewUrl(null);
    setConsentAccepted(false);
    setTouchedFields({});
    setFileUploadErrors({});
    setShowAllValidation(false);
    setSubmitError('');
    setSubmittedRecord(null);
    if (ktpInputRef.current) ktpInputRef.current.value = '';
    if (houseInputRef.current) houseInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const ktpIsPdf =
    ktpFile?.type === 'application/pdf' ||
    (ktpFile?.name ? /\.pdf$/i.test(ktpFile.name) : false);

  // ---------- SUCCESS VIEW ----------
  if (submittedRecord) {
    return (
      <div className="min-h-dvh overflow-x-hidden bg-[#F7F8FA] text-[#202124] font-ereg py-6 px-4 lg:flex lg:items-center lg:justify-center">
        <div className="w-full max-w-[650px] mx-auto bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-4">
            <img
              src="/assets/oxygen-logo.png"
              alt="Oxygen.id Net for life"
              className="h-9 min-[380px]:h-10 sm:h-11 lg:h-12 w-auto object-contain shrink-0"
            />
            <span className="text-xs font-mono font-bold text-[#202124] tabular-nums">
              {submittedRecord.registrationNumber}
            </span>
          </div>

          <div className="text-center space-y-3 py-2">
            <div className="w-14 h-14 rounded-full bg-[#269B63]/15 text-[#269B63] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-[#202124]">
              Formulir Registrasi Berhasil Dikirim!
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Data calon pelanggan dan dokumen identitas telah tersimpan aman ke sistem dan sedang dalam proses verifikasi oleh tim Oxygen.id.
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F8FA] border border-[#E8E8E8] divide-y divide-[#E8E8E8] text-sm">
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Nomor Registrasi</span>
              <span className="font-mono font-bold text-[#202124] tabular-nums">
                {submittedRecord.registrationNumber}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Nama Pelanggan</span>
              <span className="font-semibold text-[#202124] text-right">
                {submittedRecord.customerName}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Kecepatan Paket</span>
              <span className="font-semibold text-[#202124] text-right tabular-nums">
                {submittedRecord.packageSpeed} Mbps
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Metode Pembayaran</span>
              <span className="font-semibold text-[#202124]">
                {submittedRecord.paymentMethod}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Waktu Pengajuan</span>
              <span className="font-medium text-[#202124] tabular-nums text-right">
                {new Intl.DateTimeFormat('id-ID', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(submittedRecord.submittedAt))}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-orange-50/80 border border-orange-200/90 text-xs text-slate-700 flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-[#F36B21] shrink-0 mt-0.5" />
            <span>
              Tahap selanjutnya: <strong>Terbit ID Pelanggan</strong> →{' '}
              <strong>Pembayaran (Prabayar / Bayar di Awal)</strong> →{' '}
              <strong>Penjadwalan</strong> → <strong>Pemasangan</strong>.
            </span>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleResetForNewCustomer}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Input Registrasi Baru</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- MAIN UNIVERSAL E-FORM ----------
  // Mobile (< lg): Identical vertical single-column layout (max-w-[650px]).
  // Desktop (lg+): Full left-to-right 3-column single-viewport layout with zero page scroll.
  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F7F8FA] text-[#202124] font-ereg pb-12 lg:pb-5 [@media(min-width:1280px)_and_(min-height:690px)]:h-dvh [@media(min-width:1280px)_and_(min-height:690px)]:overflow-hidden [@media(min-width:1280px)_and_(min-height:690px)]:pb-0 lg:flex lg:flex-col">
      {/* Sticky Header */}
      <header className="bg-white border-b border-[#E8E8E8] sticky top-0 z-30 lg:shrink-0">
        <div className="max-w-[650px] lg:max-w-none mx-auto px-3 min-[380px]:px-4 lg:px-6 py-2.5 lg:py-3 flex items-center justify-between gap-2 min-[380px]:gap-4">
          <img
            src="/assets/oxygen-logo.png"
            alt="Oxygen.id Net for life"
            className="h-8 min-[380px]:h-10 sm:h-11 lg:h-12 w-auto object-contain shrink-0"
          />

          <div className="flex items-center gap-3 lg:gap-4 shrink-0">
            <div className="hidden lg:flex items-center gap-2 text-[13px] text-slate-600 font-medium">
              <span>E-Form Registrasi Berlangganan</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span
                className={`tabular-nums font-semibold ${
                  isFormComplete ? 'text-[#269B63]' : 'text-[#F36B21]'
                }`}
              >
                {isFormComplete ? 'Semua data wajib lengkap' : `${missingCount} kolom wajib belum lengkap`}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[11px] lg:text-xs font-medium text-[#269B63] bg-emerald-50 border border-emerald-200/70 px-2 min-[380px]:px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md whitespace-nowrap">
              <Lock className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
              <span>Formulir Resmi</span>
            </div>
          </div>
        </div>
      </header>

      <main
        ref={formTopRef}
        className="max-w-[650px] mx-auto px-3 min-[380px]:px-4 pt-5 space-y-4 lg:max-w-none lg:w-full lg:flex-1 lg:min-h-0 lg:px-5 lg:py-3.5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-4 lg:items-stretch"
      >
        {/* LEFT COLUMN (Desktop: Petunjuk, Alur Pendaftaran & Syarat Ketentuan | Mobile: Stacked top cards) */}
        <div className="min-w-0 space-y-4 lg:col-span-3 lg:flex lg:flex-col lg:gap-3 lg:space-y-0 lg:min-h-0 xl:overflow-y-auto">
          {/* 1. PERNYATAAN DAN ALUR PENDAFTARAN (Mobile: collapsed by default | Desktop: always visible) */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden shadow-2xs lg:shrink-0">
            {/* Mobile collapsible trigger */}
            <button
              type="button"
              aria-expanded={isFlowOpen}
              onClick={() => setIsFlowOpen((prev) => !prev)}
              className="w-full bg-[#F36B21] hover:bg-[#e8621a] transition-colors px-5 py-3.5 text-white flex items-center justify-between gap-3 text-left cursor-pointer lg:hidden"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <ClipboardCheck className="w-5 h-5 shrink-0 mt-0.5" />
                <h1 className="text-sm sm:text-[15px] font-bold tracking-tight leading-snug">
                  MOHON DIBACA DAN DIPAHAMI ALUR PENDAFTARAN OXYGEN
                </h1>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-2.5 py-1 rounded-md shrink-0">
                <span className="hidden sm:inline">{isFlowOpen ? 'Tutup' : 'Lihat Alur'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isFlowOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {/* Desktop static header */}
            <div className="hidden lg:flex bg-[#F36B21] px-3.5 py-2.5 text-white items-center gap-2">
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <h1 className="text-xs font-bold tracking-tight leading-snug">
                ALUR PENDAFTARAN OXYGEN
              </h1>
            </div>

            <div
              className={`p-5 space-y-3 border-t border-[#E8E8E8] lg:block lg:p-3 lg:space-y-1.5 ${
                isFlowOpen ? 'block' : 'hidden'
              }`}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 lg:hidden">
                Alur Pendaftaran:
              </div>
              <ol className="space-y-2 lg:space-y-1.5">
                {REGISTRATION_STEPS.map((stepText, idx) => (
                  <li
                    key={stepText}
                    className="flex items-start gap-3 lg:gap-2 p-2.5 lg:p-1.5 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8]"
                  >
                    <span className="w-6 h-6 lg:w-5 lg:h-5 rounded-md bg-[#F36B21] text-white text-xs lg:text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="text-sm lg:text-xs font-semibold text-[#202124] pt-0.5 lg:pt-0 leading-snug">
                      {stepText}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* 2. SYARAT DAN KETENTUAN */}
          <section className="bg-amber-50/75 border-2 border-[#F36B21]/45 rounded-xl p-5 lg:p-3.5 space-y-3.5 lg:space-y-2 lg:shrink-0">
            <div className="flex items-center gap-2 text-[#C84E0E]">
              <AlertTriangle className="w-5 h-5 lg:w-4 lg:h-4 shrink-0" />
              <h2 className="text-sm sm:text-[15px] lg:text-xs font-bold tracking-tight uppercase">
                SYARAT DAN KETENTUAN
              </h2>
            </div>

            <div className="space-y-2.5 lg:space-y-2 text-xs sm:text-[13px] lg:text-[11px] font-semibold text-[#202124] leading-relaxed lg:leading-snug">
              <div className="p-3.5 lg:p-2.5 rounded-lg bg-white border border-orange-200 flex items-start gap-2.5 lg:gap-2">
                <span className="font-bold text-[#F36B21] shrink-0 tabular-nums">1.</span>
                <p>
                  MINIMAL BERLANGGANAN 1 TAHUN ATAU DIKENAKAN DENDA Rp500.000 JIKA BERHENTI BERLANGGANAN SEBELUM 1 TAHUN TANPA MELAPORKAN TERLEBIH DAHULU KEPADA CS OXYGEN.
                </p>
              </div>
              <div className="p-3.5 lg:p-2.5 rounded-lg bg-white border border-emerald-200 flex items-start gap-2.5 lg:gap-2">
                <span className="font-bold text-[#269B63] shrink-0 tabular-nums">2.</span>
                <p>
                  JIKA PADA HARI PEMASANGAN TERJADI KENDALA SEHINGGA INTERNET TIDAK DAPAT TERPASANG ATAU MEMINTA PEMBATALAN (CANCEL), MAKA DANA YANG TELAH DIBAYARKAN AKAN DI-REFUND 100% TANPA POTONGAN, MAKSIMAL 14 HARI KERJA.
                </p>
              </div>
            </div>
          </section>

          {/* PETUNJUK PENGISIAN (Desktop Helper Panel) */}
          <section className="hidden lg:flex lg:flex-col lg:flex-1 bg-white border border-[#E8E8E8] rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-[#202124] border-b border-[#E8E8E8] pb-2">
              <HelpCircle className="w-4 h-4 text-[#F36B21] shrink-0" />
              <h2 className="text-xs font-bold tracking-tight uppercase">
                PETUNJUK PENGISIAN
              </h2>
            </div>

            <ul className="space-y-2 text-[11.5px] text-slate-600 leading-snug">
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#F36B21] tabular-nums shrink-0">•</span>
                <span>
                  <strong className="text-[#202124]">Tanda (*):</strong> Kolom bertanda bintang merah wajib diisi sebelum formulir dapat dikirim.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#F36B21] tabular-nums shrink-0">•</span>
                <span>
                  <strong className="text-[#202124]">Nomor HP:</strong> Nomor HP 2 harus aktif WhatsApp. Jika hanya ada 1 nomor, isi kedua kolom dengan nomor yang sama.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#F36B21] tabular-nums shrink-0">•</span>
                <span>
                  <strong className="text-[#202124]">Alamat:</strong> Hanya <em>Nama jalan & nomor rumah</em> yang wajib; RT/RW hingga Kode pos bersifat opsional.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#F36B21] tabular-nums shrink-0">•</span>
                <span>
                  <strong className="text-[#202124]">Dokumen & Maps:</strong> Foto KTP/SIM (maks 5 MB) & link Google Maps wajib; Foto rumah tampak depan opsional.
                </span>
              </li>
            </ul>
          </section>
        </div>

        {/* MOBILE TOP SUBMISSION / VALIDATION ERROR */}
        {submitError && (
          <div
            role="alert"
            className="lg:hidden p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {/* RIGHT 9-COL DESKTOP FORM WORKSPACE (Mobile: standard single-column form) */}
        <form
          onSubmit={handleOpenConfirmModal}
          noValidate
          className="min-w-0 space-y-4 lg:col-span-9 lg:space-y-0 lg:grid lg:grid-cols-9 lg:gap-4 lg:min-h-0 lg:h-full lg:items-stretch"
        >
          {/* MIDDLE COLUMN: DATA CALON PELANGGAN (Items 1–10) */}
          <div className="min-w-0 bg-white border border-[#E8E8E8] rounded-xl p-4 sm:p-6 space-y-5 lg:col-span-5 lg:p-4 lg:space-y-2.5 lg:min-h-0 xl:overflow-y-auto lg:flex lg:flex-col lg:justify-between">
            <div className="space-y-5 lg:space-y-2.5">
              <div className="border-b border-[#E8E8E8] pb-3.5 lg:pb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] lg:text-[10px] font-bold tracking-wider text-[#F36B21] uppercase">
                    OXYGEN.ID · FORMULIR ONLINE
                  </div>
                  <h2 className="text-base sm:text-lg lg:text-sm font-bold text-[#202124] mt-0.5">
                    EFORM REGISTRASI BERLANGGANAN OXYGEN
                  </h2>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  <span className="text-rose-500">*</span> Wajib diisi
                </span>
              </div>

              {/* 1. Dibantu sales lain? */}
              <div className="space-y-2.5 lg:space-y-1.5">
                <label className="block text-sm lg:text-xs font-semibold text-[#202124]">
                  1. Apakah sebelumnya sudah dibantu registrasi oleh sales lain?{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5 lg:gap-2">
                  {(['Belum', 'Sudah'] as YesNoChoice[]).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setPreviousSalesStatus(choice)}
                      className={`min-h-[42px] lg:min-h-[34px] px-4 py-2 lg:py-1 rounded-lg border text-sm lg:text-xs font-semibold transition-colors cursor-pointer ${
                        previousSalesStatus === choice
                          ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                          : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {choice}
                    </button>
                  ))}
                </div>

                {previousSalesStatus === 'Sudah' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-2 pt-1 lg:pt-0">
                    <div className="space-y-1">
                      <label className="block text-xs lg:text-[11px] font-medium text-slate-700">
                        Nama sales sebelumnya (opsional)
                      </label>
                      <input
                        type="text"
                        value={previousSalesName}
                        onChange={(e) => setPreviousSalesName(e.target.value)}
                        placeholder="Contoh: Budi"
                        className="w-full min-h-[42px] lg:min-h-[34px] px-3 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm lg:text-xs focus:bg-white focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs lg:text-[11px] font-medium text-slate-700">
                        Keterangan (opsional)
                      </label>
                      <input
                        type="text"
                        value={previousSalesNote}
                        onChange={(e) => setPreviousSalesNote(e.target.value)}
                        placeholder="Keterangan singkat"
                        className="w-full min-h-[42px] lg:min-h-[34px] px-3 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm lg:text-xs focus:bg-white focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2 & 7. Nama KTP + NIK KTP (side-by-side on desktop) */}
              <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-2.5">
                {/* 2. Nama lengkap sesuai KTP */}
                <div className="space-y-1">
                  <label htmlFor="eform-name" className="block text-xs font-semibold text-slate-700">
                    2. Nama lengkap sesuai KTP <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="eform-name"
                    type="text"
                    value={customerName}
                    onBlur={() => markTouched('customerName')}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masukkan nama lengkap sesuai KTP"
                    className={`w-full min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21] ${
                      getFieldError('customerName') ? 'border-rose-400' : 'border-[#E8E8E8]'
                    }`}
                  />
                  {getFieldError('customerName') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('customerName')}</p>
                  )}
                </div>

                {/* 7. Nomor KTP (16 digit) — rendered here on desktop right next to Nama KTP; mobile uses normal position below */}
                <div className="hidden lg:block space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="eform-ktp-desktop" className="block text-xs font-semibold text-slate-700">
                      7. Nomor KTP (16 digit) <span className="text-rose-500">*</span>
                    </label>
                    <span
                      className={`text-[11px] tabular-nums font-semibold ${
                        ktpNumber.length === 16 ? 'text-[#269B63]' : 'text-slate-500'
                      }`}
                    >
                      {ktpNumber.length}/16
                    </span>
                  </div>
                  <input
                    id="eform-ktp-desktop"
                    type="text"
                    inputMode="numeric"
                    maxLength={16}
                    value={ktpNumber}
                    onBlur={() => markTouched('ktpNumber')}
                    onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="Masukkan tepat 16 digit NIK KTP"
                    className={`w-full min-h-[36px] px-3 py-1.5 rounded-lg border bg-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#F36B21] ${
                      getFieldError('ktpNumber') ? 'border-rose-400' : 'border-[#E8E8E8]'
                    }`}
                  />
                  {getFieldError('ktpNumber') && (
                    <p className="text-[11px] text-rose-600">{getFieldError('ktpNumber')}</p>
                  )}
                </div>
              </div>

              {/* 3 & 4. Tempat Lahir + Tanggal Lahir */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 lg:gap-2.5">
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="eform-birthplace"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    3. Tempat lahir <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="eform-birthplace"
                    type="text"
                    value={birthPlace}
                    onBlur={() => markTouched('birthPlace')}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Contoh: Jakarta"
                    className={`w-full min-w-0 min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21] ${
                      getFieldError('birthPlace') ? 'border-rose-400' : 'border-[#E8E8E8]'
                    }`}
                  />
                  {getFieldError('birthPlace') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('birthPlace')}</p>
                  )}
                </div>

                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="eform-birthdate"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    4. Tanggal lahir <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="eform-birthdate"
                    type="date"
                    value={birthDate}
                    onBlur={() => markTouched('birthDate')}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={`w-full min-w-0 min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21] ${
                      getFieldError('birthDate') ? 'border-rose-400' : 'border-[#E8E8E8]'
                    }`}
                  />
                  {getFieldError('birthDate') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('birthDate')}</p>
                  )}
                </div>
              </div>

              {/* 5. Alamat Lengkap Pemasangan */}
              <div className="p-4 lg:p-3 rounded-xl bg-[#F7F8FA] border border-[#E8E8E8] space-y-3.5 lg:space-y-2">
                <div className="text-xs font-bold text-[#202124]">
                  5. Alamat lengkap pemasangan
                </div>

                <div className="space-y-1">
                  <label htmlFor="eform-address" className="block text-xs font-medium text-slate-700">
                    Nama jalan dan nomor rumah <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="eform-address"
                    rows={2}
                    value={address}
                    onBlur={() => markTouched('address')}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Contoh: Jl. Melati Raya No. 12, Blok B2"
                    className={`w-full px-3.5 lg:px-3 py-2.5 lg:py-1.5 lg:h-[46px] lg:resize-none rounded-lg border bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21] ${
                      getFieldError('address') ? 'border-rose-400' : 'border-[#E8E8E8]'
                    }`}
                  />
                  {getFieldError('address') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('address')}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">RT</label>
                    <input
                      type="text"
                      value={rt}
                      onChange={(e) => setRt(e.target.value)}
                      placeholder="001"
                      className="w-full min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs tabular-nums focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">RW</label>
                    <input
                      type="text"
                      value={rw}
                      onChange={(e) => setRw(e.target.value)}
                      placeholder="002"
                      className="w-full min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs tabular-nums focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <div className="space-y-1 col-span-2">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">Kelurahan</label>
                    <input
                      type="text"
                      value={kelurahan}
                      onChange={(e) => setKelurahan(e.target.value)}
                      placeholder="Nama Kelurahan"
                      className="w-full min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-3 lg:gap-2">
                  <div className="space-y-1 min-w-0">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">Kecamatan</label>
                    <input
                      type="text"
                      value={kecamatan}
                      onChange={(e) => setKecamatan(e.target.value)}
                      placeholder="Nama Kecamatan"
                      className="w-full min-w-0 min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">
                      Kota / Kabupaten
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Nama Kota / Kab"
                      className="w-full min-w-0 min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">Provinsi</label>
                    <input
                      type="text"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      placeholder="Nama Provinsi"
                      className="w-full min-w-0 min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <label className="block text-xs lg:text-[11px] font-medium text-slate-700">Kode pos</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="12345"
                      className="w-full min-w-0 min-h-[42px] lg:min-h-[34px] px-3 lg:px-2.5 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs tabular-nums focus:outline-none focus:border-[#F36B21]"
                    />
                  </div>
                </div>
              </div>

              {/* 6. Patokan lokasi rumah */}
              <div className="space-y-1">
                <label
                  htmlFor="eform-landmark"
                  className="block text-xs font-semibold text-slate-700"
                >
                  6. Patokan lokasi rumah
                </label>
                <input
                  id="eform-landmark"
                  type="text"
                  value={locationLandmark}
                  onChange={(e) => setLocationLandmark(e.target.value)}
                  placeholder="Contoh: Pagar hitam sebelah Masjid / depan warung"
                  className="w-full min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border border-[#E8E8E8] bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21]"
                />
              </div>

              {/* 7. Nomor KTP (16 digit) — Mobile view keeps original exact position */}
              <div className="space-y-1 lg:hidden">
                <label htmlFor="eform-ktp" className="block text-xs font-semibold text-slate-700">
                  7. Nomor KTP (16 digit) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="eform-ktp"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={ktpNumber}
                  onBlur={() => markTouched('ktpNumber')}
                  onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  placeholder="Masukkan tepat 16 digit NIK KTP"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    getFieldError('ktpNumber') ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {getFieldError('ktpNumber') ? (
                      <span className="text-rose-600">{getFieldError('ktpNumber')}</span>
                    ) : (
                      'Harus terdiri dari 16 digit angka'
                    )}
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      ktpNumber.length === 16 ? 'text-[#269B63]' : 'text-slate-500'
                    }`}
                  >
                    {ktpNumber.length}/16
                  </span>
                </div>
              </div>

              {/* 8, 9 & 10. Nomor HP 1, Nomor HP 2 (WAJIB AKTIF), & Email (Desktop 2/3 cols, Mobile stacked) */}
              <div className="space-y-2 lg:space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 lg:gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <label htmlFor="eform-hp1" className="block text-xs font-semibold text-slate-700">
                      8. Nomor HP 1 <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="eform-hp1"
                      type="tel"
                      inputMode="tel"
                      value={phone1}
                      onBlur={() => markTouched('phone1')}
                      onChange={(e) => setPhone1(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className={`w-full min-w-0 min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs tabular-nums focus:outline-none focus:border-[#F36B21] ${
                        getFieldError('phone1') ? 'border-rose-400' : 'border-[#E8E8E8]'
                      }`}
                    />
                    {getFieldError('phone1') && (
                      <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('phone1')}</p>
                    )}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <label htmlFor="eform-hp2" className="block text-xs font-semibold text-slate-700">
                      9. Nomor HP 2 (AKTIF) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="eform-hp2"
                      type="tel"
                      inputMode="tel"
                      value={phone2}
                      onBlur={() => markTouched('phone2')}
                      onChange={(e) => setPhone2(e.target.value)}
                      placeholder="0813xxxxxxxx (WA)"
                      className={`w-full min-w-0 min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs tabular-nums focus:outline-none focus:border-[#F36B21] ${
                        getFieldError('phone2') ? 'border-rose-400' : 'border-[#E8E8E8]'
                      }`}
                    />
                    {getFieldError('phone2') && (
                      <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('phone2')}</p>
                    )}
                  </div>

                  {/* Desktop-only Email */}
                  <div className="hidden lg:block lg:col-span-2 xl:col-span-1 space-y-1 min-w-0">
                    <label htmlFor="eform-email-desktop" className="block text-xs font-semibold text-slate-700">
                      10. Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="eform-email-desktop"
                      type="email"
                      value={email}
                      onBlur={() => markTouched('email')}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className={`w-full min-w-0 min-h-[36px] px-3 py-1.5 rounded-lg border bg-white text-xs focus:outline-none focus:border-[#F36B21] ${
                        getFieldError('email') ? 'border-rose-400' : 'border-[#E8E8E8]'
                      }`}
                    />
                    {getFieldError('email') && (
                      <p className="text-[11px] text-rose-600">{getFieldError('email')}</p>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 bg-[#F7F8FA] border border-[#E8E8E8] rounded-lg px-3 py-2 lg:py-1.5">
                  Catatan: Jika hanya memiliki 1 nomor HP, isi kedua kolom dengan nomor yang sama.
                </p>
              </div>

              {/* 10. Email — Mobile view keeps original exact position */}
              <div className="space-y-1 lg:hidden">
                <label htmlFor="eform-email" className="block text-xs font-semibold text-slate-700">
                  10. Email <span className="text-rose-500">*</span>
                </label>
                <input
                  id="eform-email"
                  type="email"
                  value={email}
                  onBlur={() => markTouched('email')}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    getFieldError('email') ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {getFieldError('email') && (
                  <p className="text-xs text-rose-600">{getFieldError('email')}</p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: PAKET & RIWAYAT (11–12), UPLOAD DOKUMEN & LOKASI, PERSETUJUAN & KIRIM */}
          <div className="min-w-0 space-y-4 lg:col-span-4 lg:flex lg:flex-col lg:gap-3 lg:space-y-0 lg:min-h-0 xl:overflow-y-auto">
            {/* 11 & 12. Paket Internet + Pernah Berlangganan */}
            <div className="bg-white border border-[#E8E8E8] rounded-xl p-4 sm:p-6 lg:p-3.5 space-y-5 lg:space-y-2.5 lg:shrink-0">
              {/* 11. Paket internet */}
              <div className="p-4 lg:p-3 rounded-xl bg-[#F7F8FA] border border-[#E8E8E8] space-y-4 lg:space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <Wifi className="w-4 h-4 text-[#F36B21] shrink-0" />
                    <span className="text-xs font-bold text-[#202124]">
                      11. Paket internet <span className="text-rose-500">*</span>
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    STB TV sementara tidak tersedia
                  </span>
                </div>

                {/* Kecepatan & Metode bayar: stacked on mobile, side-by-side or compact on desktop */}
                <div className="space-y-4 lg:space-y-2">
                  <div className="space-y-1.5 lg:space-y-1">
                    <label htmlFor="eform-speed" className="block text-xs font-medium text-slate-700">
                      Kecepatan paket (dalam Mbps) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="eform-speed"
                        type="text"
                        inputMode="numeric"
                        value={packageSpeedInput}
                        onBlur={() => markTouched('packageSpeed')}
                        onChange={(e) => setPackageSpeedInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="Contoh: 50, 75, 100, 200, 300"
                        className={`w-full min-h-[44px] lg:min-h-[36px] pl-3.5 pr-16 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs font-semibold tabular-nums focus:outline-none focus:border-[#F36B21] ${
                          getFieldError('packageSpeed') ? 'border-rose-400' : 'border-[#E8E8E8]'
                        }`}
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                        Mbps
                      </span>
                    </div>
                    {getFieldError('packageSpeed') && (
                      <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('packageSpeed')}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 lg:space-y-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Metode pembayaran <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2.5 lg:gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('Bulanan')}
                        className={`min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-2.5 py-2 lg:py-1 rounded-lg border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'Bulanan'
                            ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                            : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">Bulanan</div>
                        <div className="text-[11px] lg:text-[10px] opacity-80">Pembayaran setiap bulan</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('Tahunan')}
                        className={`min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-2.5 py-2 lg:py-1 rounded-lg border text-left transition-colors cursor-pointer ${
                          paymentMethod === 'Tahunan'
                            ? 'bg-emerald-50 border-[#269B63] text-[#196E45]'
                            : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">Tahunan</div>
                        <div className="text-[11px] lg:text-[10px] opacity-80">Pembayaran per tahun</div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 12. Pernah berlangganan internet Oxygen sebelumnya? */}
              <div className="space-y-2.5 lg:space-y-1.5">
                <label className="block text-sm lg:text-xs font-semibold text-[#202124]">
                  12. Apakah Bapak/Ibu sudah pernah berlangganan internet Oxygen sebelumnya?{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5 lg:gap-2">
                  {(['Belum', 'Sudah'] as YesNoChoice[]).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setPreviousOxygenCustomer(choice)}
                      className={`min-h-[42px] lg:min-h-[34px] px-4 py-2 lg:py-1 rounded-lg border text-sm lg:text-xs font-semibold transition-colors cursor-pointer ${
                        previousOxygenCustomer === choice
                          ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                          : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {choice}
                    </button>
                  ))}
                </div>

                {previousOxygenCustomer === 'Sudah' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-2 pt-1 lg:pt-0">
                    <div className="space-y-1">
                      <label className="block text-xs lg:text-[11px] font-medium text-slate-700">
                        Nomor pelanggan lama (opsional)
                      </label>
                      <input
                        type="text"
                        value={oldCustomerNumber}
                        onChange={(e) => setOldCustomerNumber(e.target.value)}
                        placeholder="Contoh: 10023456"
                        className="w-full min-h-[42px] lg:min-h-[34px] px-3 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm lg:text-xs font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs lg:text-[11px] font-medium text-slate-700">
                        Keterangan tambahan (opsional)
                      </label>
                      <input
                        type="text"
                        value={previousOxygenNote}
                        onChange={(e) => setPreviousOxygenNote(e.target.value)}
                        placeholder="Contoh: Pindah rumah / pasang baru"
                        className="w-full min-h-[42px] lg:min-h-[34px] px-3 py-2 lg:py-1 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm lg:text-xs focus:bg-white focus:outline-none focus:border-[#F36B21]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 4. UPLOAD DOKUMEN DAN LOKASI */}
            <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 lg:p-3.5 space-y-5 lg:space-y-2.5 lg:shrink-0">
              <div className="border-b border-[#E8E8E8] pb-3 lg:pb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm lg:text-xs font-bold text-[#202124]">
                  UPLOAD DOKUMEN DAN LOKASI PEMASANGAN
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#269B63]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Penyimpanan Privat</span>
                </span>
              </div>

              {/* Link lokasi pemasangan Google Maps */}
              <div className="space-y-1.5 lg:space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="eform-maps" className="block text-xs font-semibold text-slate-700">
                    Link lokasi pemasangan Google Maps <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={openGoogleMapsHelper}
                    className="text-xs lg:text-[11px] font-semibold text-[#F36B21] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Cari di Google Maps</span>
                  </button>
                </div>
                <input
                  id="eform-maps"
                  type="url"
                  value={mapsUrl}
                  onBlur={() => markTouched('mapsUrl')}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  placeholder="https://maps.app.goo.gl/... atau -6.200000, 106.816666"
                  className={`w-full min-h-[44px] lg:min-h-[36px] px-3.5 lg:px-3 py-2 lg:py-1.5 rounded-lg border bg-white text-sm lg:text-xs focus:outline-none focus:border-[#F36B21] ${
                    getFieldError('mapsUrl') ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {getFieldError('mapsUrl') && (
                  <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('mapsUrl')}</p>
                )}
                {mapsPreviewHref && (
                  <a
                    href={mapsPreviewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs lg:text-[11px] font-semibold text-[#269B63] hover:underline pt-0.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Preview Titik Google Maps</span>
                  </a>
                )}
              </div>

              {/* Foto KTP/SIM & Foto rumah tampak depan (Stacked on mobile, 2 cols side-by-side on desktop) */}
              <div className="space-y-5 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-2.5">
                {/* Foto KTP/SIM */}
                <div className="space-y-2 lg:space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#202124]">
                      Foto KTP/SIM <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] lg:text-[10px] text-slate-500">Maks 5 MB</span>
                  </div>

                  <input
                    ref={ktpInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(e) => handleFileChange('ktp_sim', e.target.files?.[0])}
                    className="hidden"
                  />

                  {!ktpFile ? (
                    <button
                      type="button"
                      onClick={() => ktpInputRef.current?.click()}
                      className={`w-full min-h-[96px] lg:min-h-[76px] p-4 lg:p-2.5 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 lg:gap-1 text-center transition-colors cursor-pointer ${
                        getFieldError('ktp_sim')
                          ? 'border-rose-300 bg-rose-50/40'
                          : 'border-[#E8E8E8] bg-[#F7F8FA] hover:border-[#F36B21]/60'
                      }`}
                    >
                      <Upload className="w-5 h-5 lg:w-4 lg:h-4 text-[#F36B21]" />
                      <span className="text-xs lg:text-[11px] font-semibold text-[#202124]">
                        Unggah Foto KTP / SIM
                      </span>
                      <span className="text-[11px] lg:text-[10px] text-slate-500">
                        JPG, PNG, atau PDF
                      </span>
                    </button>
                  ) : (
                    <div className="p-3.5 lg:p-2 rounded-xl border border-[#E8E8E8] bg-[#F7F8FA] space-y-3 lg:space-y-1.5">
                      {ktpPreviewUrl && !ktpIsPdf && (
                        <img
                          src={ktpPreviewUrl}
                          alt="Preview Foto KTP/SIM"
                          className="w-full max-h-52 lg:max-h-14 object-contain rounded-lg bg-white border border-[#E8E8E8]"
                        />
                      )}
                      {ktpPreviewUrl && ktpIsPdf && (
                        <div className="space-y-2 lg:hidden">
                          <iframe
                            src={ktpPreviewUrl}
                            title="Preview PDF KTP/SIM"
                            className="w-full h-48 rounded-lg bg-white border border-[#E8E8E8]"
                          />
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-1">
                        <div className="flex items-center gap-2 lg:gap-1.5 min-w-0">
                          <FileText className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#269B63] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs lg:text-[11px] font-semibold text-[#202124] truncate">
                              {ktpFile.name}
                            </div>
                            <div className="text-[11px] lg:text-[10px] text-slate-500 tabular-nums">
                              {(ktpFile.size / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 lg:gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => ktpInputRef.current?.click()}
                            className="min-h-[34px] lg:min-h-[28px] px-3 lg:px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs lg:text-[11px] font-semibold text-[#202124] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Ganti</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile('ktp_sim')}
                            className="min-h-[34px] lg:min-h-[28px] px-3 lg:px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs lg:text-[11px] font-semibold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {getFieldError('ktp_sim') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('ktp_sim')}</p>
                  )}
                </div>

                {/* Foto rumah tampak depan */}
                <div className="space-y-2 lg:space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#202124]">
                      Foto rumah depan
                    </label>
                    <span className="text-[11px] lg:text-[10px] text-slate-500">Opsional</span>
                  </div>

                  <input
                    ref={houseInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={(e) => handleFileChange('house_front', e.target.files?.[0])}
                    className="hidden"
                  />

                  {!houseFile ? (
                    <button
                      type="button"
                      onClick={() => houseInputRef.current?.click()}
                      className={`w-full min-h-[96px] lg:min-h-[76px] p-4 lg:p-2.5 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 lg:gap-1 text-center transition-colors cursor-pointer ${
                        getFieldError('house_front')
                          ? 'border-rose-300 bg-rose-50/40'
                          : 'border-[#E8E8E8] bg-[#F7F8FA] hover:border-[#F36B21]/60'
                      }`}
                    >
                      <Upload className="w-5 h-5 lg:w-4 lg:h-4 text-[#F36B21]" />
                      <span className="text-xs lg:text-[11px] font-semibold text-[#202124]">
                        Unggah Foto Rumah
                      </span>
                      <span className="text-[11px] lg:text-[10px] text-slate-500">
                        JPG, PNG (Maks 5 MB)
                      </span>
                    </button>
                  ) : (
                    <div className="p-3.5 lg:p-2 rounded-xl border border-[#E8E8E8] bg-[#F7F8FA] space-y-3 lg:space-y-1.5">
                      {housePreviewUrl && (
                        <img
                          src={housePreviewUrl}
                          alt="Preview Foto Rumah Tampak Depan"
                          className="w-full max-h-52 lg:max-h-14 object-contain rounded-lg bg-white border border-[#E8E8E8]"
                        />
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-1">
                        <div className="flex items-center gap-2 lg:gap-1.5 min-w-0">
                          <FileText className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#269B63] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs lg:text-[11px] font-semibold text-[#202124] truncate">
                              {houseFile.name}
                            </div>
                            <div className="text-[11px] lg:text-[10px] text-slate-500 tabular-nums">
                              {(houseFile.size / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 lg:gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => houseInputRef.current?.click()}
                            className="min-h-[34px] lg:min-h-[28px] px-3 lg:px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-[#E8E8E8] text-xs lg:text-[11px] font-semibold text-[#202124] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Ganti</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile('house_front')}
                            className="min-h-[34px] lg:min-h-[28px] px-3 lg:px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs lg:text-[11px] font-semibold text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 lg:w-3 lg:h-3" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {getFieldError('house_front') && (
                    <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('house_front')}</p>
                  )}
                </div>
              </div>

              <div className="p-3 lg:hidden rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] text-[11px] text-slate-600 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#269B63] shrink-0 mt-0.5" />
                <span>
                  Seluruh dokumen tersimpan secara privat di server dan hanya digunakan untuk keperluan verifikasi pemasangan layanan Oxygen.id.
                </span>
              </div>
            </section>

            {/* 5. PERSETUJUAN PELANGGAN & KIRIM FORMULIR */}
            <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 lg:p-3.5 space-y-4 lg:space-y-2.5 lg:flex-1 lg:flex lg:flex-col lg:justify-between">
              {submitError && (
                <div
                  role="alert"
                  className="hidden lg:flex p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] items-start gap-2"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="space-y-2">
                <label
                  className={`flex items-start gap-3 p-3.5 lg:p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    consentAccepted
                      ? 'bg-emerald-50/60 border-[#269B63]/50'
                      : 'bg-[#F7F8FA] border-[#E8E8E8]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => {
                      markTouched('consentAccepted');
                      setConsentAccepted(e.target.checked);
                    }}
                    className="mt-0.5 w-4 h-4 accent-[#F36B21] rounded shrink-0 cursor-pointer"
                  />
                  <span className="text-xs sm:text-sm lg:text-[11.5px] font-medium text-[#202124] leading-relaxed lg:leading-snug">
                    {CONSENT_TEXT}
                  </span>
                </label>
                {getFieldError('consentAccepted') && (
                  <p className="text-xs lg:text-[11px] text-rose-600">{getFieldError('consentAccepted')}</p>
                )}
              </div>

              <div className="space-y-2">
                {!isFormComplete && (
                  <div className="px-3.5 lg:px-2.5 py-2.5 lg:py-1.5 rounded-lg bg-slate-50 border border-[#E8E8E8] text-xs lg:text-[11px] text-slate-600 flex items-center justify-between gap-2">
                    <span className="lg:truncate">
                      Lengkapi kolom wajib, Foto KTP/SIM, link Maps & persetujuan.
                    </span>
                    <span className="font-bold text-[#F36B21] tabular-nums shrink-0">
                      {missingCount} belum lengkap
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!isFormComplete || isSubmitting}
                  className="w-full min-h-[48px] lg:min-h-[42px] px-5 py-3 lg:py-2 rounded-xl bg-[#F36B21] hover:bg-[#dc5b16] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>MENGIRIM FORMULIR...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>KIRIM FORMULIR</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>
        </form>
      </main>

      {/* CONFIRMATION MODAL BEFORE SUBMIT */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Pengiriman Formulir Registrasi"
          onClick={() => !isSubmitting && setShowConfirmModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 font-ereg"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] flex flex-col bg-white border border-[#E8E8E8] rounded-xl shadow-2xl overflow-hidden text-[#202124]"
          >
            <div className="px-5 py-3.5 border-b border-[#E8E8E8] bg-[#F7F8FA] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#269B63]" />
                <h3 className="text-sm font-bold text-[#202124]">
                  Konfirmasi Kirim Formulir
                </h3>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                aria-label="Tutup Konfirmasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
              <p className="text-slate-600 leading-relaxed">
                Pastikan seluruh data calon pelanggan dan dokumen di bawah ini sudah benar sebelum dikirim ke tim Oxygen.id:
              </p>

              <div className="rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] divide-y divide-[#E8E8E8]">
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Nama KTP</span>
                  <span className="font-semibold text-right">{customerName}</span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">NIK KTP</span>
                  <span className="font-mono font-semibold tabular-nums">{ktpNumber}</span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">HP / WhatsApp</span>
                  <span className="tabular-nums font-medium text-right">
                    {phone1} / {phone2}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <span className="truncate text-right">{email}</span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">Alamat</span>
                  <span className="text-right">
                    {[
                      address.trim(),
                      rt.trim() || rw.trim() ? `RT ${rt.trim() || '-'}/RW ${rw.trim() || '-'}` : '',
                      kelurahan.trim(),
                      kecamatan.trim(),
                      city.trim(),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Paket Dipilih</span>
                  <span className="font-bold text-[#F36B21] text-right tabular-nums">
                    {parsedSpeedMbps} Mbps · {paymentMethod}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 flex justify-between gap-2">
                  <span className="text-slate-500">Dokumen</span>
                  <span className="font-semibold text-[#269B63] text-right">
                    {houseFile ? 'KTP/SIM & Foto Rumah Terlampir' : 'Foto KTP/SIM Terlampir'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowConfirmModal(false)}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#202124] font-semibold cursor-pointer"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmAndSubmit}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengirim...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Ya, Kirim Sekarang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
