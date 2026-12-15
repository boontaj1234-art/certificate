import type {
  AdminUser,
  ApiResponse,
  CertificateLayoutConfig,
  CertificateRecord,
  DashboardData,
  RegistrySettings,
  TrainingItem,
  TrainingStatus,
} from '../types';

export const GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbzy63UNzTl0yoYPbamSa237Z4KCYOyVmkAODsRj_CQ0SO6Lb1hzssMZNzDPsK2kjite_A/exec';

export const GOOGLE_SHEET_ID = '1YQYTPyULIx57cAaytIpT1Q7YHpVbVJHbeOhnKP-MnaY';

function buildConnectionErrorMessage(): string {
  return (
    'ไม่สามารถเชื่อมต่อ Google Apps Script ได้ (Failed to fetch) ' +
    'กรุณาตรวจสอบว่าได้นำโค้ด Code.gs ไปวางแล้วกด Deploy > จัดการการทำให้ใช้งานได้ > แก้ไข > เลือก "เวอร์ชันใหม่" ' +
    'และตั้งสิทธิ์ "ผู้มีสิทธิ์เข้าถึง (Who has access)" เป็น "ทุกคน (Anyone)"'
  );
}

async function callGasGet<T>(params: Record<string, string>): Promise<ApiResponse<T>> {
  const url = new URL(GAS_WEB_APP_URL);
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
    });
  } catch {
    throw new Error(buildConnectionErrorMessage());
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new Error(
      'Google Apps Script ตอบกลับไม่ใช่รูปแบบ JSON กรุณาตรวจสอบว่าได้ Deploy โค้ด Code.gs เวอร์ชันล่าสุดและอนุญาตสิทธิ์สคริปต์แล้ว'
    );
  }
}

async function callGasPost<T>(payload: Record<string, unknown>): Promise<ApiResponse<T>> {
  let response: Response;
  try {
    // credentials: 'omit' prevents multi-account Google cookie conflicts on Apps Script redirects
    // text/plain avoids CORS preflight OPTIONS requests
    response = await fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(buildConnectionErrorMessage());
  }

  const text = await response.text();
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    throw new Error(
      'Google Apps Script ตอบกลับไม่ใช่รูปแบบ JSON กรุณาตรวจสอบว่าได้ Deploy โค้ด Code.gs เวอร์ชันล่าสุดและตั้งสิทธิ์เป็น "ทุกคน (Anyone)" แล้ว'
    );
  }
}

export async function pingGasServer(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await callGasGet<unknown>({ action: 'ping' });
    if (res.success) {
      return {
        ok: true,
        message: res.message || 'เชื่อมต่อ Google Apps Script สำเร็จ',
      };
    }
    return {
      ok: false,
      message: res.message || 'Apps Script ตอบกลับไม่สำเร็จ',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : buildConnectionErrorMessage(),
    };
  }
}

export async function loginAdmin(username: string, password: string): Promise<AdminUser> {
  const res = await callGasPost<{ user: AdminUser }>({
    action: 'login',
    username: username.trim(),
    password: password.trim(),
  });

  if (!res.success || !res.data?.user) {
    throw new Error(res.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }
  return res.data.user;
}

export async function fetchAdminDashboard(): Promise<DashboardData> {
  const res = await callGasGet<DashboardData>({ action: 'getDashboard' });
  if (!res.success || !res.data) {
    throw new Error(res.message || 'ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้');
  }
  return res.data;
}

export interface CreateTrainingPayload {
  title: string;
  description: string;
  trainingDate: string;
  location: string;
  signerName: string;
  signerPosition: string;
  signerSignature: string;
  certPrefix: string;
  certYear: string;
  status?: TrainingStatus;
  createdBy: string;
  certTemplate?: string;
  templateMode?: 'FRAME_ONLY' | 'FULL_DESIGN';
  nameOffsetY?: number;
  emblemImage?: string;
  layoutConfig?: CertificateLayoutConfig;
}

export async function createTraining(payload: CreateTrainingPayload): Promise<TrainingItem> {
  const res = await callGasPost<{ training: TrainingItem }>({
    action: 'createTraining',
    ...payload,
  });

  if (!res.success || !res.data?.training) {
    throw new Error(res.message || 'ไม่สามารถบันทึกรายการอบรมได้');
  }
  return res.data.training;
}

export interface UpdateTrainingPayload extends CreateTrainingPayload {
  trainingId: string;
}

export async function updateTraining(payload: UpdateTrainingPayload): Promise<TrainingItem> {
  const res = await callGasPost<{ training: TrainingItem }>({
    action: 'updateTraining',
    ...payload,
  });

  if (!res.success || !res.data?.training) {
    throw new Error(res.message || 'ไม่สามารถแก้ไขรายการอบรมได้');
  }
  return res.data.training;
}

export async function updateTrainingStatus(
  trainingId: string,
  status: TrainingStatus
): Promise<void> {
  const res = await callGasPost({
    action: 'updateTrainingStatus',
    trainingId,
    status,
  });
  if (!res.success) {
    throw new Error(res.message || 'ไม่สามารถเปลี่ยนสถานะรายการอบรมได้');
  }
}

export async function deleteTraining(trainingId: string): Promise<void> {
  const res = await callGasPost({
    action: 'deleteTraining',
    trainingId,
  });
  if (!res.success) {
    throw new Error(res.message || 'ไม่สามารถลบรายการอบรมได้');
  }
}

export async function updateRegistrySettings(
  settings: RegistrySettings
): Promise<RegistrySettings> {
  const res = await callGasPost<{ settings: RegistrySettings }>({
    action: 'updateSettings',
    ...settings,
  });
  if (!res.success || !res.data?.settings) {
    throw new Error(res.message || 'ไม่สามารถบันทึกการตั้งค่าเลขเกียรติบัตรได้');
  }
  return res.data.settings;
}

export async function fetchPublicTraining(trainingId: string): Promise<{
  training: TrainingItem;
  recentCertificates: CertificateRecord[];
}> {
  const res = await callGasGet<{
    training: TrainingItem;
    recentCertificates: CertificateRecord[];
  }>({
    action: 'getPublicTraining',
    trainingId,
  });

  if (!res.success || !res.data?.training) {
    throw new Error(res.message || 'ไม่พบข้อมูลการอบรมสัมมนา หรือลิงก์ไม่ถูกต้อง');
  }
  return res.data;
}

export interface IssueCertificatePayload {
  trainingId: string;
  fullName: string;
  position: string;
  affiliation?: string;
}

export class DuplicateRegistrationError extends Error {
  duplicate?: CertificateRecord;
  training?: TrainingItem;

  constructor(
    message: string,
    duplicate?: CertificateRecord,
    training?: TrainingItem
  ) {
    super(message);
    this.name = 'DuplicateRegistrationError';
    this.duplicate = duplicate;
    this.training = training;
  }
}

export async function issueCertificate(
  payload: IssueCertificatePayload
): Promise<{
  certificate: CertificateRecord;
  training: TrainingItem;
}> {
  const res = await callGasPost<{
    certificate?: CertificateRecord;
    duplicate?: CertificateRecord;
    training?: TrainingItem;
  }>({
    action: 'issueCertificate',
    ...payload,
  });

  if (!res.success) {
    if (res.code === 'DUPLICATE_REGISTRATION' || res.data?.duplicate) {
      throw new DuplicateRegistrationError(
        res.message || 'ชื่อ-นามสกุลนี้ได้ลงทะเบียนขอรับเกียรติบัตรในรายการอบรมนี้แล้ว',
        res.data?.duplicate,
        res.data?.training
      );
    }
    throw new Error(res.message || 'ไม่สามารถออกเกียรติบัตรได้');
  }

  if (!res.data?.certificate || !res.data?.training) {
    throw new Error(res.message || 'ไม่สามารถลงทะเบียนขอรับเกียรติบัตรได้');
  }
  return {
    certificate: res.data.certificate,
    training: res.data.training,
  };
}

export interface UpdateCertificatePayload {
  certId: string;
  certNumber: string;
  fullName: string;
  position: string;
  affiliation?: string;
}

export async function updateCertificate(
  payload: UpdateCertificatePayload
): Promise<CertificateRecord> {
  const res = await callGasPost<{ certificate: CertificateRecord }>({
    action: 'updateCertificate',
    ...payload,
  });

  if (!res.success || !res.data?.certificate) {
    throw new Error(res.message || 'ไม่สามารถแก้ไขข้อมูลผู้เข้าอบรมได้');
  }
  return res.data.certificate;
}

export async function deleteCertificate(certId: string): Promise<void> {
  const res = await callGasPost({
    action: 'deleteCertificate',
    certId,
  });

  if (!res.success) {
    throw new Error(res.message || 'ไม่สามารถลบข้อมูลผู้เข้าอบรมได้');
  }
}

export async function approveCertificates(certIds: string[]): Promise<CertificateRecord[]> {
  const res = await callGasPost<{ certificates: CertificateRecord[] }>({
    action: 'approveCertificate',
    certIds,
  });

  if (!res.success || !res.data?.certificates) {
    throw new Error(res.message || 'ไม่สามารถออกเกียรติบัตรได้');
  }
  return res.data.certificates;
}
