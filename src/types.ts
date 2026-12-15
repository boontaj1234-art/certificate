export type TrainingStatus = 'OPEN' | 'CLOSED';
export type TemplateMode = 'FRAME_ONLY' | 'FULL_DESIGN';
export type CertificateApprovalStatus = 'PENDING' | 'ISSUED';

export type LayoutElementKey =
  | 'certNumber'
  | 'emblem'
  | 'header'
  | 'recipient'
  | 'details'
  | 'locationDate'
  | 'signature';

export interface CertificateLayoutElement {
  x: number; // Percentage 0..100 of certificate width
  y: number; // Percentage 0..100 of certificate height
  size: number; // Font size in px (or logo size in px for emblem) on 1123x794 virtual canvas
  emblemSize?: number; // Legacy field for backward compatibility
}

export const DEFAULT_HEADER_TITLE =
  'กลุ่มโรงเรียนตะเคียนลมศักดิ์\nสำนักงานเขตพื้นที่การศึกษาประถมศึกษาศรีสะเกษ เขต 3';
export const DEFAULT_HEADER_SUBTITLE = 'ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า';

export interface CertificateLayoutConfig {
  certNumber: CertificateLayoutElement;
  emblem: CertificateLayoutElement;
  header: CertificateLayoutElement;
  recipient: CertificateLayoutElement;
  details: CertificateLayoutElement;
  locationDate: CertificateLayoutElement;
  signature: CertificateLayoutElement;
  headerTitle?: string;
  headerSubtitle?: string;
}

export const DEFAULT_CERTIFICATE_LAYOUT: CertificateLayoutConfig = {
  certNumber: { x: 84, y: 8, size: 16 },
  emblem: { x: 50, y: 11.5, size: 96 },
  header: { x: 50, y: 26, size: 24 },
  recipient: { x: 50, y: 45, size: 34 },
  details: { x: 50, y: 60, size: 16 },
  locationDate: { x: 50, y: 72, size: 15 },
  signature: { x: 50, y: 86, size: 16 },
  headerTitle: DEFAULT_HEADER_TITLE,
  headerSubtitle: DEFAULT_HEADER_SUBTITLE,
};

export function mergeCertificateLayout(
  partial?: Partial<CertificateLayoutConfig> | null,
  legacyNameOffsetY?: number
): CertificateLayoutConfig {
  const base: CertificateLayoutConfig = {
    certNumber: { ...DEFAULT_CERTIFICATE_LAYOUT.certNumber },
    emblem: { ...DEFAULT_CERTIFICATE_LAYOUT.emblem },
    header: { ...DEFAULT_CERTIFICATE_LAYOUT.header },
    recipient: { ...DEFAULT_CERTIFICATE_LAYOUT.recipient },
    details: { ...DEFAULT_CERTIFICATE_LAYOUT.details },
    locationDate: { ...DEFAULT_CERTIFICATE_LAYOUT.locationDate },
    signature: { ...DEFAULT_CERTIFICATE_LAYOUT.signature },
    headerTitle: DEFAULT_HEADER_TITLE,
    headerSubtitle: DEFAULT_HEADER_SUBTITLE,
  };

  if (legacyNameOffsetY) {
    base.recipient.y = Math.max(10, Math.min(90, base.recipient.y + legacyNameOffsetY));
  }

  if (!partial) return base;

  const emblemSizeFallback = partial.header?.emblemSize;

  return {
    certNumber: { ...base.certNumber, ...(partial.certNumber || {}) },
    emblem: {
      ...base.emblem,
      ...(emblemSizeFallback ? { size: emblemSizeFallback } : {}),
      ...(partial.emblem || {}),
    },
    header: { ...base.header, ...(partial.header || {}) },
    recipient: { ...base.recipient, ...(partial.recipient || {}) },
    details: { ...base.details, ...(partial.details || {}) },
    locationDate: { ...base.locationDate, ...(partial.locationDate || {}) },
    signature: { ...base.signature, ...(partial.signature || {}) },
    headerTitle:
      partial.headerTitle !== undefined ? partial.headerTitle : base.headerTitle,
    headerSubtitle:
      partial.headerSubtitle !== undefined ? partial.headerSubtitle : base.headerSubtitle,
  };
}

export interface AdminUser {
  username: string;
  name: string;
  role: string;
}

export interface TrainingItem {
  trainingId: string;
  title: string;
  description: string;
  trainingDate: string;
  location: string;
  signerName: string;
  signerPosition: string;
  signerSignature: string; // Base64 PNG/WebP data URL
  certPrefix: string;
  certYear: string;
  status: TrainingStatus;
  createdAt: string;
  createdBy: string;
  issuedCount?: number;
  pendingCount?: number;
  certTemplate?: string; // Base64 JPEG/WebP data URL of custom certificate background
  templateMode?: TemplateMode;
  nameOffsetY?: number; // Legacy vertical adjustment
  emblemImage?: string; // Base64 PNG data URL of cluster or school emblem
  layoutConfig?: CertificateLayoutConfig;
}

export interface CertificateRecord {
  certId: string;
  certNumber: string;
  runningSeq: number;
  approvalStatus?: CertificateApprovalStatus;
  trainingId: string;
  trainingTitle: string;
  fullName: string;
  position: string;
  affiliation?: string;
  issuedAt: string;
  // Hydrated training fields for rendering
  description?: string;
  trainingDate?: string;
  location?: string;
  signerName?: string;
  signerPosition?: string;
  signerSignature?: string;
  certTemplate?: string;
  templateMode?: TemplateMode;
  nameOffsetY?: number;
  emblemImage?: string;
  layoutConfig?: CertificateLayoutConfig;
}

export interface RegistrySettings {
  nextSequence: number;
  defaultPrefix: string;
  defaultYear: string;
  numberDigits: number;
  defaultEmblem?: string;
  publicAppUrl?: string;
}

export interface DashboardData {
  trainings: TrainingItem[];
  certificates: CertificateRecord[];
  settings: RegistrySettings;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  code?: string;
  message?: string;
  data?: T;
}
