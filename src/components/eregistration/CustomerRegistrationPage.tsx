import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Home,
  Info,
  Loader2,
  MapPin,
  Send,
  Trash2,
  Upload,
  UserCheck,
  Wifi,
} from 'lucide-react';
import { OxygenLogo } from '../OxygenLogo';
import {
  CoverageConfig,
  PaymentMethod,
  RegistrationLink,
  RegistrationPackage,
  RegistrationRecord,
  YesNoChoice,
} from '../../types/eregistration';
import {
  fetchEligiblePackagesForLink,
  fetchLinkByToken,
  formatIdr,
  isValidEmail,
  isValidIndonesianPhone,
  isValidKtpNumber,
  isValidMapsUrl,
  submitCustomerRegistration,
  trackLinkOpened,
} from '../../helpers/eregistrationService';

function getConfigLabel(config: CoverageConfig): string {
  switch (config) {
    case 'OXYLITE_STREAM':
      return 'OxyLite & Stream';
    case 'STREAM_ONLY':
      return 'Stream Only';
    case 'OXYLITE_ONLY':
      return 'OxyLite Only';
  }
}

export const CustomerRegistrationPage: React.FC = () => {
  const { token: urlToken } = useParams<{ token?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isPreviewMode = searchParams.get('preview') === '1';

  const [activeLink, setActiveLink] = useState<RegistrationLink | null>(null);
  const [eligiblePackages, setEligiblePackages] = useState<RegistrationPackage[]>([]);
  const [isLoadingLink, setIsLoadingLink] = useState<boolean>(true);
  const [linkErrorType, setLinkErrorType] = useState<
    'none' | 'need_token' | 'not_found' | 'expired' | 'submitted' | 'db_error'
  >('none');
  const [linkLoadErrorMsg, setLinkLoadErrorMsg] = useState<string>('');
  const [manualTokenInput, setManualTokenInput] = useState<string>('');

  // Form fields (Section A - F)
  const [previousSalesStatus, setPreviousSalesStatus] = useState<YesNoChoice>('Belum');
  const [previousSalesName, setPreviousSalesName] = useState<string>('');
  const [previousSalesNote, setPreviousSalesNote] = useState<string>('');

  const [customerName, setCustomerName] = useState<string>('');
  const [birthPlace, setBirthPlace] = useState<string>('');
  const [birthDate, setBirthDate] = useState<string>('');
  const [ktpNumber, setKtpNumber] = useState<string>('');
  const [phone1, setPhone1] = useState<string>('');
  const [phone2, setPhone2] = useState<string>('');
  const [email, setEmail] = useState<string>('');

  const [address, setAddress] = useState<string>('');
  const [rt, setRt] = useState<string>('');
  const [rw, setRw] = useState<string>('');
  const [kelurahan, setKelurahan] = useState<string>('');
  const [kecamatan, setKecamatan] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [province, setProvince] = useState<string>('');
  const [postalCode, setPostalCode] = useState<string>('');
  const [locationLandmark, setLocationLandmark] = useState<string>('');
  const [mapsUrl, setMapsUrl] = useState<string>('');

  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bulanan');

  const [previousOxygenCustomer, setPreviousOxygenCustomer] = useState<YesNoChoice>('Belum');
  const [oldCustomerNumber, setOldCustomerNumber] = useState<string>('');
  const [previousOxygenNote, setPreviousOxygenNote] = useState<string>('');

  const [ktpFile, setKtpFile] = useState<File | null>(null);
  const [ktpPreviewUrl, setKtpPreviewUrl] = useState<string | null>(null);
  const [houseFile, setHouseFile] = useState<File | null>(null);
  const [housePreviewUrl, setHousePreviewUrl] = useState<string | null>(null);

  const [consentAccepted, setConsentAccepted] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedRecord, setSubmittedRecord] = useState<RegistrationRecord | null>(null);

  const ktpInputRef = useRef<HTMLInputElement | null>(null);
  const houseInputRef = useRef<HTMLInputElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  // Load link config and eligible packages from Supabase by route token
  useEffect(() => {
    let cancelled = false;

    async function loadRegistrationLink() {
      setSubmittedRecord(null);
      setFieldErrors({});
      setSubmitError('');
      setLinkLoadErrorMsg('');

      if (!urlToken) {
        setActiveLink(null);
        setEligiblePackages([]);
        setLinkErrorType('need_token');
        setIsLoadingLink(false);
        return;
      }

      setIsLoadingLink(true);
      const { link: targetLink, error } = isPreviewMode
        ? await fetchLinkByToken(urlToken)
        : await trackLinkOpened(urlToken);

      if (cancelled) return;

      if (error) {
        setActiveLink(null);
        setEligiblePackages([]);
        setLinkLoadErrorMsg(error);
        setLinkErrorType('db_error');
        setIsLoadingLink(false);
        return;
      }

      if (!targetLink) {
        setActiveLink(null);
        setEligiblePackages([]);
        setLinkErrorType('not_found');
        setIsLoadingLink(false);
        return;
      }

      if (targetLink.status === 'Expired') {
        setActiveLink(targetLink);
        setEligiblePackages([]);
        setLinkErrorType('expired');
        setIsLoadingLink(false);
        return;
      }

      if (targetLink.status === 'Submitted' && !isPreviewMode) {
        setActiveLink(targetLink);
        setEligiblePackages([]);
        setLinkErrorType('submitted');
        setIsLoadingLink(false);
        return;
      }

      setActiveLink(targetLink);
      setLinkErrorType('none');

      // Pre-fill customer name & phone if provided on link (still editable)
      setCustomerName(targetLink.customerName || '');
      setPhone1(targetLink.customerPhone || '');
      setPhone2(targetLink.customerPhone || '');

      const { packages: eligible, error: pkgErr } = await fetchEligiblePackagesForLink(targetLink);
      if (cancelled) return;

      if (pkgErr && eligible.length === 0) {
        setSubmitError(pkgErr);
      }
      setEligiblePackages(eligible);
      if (eligible.length > 0) {
        setSelectedPackageId(eligible[0].id);
        setPaymentMethod('Bulanan');
      } else {
        setSelectedPackageId('');
      }
      setIsLoadingLink(false);
    }

    loadRegistrationLink();
    return () => {
      cancelled = true;
    };
  }, [urlToken, isPreviewMode]);

  // Revoke object URLs on cleanup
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

  const oxylitePackages = useMemo(
    () => eligiblePackages.filter((p) => p.category === 'OxyLite'),
    [eligiblePackages]
  );

  const streamPackages = useMemo(
    () => eligiblePackages.filter((p) => p.category === 'Stream'),
    [eligiblePackages]
  );

  const selectedPackage = useMemo(
    () => eligiblePackages.find((p) => p.id === selectedPackageId) || null,
    [eligiblePackages, selectedPackageId]
  );

  const computedSummary = useMemo(() => {
    if (!selectedPackage) return null;
    const supportsAnnual =
      selectedPackage.category === 'Stream' &&
      selectedPackage.annualPromoEnabled &&
      Boolean(selectedPackage.annualPrice && selectedPackage.annualPrice > 0);
    const activeMethod: PaymentMethod = supportsAnnual ? paymentMethod : 'Bulanan';
    const totalPrice =
      activeMethod === 'Tahunan' && selectedPackage.annualPrice
        ? selectedPackage.annualPrice
        : selectedPackage.monthlyPrice;
    const serviceDuration =
      activeMethod === 'Tahunan' ? selectedPackage.annualDurationMonths || 24 : 1;
    const promo =
      activeMethod === 'Tahunan'
        ? selectedPackage.promoName || 'Bayar 12 Bulan Get 24 Bulan'
        : null;

    return {
      pkg: selectedPackage,
      method: activeMethod,
      totalPrice,
      serviceDuration,
      promo,
    };
  }, [selectedPackage, paymentMethod]);

  const handleSelectPackage = (pkg: RegistrationPackage, preferredMethod: PaymentMethod = 'Bulanan') => {
    setSelectedPackageId(pkg.id);
    const supportsAnnual =
      pkg.category === 'Stream' &&
      pkg.annualPromoEnabled &&
      Boolean(pkg.annualPrice && pkg.annualPrice > 0);
    setPaymentMethod(supportsAnnual ? preferredMethod : 'Bulanan');
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.packageId;
      return next;
    });
  };

  const handleFileChange = (type: 'ktp_sim' | 'house_front', file: File | undefined) => {
    if (!file) return;
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setFieldErrors((prev) => ({
        ...prev,
        [type]: 'Ukuran file melebihi batas maksimal 5 MB.',
      }));
      return;
    }

    if (type === 'ktp_sim') {
      const valid = /\.(jpe?g|png|pdf)$/i.test(file.name) ||
        ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'].includes(file.type.toLowerCase());
      if (!valid) {
        setFieldErrors((prev) => ({
          ...prev,
          ktp_sim: 'Format Foto KTP/SIM harus JPG, JPEG, PNG, atau PDF.',
        }));
        return;
      }
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
      setKtpFile(file);
      setKtpPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.ktp_sim;
        return next;
      });
    } else {
      const valid = /\.(jpe?g|png)$/i.test(file.name) ||
        ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase());
      if (!valid) {
        setFieldErrors((prev) => ({
          ...prev,
          house_front: 'Format Foto Rumah harus JPG, JPEG, atau PNG.',
        }));
        return;
      }
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
      setHouseFile(file);
      setHousePreviewUrl(URL.createObjectURL(file));
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.house_front;
        return next;
      });
    }
  };

  const handleRemoveFile = (type: 'ktp_sim' | 'house_front') => {
    if (type === 'ktp_sim') {
      if (ktpPreviewUrl) URL.revokeObjectURL(ktpPreviewUrl);
      setKtpFile(null);
      setKtpPreviewUrl(null);
      if (ktpInputRef.current) ktpInputRef.current.value = '';
    } else {
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
      setHouseFile(null);
      setHousePreviewUrl(null);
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

  const mapsPreviewHref = useMemo(() => {
    const clean = mapsUrl.trim();
    if (!isValidMapsUrl(clean)) return null;
    if (/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(clean)) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`;
    }
    return clean;
  }, [mapsUrl]);

  const validateAll = (): boolean => {
    const errors: Record<string, string> = {};
    if (!customerName.trim()) errors.customerName = 'Nama lengkap sesuai KTP wajib diisi.';
    if (!birthPlace.trim()) errors.birthPlace = 'Tempat lahir wajib diisi.';
    if (!birthDate.trim()) errors.birthDate = 'Tanggal lahir wajib diisi.';
    if (!isValidKtpNumber(ktpNumber)) errors.ktpNumber = 'Nomor KTP harus terdiri dari 16 digit angka.';
    if (!isValidIndonesianPhone(phone1)) errors.phone1 = 'Masukkan nomor HP yang valid (contoh: 081234567890).';
    if (!isValidIndonesianPhone(phone2)) errors.phone2 = 'Masukkan nomor WhatsApp aktif yang valid.';
    if (!isValidEmail(email)) errors.email = 'Format alamat email tidak valid.';
    if (!address.trim()) errors.address = 'Nama jalan / alamat lengkap wajib diisi.';
    if (!rt.trim()) errors.rt = 'RT wajib diisi.';
    if (!rw.trim()) errors.rw = 'RW wajib diisi.';
    if (!kelurahan.trim()) errors.kelurahan = 'Kelurahan wajib diisi.';
    if (!kecamatan.trim()) errors.kecamatan = 'Kecamatan wajib diisi.';
    if (!city.trim()) errors.city = 'Kota / Kabupaten wajib diisi.';
    if (!province.trim()) errors.province = 'Provinsi wajib diisi.';
    if (!postalCode.trim()) errors.postalCode = 'Kode pos wajib diisi.';
    if (!locationLandmark.trim()) errors.locationLandmark = 'Patokan lokasi wajib diisi.';
    if (!isValidMapsUrl(mapsUrl)) errors.mapsUrl = 'Tempel link Google Maps lokasi pemasangan yang valid.';
    if (!selectedPackageId) errors.packageId = 'Pilih salah satu paket internet yang tersedia.';
    if (!ktpFile) errors.ktp_sim = 'Foto KTP / SIM wajib dilampirkan.';
    if (!houseFile) errors.house_front = 'Foto rumah tampak depan wajib dilampirkan.';
    if (!consentAccepted) errors.consentAccepted = 'Centang persetujuan terlebih dahulu untuk melanjutkan.';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setSubmitError('Mohon periksa kembali beberapa field wajib yang masih kosong atau belum sesuai.');
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return false;
    }
    setSubmitError('');
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLink || isSubmitting || submittedRecord) return;
    if (isPreviewMode) {
      setSubmitError('Anda sedang berada dalam Mode Preview Admin. Buka link registrasi tanpa ?preview=1 untuk submit sungguhan.');
      return;
    }

    if (!validateAll()) return;

    setIsSubmitting(true);
    setSubmitError('');

    const result = await submitCustomerRegistration({
      token: activeLink.token,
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
      packageId: selectedPackageId,
      paymentMethod: computedSummary?.method || 'Bulanan',
      ktpFile,
      houseFile,
      consentAccepted,
    });

    setIsSubmitting(false);

    if (result.success === false) {
      setSubmitError(result.error);
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setSubmittedRecord(result.registration);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenManualToken = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualTokenInput.trim().toUpperCase();
    if (!clean) return;
    navigate(`/register/${clean}`);
  };

  // ---------- LOADING STATE ----------
  if (isLoadingLink) {
    return (
      <div className="min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E8E8E8] rounded-xl p-6 text-center space-y-3 shadow-xs">
          <Loader2 className="w-7 h-7 text-[#F36B21] animate-spin mx-auto" />
          <div className="text-sm font-bold text-[#202124]">Memuat Formulir Registrasi...</div>
          <p className="text-xs text-slate-500">
            Menghubungkan konfigurasi link dan paket internet Oxygen.id.
          </p>
        </div>
      </div>
    );
  }

  // ---------- MANUAL TOKEN ENTRY / ERROR / EXPIRED / ALREADY SUBMITTED STATES ----------
  if (linkErrorType !== 'none') {
    if (linkErrorType === 'need_token') {
      return (
        <div className="min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg py-6 px-4 flex flex-col items-center justify-center">
          <div className="w-full max-w-[520px] bg-white border border-[#E8E8E8] rounded-xl p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-4">
              <OxygenLogo subtitle="E-REGISTRATION" />
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-xs font-semibold text-slate-600 hover:text-[#202124] flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-base font-bold text-[#202124]">
                Buka Link Registrasi Oxygen.id
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Formulir registrasi hanya dapat diakses melalui link khusus yang dikirimkan oleh tim Oxygen. Masukkan kode token Anda jika tidak membuka langsung dari link WhatsApp.
              </p>
            </div>

            <form onSubmit={handleOpenManualToken} className="space-y-3">
              <input
                type="text"
                value={manualTokenInput}
                onChange={(e) => setManualTokenInput(e.target.value)}
                placeholder="Masukkan token registrasi (contoh: ADM-8K2X9)"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#E8E8E8] bg-[#F7F8FA] text-sm font-mono uppercase focus:outline-none focus:border-[#F36B21]"
              />
              <button
                type="submit"
                disabled={!manualTokenInput.trim()}
                className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                Buka Formulir Registrasi
              </button>
            </form>
          </div>
        </div>
      );
    }

    const title =
      linkErrorType === 'not_found'
        ? 'Link Registrasi Tidak Ditemukan'
        : linkErrorType === 'expired'
          ? 'Link Registrasi Sudah Kedaluwarsa'
          : linkErrorType === 'db_error'
            ? 'Gagal Memuat Link Registrasi'
            : 'Formulir Registrasi Sudah Dikirim';
    const desc =
      linkErrorType === 'not_found'
        ? 'Token registrasi yang Anda buka tidak terdaftar atau sudah dihapus. Silakan minta ulang link registrasi dari tim Oxygen Anda.'
        : linkErrorType === 'expired'
          ? 'Masa berlaku link registrasi ini telah berakhir sehingga tidak dapat digunakan untuk mengirim formulir. Hubungi tim Oxygen untuk membuatkan link baru.'
          : linkErrorType === 'db_error'
            ? linkLoadErrorMsg || 'Terjadi kendala saat menghubungkan ke database.'
            : 'Pengajuan registrasi untuk link ini telah diterima sistem. Anda tidak perlu mengirim ulang agar tidak terjadi duplikasi data.';

    return (
      <div className="min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg py-6 px-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-[650px] bg-white border border-[#E8E8E8] rounded-xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-4">
            <OxygenLogo />
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-xs font-semibold text-slate-600 hover:text-[#202124] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
          </div>

          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                linkErrorType === 'submitted'
                  ? 'bg-emerald-50 text-[#269B63]'
                  : 'bg-orange-50 text-[#F36B21]'
              }`}
            >
              {linkErrorType === 'submitted' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h1 className="text-base font-bold text-[#202124]">{title}</h1>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{desc}</p>
              {activeLink && (
                <div className="mt-3 text-xs text-slate-500 space-y-1">
                  <div>
                    ID Registrasi:{' '}
                    <span className="font-mono font-semibold text-[#202124]">
                      {activeLink.registrationId}
                    </span>
                  </div>
                  <div>
                    Token:{' '}
                    <span className="font-mono font-semibold text-[#202124]">
                      {activeLink.token}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#202124] text-xs font-semibold cursor-pointer"
            >
              Kembali ke Halaman Utama
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- SUCCESS VIEW (§11) ----------
  if (submittedRecord) {
    return (
      <div className="min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg py-6 px-4">
        <div className="w-full max-w-[650px] mx-auto bg-white border border-[#E8E8E8] rounded-xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-4">
            <OxygenLogo />
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {submittedRecord.registrationNumber}
            </span>
          </div>

          <div className="text-center space-y-3 py-2">
            <div className="w-14 h-14 rounded-full bg-[#269B63]/15 text-[#269B63] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-bold text-[#202124]">
              Registrasi Berhasil Dikirim!
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Terima kasih telah melakukan registrasi layanan Oxygen. Data dan dokumen Anda telah tersimpan ke sistem untuk tahap verifikasi.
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
              <span className="text-slate-500 text-xs">Nama Customer</span>
              <span className="font-semibold text-[#202124]">{submittedRecord.customerName}</span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Paket Dipilih</span>
              <span className="font-semibold text-[#202124] text-right">
                {submittedRecord.packageCategory}
                {submittedRecord.packageCategory === 'OxyLite'
                  ? ` ${submittedRecord.packageRegion}`
                  : ''}{' '}
                {submittedRecord.packageSpeed} Mbps
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Metode Pembayaran</span>
              <span className="font-semibold text-[#202124]">
                {submittedRecord.paymentMethod} · {formatIdr(submittedRecord.priceSnapshot)}
              </span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="text-slate-500 text-xs">Tanggal Pengajuan</span>
              <span className="font-medium text-[#202124] tabular-nums">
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

          <div className="p-3.5 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs text-slate-700 flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-[#F36B21] shrink-0 mt-0.5" />
            <span>
              Pengajuan registrasi Anda sedang diproses tim verifikasi Oxygen. Pengiriman formulir ini belum berarti layanan telah aktif.
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#F36B21] hover:bg-[#dc5b16] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Kembali ke Halaman Utama</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- MAIN CUSTOMER REGISTRATION FORM ----------
  return (
    <div className="min-h-dvh bg-[#F7F8FA] text-[#202124] font-ereg pb-12">
      {/* Compact Sticky Top Utility Bar */}
      <div className="bg-white border-b border-[#E8E8E8] sticky top-0 z-30">
        <div className="max-w-[650px] mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <OxygenLogo compact />
          <button
            type="button"
            onClick={() => navigate('/')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#202124] flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </button>
        </div>
      </div>

      <div ref={formTopRef} className="max-w-[650px] mx-auto px-4 pt-5 space-y-4">
        {/* Preview Notice */}
        {isPreviewMode && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>
              <strong>Mode Preview Admin</strong> — Tampilan ini sama persis dengan yang dilihat customer.
            </span>
            <button
              type="button"
              onClick={() => navigate('/cockpit/create-link')}
              className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-xs font-semibold text-amber-900 cursor-pointer shrink-0"
            >
              Kembali ke Cockpit
            </button>
          </div>
        )}

        {/* PAGE HEADER CARD (§3) */}
        <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-semibold text-[#F36B21]">OXYGEN.ID · E-REGISTRATION</span>
            {activeLink && (
              <span className="font-mono tabular-nums text-slate-500">
                ID: {activeLink.registrationId}
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-[#202124] leading-snug">
            FORMULIR REGISTRASI BERLANGGANAN OXYGEN
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Lengkapi data berikut untuk melanjutkan proses pengajuan pemasangan internet Oxygen.
          </p>

          {activeLink && (
            <div className="pt-3 border-t border-[#E8E8E8] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <UserCheck className="w-4 h-4 text-[#269B63] shrink-0" />
                <span>
                  Token Registrasi: <strong className="font-mono text-[#202124]">{activeLink.token}</strong>
                </span>
              </div>
              <div className="text-slate-500">
                Paket tersedia:{' '}
                <strong className="text-[#202124]">
                  {getConfigLabel(activeLink.categoryConfig)}
                  {activeLink.region ? ` (${activeLink.region})` : ''}
                </strong>
              </div>
            </div>
          )}
        </section>

        {/* TOP ERROR SUMMARY */}
        {submitError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* SECTION A - INFORMASI REGISTRASI */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION A - INFORMASI REGISTRASI
              </h2>
            </div>

            <div className="space-y-2.5">
              <label className="block text-sm font-medium text-[#202124]">
                1. Apakah sebelumnya sudah dibantu registrasi oleh sales lain? <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['Belum', 'Sudah'] as YesNoChoice[]).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setPreviousSalesStatus(choice)}
                    className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                      previousSalesStatus === choice
                        ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                        : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>

            {previousSalesStatus === 'Sudah' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Nama sales sebelumnya (jika diketahui)
                  </label>
                  <input
                    type="text"
                    value={previousSalesName}
                    onChange={(e) => setPreviousSalesName(e.target.value)}
                    placeholder="Contoh: Budi"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm focus:outline-none focus:border-[#F36B21]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Keterangan tambahan (opsional)
                  </label>
                  <input
                    type="text"
                    value={previousSalesNote}
                    onChange={(e) => setPreviousSalesNote(e.target.value)}
                    placeholder="Keterangan singkat"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm focus:outline-none focus:border-[#F36B21]"
                  />
                </div>
              </div>
            )}
          </section>

          {/* SECTION B - DATA PRIBADI */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION B - DATA PRIBADI
              </h2>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-fullname" className="block text-xs font-medium text-slate-700">
                2. Nama lengkap sesuai KTP <span className="text-rose-500">*</span>
              </label>
              <input
                id="reg-fullname"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama lengkap sesuai KTP"
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.customerName ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              {fieldErrors.customerName && (
                <p className="text-xs text-rose-600">{fieldErrors.customerName}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="reg-birthplace" className="block text-xs font-medium text-slate-700">
                  3. Tempat lahir <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reg-birthplace"
                  type="text"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="Contoh: Jakarta"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.birthPlace ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {fieldErrors.birthPlace && (
                  <p className="text-xs text-rose-600">{fieldErrors.birthPlace}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-birthdate" className="block text-xs font-medium text-slate-700">
                  4. Tanggal lahir <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reg-birthdate"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.birthDate ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {fieldErrors.birthDate && (
                  <p className="text-xs text-rose-600">{fieldErrors.birthDate}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-ktp" className="block text-xs font-medium text-slate-700">
                5. Nomor KTP (16 digit) <span className="text-rose-500">*</span>
              </label>
              <input
                id="reg-ktp"
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={ktpNumber}
                onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                placeholder="Masukkan 16 digit NIK KTP"
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.ktpNumber ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{fieldErrors.ktpNumber ? <span className="text-rose-600">{fieldErrors.ktpNumber}</span> : 'Wajib 16 digit angka'}</span>
                <span className="tabular-nums">{ktpNumber.length}/16</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="reg-hp1" className="block text-xs font-medium text-slate-700">
                  6. Nomor HP 1 <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reg-hp1"
                  type="tel"
                  inputMode="tel"
                  value={phone1}
                  onChange={(e) => setPhone1(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.phone1 ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {fieldErrors.phone1 && (
                  <p className="text-xs text-rose-600">{fieldErrors.phone1}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="reg-hp2" className="block text-xs font-medium text-slate-700">
                  7. Nomor HP 2 (WAJIB AKTIF) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="reg-hp2"
                  type="tel"
                  inputMode="tel"
                  value={phone2}
                  onChange={(e) => setPhone2(e.target.value)}
                  placeholder="Nomor WhatsApp aktif"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.phone2 ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
                {fieldErrors.phone2 && (
                  <p className="text-xs text-rose-600">{fieldErrors.phone2}</p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700">
                8. Email (Opsional)
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.email ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              {fieldErrors.email && (
                <p className="text-xs text-rose-600">{fieldErrors.email}</p>
              )}
            </div>
          </section>

          {/* SECTION C - ALAMAT PEMASANGAN */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION C - ALAMAT PEMASANGAN
              </h2>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-address" className="block text-xs font-medium text-slate-700">
                9. Nama jalan / alamat lengkap <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="reg-address"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Contoh Raya No. 12, Perumahan / Blok / Nomor Rumah"
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.address ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              {fieldErrors.address && (
                <p className="text-xs text-rose-600">{fieldErrors.address}</p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  RT <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={rt}
                  onChange={(e) => setRt(e.target.value)}
                  placeholder="001"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.rt ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  RW <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={rw}
                  onChange={(e) => setRw(e.target.value)}
                  placeholder="002"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.rw ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>

              <div className="space-y-1 col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Kelurahan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={kelurahan}
                  onChange={(e) => setKelurahan(e.target.value)}
                  placeholder="Nama Kelurahan"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.kelurahan ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Kecamatan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={kecamatan}
                  onChange={(e) => setKecamatan(e.target.value)}
                  placeholder="Nama Kecamatan"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.kecamatan ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Kota / Kabupaten <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Nama Kota / Kabupaten"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.city ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Provinsi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="Nama Provinsi"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.province ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Kode pos <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Contoh: 12730"
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg border bg-white text-sm tabular-nums focus:outline-none focus:border-[#F36B21] ${
                    fieldErrors.postalCode ? 'border-rose-400' : 'border-[#E8E8E8]'
                  }`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="reg-landmark" className="block text-xs font-medium text-slate-700">
                10. Patokan lokasi <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="reg-landmark"
                rows={2}
                value={locationLandmark}
                onChange={(e) => setLocationLandmark(e.target.value)}
                placeholder="Sebelah minimarket, rumah pagar hitam, dekat masjid, dan sebagainya."
                className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.locationLandmark ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              {fieldErrors.locationLandmark && (
                <p className="text-xs text-rose-600">{fieldErrors.locationLandmark}</p>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="reg-maps" className="block text-xs font-medium text-slate-700">
                  11. Share lokasi alamat pemasangan (Google Maps) <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={openGoogleMapsHelper}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#F7F8FA] hover:bg-slate-200/70 border border-[#E8E8E8] text-xs font-semibold text-[#F36B21] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Buka Google Maps</span>
                </button>
              </div>
              <input
                id="reg-maps"
                type="url"
                value={mapsUrl}
                onChange={(e) => setMapsUrl(e.target.value)}
                placeholder="Tempel link Google Maps (contoh: https://maps.app.goo.gl/... atau -6.2088,106.8456)"
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-lg border bg-white text-sm focus:outline-none focus:border-[#F36B21] ${
                  fieldErrors.mapsUrl ? 'border-rose-400' : 'border-[#E8E8E8]'
                }`}
              />
              {fieldErrors.mapsUrl && (
                <p className="text-xs text-rose-600">{fieldErrors.mapsUrl}</p>
              )}
              {mapsPreviewHref && (
                <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-[#1D7A4E]">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span className="truncate">{mapsUrl.trim()}</span>
                  </div>
                  <a
                    href={mapsPreviewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#269B63] hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Lihat Lokasi</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* SECTION D - PILIHAN PAKET INTERNET (§5, §6, §7, §8) */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION D - PILIHAN PAKET INTERNET
              </h2>
              {activeLink && (
                <span className="text-xs font-medium text-slate-500">
                  {getConfigLabel(activeLink.categoryConfig)}
                  {activeLink.region ? ` · Wilayah ${activeLink.region}` : ''}
                </span>
              )}
            </div>

            {/* STB TV Notice (§8) */}
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
              <Info className="w-4 h-4 text-[#F36B21] shrink-0 mt-0.5" />
              <span>
                INFORMASI: Paket dengan STB TV sedang tidak tersedia untuk sementara waktu. Silakan pilih paket internet reguler yang tersedia.
              </span>
            </div>

            {fieldErrors.packageId && (
              <p className="text-xs text-rose-600">{fieldErrors.packageId}</p>
            )}

            {/* OXYLITE SECTION (ONLY if enabled by link config) */}
            {oxylitePackages.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold tracking-wide text-[#202124] uppercase">
                    OXYLITE ({activeLink?.region})
                  </h3>
                  <span className="text-[11px] text-slate-500">Pembayaran Bulanan</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {oxylitePackages.map((pkg) => {
                    const isSelected = selectedPackageId === pkg.id;
                    return (
                      <div
                        key={pkg.id}
                        className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'border-[#F36B21] bg-orange-50/50'
                            : 'border-[#E8E8E8] bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span>OxyLite · {pkg.region}</span>
                            <span>Bulanan</span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-base font-bold text-[#202124] flex items-center gap-1.5">
                              <Wifi className="w-4 h-4 text-[#F36B21]" />
                              {pkg.speedMbps} Mbps
                            </span>
                            <span className="text-sm font-bold text-[#F36B21] tabular-nums">
                              {formatIdr(pkg.monthlyPrice)}
                              <span className="text-[11px] font-normal text-slate-500">/bln</span>
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectPackage(pkg, 'Bulanan')}
                          className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#F36B21] text-white'
                              : 'bg-[#F7F8FA] hover:bg-slate-200/70 text-[#202124] border border-[#E8E8E8]'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                          <span>{isSelected ? 'Paket Dipilih' : 'Pilih Paket'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STREAM SECTION (ONLY if enabled by link config) */}
            {streamPackages.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold tracking-wide text-[#202124] uppercase">
                    STREAM (SEMUA WILAYAH)
                  </h3>
                  <span className="text-[11px] text-slate-500">Semua Area Tercover</span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {streamPackages.map((pkg) => {
                    const isSelected = selectedPackageId === pkg.id;
                    const hasAnnualPromo =
                      pkg.annualPromoEnabled && Boolean(pkg.annualPrice && pkg.annualPrice > 0);
                    const promoLabel = pkg.promoName || 'BAYAR 12 BULAN, GET 24 BULAN';
                    const durationMonths = pkg.annualDurationMonths || 24;

                    return (
                      <div
                        key={pkg.id}
                        className={`p-4 rounded-xl border transition-colors space-y-3 ${
                          isSelected
                            ? 'border-[#F36B21] bg-orange-50/40'
                            : 'border-[#E8E8E8] bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-slate-500">
                              Stream · Semua Wilayah
                            </div>
                            <div className="text-base font-bold text-[#202124] flex items-center gap-1.5 mt-0.5">
                              <Wifi className="w-4 h-4 text-[#269B63]" />
                              <span>STREAM {pkg.speedMbps} Mbps</span>
                            </div>
                          </div>

                          {hasAnnualPromo && (
                            <span className="px-2.5 py-1 rounded-md bg-[#269B63]/15 text-[#196E45] text-[11px] font-bold">
                              PROMO {promoLabel}
                            </span>
                          )}
                        </div>

                        {hasAnnualPromo && pkg.annualPrice ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* 1. Bulanan */}
                            <button
                              type="button"
                              onClick={() => handleSelectPackage(pkg, 'Bulanan')}
                              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                                isSelected && paymentMethod === 'Bulanan'
                                  ? 'border-[#F36B21] bg-white ring-1 ring-[#F36B21]/30'
                                  : 'border-[#E8E8E8] bg-[#F7F8FA] hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-semibold text-[#202124]">
                                <span>1. Bulanan</span>
                                {isSelected && paymentMethod === 'Bulanan' && (
                                  <Check className="w-3.5 h-3.5 text-[#F36B21]" />
                                )}
                              </div>
                              <div className="text-sm font-bold text-[#202124] tabular-nums">
                                {formatIdr(pkg.monthlyPrice)}{' '}
                                <span className="text-xs font-normal text-slate-500">/ bulan</span>
                              </div>
                            </button>

                            {/* 2. Tahunan - Bayar 12 Bulan Get 24 Bulan */}
                            <button
                              type="button"
                              onClick={() => handleSelectPackage(pkg, 'Tahunan')}
                              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                                isSelected && paymentMethod === 'Tahunan'
                                  ? 'border-[#269B63] bg-emerald-50/60 ring-1 ring-[#269B63]/30'
                                  : 'border-[#E8E8E8] bg-[#F7F8FA] hover:bg-slate-100'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-semibold text-[#196E45]">
                                <span>2. Tahunan - Bayar 12 Bulan Get {durationMonths} Bulan</span>
                                {isSelected && paymentMethod === 'Tahunan' && (
                                  <Check className="w-3.5 h-3.5 text-[#269B63]" />
                                )}
                              </div>
                              <div className="text-sm font-bold text-[#202124] tabular-nums">
                                {formatIdr(pkg.annualPrice)}
                              </div>
                              <div className="text-[11px] font-medium text-[#269B63]">
                                Masa layanan {durationMonths} bulan
                              </div>
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                            <div>
                              <div className="text-[11px] text-slate-500">Pembayaran Bulanan</div>
                              <div className="text-sm font-bold text-[#202124] tabular-nums">
                                {formatIdr(pkg.monthlyPrice)}{' '}
                                <span className="text-xs font-normal text-slate-500">/ bulan</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleSelectPackage(pkg, 'Bulanan')}
                              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#F36B21] text-white'
                                  : 'bg-[#F7F8FA] hover:bg-slate-200/70 text-[#202124] border border-[#E8E8E8]'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                              <span>{isSelected ? 'Paket Dipilih' : 'Pilih Paket'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* SECTION E - RIWAYAT BERLANGGANAN */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION E - RIWAYAT BERLANGGANAN
              </h2>
            </div>

            <div className="space-y-2.5">
              <label className="block text-sm font-medium text-[#202124]">
                Apakah Bapak/Ibu sudah pernah berlangganan dengan internet Oxygen? <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['Belum', 'Sudah'] as YesNoChoice[]).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setPreviousOxygenCustomer(choice)}
                    className={`min-h-[44px] px-4 py-2 rounded-lg border text-sm font-semibold transition-colors cursor-pointer ${
                      previousOxygenCustomer === choice
                        ? 'bg-orange-50 border-[#F36B21] text-[#C84E0E]'
                        : 'bg-white border-[#E8E8E8] text-slate-700 hover:bg-[#F7F8FA]'
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>

            {previousOxygenCustomer === 'Sudah' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Nomor pelanggan lama (opsional)
                  </label>
                  <input
                    type="text"
                    value={oldCustomerNumber}
                    onChange={(e) => setOldCustomerNumber(e.target.value)}
                    placeholder="Contoh: 104882910"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-[#F36B21]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Keterangan tambahan (opsional)
                  </label>
                  <input
                    type="text"
                    value={previousOxygenNote}
                    onChange={(e) => setPreviousOxygenNote(e.target.value)}
                    placeholder="Misal: pasang lokasi baru"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E8E8E8] bg-white text-sm focus:outline-none focus:border-[#F36B21]"
                  />
                </div>
              </div>
            )}
          </section>

          {/* SECTION F - UPLOAD DOKUMEN */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-[#E8E8E8] pb-2.5">
              <h2 className="text-sm font-bold text-[#202124]">
                SECTION F - UPLOAD DOKUMEN
              </h2>
            </div>

            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E8E8E8] text-xs text-slate-600 leading-relaxed flex items-start gap-2">
              <Info className="w-4 h-4 text-[#269B63] shrink-0 mt-0.5" />
              <span>
                Foto identitas dapat diberikan watermark oleh customer selama informasi yang diperlukan untuk verifikasi tetap terbaca.
              </span>
            </div>

            {/* 1. Foto KTP / SIM */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                1. Foto KTP / SIM (JPG, JPEG, PNG, atau PDF · Maks 5 MB) <span className="text-rose-500">*</span>
              </label>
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
                  className={`w-full min-h-[96px] p-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
                    fieldErrors.ktp_sim
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 bg-[#F7F8FA] hover:border-[#F36B21]'
                  }`}
                >
                  <Upload className="w-5 h-5 text-[#F36B21]" />
                  <span className="text-xs font-semibold text-[#202124]">
                    Pilih atau unggah Foto KTP / SIM
                  </span>
                  <span className="text-[11px] text-slate-500">
                    JPG, JPEG, PNG, PDF · Maksimal 5 MB
                  </span>
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-[#E8E8E8] bg-[#F7F8FA] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#269B63] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202124] truncate">
                          {ktpFile.name}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {(ktpFile.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => ktpInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-md bg-white border border-[#E8E8E8] text-xs font-semibold text-[#202124] hover:bg-slate-100 cursor-pointer"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile('ktp_sim')}
                        className="p-1.5 rounded-md bg-white border border-[#E8E8E8] text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label="Hapus foto KTP"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {ktpPreviewUrl && (
                    <img
                      src={ktpPreviewUrl}
                      alt="Preview Foto KTP"
                      className="w-full max-h-48 object-contain rounded-lg border border-[#E8E8E8] bg-white"
                    />
                  )}
                </div>
              )}
              {fieldErrors.ktp_sim && (
                <p className="text-xs text-rose-600">{fieldErrors.ktp_sim}</p>
              )}
            </div>

            {/* 2. Foto Rumah Tampak Depan */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                2. Foto rumah tampak depan (JPG, JPEG, atau PNG · Maks 5 MB) <span className="text-rose-500">*</span>
              </label>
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
                  className={`w-full min-h-[96px] p-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer ${
                    fieldErrors.house_front
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-slate-300 bg-[#F7F8FA] hover:border-[#F36B21]'
                  }`}
                >
                  <Upload className="w-5 h-5 text-[#F36B21]" />
                  <span className="text-xs font-semibold text-[#202124]">
                    Pilih atau unggah Foto Rumah Tampak Depan
                  </span>
                  <span className="text-[11px] text-slate-500">
                    JPG, JPEG, PNG · Maksimal 5 MB
                  </span>
                </button>
              ) : (
                <div className="p-3 rounded-xl border border-[#E8E8E8] bg-[#F7F8FA] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-[#269B63] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#202124] truncate">
                          {houseFile.name}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {(houseFile.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => houseInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-md bg-white border border-[#E8E8E8] text-xs font-semibold text-[#202124] hover:bg-slate-100 cursor-pointer"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile('house_front')}
                        className="p-1.5 rounded-md bg-white border border-[#E8E8E8] text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label="Hapus foto rumah"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {housePreviewUrl && (
                    <img
                      src={housePreviewUrl}
                      alt="Preview Foto Rumah Tampak Depan"
                      className="w-full max-h-48 object-contain rounded-lg border border-[#E8E8E8] bg-white"
                    />
                  )}
                </div>
              )}
              {fieldErrors.house_front && (
                <p className="text-xs text-rose-600">{fieldErrors.house_front}</p>
              )}
            </div>
          </section>

          {/* RINGKASAN PESANAN CUSTOMER (§9) */}
          {computedSummary && (
            <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-3">
              <div className="border-b border-[#E8E8E8] pb-2.5">
                <h2 className="text-sm font-bold text-[#202124]">
                  RINGKASAN PESANAN CUSTOMER
                </h2>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-xs">Paket Internet</span>
                  <span className="font-bold text-[#202124]">
                    {computedSummary.pkg.category.toUpperCase()}
                    {computedSummary.pkg.category === 'OxyLite'
                      ? ` ${computedSummary.pkg.region.toUpperCase()}`
                      : ''}{' '}
                    {computedSummary.pkg.speedMbps} Mbps
                  </span>
                </div>

                {computedSummary.pkg.category === 'OxyLite' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 text-xs">Wilayah</span>
                    <span className="font-medium text-[#202124]">
                      {computedSummary.pkg.region}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-xs">Metode Pembayaran</span>
                  <span className="font-semibold text-[#202124]">
                    {computedSummary.method}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 text-xs">Masa Layanan</span>
                  <span className="font-medium text-[#202124] tabular-nums">
                    {computedSummary.serviceDuration} bulan
                  </span>
                </div>

                {computedSummary.promo && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 text-xs">Promo</span>
                    <span className="font-semibold text-[#269B63] text-right">
                      {computedSummary.promo}
                    </span>
                  </div>
                )}

                <div className="pt-2.5 border-t border-[#E8E8E8] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#202124]">
                    {computedSummary.method === 'Tahunan' ? 'Total Pembayaran' : 'Harga'}
                  </span>
                  <span className="text-lg font-bold text-[#F36B21] tabular-nums">
                    {formatIdr(computedSummary.totalPrice)}
                    {computedSummary.method === 'Bulanan' && (
                      <span className="text-xs font-normal text-slate-500"> / bulan</span>
                    )}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* PERSETUJUAN & SUBMIT (§10) */}
          <section className="bg-white border border-[#E8E8E8] rounded-xl p-5 sm:p-6 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => {
                  setConsentAccepted(e.target.checked);
                  if (e.target.checked) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.consentAccepted;
                      return next;
                    });
                  }
                }}
                className="mt-0.5 w-4 h-4 accent-[#F36B21] rounded cursor-pointer shrink-0"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Dengan mengisi formulir ini maka Anda menyatakan bahwa informasi yang diberikan adalah benar dan menyetujui pemrosesan data untuk keperluan registrasi, verifikasi, dan pemasangan layanan Oxygen sesuai syarat dan ketentuan yang berlaku.
              </span>
            </label>
            {fieldErrors.consentAccepted && (
              <p className="text-xs text-rose-600">{fieldErrors.consentAccepted}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#F36B21] hover:bg-[#dc5b16] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>MENGIRIM REGISTRASI...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>KIRIM REGISTRASI</span>
                </>
              )}
            </button>
          </section>
        </form>
      </div>
    </div>
  );
};
