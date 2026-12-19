export type UserRole = 'admin' | 'sales';

export interface AppUser {
  id: string;
  name: string;
  username: string;
  /** Demo credential for local simulation only (do not use for production auth) */
  demoPassword: string;
  role: UserRole;
  createdAt: string;
}

export interface SalesRep {
  id: string;
  userId: string;
  name: string;
  phone: string;
  username: string;
  isActive: boolean;
  createdAt: string;
}

export type PackageCategory = 'OxyLite' | 'Stream' | 'Oxygen';
export type PackageRegion = 'Jawa' | 'Luar Jawa' | 'All';
export type OxyliteRegion = 'Jawa' | 'Luar Jawa';

export type CoverageConfig = 'OXYLITE_STREAM' | 'STREAM_ONLY' | 'OXYLITE_ONLY';

export interface RegistrationPackage {
  id: string;
  category: PackageCategory;
  speedMbps: number;
  region: PackageRegion;
  monthlyPrice: number;
  annualPrice: number | null;
  annualDurationMonths: number | null;
  annualPromoEnabled: boolean;
  promoName: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type LinkStatus = 'Created' | 'Opened' | 'Submitted' | 'Expired';

export interface RegistrationLink {
  id: string;
  registrationId: string;
  token: string;
  customerName: string;
  customerPhone: string;
  salesId: string;
  salesName: string;
  categoryConfig: CoverageConfig;
  region: OxyliteRegion | null;
  status: LinkStatus;
  expiresAt: string;
  openedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
}

export type PaymentMethod = 'Bulanan' | 'Tahunan';

export type RegistrationStatus =
  | 'Link Created'
  | 'Link Opened'
  | 'Form Submitted'
  | 'Under Verification'
  | 'Approved'
  | 'Rejected'
  | 'Installation Scheduled'
  | 'Installed / Activated'
  | 'Cancelled';

export type YesNoChoice = 'Sudah' | 'Belum';

export interface RegistrationRecord {
  id: string;
  registrationNumber: string;
  linkId: string;
  token: string;
  salesId: string;
  salesName: string;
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
  previousSalesStatus: YesNoChoice;
  previousSalesName: string;
  previousSalesNote: string;
  previousOxygenCustomer: YesNoChoice;
  oldCustomerNumber: string;
  previousOxygenNote: string;
  packageId: string;
  packageCategory: PackageCategory;
  packageSpeed: number;
  packageRegion: PackageRegion;
  paymentMethod: PaymentMethod;
  priceSnapshot: number;
  serviceDuration: number;
  promoName: string | null;
  approvalStatus: RegistrationStatus;
  consentAt: string;
  submittedAt: string;
  createdAt: string;
}

export type RegistrationDocumentType = 'ktp_sim' | 'house_front';

export interface RegistrationDocumentMeta {
  id: string;
  registrationId: string;
  documentType: RegistrationDocumentType;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storagePath: string;
  createdAt: string;
}

export interface RegistrationStatusHistory {
  id: string;
  registrationId: string;
  oldStatus: RegistrationStatus;
  newStatus: RegistrationStatus;
  changedBy: string;
  note?: string;
  createdAt: string;
}

export interface CockpitSession {
  userId: string;
  name: string;
  username: string;
  role: UserRole;
  salesId?: string;
}
