import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  Printer,
  Search,
  User,
} from 'lucide-react';
import {
  DuplicateRegistrationError,
  fetchPublicTraining,
  issueCertificate,
} from '../services/gasApi';
import type { CertificateRecord, TrainingItem } from '../types';
import { downloadCertificatePng } from '../utils/certificateExport';
import { formatThaiDateFromInput } from '../utils/formatters';
import { CertificateCard, type CertificateRenderData } from './CertificateCard';

function normalizePersonNameKey(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase();
}

interface ParticipantPortalProps {
  trainingId: string;
  onBackToAdmin?: () => void;
  isAdminLoggedIn?: boolean;
}

const PREFIX_SUGGESTIONS = ['นาย', 'นาง', 'นางสาว', 'ว่าที่ ร.ต.', 'ดร.'];

const POSITION_SUGGESTIONS = [
  'ครู',
  'ครูผู้ช่วย',
  'ผู้อำนวยการสถานศึกษา',
  'รองผู้อำนวยการสถานศึกษา',
  'บุคลากรทางการศึกษา',
];

const ACADEMIC_RANK_SUGGESTIONS = [
  'ครูคศ.1',
  'ครูชำนาญการ',
  'ครูชำนาญการพิเศษ',
  'ครูเชี่ยวชาญ',
  'ครูเชี่ยวชาญพิเศษ',
];

const SCHOOL_OPTIONS = [
  'โรงเรียนบ้านหนองกาด',
  'โรงเรียนบ้านจันลม',
  'โรงเรียนบ้านทุ่งศักดิ์',
  'โรงเรียนบ้านตะเคียนช่างเหล็ก',
  'โรงเรียนบ้านกะกำ',
  'โรงเรียนบ้านบัวบก',
];

const OTHER_SCHOOL_VALUE = '__OTHER__';

export const ParticipantPortal: React.FC<ParticipantPortalProps> = ({
  trainingId,
  onBackToAdmin,
  isAdminLoggedIn,
}) => {
  const [training, setTraining] = useState<TrainingItem | null>(null);
  const [existingCerts, setExistingCerts] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Form fields
  const [titlePrefix, setTitlePrefix] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [position, setPosition] = useState('');
  const [academicRank, setAcademicRank] = useState('');
  const [schoolChoice, setSchoolChoice] = useState('');
  const [customAffiliation, setCustomAffiliation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [serverDuplicate, setServerDuplicate] = useState<CertificateRecord | null>(null);

  // Issued Certificate Result or Pending Verification
  const [issuedCert, setIssuedCert] = useState<CertificateRenderData | null>(null);
  const [pendingSubmission, setPendingSubmission] = useState<CertificateRecord | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Lookup existing certificate by name
  const [lookupQuery, setLookupQuery] = useState('');
  const [showLookup, setShowLookup] = useState(false);

  const isFetchingRef = useRef(false);

  const loadTraining = useCallback(
    async (silent = false) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (!silent) {
        setLoading(true);
        setLoadError('');
      }
      try {
        const res = await fetchPublicTraining(trainingId);
        setTraining(res.training);
        setExistingCerts(res.recentCertificates || []);
      } catch (err) {
        if (!silent) {
          setLoadError(
            err instanceof Error ? err.message : 'ไม่พบข้อมูลรายการอบรมสัมมนา'
          );
        }
      } finally {
        isFetchingRef.current = false;
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [trainingId]
  );

  useEffect(() => {
    loadTraining(false);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadTraining(true);
      }
    }, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadTraining(true);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [loadTraining]);

  const mapRecordToRenderData = useCallback(
    (c: CertificateRecord, t: TrainingItem): CertificateRenderData => ({
      certNumber: c.certNumber,
      certId: c.certId,
      fullName: c.fullName,
      position: c.position,
      affiliation: c.affiliation,
      trainingTitle: t.title,
      description: t.description,
      trainingDate: t.trainingDate,
      location: t.location,
      signerName: t.signerName,
      signerPosition: t.signerPosition,
      signerSignature: t.signerSignature,
      certTemplate: c.certTemplate || t.certTemplate,
      templateMode: c.templateMode || t.templateMode,
      nameOffsetY: c.nameOffsetY ?? t.nameOffsetY,
      emblemImage: c.emblemImage || t.emblemImage,
      layoutConfig: c.layoutConfig || t.layoutConfig,
    }),
    []
  );

  useEffect(() => {
    if (!pendingSubmission || !training) return;
    const match = existingCerts.find(
      (c) =>
        c.certId === pendingSubmission.certId &&
        c.approvalStatus !== 'PENDING' &&
        Boolean(c.certNumber)
    );
    if (match) {
      setIssuedCert(mapRecordToRenderData(match, training));
      setPendingSubmission(null);
    }
  }, [existingCerts, mapRecordToRenderData, pendingSubmission, training]);

  const previewCombinedName = `${titlePrefix.trim()}${firstName.trim()}${
    lastName.trim() ? `  ${lastName.trim()}` : ''
  }`;

  const { activeDuplicate, similarDuplicate } = useMemo(() => {
    const trimmedPrefix = titlePrefix.trim();
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();

    if (!trimmedFirst || !trimmedLast) {
      return {
        activeDuplicate: null as CertificateRecord | null,
        similarDuplicate: null as CertificateRecord | null,
      };
    }

    const combinedKey = trimmedPrefix
      ? normalizePersonNameKey(`${trimmedPrefix}${trimmedFirst}${trimmedLast}`)
      : '';

    const exact = combinedKey
      ? existingCerts.find((c) => normalizePersonNameKey(c.fullName) === combinedKey) ||
        (serverDuplicate && normalizePersonNameKey(serverDuplicate.fullName) === combinedKey
          ? serverDuplicate
          : null)
      : null;

    if (exact) {
      return { activeDuplicate: exact, similarDuplicate: null };
    }

    const nameBodyKey = normalizePersonNameKey(`${trimmedFirst}${trimmedLast}`);
    const similar =
      nameBodyKey.length >= 4
        ? existingCerts.find((c) => normalizePersonNameKey(c.fullName).endsWith(nameBodyKey)) ||
          null
        : null;

    return { activeDuplicate: null, similarDuplicate: similar };
  }, [existingCerts, firstName, lastName, serverDuplicate, titlePrefix]);

  const buildCombinedPosition = (rawPos: string, rawRank: string): string => {
    const p = rawPos.trim();
    const r = rawRank.trim();
    if (!r || r === 'ไม่มี') return p;
    if (p === 'ครู' && r.startsWith('ครู')) return r;
    if (p && r.startsWith(p)) return r;
    return p ? `${p} วิทยฐานะ ${r}` : r;
  };

  const previewCombinedPosition = buildCombinedPosition(position, academicRank);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const trimmedPrefix = titlePrefix.trim();
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedPos = position.trim();

    if (!trimmedPrefix || !trimmedFirst || !trimmedLast) {
      setSubmitError('กรุณากรอกคำนำหน้า ชื่อ และนามสกุลให้ครบถ้วน');
      return;
    }

    if (!trimmedPos) {
      setSubmitError('กรุณากรอกตำแหน่งให้ครบถ้วน');
      return;
    }

    if (schoolChoice === OTHER_SCHOOL_VALUE && !customAffiliation.trim()) {
      setSubmitError('กรุณาระบุชื่อโรงเรียน / สังกัด หรือเลือกจากรายการ');
      return;
    }

    const combinedFullName = `${trimmedPrefix}${trimmedFirst}  ${trimmedLast}`;
    const targetNameKey = normalizePersonNameKey(combinedFullName);
    const localDup =
      activeDuplicate ||
      existingCerts.find((c) => normalizePersonNameKey(c.fullName) === targetNameKey) ||
      null;

    if (localDup) {
      const isDupIssued = localDup.approvalStatus !== 'PENDING' && Boolean(localDup.certNumber);
      setServerDuplicate(localDup);
      setSubmitError(
        isDupIssued
          ? `พบข้อมูลซ้ำ: "${localDup.fullName}" ลงทะเบียนและออกเกียรติบัตรแล้ว (เลขที่ ${localDup.certNumber}) ไม่สามารถลงทะเบียนซ้ำได้`
          : `พบข้อมูลซ้ำ: "${localDup.fullName}" ได้ลงทะเบียนไว้ในระบบแล้ว (รอแอดมินตรวจสอบ/ออกเกียรติบัตร) กรุณาอย่าส่งข้อมูลซ้ำ`
      );
      return;
    }

    const combinedPosition = buildCombinedPosition(trimmedPos, academicRank);
    const finalAffiliation =
      schoolChoice === OTHER_SCHOOL_VALUE ? customAffiliation.trim() : schoolChoice.trim();

    setSubmitting(true);
    try {
      const res = await issueCertificate({
        trainingId,
        fullName: combinedFullName,
        position: combinedPosition,
        affiliation: finalAffiliation,
      });

      const isIssued =
        res.certificate.approvalStatus !== 'PENDING' && Boolean(res.certificate.certNumber);
      setServerDuplicate(null);
      if (isIssued) {
        setIssuedCert(mapRecordToRenderData(res.certificate, res.training));
        setPendingSubmission(null);
      } else {
        setPendingSubmission(res.certificate);
        setIssuedCert(null);
      }
      // Refresh list silently
      loadTraining(true);
    } catch (err) {
      if (err instanceof DuplicateRegistrationError) {
        if (err.duplicate) {
          const dupRecord = err.duplicate;
          setServerDuplicate(dupRecord);
          setExistingCerts((prev) =>
            prev.some((c) => c.certId === dupRecord.certId) ? prev : [dupRecord, ...prev]
          );
        }
        setSubmitError(err.message);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถส่งข้อมูลลงทะเบียนได้ กรุณาลองใหม่อีกครั้ง'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!issuedCert) return;
    setDownloading(true);
    try {
      await downloadCertificatePng(issuedCert);
    } finally {
      setDownloading(false);
    }
  };

  const issuedCertCount = existingCerts.filter(
    (c) => c.approvalStatus !== 'PENDING' && Boolean(c.certNumber)
  ).length;

  const filteredLookup = existingCerts.filter((c) => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return false;
    return c.fullName.toLowerCase().includes(q) || c.certNumber.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <Loader2 className="h-8 w-8 animate-spin text-blue-700" />
        <p className="mt-3 text-sm text-slate-600">กำลังโหลดข้อมูลการอบรมสัมมนา...</p>
      </div>
    );
  }

  if (loadError || !training) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">ไม่พบรายการอบรมสัมมนา</h1>
          <p className="mt-2 text-sm text-slate-600">
            {loadError || 'ลิงก์ขอรับเกียรติบัตรนี้อาจไม่ถูกต้องหรือถูกลบออกจากระบบแล้ว'}
          </p>
          {onBackToAdmin && (
            <button
              type="button"
              onClick={onBackToAdmin}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              กลับหน้าผู้ดูแลระบบ
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-50 text-slate-900 print:min-h-0 print:h-[210mm] print:overflow-hidden print:bg-white">
      {/* Top Organization Header */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-amber-400">
              <Award className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">
                ระบบขอรับเกียรติบัตรออนไลน์
              </div>
              <div className="truncate text-xs text-slate-500">
                กลุ่มพัฒนาคุณภาพการศึกษาตะเคียนลมศักดิ์ · สพป.ศรีสะเกษ เขต 3
              </div>
            </div>
          </div>

          {onBackToAdmin && (
            <button
              type="button"
              onClick={onBackToAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {isAdminLoggedIn ? 'กลับหน้า Admin' : 'หน้าเข้าสู่ระบบ Admin'}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6 print:m-0 print:max-w-none print:p-0 print:space-y-0">
        {/* Training Banner */}
        <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-700">
              โครงการอบรมสัมมนา
              {isAdminLoggedIn ? ` · ออกเกียรติบัตรแล้ว ${issuedCertCount} ฉบับ` : ''}
            </p>
            <h1 className="text-lg sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
              {training.title}
            </h1>
            {training.description && (
              <p className="text-sm text-slate-600 leading-relaxed">{training.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs sm:text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-slate-400" />
                {formatThaiDateFromInput(training.trainingDate)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-slate-400" />
                {training.location}
              </span>
            </div>
          </div>
        </section>

        {/* Prominent Quick Certificate Search (Moved to top above form) */}
        {!issuedCert && !pendingSubmission && training.status === 'OPEN' && (
          <section className="no-print rounded-2xl border-2 border-blue-300 bg-blue-50/90 p-4 sm:p-6 shadow-xs">
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  ต้องการตรวจสอบหรือดาวน์โหลดเกียรติบัตร?
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  กดปุ่มค้นหาเพื่อตรวจสอบสถานะหรือเปิดดาวน์โหลดจากชื่อ-นามสกุล หรือเลขที่เกียรติบัตรได้ทันที
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLookup((prev) => !prev)}
                className={`inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl px-5 py-3.5 sm:px-7 sm:py-4 text-sm sm:text-lg font-bold transition-colors text-center sm:whitespace-nowrap shrink-0 ${
                  showLookup
                    ? 'border-2 border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    : 'bg-blue-700 text-white shadow-md hover:bg-blue-800'
                }`}
              >
                <Search className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
                {showLookup ? 'ซ่อนช่องค้นหาเกียรติบัตร' : 'เคยขอรับแล้ว? ค้นหาเกียรติบัตร'}
              </button>
            </div>

            {showLookup && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-white p-4 space-y-3">
                <label
                  htmlFor="top-certificate-lookup"
                  className="block text-xs sm:text-sm font-medium text-slate-800"
                >
                  ค้นหาจากชื่อ-นามสกุล หรือเลขที่เกียรติบัตร
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="top-certificate-lookup"
                    type="text"
                    autoFocus
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    placeholder="พิมพ์ชื่อ-นามสกุล หรือเลขที่เกียรติบัตรของท่าน..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                </div>
                {lookupQuery.trim().length > 0 && (
                  <div className="space-y-2 pt-1">
                    {filteredLookup.length === 0 ? (
                      <p className="text-xs text-slate-500">ไม่พบรายชื่อที่ค้นหา</p>
                    ) : (
                      filteredLookup.map((c) => {
                        const cIssued = c.approvalStatus !== 'PENDING' && Boolean(c.certNumber);
                        return (
                          <div
                            key={c.certId}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{c.fullName}</p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                {cIssued ? `เลขที่ ${c.certNumber}` : 'ลงทะเบียนแล้ว'} · {c.position}
                              </p>
                            </div>
                            {cIssued ? (
                              <button
                                type="button"
                                onClick={() => setIssuedCert(mapRecordToRenderData(c, training))}
                                className="rounded-xl bg-blue-700 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                              >
                                เปิดเกียรติบัตร
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
                                <Clock className="h-3.5 w-3.5" />
                                รอแอดมินตรวจสอบ/ออกเกียรติบัตร
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Issued Certificate View OR Registration Form */}
        {issuedCert ? (
          <section className="space-y-5 print:space-y-0">
            <div className="no-print flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    ออกเกียรติบัตรเรียบร้อยแล้ว · เลขที่ {issuedCert.certNumber}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    ระบบได้บันทึกข้อมูลของคุณและออกหมายเลขเกียรติบัตรที่เป็นปัจจุบันให้เรียบร้อยแล้ว
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  พิมพ์ / บันทึก PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
                >
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  ดาวน์โหลดไฟล์ภาพ PNG
                </button>
              </div>
            </div>

            <CertificateCard data={issuedCert} />

            <div className="no-print flex justify-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setIssuedCert(null);
                  setPendingSubmission(null);
                  setTitlePrefix('');
                  setFirstName('');
                  setLastName('');
                  setPosition('');
                  setAcademicRank('');
                  setSchoolChoice('');
                  setCustomAffiliation('');
                }}
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                ยื่นขอรับเกียรติบัตรสำหรับรายชื่ออื่น
              </button>
            </div>
          </section>
        ) : pendingSubmission ? (
          <section className="no-print space-y-5">
            <div className="rounded-2xl border border-amber-200 bg-white p-6 sm:p-8">
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <Clock className="h-7 w-7" />
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  บันทึกข้อมูลลงทะเบียนเรียบร้อยแล้ว
                </h2>
                <p className="max-w-xl text-sm text-slate-600 leading-relaxed">
                  ข้อมูลของท่านอยู่ในขั้นตอนรอผู้ดูแลระบบ (Admin) ตรวจสอบความเรียบร้อยและกดออกเกียรติบัตร
                  เมื่อออกเกียรติบัตรแล้ว ท่านสามารถกลับมาค้นหารายชื่อเพื่อดาวน์โหลดเกียรติบัตรได้ทันที
                </p>
              </div>

              <div className="mx-auto mt-6 max-w-lg rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">ชื่อ-นามสกุล</span>
                  <span className="font-semibold text-slate-900 text-right">{pendingSubmission.fullName}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">ตำแหน่ง</span>
                  <span className="font-medium text-slate-800 text-right">{pendingSubmission.position}</span>
                </div>
                {pendingSubmission.affiliation && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500">สังกัด / โรงเรียน</span>
                    <span className="font-medium text-slate-800 text-right">
                      {pendingSubmission.affiliation}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                  <span className="text-slate-500">สถานะ</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    <Clock className="h-3.5 w-3.5" />
                    รอแอดมินตรวจสอบและออกเกียรติบัตร
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLookupQuery(pendingSubmission.fullName);
                    setPendingSubmission(null);
                    setShowLookup(true);
                    loadTraining(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  <Search className="h-4 w-4" />
                  ตรวจสอบสถานะ / ค้นหาเกียรติบัตร
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingSubmission(null);
                    setTitlePrefix('');
                    setFirstName('');
                    setLastName('');
                    setPosition('');
                    setAcademicRank('');
                    setSchoolChoice('');
                    setCustomAffiliation('');
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ลงทะเบียนรายชื่ออื่น
                </button>
              </div>
            </div>
          </section>
        ) : training.status === 'CLOSED' ? (
          <section className="no-print space-y-5">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
              <h2 className="text-base font-semibold text-amber-900">
                ปิดรับการส่งข้อมูลขอรับเกียรติบัตรแล้ว
              </h2>
              <p className="mt-1 text-sm text-amber-800">
                หากคุณเคยลงทะเบียนไว้ก่อนหน้านี้ สามารถค้นหารายชื่อเพื่อดาวน์โหลดเกียรติบัตรได้ด้านล่าง
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
              <label className="block text-sm font-medium text-slate-800">
                ค้นหาเกียรติบัตรที่เคยขอรับไว้ (พิมพ์ชื่อ-นามสกุล หรือเลขที่เกียรติบัตร)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อ-นามสกุลของท่าน..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              {lookupQuery.trim().length > 0 && (
                <div className="space-y-2 pt-1">
                  {filteredLookup.length === 0 ? (
                    <p className="text-xs text-slate-500">ไม่พบรายชื่อที่ค้นหา</p>
                  ) : (
                    filteredLookup.map((c) => {
                      const cIssued = c.approvalStatus !== 'PENDING' && Boolean(c.certNumber);
                      return (
                        <div
                          key={c.certId}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">{c.fullName}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {cIssued ? `เลขที่ ${c.certNumber}` : 'ลงทะเบียนแล้ว'} · {c.position}
                            </p>
                          </div>
                          {cIssued ? (
                            <button
                              type="button"
                              onClick={() => setIssuedCert(mapRecordToRenderData(c, training))}
                              className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                            >
                              เปิดเกียรติบัตร
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 whitespace-nowrap">
                              <Clock className="h-3.5 w-3.5" />
                              รอแอดมินตรวจสอบ/ออกเกียรติบัตร
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <div className="mb-6 border-b border-slate-100 pb-4">
              <h2 className="text-base font-semibold text-slate-900">
                กรอกข้อมูลผู้เข้าอบรมเพื่อขอรับเกียรติบัตร
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                กรุณาตรวจสอบตัวสะกดชื่อ-นามสกุล และตำแหน่งให้ถูกต้อง ข้อมูลจะส่งให้แอดมินตรวจสอบก่อนออกเกียรติบัตร
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Split Prefix / First Name / Last Name */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label
                      htmlFor="participant-prefix"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      คำนำหน้า <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="participant-prefix"
                      type="text"
                      required
                      value={titlePrefix}
                      onChange={(e) => {
                        setTitlePrefix(e.target.value);
                        setSubmitError('');
                      }}
                      placeholder="เช่น นาย, นาง, นางสาว"
                      className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                        activeDuplicate
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                          : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label
                      htmlFor="participant-firstname"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      ชื่อ <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="participant-firstname"
                        type="text"
                        required
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          setSubmitError('');
                        }}
                        placeholder="เช่น สมชาย"
                        className={`w-full rounded-xl border bg-white py-3 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                          activeDuplicate
                            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                            : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <label
                      htmlFor="participant-lastname"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      นามสกุล <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="participant-lastname"
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => {
                        setLastName(e.target.value);
                        setSubmitError('');
                      }}
                      placeholder="เช่น ใจดี"
                      className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                        activeDuplicate
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                          : 'border-slate-200 focus:border-blue-600 focus:ring-blue-600/15'
                      }`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400 mr-1">เลือกคำนำหน้าด่วน:</span>
                    {PREFIX_SUGGESTIONS.map((prefix) => (
                      <button
                        key={prefix}
                        type="button"
                        onClick={() => {
                          setTitlePrefix(prefix);
                          setSubmitError('');
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                          titlePrefix === prefix
                            ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {prefix}
                      </button>
                    ))}
                  </div>
                  {previewCombinedName && (
                    <span className="text-xs text-slate-500">
                      แสดงบนเกียรติบัตร:{' '}
                      <strong className="whitespace-pre-wrap font-semibold text-slate-800">
                        {previewCombinedName}
                      </strong>
                    </span>
                  )}
                </div>

                {activeDuplicate && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs sm:text-sm text-rose-900">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                      <div className="flex-1 space-y-2">
                        <div className="font-semibold text-rose-800">
                          แจ้งเตือน: พบรายชื่อนี้ลงทะเบียนซ้ำในระบบแล้ว
                        </div>
                        <p className="text-xs leading-relaxed text-rose-700">
                          {activeDuplicate.approvalStatus !== 'PENDING' &&
                          activeDuplicate.certNumber ? (
                            <>
                              ชื่อ <strong>"{activeDuplicate.fullName}"</strong> (
                              {activeDuplicate.position}
                              {activeDuplicate.affiliation
                                ? ` · ${activeDuplicate.affiliation}`
                                : ''}
                              ) ได้ลงทะเบียนและออกเกียรติบัตรแล้ว เลขที่{' '}
                              <strong className="tabular-nums">
                                {activeDuplicate.certNumber}
                              </strong>{' '}
                              ระบบจึงไม่อนุญาตให้ส่งข้อมูลซ้ำ
                            </>
                          ) : (
                            <>
                              ชื่อ <strong>"{activeDuplicate.fullName}"</strong> (
                              {activeDuplicate.position}
                              {activeDuplicate.affiliation
                                ? ` · ${activeDuplicate.affiliation}`
                                : ''}
                              ) ได้ลงทะเบียนไว้ในระบบแล้ว ขณะนี้อยู่ระหว่างรอแอดมินตรวจสอบและออกเกียรติบัตร กรุณาไม่ต้องลงทะเบียนซ้ำ
                            </>
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {activeDuplicate.approvalStatus !== 'PENDING' &&
                          activeDuplicate.certNumber ? (
                            <button
                              type="button"
                              onClick={() =>
                                setIssuedCert(mapRecordToRenderData(activeDuplicate, training))
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              เปิดดู / ดาวน์โหลดเกียรติบัตรของคุณ
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingSubmission(activeDuplicate)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                            >
                              <Clock className="h-3.5 w-3.5" />
                              ดูสถานะการลงทะเบียนของท่าน
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {!activeDuplicate && similarDuplicate && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="flex-1 space-y-1.5">
                        <div className="font-semibold text-amber-800">
                          คำเตือน: พบชื่อ-นามสกุลคล้ายกันในระบบแล้ว ("{similarDuplicate.fullName}")
                        </div>
                        <p className="text-[11px] leading-relaxed text-amber-800">
                          {similarDuplicate.position}
                          {similarDuplicate.affiliation
                            ? ` · ${similarDuplicate.affiliation}`
                            : ''}
                          {' — '}
                          หากท่านเคยลงทะเบียนด้วยคำนำหน้าอื่นแล้ว กรุณาตรวจสอบข้อมูลเดิมแทนการส่งซ้ำ
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              similarDuplicate.approvalStatus !== 'PENDING' &&
                              similarDuplicate.certNumber
                            ) {
                              setIssuedCert(mapRecordToRenderData(similarDuplicate, training));
                            } else {
                              setPendingSubmission(similarDuplicate);
                            }
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                        >
                          <Search className="h-3.5 w-3.5" />
                          ตรวจสอบรายการเดิมของ "{similarDuplicate.fullName}"
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Position */}
              <div>
                <label
                  htmlFor="participant-position"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  ตำแหน่ง <span className="text-rose-500">*</span>
                </label>
                <input
                  id="participant-position"
                  type="text"
                  required
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="เช่น ครู, ผู้อำนวยการสถานศึกษา, บุคลากรทางการศึกษา"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-400 mr-1">เลือกด่วน:</span>
                  {POSITION_SUGGESTIONS.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosition(pos)}
                      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                        position === pos
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {/* Academic Rank (วิทยฐานะ) */}
              <div>
                <label
                  htmlFor="participant-academic-rank"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  วิทยฐานะ (ไม่บังคับ)
                </label>
                <input
                  id="participant-academic-rank"
                  type="text"
                  value={academicRank}
                  onChange={(e) => setAcademicRank(e.target.value)}
                  placeholder="เช่น ครูคศ.1, ครูชำนาญการ, ครูชำนาญการพิเศษ (หากไม่มีให้เว้นว่าง)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400 mr-1">เลือกวิทยฐานะด่วน:</span>
                    {ACADEMIC_RANK_SUGGESTIONS.map((rank) => {
                      const isSelected = academicRank === rank;
                      return (
                        <button
                          key={rank}
                          type="button"
                          onClick={() =>
                            setAcademicRank((prev) => (prev === rank ? '' : rank))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                            isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {rank}
                        </button>
                      );
                    })}
                  </div>
                  {previewCombinedPosition && (
                    <span className="text-xs text-slate-500">
                      แสดงบนเกียรติบัตร:{' '}
                      <strong className="font-semibold text-slate-800">
                        ตำแหน่ง {previewCombinedPosition}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Affiliation / School Dropdown + Custom */}
              <div className="space-y-2.5">
                <label
                  htmlFor="participant-school-select"
                  className="block text-sm font-medium text-slate-700"
                >
                  สังกัด / โรงเรียน (ไม่บังคับ)
                </label>
                <select
                  id="participant-school-select"
                  value={schoolChoice}
                  onChange={(e) => setSchoolChoice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                >
                  <option value="">-- เลือกสังกัด / โรงเรียน (หรือไม่ระบุ) --</option>
                  {SCHOOL_OPTIONS.map((school) => (
                    <option key={school} value={school}>
                      {school}
                    </option>
                  ))}
                  <option value={OTHER_SCHOOL_VALUE}>
                    อื่นๆ (ระบุชื่อโรงเรียน / สังกัดเอง)
                  </option>
                </select>

                {schoolChoice === OTHER_SCHOOL_VALUE && (
                  <input
                    id="participant-custom-affiliation"
                    type="text"
                    value={customAffiliation}
                    onChange={(e) => setCustomAffiliation(e.target.value)}
                    placeholder="พิมพ์ชื่อโรงเรียน หรือหน่วยงานต้นสังกัด..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                )}
              </div>

              {submitError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || Boolean(activeDuplicate)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition-colors ${
                  activeDuplicate
                    ? 'cursor-not-allowed border border-rose-200 bg-rose-100 text-rose-700'
                    : 'bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60'
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    กำลังบันทึกข้อมูลลงทะเบียน...
                  </>
                ) : activeDuplicate ? (
                  <>
                    <AlertTriangle className="h-4 w-4" />
                    พบรายชื่อนี้ลงทะเบียนในระบบแล้ว ไม่สามารถส่งซ้ำได้
                  </>
                ) : (
                  <>
                    <Award className="h-4 w-4" />
                    ส่งข้อมูลลงทะเบียนขอรับเกียรติบัตร
                  </>
                )}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
};
