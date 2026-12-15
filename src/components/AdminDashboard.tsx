import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Eye,
  FileCheck2,
  FolderPlus,
  Hash,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  approveCertificates,
  createTraining,
  deleteTraining,
  fetchAdminDashboard,
  updateRegistrySettings,
  updateTraining,
  updateTrainingStatus,
} from '../services/gasApi';
import {
  DEFAULT_HEADER_SUBTITLE,
  DEFAULT_HEADER_TITLE,
  mergeCertificateLayout,
  type AdminUser,
  type CertificateLayoutConfig,
  type CertificateRecord,
  type DashboardData,
  type LayoutElementKey,
  type RegistrySettings,
  type TemplateMode,
  type TrainingItem,
  type TrainingStatus,
} from '../types';
import {
  formatIsoTimestampThai,
  formatThaiDateFromInput,
  getCurrentBuddhistYear,
  getSavedPublicAppUrl,
  isPrivatePreviewUrl,
  normalizeBaseUrl,
  savePublicAppUrl,
  toDatePickerValue,
} from '../utils/formatters';
import { CertificateCard, type CertificateRenderData } from './CertificateCard';
import { CertificateEditModal } from './CertificateEditModal';
import { CertificateLayoutControls } from './CertificateLayoutControls';
import { CertificatePreviewModal } from './CertificatePreviewModal';
import { EmblemUploadInput } from './EmblemUploadInput';
import { ShareLinkModal } from './ShareLinkModal';
import { SignatureInput } from './SignatureInput';
import { TemplateUploadInput } from './TemplateUploadInput';

type AdminTab = 'registry' | 'add-training' | 'trainings' | 'settings';

interface AdminDashboardProps {
  user: AdminUser;
  onLogout: () => void;
  onOpenRegistration: (trainingId: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  onLogout,
  onOpenRegistration,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('registry');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Search & filter for registry
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTrainingId, setFilterTrainingId] = useState('ALL');
  const [approvalFilter, setApprovalFilter] = useState<'ALL' | 'PENDING' | 'ISSUED'>('ALL');
  const [approvingIds, setApprovingIds] = useState<string[]>([]);

  // Modals
  const [shareTraining, setShareTraining] = useState<TrainingItem | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateRenderData | null>(null);
  const [editingCert, setEditingCert] = useState<CertificateRecord | null>(null);
  const [registryNotice, setRegistryNotice] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add / Edit Training Form State
  const [editingTrainingId, setEditingTrainingId] = useState<string | null>(null);
  const [trainingListNotice, setTrainingListNotice] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateMode, setDateMode] = useState<'picker' | 'custom'>('picker');
  const [trainingDate, setTrainingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [signerName, setSignerName] = useState('');
  const [signerPosition, setSignerPosition] = useState(
    'ประธานกลุ่มพัฒนาคุณภาพการศึกษาตะเคียนลมศักดิ์'
  );
  const [signerSignature, setSignerSignature] = useState('');
  const [certTemplate, setCertTemplate] = useState('');
  const [templateMode, setTemplateMode] = useState<TemplateMode>('FRAME_ONLY');
  const [emblemImage, setEmblemImage] = useState('');
  const [layoutConfig, setLayoutConfig] = useState<CertificateLayoutConfig>(() =>
    mergeCertificateLayout(null)
  );
  const [selectedElement, setSelectedElement] = useState<LayoutElementKey>('recipient');
  const [certPrefix, setCertPrefix] = useState('ตลศ.');
  const [certYear, setCertYear] = useState(getCurrentBuddhistYear());
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatus>('OPEN');
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);
  const [submittingTraining, setSubmittingTraining] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccessMsg, setFormSuccessMsg] = useState('');

  // Settings State
  const [settingsForm, setSettingsForm] = useState<RegistrySettings>({
    nextSequence: 1,
    defaultPrefix: 'ตลศ.',
    defaultYear: getCurrentBuddhistYear(),
    numberDigits: 4,
    defaultEmblem: '',
    publicAppUrl: getSavedPublicAppUrl(),
  });
  const [nextSequenceInput, setNextSequenceInput] = useState('0001');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState('');

  const formatSeqInput = (seq: number, digits: number) =>
    String(Math.max(1, seq)).padStart(digits || 4, '0');

  const isFetchingRef = useRef(false);
  const hasInitializedFormRef = useRef(false);

  const loadDashboard = useCallback(async (silent = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    if (!silent) {
      setLoading(true);
      setLoadError('');
    }
    try {
      const res = await fetchAdminDashboard();
      // If opened directly from a live public URL and publicAppUrl isn't configured yet, remember it locally
      const effectivePublicUrl =
        res.settings.publicAppUrl ||
        getSavedPublicAppUrl() ||
        (!isPrivatePreviewUrl() ? window.location.origin : '');
      if (effectivePublicUrl) {
        savePublicAppUrl(effectivePublicUrl);
      }
      const mergedSettings: RegistrySettings = {
        ...res.settings,
        publicAppUrl: effectivePublicUrl,
      };
      setData({ ...res, settings: mergedSettings });
      if (!hasInitializedFormRef.current || !silent) {
        setSettingsForm(mergedSettings);
        setNextSequenceInput(
          formatSeqInput(res.settings.nextSequence, res.settings.numberDigits)
        );
        if (!hasInitializedFormRef.current) {
          setCertPrefix(res.settings.defaultPrefix);
          setCertYear(res.settings.defaultYear);
          if (res.settings.defaultEmblem) {
            setEmblemImage((prev) => prev || res.settings.defaultEmblem || '');
          }
        }
        hasInitializedFormRef.current = true;
      }
      setLoadError('');
    } catch (err) {
      if (!silent) {
        setLoadError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้'
        );
      }
    } finally {
      isFetchingRef.current = false;
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true);
      }
    }, 15000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard(true);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [loadDashboard]);

  const trainings = data?.trainings ?? [];
  const certificates = data?.certificates ?? [];
  const settings = data?.settings ?? settingsForm;

  const formattedNextCertNumber = useMemo(() => {
    const seqStr = String(settings.nextSequence).padStart(settings.numberDigits || 4, '0');
    return settings.defaultPrefix
      ? `${settings.defaultPrefix} ${seqStr}/${settings.defaultYear}`
      : `${seqStr}/${settings.defaultYear}`;
  }, [settings]);

  const isPendingCert = (c: CertificateRecord) =>
    c.approvalStatus === 'PENDING' || !c.certNumber.trim();

  const pendingCertificates = useMemo(
    () => certificates.filter((c) => isPendingCert(c)),
    [certificates]
  );

  const issuedCertificates = useMemo(
    () => certificates.filter((c) => !isPendingCert(c)),
    [certificates]
  );

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter((c) => {
      if (filterTrainingId !== 'ALL' && c.trainingId !== filterTrainingId) return false;
      if (approvalFilter === 'PENDING' && !isPendingCert(c)) return false;
      if (approvalFilter === 'ISSUED' && isPendingCert(c)) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.certNumber.toLowerCase().includes(q) ||
        c.position.toLowerCase().includes(q) ||
        (c.affiliation || '').toLowerCase().includes(q) ||
        c.trainingTitle.toLowerCase().includes(q)
      );
    });
  }, [approvalFilter, certificates, filterTrainingId, searchQuery]);

  const filteredPendingIds = useMemo(
    () => filteredCertificates.filter((c) => isPendingCert(c)).map((c) => c.certId),
    [filteredCertificates]
  );

  const livePreviewData: CertificateRenderData = useMemo(
    () => ({
      certNumber: formattedNextCertNumber,
      fullName: 'นายตัวอย่าง  นามสมมติ',
      position: 'ครูชำนาญการพิเศษ',
      trainingTitle: title || 'หัวข้อการอบรมสัมมนา (ตัวอย่าง)',
      description: description,
      trainingDate: trainingDate || getCurrentBuddhistYear(),
      location: location || 'ห้องประชุมกลุ่มฯ ตะเคียนลมศักดิ์',
      signerName: signerName || 'ชื่อผู้ลงนาม',
      signerPosition: signerPosition || 'ตำแหน่งผู้ลงนาม',
      signerSignature: signerSignature,
      certTemplate: certTemplate,
      templateMode: templateMode,
      emblemImage: emblemImage,
      layoutConfig: layoutConfig,
    }),
    [
      certTemplate,
      description,
      emblemImage,
      formattedNextCertNumber,
      layoutConfig,
      location,
      signerName,
      signerPosition,
      signerSignature,
      templateMode,
      title,
      trainingDate,
    ]
  );

  const resetTrainingForm = () => {
    setEditingTrainingId(null);
    setTitle('');
    setDescription('');
    setDateMode('picker');
    setTrainingDate(new Date().toISOString().slice(0, 10));
    setLocation('');
    setSignerName('');
    setSignerPosition('ประธานกลุ่มพัฒนาคุณภาพการศึกษาตะเคียนลมศักดิ์');
    setSignerSignature('');
    setCertTemplate('');
    setTemplateMode('FRAME_ONLY');
    setEmblemImage(settings.defaultEmblem || '');
    setLayoutConfig(mergeCertificateLayout(null));
    setCertPrefix(settings.defaultPrefix);
    setCertYear(settings.defaultYear);
    setTrainingStatus('OPEN');
    setFormError('');
    setFormSuccessMsg('');
  };

  const startEditTraining = (item: TrainingItem) => {
    setEditingTrainingId(item.trainingId);
    setTitle(item.title);
    setDescription(item.description || '');
    const pickerDate = toDatePickerValue(item.trainingDate);
    if (pickerDate) {
      setDateMode('picker');
      setTrainingDate(pickerDate);
    } else {
      setDateMode('custom');
      setTrainingDate(item.trainingDate || '');
    }
    setLocation(item.location || '');
    setSignerName(item.signerName || '');
    setSignerPosition(item.signerPosition || '');
    setSignerSignature(item.signerSignature || '');
    setCertTemplate(item.certTemplate || '');
    setTemplateMode(item.templateMode || 'FRAME_ONLY');
    setEmblemImage(item.emblemImage || '');
    setLayoutConfig(mergeCertificateLayout(item.layoutConfig, item.nameOffsetY));
    setCertPrefix(item.certPrefix || settings.defaultPrefix);
    setCertYear(item.certYear || settings.defaultYear);
    setTrainingStatus(item.status || 'OPEN');
    setFormError('');
    setFormSuccessMsg('');
    setTrainingListNotice('');
    setActiveTab('add-training');
  };

  const handleSaveTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccessMsg('');

    if (
      !title.trim() ||
      !trainingDate.trim() ||
      !location.trim() ||
      !signerName.trim() ||
      !signerPosition.trim()
    ) {
      setFormError('กรุณากรอกข้อมูลที่มีเครื่องหมาย * ให้ครบถ้วน');
      return;
    }

    setSubmittingTraining(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        trainingDate: trainingDate.trim(),
        location: location.trim(),
        signerName: signerName.trim(),
        signerPosition: signerPosition.trim(),
        signerSignature,
        certPrefix: certPrefix.trim(),
        certYear: certYear.trim(),
        status: trainingStatus,
        createdBy: user.username,
        certTemplate,
        templateMode,
        emblemImage,
        layoutConfig,
      };

      if (editingTrainingId) {
        await updateTraining({
          trainingId: editingTrainingId,
          ...payload,
        });
        resetTrainingForm();
        await loadDashboard(true);
        setTrainingListNotice('บันทึกการแก้ไขข้อมูลรายการอบรมสัมมนาเรียบร้อยแล้ว');
        setActiveTab('trainings');
      } else {
        const created = await createTraining(payload);
        setFormSuccessMsg('บันทึกรายการอบรมสัมมนาและสร้างลิงก์เรียบร้อยแล้ว');
        setTitle('');
        setDescription('');
        setLocation('');
        setCertTemplate('');
        setTemplateMode('FRAME_ONLY');
        setTrainingStatus('OPEN');
        setEmblemImage(settings.defaultEmblem || '');
        await loadDashboard(true);
        setShareTraining(created);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการอบรมได้';
      if (msg.includes('ขีดจำกัดของ Google Sheets')) {
        setFormError(
          `${msg} — กรุณานำโค้ด Code.gs เวอร์ชันล่าสุดไปวางใน Google Apps Script แล้วกด Deploy > จัดการการทำให้ใช้งานได้ > แก้ไข > เลือก "เวอร์ชันใหม่" เพื่อรองรับเทมเพลตความคมชัดสูง`
        );
      } else {
        setFormError(msg);
      }
    } finally {
      setSubmittingTraining(false);
    }
  };

  const handleSetTrainingStatus = async (item: TrainingItem, nextStatus: TrainingStatus) => {
    if (item.status === nextStatus || togglingStatusId === item.trainingId) return;
    setTogglingStatusId(item.trainingId);
    setLoadError('');
    try {
      await updateTrainingStatus(item.trainingId, nextStatus);
      await loadDashboard(true);
      setTrainingListNotice(
        nextStatus === 'OPEN'
          ? `เปิดรับการส่งข้อมูลขอรับเกียรติบัตรสำหรับ "${item.title}" แล้ว`
          : `ปิดรับการส่งข้อมูลขอรับเกียรติบัตรสำหรับ "${item.title}" แล้ว`
      );
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'เปลี่ยนสถานะไม่สำเร็จ');
    } finally {
      setTogglingStatusId(null);
    }
  };

  const handleDeleteTraining = async (item: TrainingItem) => {
    try {
      await deleteTraining(item.trainingId);
      setConfirmDeleteId(null);
      await loadDashboard(true);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsNotice('');

    const parsedSeq = parseInt(nextSequenceInput.replace(/\D/g, ''), 10);
    if (Number.isNaN(parsedSeq) || parsedSeq < 1) {
      setSettingsNotice('กรุณากรอกเลขรันนิ่งลำดับถัดไปตั้งแต่ 1 ขึ้นไป (เช่น 0001)');
      return;
    }

    const trimmedPublicUrl = (settingsForm.publicAppUrl || '').trim();
    const normalizedPublicUrl = trimmedPublicUrl ? normalizeBaseUrl(trimmedPublicUrl) : '';
    if (trimmedPublicUrl && !normalizedPublicUrl) {
      setSettingsNotice('กรุณากรอก URL เว็บแอปสาธารณะให้ถูกต้อง เช่น https://your-app.run.app');
      return;
    }

    const payload: RegistrySettings = {
      ...settingsForm,
      nextSequence: parsedSeq,
      publicAppUrl: normalizedPublicUrl,
    };

    setSavingSettings(true);
    try {
      savePublicAppUrl(normalizedPublicUrl);
      const updated = await updateRegistrySettings(payload);
      setSettingsForm({ ...updated, publicAppUrl: updated.publicAppUrl ?? normalizedPublicUrl });
      setNextSequenceInput(formatSeqInput(updated.nextSequence, updated.numberDigits));
      setSettingsNotice('บันทึกการตั้งค่าทะเบียนคุมเลขเกียรติบัตรเรียบร้อยแล้ว');
      await loadDashboard(true);
    } catch (err) {
      setSettingsNotice(
        err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleApproveCertificates = async (certIds: string[]) => {
    if (certIds.length === 0) return;
    setApprovingIds((prev) => Array.from(new Set([...prev, ...certIds])));
    setLoadError('');
    setRegistryNotice('');
    try {
      const issuedList = await approveCertificates(certIds);
      await loadDashboard(true);
      if (issuedList.length === 1) {
        setRegistryNotice(
          `ออกเกียรติบัตรให้ "${issuedList[0].fullName}" (เลขที่ ${issuedList[0].certNumber}) เรียบร้อยแล้ว`
        );
      } else if (issuedList.length > 1) {
        setRegistryNotice(
          `ออกเกียรติบัตรเรียบร้อยแล้วทั้งหมด ${issuedList.length} ฉบับ`
        );
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'ไม่สามารถออกเกียรติบัตรได้ กรุณาลองใหม่'
      );
    } finally {
      setApprovingIds((prev) => prev.filter((id) => !certIds.includes(id)));
    }
  };

  const openCertPreview = (c: CertificateRecord) => {
    const t = trainings.find((tr) => tr.trainingId === c.trainingId);
    setPreviewCert({
      certNumber: c.certNumber,
      certId: c.certId,
      fullName: c.fullName,
      position: c.position,
      affiliation: c.affiliation,
      trainingTitle: c.trainingTitle,
      description: c.description || t?.description,
      trainingDate: c.trainingDate || t?.trainingDate || '',
      location: c.location || t?.location || '',
      signerName: c.signerName || t?.signerName || '',
      signerPosition: c.signerPosition || t?.signerPosition || '',
      signerSignature: c.signerSignature || t?.signerSignature || '',
      certTemplate: c.certTemplate || t?.certTemplate || '',
      templateMode: c.templateMode || t?.templateMode || 'FRAME_ONLY',
      nameOffsetY: c.nameOffsetY ?? t?.nameOffsetY ?? 0,
      emblemImage: c.emblemImage || t?.emblemImage || '',
      layoutConfig: c.layoutConfig || t?.layoutConfig,
    });
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'registry',
      label: 'ทะเบียนคุมเกียรติบัตร',
      icon: <ClipboardList className="h-4 w-4" />,
    },
    {
      id: 'add-training',
      label: 'เพิ่มรายการอบรมสัมมนา',
      icon: <FolderPlus className="h-4 w-4" />,
    },
    {
      id: 'trainings',
      label: 'รายการอบรมและลิงก์',
      icon: <Link2 className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'ตั้งค่าเลขที่และระบบ',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const pageTitles: Record<AdminTab, { title: string; subtitle: string }> = {
    registry: {
      title: 'ทะเบียนคุมหมายเลขเกียรติบัตร',
      subtitle: 'ติดตามเลขที่เกียรติบัตรล่าสุดและประวัติการออกเกียรติบัตรทั้งหมดของกลุ่มฯ',
    },
    'add-training': editingTrainingId
      ? {
          title: 'แก้ไขรายการอบรมสัมมนา',
          subtitle: 'ปรับปรุงข้อมูลโครงการอบรม ผู้ลงนาม เทมเพลต และการจัดวางเกียรติบัตร',
        }
      : {
          title: 'เพิ่มรายการอบรมสัมมนา',
          subtitle: 'บันทึกข้อมูลโครงการอบรม ผู้ลงนาม และสร้างลิงก์ให้ผู้เข้าอบรมขอรับเกียรติบัตร',
        },
    trainings: {
      title: 'รายการอบรมสัมมนาและลิงก์เว็บแอป',
      subtitle: 'แก้ไขรายการอบรม คัดลอกลิงก์ คิวอาร์โค้ด และควบคุมสถานะการเปิดรับข้อมูลผู้เข้าอบรม',
    },
    settings: {
      title: 'ตั้งค่าเลขที่เกียรติบัตรและระบบ',
      subtitle: 'กำหนดเลขรันนิ่งเริ่มต้น คำนำหน้าเลขที่ และตราประจำกลุ่ม / โรงเรียน',
    },
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-slate-50 text-slate-900 flex flex-col lg:flex-row print:min-h-0 print:block print:h-[210mm] print:overflow-hidden print:bg-white">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 w-72 shrink-0 border-r border-slate-200 bg-slate-900 text-slate-100 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col justify-between p-5">
          <div className="space-y-6">
            {/* Brand */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <Award className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-white">
                    เกียรติบัตร ตะเคียนลมศักดิ์
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    สพป.ศรีสะเกษ เขต 3
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Menu List */}
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'add-training' && editingTrainingId) {
                        resetTrainingForm();
                      }
                      if (item.id === 'registry' || item.id === 'trainings') {
                        loadDashboard(true);
                      }
                      if (item.id === 'settings' && data?.settings) {
                        setSettingsForm(data.settings);
                        setNextSequenceInput(
                          formatSeqInput(
                            data.settings.nextSequence,
                            data.settings.numberDigits
                          )
                        );
                      }
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Admin Profile & Logout */}
          <div className="space-y-3 border-t border-slate-800 pt-4">
            <div className="flex items-center gap-3 px-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-200">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white">{user.name}</div>
                <div className="truncate text-xs text-slate-400">
                  {user.role} · {user.username}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="no-print flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-semibold text-slate-900">
                {pageTitles[activeTab].title}
              </h1>
              <p className="hidden sm:block truncate text-xs text-slate-500">
                {pageTitles[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeTab !== 'add-training' && (
              <button
                type="button"
                onClick={() => {
                  resetTrainingForm();
                  setActiveTab('add-training');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                เพิ่มรายการอบรม
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 px-3.5 py-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
          {loadError && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="space-y-1 min-w-0">
                <p className="font-medium">{loadError}</p>
                <p className="text-xs text-rose-700">
                  ตรวจสอบว่าได้นำโค้ด Google Apps Script (Code.gs) ไป Deploy เป็น Web App
                  และตั้งสิทธิ์การเข้าถึงเป็น Anyone แล้ว
                </p>
              </div>
            </div>
          )}

          {/* TAB 1: REGISTRY & DASHBOARD */}
          {activeTab === 'registry' && (
            <div className="min-w-0 space-y-6">
              {/* 4-column KPI strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>เลขที่เกียรติบัตรถัดไป</span>
                    <Hash className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="mt-2 text-xl font-bold text-blue-700 tabular-nums">
                    {formattedNextCertNumber}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    อัปเดตเมื่อแอดมินกดออกเกียรติบัตร
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>เกียรติบัตรที่ออกแล้ว</span>
                    <FileCheck2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                    {issuedCertificates.length}
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      pendingCertificates.length > 0
                        ? 'font-medium text-amber-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {pendingCertificates.length > 0
                      ? `รอตรวจสอบ/ออกเกียรติบัตร ${pendingCertificates.length} รายการ`
                      : 'รายการที่ออกเลขเกียรติบัตรแล้ว'}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>โครงการอบรมทั้งหมด</span>
                    <Calendar className="h-4 w-4 text-slate-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                    {trainings.length}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">รายการอบรมสัมมนาของกลุ่มฯ</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>เปิดรับลงทะเบียน</span>
                    <Link2 className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                    {trainings.filter((t) => t.status === 'OPEN').length}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">โครงการที่ผู้เข้าอบรมขอรับได้</p>
                </div>
              </div>

              {/* Registry Feedback Notice */}
              {registryNotice && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{registryNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRegistryNotice('')}
                    className="text-emerald-700 hover:text-emerald-900"
                    aria-label="ปิดการแจ้งเตือน"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Filter & Search Bar */}
              <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="space-y-3 border-b border-slate-200 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 min-w-0 sm:max-w-md">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ค้นหาชื่อ-นามสกุล, เลขที่เกียรติบัตร, ตำแหน่ง..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex w-full sm:w-auto sm:max-w-xs min-w-0 items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 text-slate-400 shrink-0" />
                      <select
                        value={filterTrainingId}
                        onChange={(e) => setFilterTrainingId(e.target.value)}
                        className="w-full min-w-0 truncate rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
                      >
                        <option value="ALL">การอบรมทั้งหมด ({certificates.length})</option>
                        {trainings.map((t) => (
                          <option key={t.trainingId} value={t.trainingId}>
                            {t.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Approval Status Filter Tabs + Batch Issue Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="inline-flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setApprovalFilter('ALL')}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          approvalFilter === 'ALL'
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        ทั้งหมด ({certificates.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovalFilter('PENDING')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          approvalFilter === 'PENDING'
                            ? 'border-amber-500 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        รอออกเกียรติบัตร ({pendingCertificates.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovalFilter('ISSUED')}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          approvalFilter === 'ISSUED'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        ออกแล้ว ({issuedCertificates.length})
                      </button>
                    </div>

                    {filteredPendingIds.length > 0 && (
                      <button
                        type="button"
                        disabled={approvingIds.length > 0}
                        onClick={() => handleApproveCertificates(filteredPendingIds)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                      >
                        {approvingIds.length > 0 ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCheck className="h-3.5 w-3.5" />
                        )}
                        ออกเกียรติบัตรทั้งหมดที่รอ ({filteredPendingIds.length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Table / Mobile Cards */}
                {loading && !data ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    กำลังโหลดทะเบียนคุมเกียรติบัตร...
                  </div>
                ) : filteredCertificates.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      ยังไม่มีข้อมูลเกียรติบัตรในรายการที่เลือก
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      เพิ่มรายการอบรมสัมมนาและส่งลิงก์ให้ผู้เข้าอบรมลงทะเบียน จากนั้นแอดมินตรวจสอบและกดออกเกียรติบัตร
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('add-training')}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <Plus className="h-4 w-4" />
                      เพิ่มรายการอบรมสัมมนา
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table (xl+ where sidebar + wide table fit comfortably) */}
                    <div className="hidden xl:block w-full overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                            <th className="px-4 py-3 whitespace-nowrap">เลขที่เกียรติบัตร</th>
                            <th className="px-4 py-3 min-w-[175px]">ชื่อ-นามสกุล</th>
                            <th className="px-4 py-3 min-w-[140px]">ตำแหน่ง</th>
                            <th className="px-4 py-3">รายการอบรมสัมมนา</th>
                            <th className="px-4 py-3 whitespace-nowrap">วันที่บันทึก / ออก</th>
                            <th className="px-4 py-3 text-right whitespace-nowrap">จัดการ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCertificates.map((c) => {
                            const pending = isPendingCert(c);
                            const isApproving = approvingIds.includes(c.certId);
                            return (
                              <tr key={c.certId} className="hover:bg-slate-50/80 transition-colors">
                                <td className="px-4 py-3 whitespace-nowrap">
                                  {pending ? (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                                      <Clock className="h-3.5 w-3.5" />
                                      รอออกเลขที่
                                    </span>
                                  ) : (
                                    <span className="font-semibold text-blue-700 tabular-nums">
                                      {c.certNumber}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 min-w-[175px] font-medium text-slate-900">
                                  <div>{c.fullName}</div>
                                  {c.affiliation ? (
                                    <div className="text-xs font-normal text-slate-500">
                                      {c.affiliation}
                                    </div>
                                  ) : null}
                                </td>
                                <td className="px-4 py-3 min-w-[140px] text-slate-600">{c.position}</td>
                                <td className="px-4 py-3 text-slate-700 max-w-[200px]">
                                  <span className="line-clamp-2 text-xs leading-relaxed">
                                    {c.trainingTitle}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                                  {formatIsoTimestampThai(c.issuedAt)}
                                </td>
                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setEditingCert(c)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      แก้ไข
                                    </button>
                                    {pending ? (
                                      <button
                                        type="button"
                                        disabled={isApproving}
                                        onClick={() => handleApproveCertificates([c.certId])}
                                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                                      >
                                        {isApproving ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <Award className="h-3.5 w-3.5" />
                                        )}
                                        ออกเกียรติบัตร
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => openCertPreview(c)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                        ดูเกียรติบัตร
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Responsive Card Grid (Mobile, Tablet & Laptop <1280px) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 sm:p-4 xl:hidden">
                      {filteredCertificates.map((c) => {
                        const pending = isPendingCert(c);
                        const isApproving = approvingIds.includes(c.certId);
                        return (
                          <div
                            key={c.certId}
                            className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-2.5"
                          >
                            <div className="space-y-2 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {pending ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                                    <Clock className="h-3 w-3" />
                                    รอตรวจสอบ / ออกเกียรติบัตร
                                  </span>
                                ) : (
                                  <span className="text-xs font-semibold text-blue-700 tabular-nums">
                                    เลขที่ {c.certNumber}
                                  </span>
                                )}
                                <span className="text-[11px] text-slate-400 tabular-nums">
                                  {formatIsoTimestampThai(c.issuedAt)}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 break-words">
                                  {c.fullName}
                                </p>
                                <p className="text-xs text-slate-600 break-words">
                                  {c.position}
                                  {c.affiliation ? ` · ${c.affiliation}` : ''}
                                </p>
                              </div>
                              <p className="text-xs text-slate-500 line-clamp-2 break-words">
                                {c.trainingTitle}
                              </p>
                            </div>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingCert(c)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="h-3.5 w-3.5 shrink-0" />
                                แก้ไขข้อมูล
                              </button>
                              {pending ? (
                                <button
                                  type="button"
                                  disabled={isApproving}
                                  onClick={() => handleApproveCertificates([c.certId])}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-2 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                >
                                  {isApproving ? (
                                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                  ) : (
                                    <Award className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                  ออกเกียรติบัตร
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openCertPreview(c)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Eye className="h-3.5 w-3.5 shrink-0" />
                                  ดูเกียรติบัตร
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ADD / EDIT TRAINING / SEMINAR */}
          {activeTab === 'add-training' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
              {/* Left Form */}
              <form
                onSubmit={handleSaveTraining}
                className="xl:col-span-7 min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-7 space-y-5"
              >
                {editingTrainingId && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <div>
                      <span className="font-semibold">โหมดแก้ไขรายการอบรมสัมมนา:</span>{' '}
                      <span>รหัส {editingTrainingId}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetTrainingForm();
                        setActiveTab('trainings');
                      }}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-medium text-amber-800 hover:bg-amber-100"
                    >
                      ยกเลิกการแก้ไข
                    </button>
                  </div>
                )}

                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    {editingTrainingId
                      ? 'แก้ไขข้อมูลการอบรมสัมมนาและผู้ลงนาม'
                      : 'ข้อมูลการอบรมสัมมนาและผู้ลงนาม'}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {editingTrainingId
                      ? 'เมื่อกดบันทึกการแก้ไข ข้อมูลรายการอบรมและรูปแบบเกียรติบัตรจะอัปเดตลง Google Sheets ทันที'
                      : 'เมื่อกดยืนยัน ระบบจะบันทึกข้อมูลลง Google Sheets และสร้างลิงก์เว็บแอปสำหรับผู้เข้าอบรมทันที'}
                  </p>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold text-slate-800">
                    หัวเรื่องบนเกียรติบัตร (สามารถแก้ไขหรือเว้นว่างได้)
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      ข้อความหัวเรื่องหลัก (หน่วยงาน / สถานศึกษา)
                    </label>
                    <textarea
                      rows={2}
                      value={layoutConfig.headerTitle ?? DEFAULT_HEADER_TITLE}
                      onChange={(e) =>
                        setLayoutConfig((prev) => ({ ...prev, headerTitle: e.target.value }))
                      }
                      placeholder="เช่น กลุ่มโรงเรียนตะเคียนลมศักดิ์&#10;สำนักงานเขตพื้นที่การศึกษาประถมศึกษาศรีสะเกษ เขต 3"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      ข้อความรองใต้หัวเรื่อง
                    </label>
                    <input
                      type="text"
                      value={layoutConfig.headerSubtitle ?? DEFAULT_HEADER_SUBTITLE}
                      onChange={(e) =>
                        setLayoutConfig((prev) => ({ ...prev, headerSubtitle: e.target.value }))
                      }
                      placeholder="เช่น ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    หัวข้อ / ชื่อโครงการอบรมสัมมนา <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น การอบรมเชิงปฏิบัติการพัฒนาสื่อการสอนด้วยเทคโนโลยีดิจิทัล"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    คำอธิบายเพิ่มเติม (ข้อความบนเกียรติบัตร)
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="ระบุรายละเอียดหรือคำอธิบายเพิ่มเติมที่จะแสดงบนเกียรติบัตร"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-sm font-medium text-slate-700">
                        วันที่ทำการอบรม <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDateMode((m) => (m === 'picker' ? 'custom' : 'picker'))
                        }
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        {dateMode === 'picker' ? 'พิมพ์ช่วงวันที่เอง' : 'ใช้ปฏิทินเลือกวัน'}
                      </button>
                    </div>
                    {dateMode === 'picker' ? (
                      <input
                        type="date"
                        required
                        value={/^\d{4}-\d{2}-\d{2}$/.test(trainingDate) ? trainingDate : ''}
                        onChange={(e) => setTrainingDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                      />
                    ) : (
                      <input
                        type="text"
                        required
                        value={trainingDate}
                        onChange={(e) => setTrainingDate(e.target.value)}
                        placeholder="เช่น 15 - 16 สิงหาคม พ.ศ. 2569"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      สถานที่ทำการอบรม <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="เช่น หอประชุมโรงเรียนบ้านตะเคียน"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-100 pt-5">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      ชื่อผู้ลงนาม <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="เช่น นายสมศักดิ์ พัฒนาการ"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      ตำแหน่งผู้ลงนาม <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={signerPosition}
                      onChange={(e) => setSignerPosition(e.target.value)}
                      placeholder="เช่น ประธานกลุ่มพัฒนาคุณภาพการศึกษาฯ"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    ลายเซ็นผู้ลงนาม
                  </label>
                  <SignatureInput value={signerSignature} onChange={setSignerSignature} />
                </div>

                <div>
                  <EmblemUploadInput
                    value={emblemImage}
                    onChange={setEmblemImage}
                    title="ตราประจำกลุ่ม หรือ ตราประจำโรงเรียน (ใช้แสดงบนหัวเกียรติบัตร)"
                  />
                </div>

                <div>
                  <TemplateUploadInput
                    value={certTemplate}
                    templateMode={templateMode}
                    onChangeTemplate={setCertTemplate}
                    onChangeMode={setTemplateMode}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-100 pt-5">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      คำนำหน้าเลขเกียรติบัตร
                    </label>
                    <input
                      type="text"
                      value={certPrefix}
                      onChange={(e) => setCertPrefix(e.target.value)}
                      placeholder="เช่น ตลศ."
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      ปี พ.ศ. ประจำเลขเกียรติบัตร
                    </label>
                    <input
                      type="text"
                      value={certYear}
                      onChange={(e) => setCertYear(e.target.value)}
                      placeholder="2569"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Open/Close Submission Control */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        สถานะการส่งข้อมูลขอรับเกียรติบัตร
                      </p>
                      <p className="text-xs text-slate-500">
                        กำหนดว่าจะเปิดให้ผู้เข้าอบรมกรอกขอรับเกียรติบัตร หรือปิดรับข้อมูลไว้ก่อน
                      </p>
                    </div>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => setTrainingStatus('OPEN')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          trainingStatus === 'OPEN'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        เปิดรับข้อมูล
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrainingStatus('CLOSED')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          trainingStatus === 'CLOSED'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        ปิดรับข้อมูล
                      </button>
                    </div>
                  </div>
                </div>

                {formError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {formSuccessMsg && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{formSuccessMsg}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  {editingTrainingId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetTrainingForm();
                        setActiveTab('trainings');
                      }}
                      className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      ยกเลิก
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={submittingTraining}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                  >
                    {submittingTraining ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {editingTrainingId ? 'กำลังบันทึกการแก้ไข...' : 'กำลังบันทึกและสร้างลิงก์...'}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        {editingTrainingId
                          ? 'บันทึกการแก้ไขรายการอบรม'
                          : 'ยืนยันและสร้างลิงก์ขอรับเกียรติบัตร'}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Right Live Preview & Layout Controls */}
              <div className="xl:col-span-5 min-w-0 space-y-4 xl:sticky xl:top-20">
                <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">
                      ตัวอย่างเกียรติบัตร (ลากปรับตำแหน่งได้อิสระ)
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      เลขถัดไป {formattedNextCertNumber}
                    </span>
                  </div>

                  <CertificateCard
                    data={livePreviewData}
                    compact
                    editable
                    selectedElement={selectedElement}
                    onSelectElement={setSelectedElement}
                    onUpdateLayout={setLayoutConfig}
                  />

                  <CertificateLayoutControls
                    layout={layoutConfig}
                    selectedElement={selectedElement}
                    templateMode={templateMode}
                    hasCustomTemplate={Boolean(certTemplate)}
                    hasCustomEmblem={Boolean(emblemImage)}
                    onSelectElement={setSelectedElement}
                    onChangeLayout={setLayoutConfig}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TRAININGS & LINKS LIST */}
          {activeTab === 'trainings' && (
            <div className="space-y-4">
              {trainingListNotice && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{trainingListNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTrainingListNotice('')}
                    className="text-emerald-700 hover:text-emerald-900"
                    aria-label="ปิดการแจ้งเตือน"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {loading && !data ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  กำลังโหลดรายการอบรมสัมมนา...
                </div>
              ) : trainings.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    ยังไม่มีรายการอบรมสัมมนาในระบบ
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    เริ่มต้นสร้างโครงการอบรมเพื่อรับลิงก์สำหรับให้ผู้เข้าอบรมกรอกข้อมูลรับเกียรติบัตร
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('add-training')}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Plus className="h-4 w-4" />
                    เพิ่มรายการอบรมสัมมนา
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {trainings.map((item) => (
                    <div
                      key={item.trainingId}
                      className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-base font-semibold text-slate-900 leading-snug">
                            {item.title}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                              item.status === 'OPEN'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {item.status === 'OPEN' ? (
                              <>
                                <Unlock className="h-3 w-3" />
                                เปิดรับข้อมูลอยู่
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" />
                                ปิดรับข้อมูลแล้ว
                              </>
                            )}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {formatThaiDateFromInput(item.trainingDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {item.location}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            ผู้ลงนาม: {item.signerName} ({item.signerPosition}) · ออกแล้ว{' '}
                            <span className="font-semibold text-slate-900 tabular-nums">
                              {item.issuedCount ?? 0}
                            </span>{' '}
                            ฉบับ
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {(item.pendingCount ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setFilterTrainingId(item.trainingId);
                                  setApprovalFilter('PENDING');
                                  setActiveTab('registry');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-200 whitespace-nowrap"
                              >
                                <Clock className="h-3 w-3" />
                                รอออก {item.pendingCount} รายการ
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setFilterTrainingId(item.trainingId);
                                setApprovalFilter('ALL');
                                setActiveTab('registry');
                              }}
                              className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline whitespace-nowrap"
                            >
                              <Users className="h-3.5 w-3.5" />
                              รายชื่อผู้ลงทะเบียน ({(item.issuedCount ?? 0) + (item.pendingCount ?? 0)})
                            </button>
                          </div>
                        </div>

                        {/* Clear Open / Close Submission Toggle Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                          <span className="text-xs font-medium text-slate-700">
                            การส่งข้อมูลขอรับเกียรติบัตร:
                          </span>
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
                            <button
                              type="button"
                              disabled={togglingStatusId === item.trainingId}
                              onClick={() => handleSetTrainingStatus(item, 'OPEN')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                                item.status === 'OPEN'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {togglingStatusId === item.trainingId && item.status !== 'OPEN' ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Unlock className="h-3 w-3" />
                              )}
                              เปิดรับข้อมูล
                            </button>
                            <button
                              type="button"
                              disabled={togglingStatusId === item.trainingId}
                              onClick={() => handleSetTrainingStatus(item, 'CLOSED')}
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                                item.status === 'CLOSED'
                                  ? 'bg-rose-600 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {togglingStatusId === item.trainingId && item.status !== 'CLOSED' ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                              ปิดรับข้อมูล
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShareTraining(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            รับลิงก์ / QR Code
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditTraining(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRegistration(item.trainingId)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            เปิดหน้ากรอกข้อมูล
                          </button>
                        </div>

                        {confirmDeleteId === item.trainingId ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteTraining(item)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.trainingId)}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                            title="ลบรายการอบรมนี้"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SETTINGS & REGISTRY NUMBER CONTROL */}
          {activeTab === 'settings' && (
            <div className="w-full max-w-2xl min-w-0">
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 space-y-5"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-base font-semibold text-slate-900">
                    ควบคุมเลขที่เกียรติบัตรให้เป็นปัจจุบัน
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    ปรับเลขรันนิ่งถัดไป คำนำหน้า หรือจำนวนหลักของเลขเกียรติบัตรได้ตามต้องการ
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      เลขรันนิ่งลำดับถัดไป
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      required
                      value={nextSequenceInput}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '');
                        setNextSequenceInput(digitsOnly);
                        const parsed = parseInt(digitsOnly, 10);
                        if (!Number.isNaN(parsed) && parsed >= 1) {
                          setSettingsForm((prev) => ({
                            ...prev,
                            nextSequence: parsed,
                          }));
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseInt(nextSequenceInput, 10);
                        if (!Number.isNaN(parsed) && parsed >= 1) {
                          setNextSequenceInput(
                            formatSeqInput(parsed, settingsForm.numberDigits)
                          );
                        }
                      }}
                      placeholder="เช่น 0001"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      จำนวนหลักของเลขรันนิ่ง
                    </label>
                    <select
                      value={settingsForm.numberDigits}
                      onChange={(e) => {
                        const nextDigits = parseInt(e.target.value, 10) || 4;
                        setSettingsForm((prev) => ({
                          ...prev,
                          numberDigits: nextDigits,
                        }));
                        const parsed = parseInt(nextSequenceInput, 10);
                        if (!Number.isNaN(parsed) && parsed >= 1) {
                          setNextSequenceInput(formatSeqInput(parsed, nextDigits));
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value={3}>3 หลัก (001)</option>
                      <option value={4}>4 หลัก (0001)</option>
                      <option value={5}>5 หลัก (00001)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      คำนำหน้าเลขเกียรติบัตรเริ่มต้น
                    </label>
                    <input
                      type="text"
                      value={settingsForm.defaultPrefix}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, defaultPrefix: e.target.value }))
                      }
                      placeholder="ตลศ."
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      ปี พ.ศ. เริ่มต้น
                    </label>
                    <input
                      type="text"
                      value={settingsForm.defaultYear}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({ ...prev, defaultYear: e.target.value }))
                      }
                      placeholder="2569"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                  ตัวอย่างเลขเกียรติบัตรฉบับถัดไป:{' '}
                  <span className="font-bold text-blue-700 tabular-nums">
                    {settingsForm.defaultPrefix
                      ? `${settingsForm.defaultPrefix} ${String(settingsForm.nextSequence).padStart(
                          settingsForm.numberDigits || 4,
                          '0'
                        )}/${settingsForm.defaultYear}`
                      : `${String(settingsForm.nextSequence).padStart(
                          settingsForm.numberDigits || 4,
                          '0'
                        )}/${settingsForm.defaultYear}`}
                  </span>
                </div>

                <EmblemUploadInput
                  value={settingsForm.defaultEmblem || ''}
                  onChange={(img) =>
                    setSettingsForm((prev) => ({ ...prev, defaultEmblem: img }))
                  }
                  title="ตราประจำกลุ่ม / ตราประจำโรงเรียนเริ่มต้น"
                  helperText="บันทึกภาพตราประจำกลุ่มหรือตราโรงเรียนไว้เป็นค่าเริ่มต้น ระบบจะนำไปแสดงในทุกรายการอบรมใหม่อัตโนมัติ"
                />

                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <label className="block text-sm font-medium text-slate-800">
                    ลิงก์เว็บแอปสาธารณะสำหรับแชร์ให้ผู้เข้าอบรม (Public App URL)
                  </label>
                  <p className="text-xs text-slate-500">
                    วางลิงก์ที่ได้รับหลังจากกด Publish แอป เพื่อให้นำไปสร้าง QR Code และลิงก์ลงทะเบียนที่บุคคลอื่นสามารถเปิดกรอกข้อมูลได้จากทุกอุปกรณ์
                  </p>
                  <input
                    type="url"
                    value={settingsForm.publicAppUrl || ''}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, publicAppUrl: e.target.value }))
                    }
                    placeholder="https://...run.app (เว้นว่างเพื่อใช้ URL ปัจจุบัน)"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                {settingsNotice && (
                  <p
                    className={`text-xs font-medium ${
                      settingsNotice.includes('กรุณา') || settingsNotice.includes('ไม่สำเร็จ')
                        ? 'text-rose-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {settingsNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingSettings ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าและตราประจำกลุ่ม'}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Share Link Modal */}
      {shareTraining && (
        <ShareLinkModal
          training={shareTraining}
          publicAppUrl={settings.publicAppUrl}
          onSavePublicAppUrl={async (nextUrl) => {
            const nextPayload: RegistrySettings = {
              ...settings,
              publicAppUrl: nextUrl,
            };
            setSettingsForm((prev) => ({ ...prev, publicAppUrl: nextUrl }));
            try {
              await updateRegistrySettings(nextPayload);
              await loadDashboard(true);
            } catch {
              // Local storage already saved immediately for ShareLinkModal
            }
          }}
          onClose={() => setShareTraining(null)}
          onOpenRegistration={(id) => {
            setShareTraining(null);
            onOpenRegistration(id);
          }}
        />
      )}

      {/* Certificate Preview Modal */}
      {previewCert && (
        <CertificatePreviewModal data={previewCert} onClose={() => setPreviewCert(null)} />
      )}

      {/* Edit Registered Participant Modal */}
      {editingCert && (
        <CertificateEditModal
          certificate={editingCert}
          onClose={() => setEditingCert(null)}
          onSaved={async (updated) => {
            setEditingCert(null);
            setRegistryNotice(
              updated.certNumber
                ? `บันทึกการแก้ไขข้อมูลของ "${updated.fullName}" (เลขที่ ${updated.certNumber}) เรียบร้อยแล้ว`
                : `บันทึกการแก้ไขข้อมูลของ "${updated.fullName}" เรียบร้อยแล้ว (รอแอดมินกดออกเกียรติบัตร)`
            );
            await loadDashboard(true);
          }}
          onDeleted={async () => {
            setEditingCert(null);
            setRegistryNotice('ลบรายชื่อผู้เข้าอบรมออกจากทะเบียนคุมเรียบร้อยแล้ว');
            await loadDashboard(true);
          }}
        />
      )}
    </div>
  );
};
