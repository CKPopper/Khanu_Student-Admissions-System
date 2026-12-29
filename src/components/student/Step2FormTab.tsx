import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  findMatchesByPostalCode,
  loadThaiAddressDatabase,
  PostalMatch,
  THAI_PROVINCES_FALLBACK,
  ThaiProvince,
} from '../../data/thaiAddress';
import { ApiErrorCode, StudentRecord } from '../../types';
import {
  formatBirthDateBEInput,
  formatThaiID,
  isValidThaiIDForApp,
  normalizeBirthDateToBE,
  sanitizeDigits,
  sanitizePersonID,
  validatePersonID,
} from '../../utils';
import { AdmissionResultBadge, StepStatusBadge } from '../StatusBadge';

const OTHER_OPTION = 'อื่นๆ โปรดระบุ';

const BLOOD_OPTIONS = ['ไม่ทราบ', 'A', 'B', 'O', 'AB', OTHER_OPTION] as const;
const SWIMMING_OPTIONS = ['เป็น', 'ไม่เป็น'] as const;
const DISADVANTAGE_STATUS_OPTIONS = ['ไม่ด้อยโอกาส', 'ด้อยโอกาส'] as const;
const DISADVANTAGE_ITEMS = [
  'ขาดแคลนเครื่องแบบ',
  'ขาดแคลนเครื่องเขียน',
  'ขาดแคลนแบบเรียน',
  'ขาดแคลนอาหารกลางวัน',
] as const;

const HOUSING_OPTIONS = ['บ้านตนเอง', 'บ้านเช่า', 'หอพัก'] as const;
const SLEEPING_OPTIONS = ['ที่พักผู้ปกครอง', 'ที่นายจ้าง', OTHER_OPTION] as const;
const TRANSPORT_OPTIONS = [
  'พาหนะโดยสาร/รถรับส่ง',
  'ผู้ปกครองมาส่ง',
  'นำพาหนะมาเอง',
  'เดินเท้า',
] as const;

const FATHER_STATUS_OPTIONS = [
  'มีชีวิต',
  'เสียชีวิต',
  'ติดต่อไม่ได้',
  'ไม่ปรากฏในสูติบัตร',
] as const;
const MOTHER_STATUS_OPTIONS = ['มีชีวิต', 'เสียชีวิต', 'ติดต่อไม่ได้'] as const;

const FATHER_PREFIX_OPTIONS = ['นาย', OTHER_OPTION] as const;
const MOTHER_PREFIX_OPTIONS = ['นาง', 'นางสาว', OTHER_OPTION] as const;
const GUARDIAN_PREFIX_OPTIONS = ['นาย', 'นาง', 'นางสาว', OTHER_OPTION] as const;

const OCCUPATION_OPTIONS = [
  'ข้าราชการ',
  'เกษตรกร',
  'พนักงานราชการ',
  'พนักงานรัฐวิสาหกิจ',
  'ลูกจ้าง',
  'ธุรกิจส่วนตัว',
  'ค้าขาย',
  OTHER_OPTION,
] as const;

const FAMILY_STATUS_OPTIONS = [
  'อยู่ด้วยกันจดทะเบียนสมรส',
  'อยู่ด้วยกันไม่จดทะเบียนสมรส',
  'แยกกันอยู่',
  'หย่าร้าง',
  'บิดาหรือมารดาเสียชีวิต',
] as const;

const LIVING_WITH_OPTIONS = [
  'บิดาและมารดา',
  'บิดา',
  'มารดา',
  'ญาติ',
  OTHER_OPTION,
] as const;

const GUARDIAN_REL_OPTIONS = ['บิดา', 'มารดา', OTHER_OPTION] as const;

interface ParentDraft {
  status: string;
  id: string;
  prefix: string;
  prefixOther: string;
  firstName: string;
  lastName: string;
  occupation: string;
  occupationOther: string;
  income: string;
  phone: string;
}

interface Step2DraftState {
  currentStep: 1 | 2;
  savedAt?: string;

  // 1. Student info
  nickname: string;
  firstNameEN: string;
  lastNameEN: string;
  studentPhone: string;

  // 2. Health & birth place
  birthPlaceName: string;
  birthProvince: string;
  birthDistrict: string;
  birthSubDistrict: string;
  bloodGroup: string;
  bloodGroupOther: string;
  weightKg: string;
  heightCm: string;
  chronicDisease: string;
  medicalAllergy: string;
  disability: string;
  swimmingSkill: string;

  // 3. Disadvantage
  disadvantageStatus: 'ไม่ด้อยโอกาส' | 'ด้อยโอกาส';
  disadvantageItems: string[];

  // 4. Living & travel
  housingType: string;
  sleepingArrangement: string;
  sleepingArrangementOther: string;
  dirtRoadKm: string;
  pavedRoadKm: string;
  travelMinutes: string;
  transportMode: string;

  // 5. Siblings
  studyingSiblings: string;
  olderBrothers: string;
  youngerBrothers: string;
  olderSisters: string;
  youngerSisters: string;

  // 6. Father
  father: ParentDraft;

  // 7. Mother
  mother: ParentDraft;

  // 8. Family
  familyStatus: string;
  livingWith: string;
  livingWithOther: string;

  // 9. Guardian
  guardianRelation: string;
  guardianRelationOther: string;
  guardianId: string;
  guardianPrefix: string;
  guardianPrefixOther: string;
  guardianFirstName: string;
  guardianLastName: string;
  guardianOccupation: string;
  guardianOccupationOther: string;
  guardianIncome: string;
  guardianPhone: string;

  // 10. Current address
  sameAsRegistered: 'ใช่' | 'ไม่ใช่';
  currHouseCode: string;
  currHouseNo: string;
  currMoo: string;
  currSoi: string;
  currPostalCode: string;
  currProvince: string;
  currDistrict: string;
  currSubDistrict: string;

  // Consent
  consentSensitive: boolean;
}

function createEmptyParent(defaultStatus: string, defaultPrefix: string): ParentDraft {
  return {
    status: defaultStatus,
    id: '',
    prefix: defaultPrefix,
    prefixOther: '',
    firstName: '',
    lastName: '',
    occupation: '',
    occupationOther: '',
    income: '',
    phone: '',
  };
}

function createDefaultDraft(): Step2DraftState {
  return {
    currentStep: 1,
    nickname: '',
    firstNameEN: '',
    lastNameEN: '',
    studentPhone: '',
    birthPlaceName: '',
    birthProvince: '',
    birthDistrict: '',
    birthSubDistrict: '',
    bloodGroup: 'ไม่ทราบ',
    bloodGroupOther: '',
    weightKg: '',
    heightCm: '',
    chronicDisease: '',
    medicalAllergy: '',
    disability: '',
    swimmingSkill: '',
    disadvantageStatus: 'ไม่ด้อยโอกาส',
    disadvantageItems: [],
    housingType: '',
    sleepingArrangement: '',
    sleepingArrangementOther: '',
    dirtRoadKm: '',
    pavedRoadKm: '',
    travelMinutes: '',
    transportMode: '',
    studyingSiblings: '0',
    olderBrothers: '0',
    youngerBrothers: '0',
    olderSisters: '0',
    youngerSisters: '0',
    father: createEmptyParent('มีชีวิต', 'นาย'),
    mother: createEmptyParent('มีชีวิต', 'นาง'),
    familyStatus: '',
    livingWith: '',
    livingWithOther: '',
    guardianRelation: 'บิดา',
    guardianRelationOther: '',
    guardianId: '',
    guardianPrefix: 'นาย',
    guardianPrefixOther: '',
    guardianFirstName: '',
    guardianLastName: '',
    guardianOccupation: '',
    guardianOccupationOther: '',
    guardianIncome: '',
    guardianPhone: '',
    sameAsRegistered: 'ใช่',
    currHouseCode: '',
    currHouseNo: '',
    currMoo: '',
    currSoi: '',
    currPostalCode: '',
    currProvince: '',
    currDistrict: '',
    currSubDistrict: '',
    consentSensitive: false,
  };
}

function getDraftStorageKey(nationalId: string): string {
  return `kanu_step2_draft_${sanitizePersonID(nationalId, 13)}`;
}

function safeParseJson<T>(raw?: string): Partial<T> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : {};
  } catch {
    return {};
  }
}

function splitLegacyName(fullName: string): { firstName: string; lastName: string } {
  const clean = (fullName || '')
    .trim()
    .replace(/^(mr\.|mrs\.|ms\.|miss|master|ด\.ช\.|ด\.ญ\.|นาย|นางสาว|นาง)\s*/i, '')
    .trim();
  if (!clean) return { firstName: '', lastName: '' };
  const parts = clean.split(/\s+/);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  };
}

function sanitizeDecimal(value: string): string {
  const cleaned = value.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  return `${cleaned.slice(0, dotIdx + 1)}${cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2)}`;
}

function resolveWithOther(val: string, other: string): string {
  return val === OTHER_OPTION ? other.trim() : val.trim();
}

function getIdFormatHint(val: string): { ok: boolean; label: string } | null {
  const norm = sanitizePersonID(val, 13);
  if (!norm) return null;
  const check = validatePersonID(norm);
  if (check.valid) {
    if (check.kind === 'gcode') return { ok: true, label: 'รูปแบบถูกต้อง (รหัส G-Code)' };
    if (check.kind === 'stateless') return { ok: true, label: 'รูปแบบถูกต้อง (ผู้ไม่มีสัญชาติไทย 00)' };
    return { ok: true, label: 'รูปแบบถูกต้อง (บัตรประชาชนไทย)' };
  }
  if (norm.length < 13) return { ok: false, label: `กรอกแล้ว ${norm.length}/13 หลัก` };
  return { ok: false, label: 'เลขบัตรไม่ถูกต้อง กรุณาตรวจสอบ Checksum / G-Code / 00' };
}

function buildDraftFromRecord(record: StudentRecord): Step2DraftState {
  const base = createDefaultDraft();
  const nameENParts = splitLegacyName(record.NameEN || '');
  const fatherLegacy = splitLegacyName(record.FatherName || '');
  const motherLegacy = splitLegacyName(record.MotherName || '');
  const guardianLegacy = splitLegacyName(record.GuardianName || '');

  const bp = safeParseJson<Record<string, string>>(record.BirthPlaceJSON);
  const hl = safeParseJson<Record<string, string>>(record.HealthJSON);
  const ds = safeParseJson<{ status?: string; items?: string[] }>(record.DisadvantageJSON);
  const lt = safeParseJson<Record<string, string>>(record.LivingTravelJSON);
  const sb = safeParseJson<Record<string, string>>(record.SiblingsJSON);
  const fJson = safeParseJson<Partial<ParentDraft>>(record.FatherJSON);
  const mJson = safeParseJson<Partial<ParentDraft>>(record.MotherJSON);
  const fam = safeParseJson<Record<string, string>>(record.FamilyJSON);
  const gJson = safeParseJson<Record<string, string>>(record.GuardianJSON);
  const ca = safeParseJson<Record<string, unknown>>(record.CurrAddressJSON);

  const rawBlood = hl.bloodGroup || record.BloodGroup || 'ไม่ทราบ';
  const bloodKnown = (BLOOD_OPTIONS as readonly string[]).includes(rawBlood);

  const rawDisStatus = ds.status === 'ด้อยโอกาส' ? 'ด้อยโอกาส' : 'ไม่ด้อยโอกาส';
  const rawDisItems =
    rawDisStatus === 'ด้อยโอกาส' && Array.isArray(ds.items)
      ? ds.items.filter((x) => (DISADVANTAGE_ITEMS as readonly string[]).includes(x))
      : [];

  const sameAsReg: 'ใช่' | 'ไม่ใช่' =
    ca.sameAsRegistered === false || ca.sameAsRegistered === 'ไม่ใช่' ? 'ไม่ใช่' : 'ใช่';

  return {
    ...base,
    nickname: record.Nickname || '',
    firstNameEN: nameENParts.firstName,
    lastNameEN: nameENParts.lastName,
    studentPhone: sanitizeDigits(record.StudentPhone || record.Phone || '', 10),
    birthPlaceName: bp.placeName || '',
    birthProvince: bp.province || '',
    birthDistrict: bp.district || '',
    birthSubDistrict: bp.subDistrict || '',
    bloodGroup: bloodKnown ? rawBlood : OTHER_OPTION,
    bloodGroupOther: bloodKnown ? hl.bloodGroupOther || '' : rawBlood,
    weightKg: hl.weight || '',
    heightCm: hl.height || '',
    chronicDisease: hl.chronicDisease || '',
    medicalAllergy: hl.medicalAllergy ?? record.MedicalAllergy ?? '',
    disability: hl.disability || '',
    swimmingSkill: hl.swimmingSkill || '',
    disadvantageStatus: rawDisStatus,
    disadvantageItems: rawDisItems,
    housingType: lt.housingType || '',
    sleepingArrangement: lt.sleepingArrangement || '',
    sleepingArrangementOther: lt.sleepingArrangementOther || '',
    dirtRoadKm: lt.dirtRoadKm ?? '',
    pavedRoadKm: lt.pavedRoadKm ?? '',
    travelMinutes: lt.travelMinutes ?? '',
    transportMode: lt.transportMode || '',
    studyingSiblings: sb.studyingCount ?? '0',
    olderBrothers: sb.olderBrothers ?? '0',
    youngerBrothers: sb.youngerBrothers ?? '0',
    olderSisters: sb.olderSisters ?? '0',
    youngerSisters: sb.youngerSisters ?? '0',
    father: {
      status: fJson.status || 'มีชีวิต',
      id: sanitizePersonID(fJson.id || record.FatherID || '', 13),
      prefix: fJson.prefix || 'นาย',
      prefixOther: fJson.prefixOther || '',
      firstName: fJson.firstName || fatherLegacy.firstName,
      lastName: fJson.lastName || fatherLegacy.lastName,
      occupation: fJson.occupation || record.FatherOccupation || '',
      occupationOther: fJson.occupationOther || '',
      income: fJson.income || '',
      phone: sanitizeDigits(fJson.phone || record.FatherPhone || '', 10),
    },
    mother: {
      status: mJson.status || 'มีชีวิต',
      id: sanitizePersonID(mJson.id || record.MotherID || '', 13),
      prefix: mJson.prefix || 'นาง',
      prefixOther: mJson.prefixOther || '',
      firstName: mJson.firstName || motherLegacy.firstName,
      lastName: mJson.lastName || motherLegacy.lastName,
      occupation: mJson.occupation || record.MotherOccupation || '',
      occupationOther: mJson.occupationOther || '',
      income: mJson.income || '',
      phone: sanitizeDigits(mJson.phone || record.MotherPhone || '', 10),
    },
    familyStatus: fam.maritalStatus || '',
    livingWith: fam.livingWith || '',
    livingWithOther: fam.livingWithOther || '',
    guardianRelation: gJson.relation || record.GuardianRelation || 'บิดา',
    guardianRelationOther: gJson.relationOther || '',
    guardianId: sanitizePersonID(gJson.id || record.GuardianID || '', 13),
    guardianPrefix: gJson.prefix || 'นาย',
    guardianPrefixOther: gJson.prefixOther || '',
    guardianFirstName: gJson.firstName || guardianLegacy.firstName,
    guardianLastName: gJson.lastName || guardianLegacy.lastName,
    guardianOccupation: gJson.occupation || record.GuardianOccupation || '',
    guardianOccupationOther: gJson.occupationOther || '',
    guardianIncome: gJson.income || '',
    guardianPhone: sanitizeDigits(gJson.phone || record.GuardianPhone || '', 10),
    sameAsRegistered: sameAsReg,
    currHouseCode: sanitizeDigits(String(ca.houseCode || record.HouseCode || ''), 11),
    currHouseNo: String(ca.houseNo || record.HouseNo || ''),
    currMoo: String(ca.moo || record.Moo || ''),
    currSoi: String(ca.soi || record.Road || ''),
    currPostalCode: sanitizeDigits(String(ca.postalCode || record.PostalCode || ''), 5),
    currProvince: String(ca.province || record.Province || ''),
    currDistrict: String(ca.district || record.District || ''),
    currSubDistrict: String(ca.subDistrict || record.SubDistrict || ''),
    consentSensitive: Boolean(record.ConsentSensitive),
  };
}

function loadDraftFromLocalStorage(nationalId: string): Step2DraftState | null {
  try {
    const raw = localStorage.getItem(getDraftStorageKey(nationalId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Step2DraftState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createDefaultDraft();
    return {
      ...base,
      ...parsed,
      father: { ...base.father, ...(parsed.father || {}) },
      mother: { ...base.mother, ...(parsed.mother || {}) },
      disadvantageItems: Array.isArray(parsed.disadvantageItems)
        ? parsed.disadvantageItems
        : [],
    };
  } catch {
    return null;
  }
}

function formatTimeShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}

const inputCls =
  'w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E] transition-colors';

const selectCls =
  'w-full h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E] transition-colors';

const labelCls = 'block text-xs font-medium text-slate-700 mb-1.5';

export const Step2FormTab: React.FC = () => {
  const {
    configFlags,
    verifyStudentAccess,
    submitStep2,
    prefillNationalId,
    setPrefillNationalId,
    prefillBirthDateBE,
    setPrefillBirthDateBE,
    jumpToStudentTabWithId,
  } = useMockStore();

  const [lookupId, setLookupId] = useState(prefillNationalId || '');
  const [birthDateBE, setBirthDateBE] = useState(prefillBirthDateBE || '');
  const [showDob, setShowDob] = useState(false);
  const [verifiedDobBE, setVerifiedDobBE] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [gateError, setGateError] = useState<{ code: ApiErrorCode; message: string } | null>(null);
  const [unlockedStudent, setUnlockedStudent] = useState<StudentRecord | null>(null);

  // 2-step form draft state
  const [draft, setDraft] = useState<Step2DraftState>(createDefaultDraft);
  const [hasLoadedDraftBanner, setHasLoadedDraftBanner] = useState(false);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState('');
  const allowAutoSaveRef = useRef(false);

  // Thai geography database (shared with Step 1)
  const [geoProvinces, setGeoProvinces] = useState<ThaiProvince[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [currPostalMatches, setCurrPostalMatches] = useState<PostalMatch[]>([]);

  // Errors & submission
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [savedRecord, setSavedRecord] = useState<StudentRecord | null>(null);

  const errorBannerRef = useRef<HTMLDivElement | null>(null);
  const formTopRef = useRef<HTMLDivElement | null>(null);

  // Load real Thai geography dataset once
  useEffect(() => {
    let active = true;
    setGeoLoading(true);
    setGeoError(null);
    loadThaiAddressDatabase()
      .then((data) => {
        if (active) setGeoProvinces(data);
      })
      .catch(() => {
        if (active) {
          setGeoError(
            'ไม่สามารถเชื่อมต่อฐานข้อมูลจังหวัด/อำเภอ/ตำบลอัตโนมัติได้ สามารถพิมพ์ระบุด้วยตนเองได้'
          );
        }
      })
      .finally(() => {
        if (active) setGeoLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const provinceNames = useMemo(
    () => (geoProvinces.length > 0 ? geoProvinces.map((p) => p.name) : THAI_PROVINCES_FALLBACK),
    [geoProvinces]
  );

  // Birth place cascade
  const birthProvinceObj = useMemo(
    () => geoProvinces.find((p) => p.name === draft.birthProvince),
    [geoProvinces, draft.birthProvince]
  );
  const birthDistrictOptions = useMemo(
    () => birthProvinceObj?.districts ?? [],
    [birthProvinceObj]
  );
  const birthDistrictObj = useMemo(
    () => birthDistrictOptions.find((d) => d.name === draft.birthDistrict),
    [birthDistrictOptions, draft.birthDistrict]
  );
  const birthSubDistrictOptions = useMemo(
    () => birthDistrictObj?.subDistricts ?? [],
    [birthDistrictObj]
  );

  // Current address cascade
  const currProvinceObj = useMemo(
    () => geoProvinces.find((p) => p.name === draft.currProvince),
    [geoProvinces, draft.currProvince]
  );
  const currDistrictOptions = useMemo(
    () => currProvinceObj?.districts ?? [],
    [currProvinceObj]
  );
  const currDistrictObj = useMemo(
    () => currDistrictOptions.find((d) => d.name === draft.currDistrict),
    [currDistrictOptions, draft.currDistrict]
  );
  const currSubDistrictOptions = useMemo(
    () => currDistrictObj?.subDistricts ?? [],
    [currDistrictObj]
  );

  const isLocked = unlockedStudent?.Status_S2 === 'ผ่านการตรวจสอบ';

  // Persist draft helper
  const saveDraftNow = (studentId: string, nextDraft: Step2DraftState) => {
    try {
      const nowIso = new Date().toISOString();
      const toStore: Step2DraftState = { ...nextDraft, savedAt: nowIso };
      localStorage.setItem(getDraftStorageKey(studentId), JSON.stringify(toStore));
      setLastAutoSavedAt(nowIso);
    } catch {
      // Ignore storage quota errors
    }
  };

  const clearDraftStorage = (studentId: string) => {
    try {
      localStorage.removeItem(getDraftStorageKey(studentId));
    } catch {
      // ignore
    }
    setLastAutoSavedAt('');
    setHasLoadedDraftBanner(false);
  };

  // Debounced auto-save to localStorage while editing
  useEffect(() => {
    if (!unlockedStudent || isLocked || !allowAutoSaveRef.current) return;
    const timer = window.setTimeout(() => {
      saveDraftNow(unlockedStudent.NationalID, draft);
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, unlockedStudent?.NationalID, isLocked]);

  // Derived conditional lock flags
  const fatherAllLocked = draft.father.status === 'ไม่ปรากฏในสูติบัตร';
  const fatherWorkLocked =
    fatherAllLocked ||
    draft.father.status === 'เสียชีวิต' ||
    draft.father.status === 'ติดต่อไม่ได้';

  const motherWorkLocked =
    draft.mother.status === 'เสียชีวิต' || draft.mother.status === 'ติดต่อไม่ได้';

  const guardianIsParent =
    draft.guardianRelation === 'บิดา' || draft.guardianRelation === 'มารดา';
  const mirroredParent =
    draft.guardianRelation === 'บิดา' ? draft.father : draft.mother;

  const currAddressLocked = draft.sameAsRegistered === 'ใช่';

  // Auto-calculated birth order: olderBrothers + olderSisters + 1
  const childOrder =
    (Number(draft.olderBrothers || 0) || 0) +
    (Number(draft.olderSisters || 0) || 0) +
    1;

  const updateDraft = <K extends keyof Step2DraftState>(key: K, value: Step2DraftState[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateFather = (patch: Partial<ParentDraft>) => {
    setDraft((prev) => ({ ...prev, father: { ...prev.father, ...patch } }));
  };

  const updateMother = (patch: Partial<ParentDraft>) => {
    setDraft((prev) => ({ ...prev, mother: { ...prev.mother, ...patch } }));
  };

  const handleFatherStatusChange = (nextStatus: string) => {
    if (nextStatus === 'ไม่ปรากฏในสูติบัตร') {
      updateFather({
        status: nextStatus,
        id: '',
        prefix: 'นาย',
        prefixOther: '',
        firstName: '',
        lastName: '',
        occupation: '',
        occupationOther: '',
        income: '',
        phone: '',
      });
    } else if (nextStatus === 'เสียชีวิต' || nextStatus === 'ติดต่อไม่ได้') {
      updateFather({
        status: nextStatus,
        occupation: '',
        occupationOther: '',
        income: '',
        phone: '',
      });
    } else {
      updateFather({ status: nextStatus });
    }
  };

  const handleMotherStatusChange = (nextStatus: string) => {
    if (nextStatus === 'เสียชีวิต' || nextStatus === 'ติดต่อไม่ได้') {
      updateMother({
        status: nextStatus,
        occupation: '',
        occupationOther: '',
        income: '',
        phone: '',
      });
    } else {
      updateMother({ status: nextStatus });
    }
  };

  const handleDisadvantageStatusChange = (next: 'ไม่ด้อยโอกาส' | 'ด้อยโอกาส') => {
    setDraft((prev) => ({
      ...prev,
      disadvantageStatus: next,
      disadvantageItems: next === 'ไม่ด้อยโอกาส' ? [] : prev.disadvantageItems,
    }));
  };

  const toggleDisadvantageItem = (item: string) => {
    setDraft((prev) => {
      const exists = prev.disadvantageItems.includes(item);
      return {
        ...prev,
        disadvantageItems: exists
          ? prev.disadvantageItems.filter((x) => x !== item)
          : [...prev.disadvantageItems, item],
      };
    });
  };

  const handleCurrPostalCodeChange = (rawVal: string) => {
    const clean = sanitizeDigits(rawVal, 5);
    setDraft((prev) => ({ ...prev, currPostalCode: clean }));
    if (clean.length === 5 && geoProvinces.length > 0) {
      const matches = findMatchesByPostalCode(geoProvinces, clean);
      setCurrPostalMatches(matches);
      if (matches.length === 1) {
        setDraft((prev) => ({
          ...prev,
          currPostalCode: clean,
          currProvince: matches[0].province,
          currDistrict: matches[0].district,
          currSubDistrict: matches[0].subDistrict,
        }));
      } else if (matches.length > 1) {
        const uniqueProvinces = Array.from(new Set(matches.map((m) => m.province)));
        const uniqueDistricts = Array.from(new Set(matches.map((m) => m.district)));
        setDraft((prev) => ({
          ...prev,
          currPostalCode: clean,
          currProvince: uniqueProvinces.length === 1 ? uniqueProvinces[0] : matches[0].province,
          currDistrict: uniqueDistricts.length === 1 ? uniqueDistricts[0] : '',
          currSubDistrict: '',
        }));
      }
    } else {
      setCurrPostalMatches([]);
    }
  };

  const handleApplyCurrPostalMatch = (m: PostalMatch) => {
    setDraft((prev) => ({
      ...prev,
      currPostalCode: m.zipCode,
      currProvince: m.province,
      currDistrict: m.district,
      currSubDistrict: m.subDistrict,
    }));
  };

  const verifyEligibility = (targetId: string, targetDobBE: string) => {
    setVerifying(true);
    setGateError(null);
    setSavedRecord(null);
    setFormErrors([]);

    const clean = sanitizePersonID(targetId, 13);
    const normalizedDob = normalizeBirthDateToBE(targetDobBE);

    void (async () => {
      if (!isValidThaiIDForApp(clean)) {
        setVerifying(false);
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        allowAutoSaveRef.current = false;
        setGateError({
          code: 'INVALID_ID',
          message:
            'เลขประจำตัวไม่ถูกต้อง (รองรับบัตรประชาชนไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
        });
        return;
      }

      if (!normalizedDob) {
        setVerifying(false);
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        allowAutoSaveRef.current = false;
        setGateError({
          code: 'INVALID_DOB',
          message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554',
        });
        return;
      }

      const res = await verifyStudentAccess(clean, normalizedDob);
      setVerifying(false);

      if (!res.ok || !res.data) {
        setUnlockedStudent(null);
        setVerifiedDobBE('');
        allowAutoSaveRef.current = false;
        setGateError({
          code: res.error || 'NOT_FOUND',
          message: res.message || 'ไม่สามารถยืนยันตัวตนได้ กรุณาตรวจสอบข้อมูลอีกครั้ง',
        });
        return;
      }

      setUnlockedStudent(res.data);
      setVerifiedDobBE(normalizedDob);
      setCurrPostalMatches([]);

      const recordDraft = buildDraftFromRecord(res.data);
      const locked = res.data.Status_S2 === 'ผ่านการตรวจสอบ';
      if (!locked) {
        const localDraft = loadDraftFromLocalStorage(res.data.NationalID);
        if (localDraft) {
          setDraft(localDraft);
          setLastAutoSavedAt(localDraft.savedAt || '');
          setHasLoadedDraftBanner(true);
        } else {
          setDraft(recordDraft);
          setLastAutoSavedAt('');
          setHasLoadedDraftBanner(false);
        }
        allowAutoSaveRef.current = true;
      } else {
        setDraft({ ...recordDraft, currentStep: 1 });
        setHasLoadedDraftBanner(false);
        allowAutoSaveRef.current = false;
      }
    })();
  };

  useEffect(() => {
    if (prefillNationalId || prefillBirthDateBE) {
      const nextId = prefillNationalId || lookupId;
      const nextDob = prefillBirthDateBE || birthDateBE;
      if (prefillNationalId) {
        setLookupId(prefillNationalId);
        setPrefillNationalId('');
      }
      if (prefillBirthDateBE) {
        setBirthDateBE(prefillBirthDateBE);
        setPrefillBirthDateBE('');
      }
      if (nextId && nextDob && configFlags.IS_OPEN_STEP2) {
        verifyEligibility(nextId, nextDob);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId, prefillBirthDateBE]);

  const validateStep1 = (): string[] => {
    const errs: string[] = [];
    if (!draft.nickname.trim()) errs.push('กรุณากรอกชื่อเล่น (ข้อ 1)');
    if (!draft.firstNameEN.trim()) errs.push('กรุณากรอกชื่อจริงภาษาอังกฤษ (ข้อ 1)');
    if (!draft.lastNameEN.trim()) errs.push('กรุณากรอกนามสกุลภาษาอังกฤษ (ข้อ 1)');
    if (!draft.studentPhone.trim() || draft.studentPhone.length < 9) {
      errs.push('กรุณากรอกเบอร์โทรศัพท์นักเรียนให้ครบถ้วน (ข้อ 1)');
    }

    if (!draft.birthPlaceName.trim()) errs.push('กรุณาระบุชื่อสถานที่เกิด (ข้อ 2.1)');
    if (!draft.birthProvince.trim() || !draft.birthDistrict.trim() || !draft.birthSubDistrict.trim()) {
      errs.push('กรุณาระบุจังหวัด อำเภอ และตำบลสถานที่เกิดให้ครบถ้วน (ข้อ 2.1)');
    }

    if (!draft.bloodGroup) errs.push('กรุณาเลือกหมู่เลือด (ข้อ 2.2)');
    if (draft.bloodGroup === OTHER_OPTION && !draft.bloodGroupOther.trim()) {
      errs.push('กรุณาระบุหมู่เลือดเพิ่มเติม (ข้อ 2.2)');
    }
    if (!draft.weightKg.trim() || Number(draft.weightKg) <= 0) {
      errs.push('กรุณากรอกน้ำหนักเป็นตัวเลขมากกว่า 0 (ข้อ 2.2)');
    }
    if (!draft.heightCm.trim() || Number(draft.heightCm) <= 0) {
      errs.push('กรุณากรอกส่วนสูงเป็นตัวเลขมากกว่า 0 (ข้อ 2.2)');
    }
    if (!draft.swimmingSkill) errs.push('กรุณาเลือกทักษะการว่ายน้ำ (ข้อ 2.2)');

    if (draft.disadvantageStatus === 'ด้อยโอกาส' && draft.disadvantageItems.length === 0) {
      errs.push('กรณีเลือก "ด้อยโอกาส" กรุณาติ๊กเลือกด้านที่ขาดแคลนอย่างน้อย 1 ข้อ (ข้อ 3)');
    }

    if (!draft.housingType) errs.push('กรุณาเลือกลักษณะที่นักเรียนพักอาศัย (ข้อ 4)');
    if (!draft.sleepingArrangement) errs.push('กรุณาเลือกการพักนอนประจำ (ข้อ 4)');
    if (draft.sleepingArrangement === OTHER_OPTION && !draft.sleepingArrangementOther.trim()) {
      errs.push('กรุณาระบุการพักนอนประจำเพิ่มเติม (ข้อ 4)');
    }
    if (draft.dirtRoadKm.trim() === '') {
      errs.push('กรุณากรอกระยะทางถนนลูกรัง (หากไม่มีให้ใส่ 0) (ข้อ 4)');
    }
    if (draft.pavedRoadKm.trim() === '') {
      errs.push('กรุณากรอกระยะทางถนนลาดยาง (หากไม่มีให้ใส่ 0) (ข้อ 4)');
    }
    if (draft.travelMinutes.trim() === '') {
      errs.push('กรุณากรอกระยะเวลาเดินทางจากบ้านถึงโรงเรียน (ข้อ 4)');
    }
    if (!draft.transportMode) errs.push('กรุณาเลือกลักษณะการเดินทางมาโรงเรียน (ข้อ 4)');

    return errs;
  };

  const validateStep2 = (): string[] => {
    const errs: string[] = [];

    // 5. Siblings
    if (
      draft.studyingSiblings === '' ||
      draft.olderBrothers === '' ||
      draft.youngerBrothers === '' ||
      draft.olderSisters === '' ||
      draft.youngerSisters === ''
    ) {
      errs.push('กรุณากรอกข้อมูลจำนวนพี่น้องให้ครบทุกช่อง (หากไม่มีให้ใส่ 0) (ข้อ 5)');
    }

    // 6. Father
    if (!draft.father.status) {
      errs.push('กรุณาเลือกสถานะการมีชีวิตของบิดา (ข้อ 6)');
    } else if (!fatherAllLocked) {
      if (!isValidThaiIDForApp(draft.father.id)) {
        errs.push('หมายเลขประจำตัวประชาชนบิดาไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก) (ข้อ 6)');
      }
      if (!draft.father.prefix) errs.push('กรุณาเลือกคำนำหน้าชื่อบิดา (ข้อ 6)');
      if (draft.father.prefix === OTHER_OPTION && !draft.father.prefixOther.trim()) {
        errs.push('กรุณาระบุคำนำหน้าชื่อบิดาเพิ่มเติม (ข้อ 6)');
      }
      if (!draft.father.firstName.trim()) errs.push('กรุณากรอกชื่อบิดา (ข้อ 6)');
      if (!draft.father.lastName.trim()) errs.push('กรุณากรอกนามสกุลบิดา (ข้อ 6)');
      if (!fatherWorkLocked && draft.father.occupation === OTHER_OPTION && !draft.father.occupationOther.trim()) {
        errs.push('กรุณาระบุอาชีพบิดาเพิ่มเติม (ข้อ 6)');
      }
    }

    // 7. Mother
    if (!draft.mother.status) {
      errs.push('กรุณาเลือกสถานะการมีชีวิตของมารดา (ข้อ 7)');
    } else {
      if (!isValidThaiIDForApp(draft.mother.id)) {
        errs.push('หมายเลขประจำตัวประชาชนมารดาไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก) (ข้อ 7)');
      }
      if (!draft.mother.prefix) errs.push('กรุณาเลือกคำนำหน้าชื่อมารดา (ข้อ 7)');
      if (draft.mother.prefix === OTHER_OPTION && !draft.mother.prefixOther.trim()) {
        errs.push('กรุณาระบุคำนำหน้าชื่อมารดาเพิ่มเติม (ข้อ 7)');
      }
      if (!draft.mother.firstName.trim()) errs.push('กรุณากรอกชื่อมารดา (ข้อ 7)');
      if (!draft.mother.lastName.trim()) errs.push('กรุณากรอกนามสกุลมารดา (ข้อ 7)');
      if (!motherWorkLocked && draft.mother.occupation === OTHER_OPTION && !draft.mother.occupationOther.trim()) {
        errs.push('กรุณาระบุอาชีพมารดาเพิ่มเติม (ข้อ 7)');
      }
    }

    // 8. Family
    if (!draft.familyStatus) errs.push('กรุณาเลือกสภาพครอบครัว (ข้อ 8)');
    if (!draft.livingWith) errs.push('กรุณาเลือกบุคคลที่นักเรียนพักอาศัยอยู่ด้วย (ข้อ 8)');
    if (draft.livingWith === OTHER_OPTION && !draft.livingWithOther.trim()) {
      errs.push('กรุณาระบุบุคคลที่พักอาศัยอยู่ด้วยเพิ่มเติม (ข้อ 8)');
    }

    // 9. Guardian
    if (!draft.guardianRelation) {
      errs.push('กรุณาเลือกความเกี่ยวข้องของผู้ปกครอง (ข้อ 9)');
    } else if (draft.guardianRelation === OTHER_OPTION) {
      if (!draft.guardianRelationOther.trim()) {
        errs.push('กรุณาระบุความเกี่ยวข้องของผู้ปกครองเพิ่มเติม (ข้อ 9)');
      }
      if (!isValidThaiIDForApp(draft.guardianId)) {
        errs.push('หมายเลขบัตรประชาชนผู้ปกครองไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก) (ข้อ 9)');
      }
      if (!draft.guardianPrefix) errs.push('กรุณาเลือกคำนำหน้าชื่อผู้ปกครอง (ข้อ 9)');
      if (draft.guardianPrefix === OTHER_OPTION && !draft.guardianPrefixOther.trim()) {
        errs.push('กรุณาระบุคำนำหน้าชื่อผู้ปกครองเพิ่มเติม (ข้อ 9)');
      }
      if (!draft.guardianFirstName.trim()) errs.push('กรุณากรอกชื่อผู้ปกครอง (ข้อ 9)');
      if (!draft.guardianLastName.trim()) errs.push('กรุณากรอกนามสกุลผู้ปกครอง (ข้อ 9)');
      if (!draft.guardianOccupation) errs.push('กรุณาเลือกอาชีพผู้ปกครอง (ข้อ 9)');
      if (draft.guardianOccupation === OTHER_OPTION && !draft.guardianOccupationOther.trim()) {
        errs.push('กรุณาระบุอาชีพผู้ปกครองเพิ่มเติม (ข้อ 9)');
      }
      if (draft.guardianIncome.trim() === '') errs.push('กรุณากรอกรายได้ต่อเดือนผู้ปกครอง (ข้อ 9)');
      if (!draft.guardianPhone.trim() || draft.guardianPhone.length < 9) {
        errs.push('กรุณากรอกหมายเลขโทรศัพท์ผู้ปกครองให้ครบถ้วน (ข้อ 9)');
      }
    }

    // 10. Current address
    if (draft.sameAsRegistered === 'ไม่ใช่') {
      if (draft.currHouseCode.length !== 11) {
        errs.push('รหัสประจำบ้าน (ที่อยู่ปัจจุบัน) ต้องเป็นตัวเลขครบ 11 หลัก (ข้อ 10)');
      }
      if (!draft.currHouseNo.trim()) errs.push('กรุณากรอกบ้านเลขที่ (ที่อยู่ปัจจุบัน) (ข้อ 10)');
      if (draft.currPostalCode.length !== 5) {
        errs.push('กรุณากรอกรหัสไปรษณีย์ (ที่อยู่ปัจจุบัน) ให้ครบ 5 หลัก (ข้อ 10)');
      }
      if (
        !draft.currProvince.trim() ||
        !draft.currDistrict.trim() ||
        !draft.currSubDistrict.trim()
      ) {
        errs.push('กรุณาระบุจังหวัด อำเภอ และตำบล (ที่อยู่ปัจจุบัน) ให้ครบถ้วน (ข้อ 10)');
      }
    }

    if (!draft.consentSensitive) {
      errs.push('กรุณาติ๊กยินยอมการเก็บรวบรวมข้อมูลอ่อนไหว (สุขภาพและความด้อยโอกาส) ก่อนส่งข้อมูล');
    }

    return errs;
  };

  const scrollToErrors = () => {
    window.setTimeout(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleNextStep = () => {
    if (!unlockedStudent) return;
    if (!isLocked) {
      const errs = validateStep1();
      if (errs.length > 0) {
        setFormErrors(errs);
        scrollToErrors();
        return;
      }
    }
    setFormErrors([]);
    const nextDraft: Step2DraftState = { ...draft, currentStep: 2 };
    setDraft(nextDraft);
    if (!isLocked) {
      saveDraftNow(unlockedStudent.NationalID, nextDraft);
    }
    window.setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleBackStep = () => {
    if (!unlockedStudent) return;
    setFormErrors([]);
    const nextDraft: Step2DraftState = { ...draft, currentStep: 1 };
    setDraft(nextDraft);
    if (!isLocked) {
      saveDraftNow(unlockedStudent.NationalID, nextDraft);
    }
    window.setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleResetToSavedRecord = () => {
    if (!unlockedStudent) return;
    clearDraftStorage(unlockedStudent.NationalID);
    const fresh = buildDraftFromRecord(unlockedStudent);
    setDraft({ ...fresh, currentStep: draft.currentStep });
    setFormErrors([]);
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockedStudent || !verifiedDobBE) return;
    if (isLocked) {
      setFormErrors(['ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้']);
      scrollToErrors();
      return;
    }

    const s1Errors = validateStep1();
    if (s1Errors.length > 0) {
      setDraft((prev) => ({ ...prev, currentStep: 1 }));
      setFormErrors(s1Errors);
      scrollToErrors();
      return;
    }

    const s2Errors = validateStep2();
    if (s2Errors.length > 0) {
      setFormErrors(s2Errors);
      scrollToErrors();
      return;
    }

    setFormErrors([]);
    setSubmitting(true);

    // Build canonical JSON objects matching requested schema
    const fatherObj = {
      status: draft.father.status,
      id: fatherAllLocked ? '' : sanitizePersonID(draft.father.id, 13),
      prefix: fatherAllLocked ? '' : draft.father.prefix,
      prefixOther: fatherAllLocked ? '' : draft.father.prefixOther.trim(),
      prefixDisplay: fatherAllLocked
        ? ''
        : resolveWithOther(draft.father.prefix, draft.father.prefixOther),
      firstName: fatherAllLocked ? '' : draft.father.firstName.trim(),
      lastName: fatherAllLocked ? '' : draft.father.lastName.trim(),
      occupation: fatherWorkLocked ? '' : draft.father.occupation,
      occupationOther: fatherWorkLocked ? '' : draft.father.occupationOther.trim(),
      occupationDisplay: fatherWorkLocked
        ? ''
        : resolveWithOther(draft.father.occupation, draft.father.occupationOther),
      income: fatherWorkLocked ? '' : draft.father.income.trim(),
      phone: fatherWorkLocked ? '' : draft.father.phone.trim(),
    };

    const motherObj = {
      status: draft.mother.status,
      id: sanitizePersonID(draft.mother.id, 13),
      prefix: draft.mother.prefix,
      prefixOther: draft.mother.prefixOther.trim(),
      prefixDisplay: resolveWithOther(draft.mother.prefix, draft.mother.prefixOther),
      firstName: draft.mother.firstName.trim(),
      lastName: draft.mother.lastName.trim(),
      occupation: motherWorkLocked ? '' : draft.mother.occupation,
      occupationOther: motherWorkLocked ? '' : draft.mother.occupationOther.trim(),
      occupationDisplay: motherWorkLocked
        ? ''
        : resolveWithOther(draft.mother.occupation, draft.mother.occupationOther),
      income: motherWorkLocked ? '' : draft.mother.income.trim(),
      phone: motherWorkLocked ? '' : draft.mother.phone.trim(),
    };

    const guardianSource = draft.guardianRelation === 'บิดา' ? fatherObj : motherObj;
    const guardianObj = guardianIsParent
      ? {
          relation: draft.guardianRelation,
          relationOther: '',
          relationDisplay: draft.guardianRelation,
          id: guardianSource.id,
          prefix: guardianSource.prefix,
          prefixOther: guardianSource.prefixOther,
          prefixDisplay: guardianSource.prefixDisplay,
          firstName: guardianSource.firstName,
          lastName: guardianSource.lastName,
          occupation: guardianSource.occupation,
          occupationOther: guardianSource.occupationOther,
          occupationDisplay: guardianSource.occupationDisplay,
          income: guardianSource.income,
          phone: guardianSource.phone,
        }
      : {
          relation: draft.guardianRelation,
          relationOther: draft.guardianRelationOther.trim(),
          relationDisplay: resolveWithOther(
            draft.guardianRelation,
            draft.guardianRelationOther
          ),
          id: sanitizePersonID(draft.guardianId, 13),
          prefix: draft.guardianPrefix,
          prefixOther: draft.guardianPrefixOther.trim(),
          prefixDisplay: resolveWithOther(draft.guardianPrefix, draft.guardianPrefixOther),
          firstName: draft.guardianFirstName.trim(),
          lastName: draft.guardianLastName.trim(),
          occupation: draft.guardianOccupation,
          occupationOther: draft.guardianOccupationOther.trim(),
          occupationDisplay: resolveWithOther(
            draft.guardianOccupation,
            draft.guardianOccupationOther
          ),
          income: draft.guardianIncome.trim(),
          phone: draft.guardianPhone.trim(),
        };

    const currAddressObj =
      draft.sameAsRegistered === 'ใช่'
        ? {
            sameAsRegistered: true,
            houseCode: unlockedStudent.HouseCode || '',
            houseNo: unlockedStudent.HouseNo || '',
            moo: unlockedStudent.Moo || '',
            soi: unlockedStudent.Road || '',
            postalCode: unlockedStudent.PostalCode || '',
            province: unlockedStudent.Province || '',
            district: unlockedStudent.District || '',
            subDistrict: unlockedStudent.SubDistrict || '',
          }
        : {
            sameAsRegistered: false,
            houseCode: sanitizeDigits(draft.currHouseCode, 11),
            houseNo: draft.currHouseNo.trim(),
            moo: draft.currMoo.trim(),
            soi: draft.currSoi.trim(),
            postalCode: sanitizeDigits(draft.currPostalCode, 5),
            province: draft.currProvince.trim(),
            district: draft.currDistrict.trim(),
            subDistrict: draft.currSubDistrict.trim(),
          };

    const birthPlaceObj = {
      placeName: draft.birthPlaceName.trim(),
      province: draft.birthProvince.trim(),
      district: draft.birthDistrict.trim(),
      subDistrict: draft.birthSubDistrict.trim(),
    };

    const healthObj = {
      bloodGroup: draft.bloodGroup,
      bloodGroupOther: draft.bloodGroupOther.trim(),
      bloodGroupDisplay: resolveWithOther(draft.bloodGroup, draft.bloodGroupOther),
      weight: draft.weightKg.trim(),
      height: draft.heightCm.trim(),
      chronicDisease: draft.chronicDisease.trim(),
      medicalAllergy: draft.medicalAllergy.trim(),
      disability: draft.disability.trim(),
      swimmingSkill: draft.swimmingSkill,
    };

    const disadvantageObj = {
      status: draft.disadvantageStatus,
      items: draft.disadvantageStatus === 'ด้อยโอกาส' ? draft.disadvantageItems : [],
    };

    const livingTravelObj = {
      housingType: draft.housingType,
      sleepingArrangement: draft.sleepingArrangement,
      sleepingArrangementOther: draft.sleepingArrangementOther.trim(),
      sleepingArrangementDisplay: resolveWithOther(
        draft.sleepingArrangement,
        draft.sleepingArrangementOther
      ),
      dirtRoadKm: draft.dirtRoadKm.trim(),
      pavedRoadKm: draft.pavedRoadKm.trim(),
      travelMinutes: draft.travelMinutes.trim(),
      transportMode: draft.transportMode,
    };

    const siblingsObj = {
      studyingCount: draft.studyingSiblings.trim(),
      olderBrothers: draft.olderBrothers.trim(),
      youngerBrothers: draft.youngerBrothers.trim(),
      olderSisters: draft.olderSisters.trim(),
      youngerSisters: draft.youngerSisters.trim(),
      childOrder: String(childOrder),
    };

    const familyObj = {
      maritalStatus: draft.familyStatus,
      livingWith: draft.livingWith,
      livingWithOther: draft.livingWithOther.trim(),
      livingWithDisplay: resolveWithOther(draft.livingWith, draft.livingWithOther),
    };

    const fatherFullName = fatherAllLocked
      ? ''
      : [fatherObj.prefixDisplay, fatherObj.firstName, fatherObj.lastName]
          .filter(Boolean)
          .join(' ');
    const motherFullName = [motherObj.prefixDisplay, motherObj.firstName, motherObj.lastName]
      .filter(Boolean)
      .join(' ');
    const guardianFullName = [
      guardianObj.prefixDisplay,
      guardianObj.firstName,
      guardianObj.lastName,
    ]
      .filter(Boolean)
      .join(' ');

    const res = await submitStep2({
      NationalID: unlockedStudent.NationalID,
      BirthDateBE: verifiedDobBE,
      NameEN: `${draft.firstNameEN.trim()} ${draft.lastNameEN.trim()}`.trim(),
      Nationality: unlockedStudent.Nationality || 'ไทย',
      Religion: unlockedStudent.Religion || 'พุทธ',
      BloodGroup: healthObj.bloodGroupDisplay,
      MedicalAllergy: draft.medicalAllergy.trim(),
      ConsentSensitive: draft.consentSensitive,
      // Keep registered address intact in flat columns
      HouseNo: unlockedStudent.HouseNo || currAddressObj.houseNo,
      Moo: unlockedStudent.Moo || currAddressObj.moo,
      Road: unlockedStudent.Road || currAddressObj.soi,
      SubDistrict: unlockedStudent.SubDistrict || currAddressObj.subDistrict,
      District: unlockedStudent.District || currAddressObj.district,
      Province: unlockedStudent.Province || currAddressObj.province,
      PostalCode: unlockedStudent.PostalCode || currAddressObj.postalCode,
      // Flat parent/guardian fields for existing admin table & CSV
      FatherName: fatherFullName,
      FatherID: fatherObj.id,
      FatherOccupation: fatherObj.occupationDisplay,
      FatherPhone: fatherObj.phone,
      MotherName: motherFullName,
      MotherID: motherObj.id,
      MotherOccupation: motherObj.occupationDisplay,
      MotherPhone: motherObj.phone,
      GuardianRelation: guardianObj.relationDisplay,
      GuardianName: guardianFullName,
      GuardianID: guardianObj.id,
      GuardianOccupation: guardianObj.occupationDisplay,
      GuardianPhone: guardianObj.phone,
      // Structured JSON fields
      Nickname: draft.nickname.trim(),
      StudentPhone: draft.studentPhone.trim(),
      BirthPlaceJSON: JSON.stringify(birthPlaceObj),
      HealthJSON: JSON.stringify(healthObj),
      DisadvantageJSON: JSON.stringify(disadvantageObj),
      LivingTravelJSON: JSON.stringify(livingTravelObj),
      SiblingsJSON: JSON.stringify(siblingsObj),
      FatherJSON: JSON.stringify(fatherObj),
      MotherJSON: JSON.stringify(motherObj),
      FamilyJSON: JSON.stringify(familyObj),
      GuardianJSON: JSON.stringify(guardianObj),
      CurrAddressJSON: JSON.stringify(currAddressObj),
    });

    setSubmitting(false);
    if (!res.ok || !res.data) {
      setFormErrors([res.message || 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง']);
      scrollToErrors();
      return;
    }

    // Remove temporary localStorage draft on confirmed save
    clearDraftStorage(unlockedStudent.NationalID);
    setSavedRecord(res.data);
    setUnlockedStudent(res.data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoToStep3 = () => {
    if (!unlockedStudent) return;
    jumpToStudentTabWithId('step3', unlockedStudent.NationalID, verifiedDobBE);
  };

  if (!configFlags.IS_OPEN_STEP2) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center animate-soft-enter">
        <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          ปิดรับบันทึกข้อมูลมอบตัว (ขั้นที่ 2) แล้ว
        </h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
          หากมีข้อสงสัยหรือจำเป็นต้องแก้ไขข้อมูล กรุณาติดต่อฝ่ายรับสมัครโรงเรียนขาณุวิทยา
        </p>
      </div>
    );
  }

  const hasSubmittedStep2 = Boolean(
    savedRecord ||
      (unlockedStudent &&
        (unlockedStudent.SubmittedAt_S2 || unlockedStudent.Status_S2 !== 'ยังไม่ได้ดำเนินการ'))
  );
  const canProceedToStep3 = Boolean(hasSubmittedStep2 || isLocked);
  const fatherIdHint = !fatherAllLocked ? getIdFormatHint(draft.father.id) : null;
  const motherIdHint = getIdFormatHint(draft.mother.id);
  const guardianIdHint = !guardianIsParent ? getIdFormatHint(draft.guardianId) : null;

  return (
    <div className="space-y-6 animate-soft-enter">
      <div>
        <p className="text-xs font-medium text-[#7C4BA6] mb-1">ขั้นที่ 2 จาก 3</p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
          บันทึกข้อมูลมอบตัว
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          แบ่งกรอกข้อมูลเป็น 2 ช่วง ระบบจะบันทึกฉบับร่างในเครื่องให้อัตโนมัติ และส่งข้อมูลเข้าสู่ระบบครั้งเดียวเมื่อยืนยันจบช่วงที่ 2
        </p>
      </div>

      {/* Step 2 Gatekeeper */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-medium text-slate-800">
            ยืนยันตัวตนก่อนเปิดหรือแก้ไขข้อมูลมอบตัว
          </h2>
          <p className="text-xs text-slate-500">
            กรอกเลขประจำตัวประชาชน 13 หลัก และวัน/เดือน/ปีเกิด (พ.ศ.) ที่ใช้ตอนสมัครเรียน (เช่น 14052554)
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyEligibility(lookupId, birthDateBE);
          }}
          className="grid grid-cols-1 md:grid-cols-[1fr_240px_auto] gap-3 items-end"
        >
          <div>
            <label htmlFor="step2-national-id" className={labelCls}>
              เลขประจำตัวประชาชน / รหัส G-Code / ผู้ไม่มีสัญชาติ 00+11หลัก
            </label>
            <input
              id="step2-national-id"
              type="text"
              maxLength={13}
              value={lookupId}
              onChange={(e) => setLookupId(sanitizePersonID(e.target.value, 13))}
              placeholder="เช่น 1100400123456 หรือ G123456789012"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
            />
          </div>
          <div>
            <label htmlFor="step2-dob-be" className={labelCls}>
              วัน/เดือน/ปีเกิด (พ.ศ.)
            </label>
            <div className="relative">
              <input
                id="step2-dob-be"
                type={showDob ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={10}
                autoComplete="off"
                value={birthDateBE}
                onChange={(e) => setBirthDateBE(formatBirthDateBEInput(e.target.value))}
                placeholder="วว/ดด/ปปปป"
                className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <button
                type="button"
                onClick={() => setShowDob((v) => !v)}
                aria-label={showDob ? 'ซ่อนวันเกิด' : 'แสดงวันเกิด'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                {showDob ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={verifying}
            className="h-11 px-6 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {verifying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Unlock className="w-4 h-4" />
            )}
            <span>ตรวจสอบสิทธิ์</span>
          </button>
        </form>
      </section>

      {/* Gatekeeper Error */}
      {gateError && (
        <div
          role="alert"
          className="animate-soft-enter rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-1">
            <p className="font-semibold">ไม่สามารถเปิดฟอร์มได้</p>
            <p>{gateError.message}</p>
          </div>
        </div>
      )}

      {/* Save Success */}
      {savedRecord && (
        <div className="animate-soft-enter rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-900">
          <div className="flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">ส่งข้อมูลมอบตัวขั้นที่ 2 เรียบร้อยแล้ว</p>
              <p className="text-xs opacity-90">
                ระบบลบฉบับร่างในเครื่องแล้ว สถานะขั้นที่ 2 เปลี่ยนเป็น &ldquo;รอตรวจสอบ&rdquo; กรุณาดำเนินการขั้นที่ 3 ต่อเพื่อส่งเอกสารเพิ่มเติม
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGoToStep3}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            <span>ไปขั้นที่ 3 (ส่งเอกสารเพิ่มเติม)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Unlocked 2-Step Wizard Form */}
      {unlockedStudent && (
        <form onSubmit={handleFinalSubmit} noValidate className="space-y-6 animate-soft-enter">
          <div ref={formTopRef} className="scroll-mt-24 space-y-4">
            {/* Student Summary */}
            <div className="rounded-xl bg-slate-100/80 border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">
                  ผู้มีสิทธิ์มอบตัว ·{' '}
                  <span className="font-mono tabular-nums">
                    {formatThaiID(unlockedStudent.NationalID)}
                  </span>
                </p>
                <p className="text-base font-semibold text-slate-900">
                  {unlockedStudent.Prefix}
                  {unlockedStudent.FirstName} {unlockedStudent.LastName}
                  <span className="font-normal text-sm text-slate-600 ml-2">
                    ({unlockedStudent.AssignedTrack || unlockedStudent.TrackChoice} ·{' '}
                    {unlockedStudent.AssignedRoom || unlockedStudent.Level})
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AdmissionResultBadge result={unlockedStudent.AdmissionResult} compact />
                <StepStatusBadge status={unlockedStudent.Status_S2} compact />
              </div>
            </div>

            {/* Lock / Status / Draft Banners */}
            {isLocked ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900 flex items-start gap-2.5">
                <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <span>
                  ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้ (แสดงผลแบบอ่านอย่างเดียว)
                </span>
              </div>
            ) : (
              unlockedStudent.Status_S2 === 'รอตรวจสอบ' && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 text-sm text-amber-900 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>
                    คุณส่งข้อมูลขั้นที่ 2 แล้ว (อยู่ระหว่างรอตรวจสอบ) หากพบจุดที่ต้องแก้ไขสามารถปรับปรุงและกดยืนยันส่งซ้ำได้ก่อนเจ้าหน้าที่ยืนยันผล
                  </span>
                </div>
              )
            )}

            {unlockedStudent.Status_S2 === 'ต้องแก้ไขเอกสาร' && unlockedStudent.Remark_S2 && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>
                  <strong>หมายเหตุจากเจ้าหน้าที่:</strong> {unlockedStudent.Remark_S2}
                </span>
              </div>
            )}

            {hasLoadedDraftBanner && !isLocked && (
              <div className="rounded-xl bg-[#F5F0FA] border border-[#DDD1EB] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-[#361752]">
                <span className="flex items-center gap-2">
                  <Save className="w-4 h-4 text-[#4B236E] shrink-0" />
                  <span>
                    ระบบกู้คืนฉบับร่างล่าสุดในเครื่องให้แล้ว
                    {lastAutoSavedAt ? ` (บันทึกเมื่อ ${formatTimeShort(lastAutoSavedAt)} น.)` : ''}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleResetToSavedRecord}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B236E] hover:underline whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>ล้างฉบับร่างและโหลดข้อมูลเดิม</span>
                </button>
              </div>
            )}

            {/* Progress Bar (2 Steps) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#4B236E]">
                  ความคืบหน้าการกรอกข้อมูล: ช่วงที่ {draft.currentStep} จาก 2
                </p>
                {!isLocked && lastAutoSavedAt && (
                  <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <Save className="w-3 h-3" />
                    บันทึกฉบับร่างอัตโนมัติเมื่อ {formatTimeShort(lastAutoSavedAt)} น.
                  </span>
                )}
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#4B236E] rounded-full transition-all duration-300"
                  style={{ width: draft.currentStep === 1 ? '50%' : '100%' }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => draft.currentStep === 2 && handleBackStep()}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    draft.currentStep === 1
                      ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-semibold">ช่วงที่ 1 (ข้อ 1–4)</p>
                  <p className="text-[11px] opacity-80 truncate">
                    ข้อมูลผู้สมัคร · สุขภาพ · ความด้อยโอกาส · การเดินทาง
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => draft.currentStep === 1 && handleNextStep()}
                  className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    draft.currentStep === 2
                      ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-semibold">ช่วงที่ 2 (ข้อ 5–10)</p>
                  <p className="text-[11px] opacity-80 truncate">
                    พี่น้อง · บิดา · มารดา · ครอบครัว · ผู้ปกครอง · ที่อยู่ปัจจุบัน
                  </p>
                </button>
              </div>
            </div>
          </div>

          <fieldset disabled={isLocked} className="space-y-6 disabled:opacity-80">
            {/* ==================== STEP 1: SECTIONS 1-4 ==================== */}
            {draft.currentStep === 1 && (
              <>
                {/* 1. ด้านข้อมูลผู้สมัคร */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                    1. ด้านข้อมูลผู้สมัคร
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>
                        ชื่อเล่น <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.nickname}
                        onChange={(e) => updateDraft('nickname', e.target.value)}
                        placeholder="ตัวอย่าง: ก้อง"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        เบอร์โทรนักเรียน <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={draft.studentPhone}
                        onChange={(e) =>
                          updateDraft('studentPhone', sanitizeDigits(e.target.value, 10))
                        }
                        placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0812345678"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        ชื่อจริง (ภาษาอังกฤษ ไม่มีคำนำหน้าชื่อ) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.firstNameEN}
                        onChange={(e) => updateDraft('firstNameEN', e.target.value)}
                        placeholder="ตัวอย่าง: Kittipong (ไม่ต้องใส่ Mr. / Miss)"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        นามสกุล (ภาษาอังกฤษ) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.lastNameEN}
                        onChange={(e) => updateDraft('lastNameEN', e.target.value)}
                        placeholder="ตัวอย่าง: Jaiman"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </section>

                {/* 2. ด้านสุขภาพ */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
                  <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                    2. ด้านสุขภาพ
                  </h2>

                  {/* 2.1 สถานที่เกิด */}
                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-800">2.1 สถานที่เกิด</h3>
                      {geoLoading && (
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          กำลังโหลดรายชื่อจังหวัด/อำเภอ/ตำบล...
                        </span>
                      )}
                    </div>
                    {geoError && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                        {geoError}
                      </p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <label className={labelCls}>
                          สถานที่เกิด <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          value={draft.birthPlaceName}
                          onChange={(e) => updateDraft('birthPlaceName', e.target.value)}
                          placeholder="ระบุชื่อโรงพยาบาล เช่น โรงพยาบาลขาณุวรลักษบุรี"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>
                          จังหวัด-สถานที่เกิด <span className="text-rose-600">*</span>
                        </label>
                        <select
                          value={draft.birthProvince}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              birthProvince: e.target.value,
                              birthDistrict: '',
                              birthSubDistrict: '',
                            }))
                          }
                          className={selectCls}
                        >
                          <option value="">-- เลือกจังหวัดสถานที่เกิด --</option>
                          {provinceNames.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={labelCls}>
                          อำเภอ-สถานที่เกิด <span className="text-rose-600">*</span>
                        </label>
                        {birthDistrictOptions.length > 0 ? (
                          <select
                            value={draft.birthDistrict}
                            disabled={!draft.birthProvince || isLocked}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                birthDistrict: e.target.value,
                                birthSubDistrict: '',
                              }))
                            }
                            className={selectCls}
                          >
                            <option value="">-- เลือกอำเภอ/เขต --</option>
                            {birthDistrictOptions.map((d) => (
                              <option key={d.id} value={d.name}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={draft.birthDistrict}
                            onChange={(e) => updateDraft('birthDistrict', e.target.value)}
                            placeholder="ระบุอำเภอ/เขต สถานที่เกิด"
                            className={inputCls}
                          />
                        )}
                      </div>

                      <div>
                        <label className={labelCls}>
                          ตำบล-สถานที่เกิด <span className="text-rose-600">*</span>
                        </label>
                        {birthSubDistrictOptions.length > 0 ? (
                          <select
                            value={draft.birthSubDistrict}
                            disabled={!draft.birthDistrict || isLocked}
                            onChange={(e) => updateDraft('birthSubDistrict', e.target.value)}
                            className={selectCls}
                          >
                            <option value="">-- เลือกตำบล/แขวง --</option>
                            {birthSubDistrictOptions.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={draft.birthSubDistrict}
                            onChange={(e) => updateDraft('birthSubDistrict', e.target.value)}
                            placeholder="ระบุตำบล/แขวง สถานที่เกิด"
                            className={inputCls}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2.2 ด้านร่างกาย */}
                  <div className="pt-4 border-t border-slate-100 space-y-3.5">
                    <h3 className="text-sm font-semibold text-slate-800">2.2 ด้านร่างกาย</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className={labelCls}>
                          หมู่เลือด <span className="text-rose-600">*</span>
                        </label>
                        <select
                          value={draft.bloodGroup}
                          onChange={(e) => updateDraft('bloodGroup', e.target.value)}
                          className={selectCls}
                        >
                          {BLOOD_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                        {draft.bloodGroup === OTHER_OPTION && (
                          <input
                            type="text"
                            value={draft.bloodGroupOther}
                            onChange={(e) => updateDraft('bloodGroupOther', e.target.value)}
                            placeholder="โปรดระบุหมู่เลือด"
                            className={`${inputCls} mt-2`}
                          />
                        )}
                      </div>

                      <div>
                        <label className={labelCls}>
                          น้ำหนัก (กิโลกรัม) <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={3}
                          value={draft.weightKg}
                          onChange={(e) =>
                            updateDraft('weightKg', sanitizeDigits(e.target.value, 3))
                          }
                          placeholder="เช่น 45 (ตัวเลขเท่านั้น)"
                          className={`${inputCls} tabular-nums`}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>
                          ความสูง (เซนติเมตร) <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={3}
                          value={draft.heightCm}
                          onChange={(e) =>
                            updateDraft('heightCm', sanitizeDigits(e.target.value, 3))
                          }
                          placeholder="เช่น 158 (ตัวเลขเท่านั้น)"
                          className={`${inputCls} tabular-nums`}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>
                          ทักษะการว่ายน้ำ <span className="text-rose-600">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                          {SWIMMING_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => updateDraft('swimmingSkill', opt)}
                              className={`rounded-md text-sm font-medium transition-colors ${
                                draft.swimmingSkill === opt
                                  ? 'bg-white text-[#4B236E] shadow-sm'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>โรคประจำตัว</label>
                        <input
                          type="text"
                          value={draft.chronicDisease}
                          onChange={(e) => updateDraft('chronicDisease', e.target.value)}
                          placeholder="ถ้ามีโปรดระบุ / ถ้าไม่มีเว้นว่างได้"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>แพ้ยา</label>
                        <input
                          type="text"
                          value={draft.medicalAllergy}
                          onChange={(e) => updateDraft('medicalAllergy', e.target.value)}
                          placeholder="ถ้ามีโปรดระบุ / ถ้าไม่มีเว้นว่างได้"
                          className={inputCls}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>ความพิการ</label>
                        <input
                          type="text"
                          value={draft.disability}
                          onChange={(e) => updateDraft('disability', e.target.value)}
                          placeholder="ถ้ามีโปรดระบุ / ถ้าไม่มีเว้นว่างได้"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* 3. ด้านความด้อยโอกาส */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                    3. ด้านความด้อยโอกาส
                  </h2>
                  <div className="space-y-3">
                    <label className={labelCls}>
                      สถานะความด้อยโอกาส <span className="text-rose-600">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
                      {DISADVANTAGE_STATUS_OPTIONS.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border cursor-pointer transition-colors ${
                            draft.disadvantageStatus === opt
                              ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="disadvantageStatus"
                            checked={draft.disadvantageStatus === opt}
                            onChange={() => handleDisadvantageStatusChange(opt)}
                            className="h-4 w-4 text-[#4B236E] focus:ring-[#4B236E]"
                          />
                          <span className="text-sm font-medium">{opt}</span>
                        </label>
                      ))}
                    </div>

                    {draft.disadvantageStatus === 'ด้อยโอกาส' ? (
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3">
                        <p className="text-xs font-semibold text-amber-900">
                          ต้องติ๊กเลือกด้านที่ขาดแคลนอย่างน้อย 1 ข้อ (เลือกได้หลายข้อ)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {DISADVANTAGE_ITEMS.map((item) => {
                            const checked = draft.disadvantageItems.includes(item);
                            return (
                              <label
                                key={item}
                                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border bg-white cursor-pointer transition-colors ${
                                  checked
                                    ? 'border-[#4B236E] bg-[#F5F0FA]/60 text-[#361752]'
                                    : 'border-slate-200 text-slate-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDisadvantageItem(item)}
                                  className="h-4 w-4 rounded border-slate-300 text-[#4B236E] focus:ring-[#4B236E]"
                                />
                                <span className="text-sm">{item}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-2 text-xs text-slate-500">
                        <Lock className="w-4 h-4 shrink-0" />
                        <span>
                          เลือก “ไม่ด้อยโอกาส” ระบบล็อกและล้างค่าหัวข้อขาดแคลนทั้ง 4 ข้อให้อัตโนมัติ
                        </span>
                      </div>
                    )}
                  </div>
                </section>

                {/* 4. ที่พักอาศัยและการเดินทาง */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                    4. ที่พักอาศัยและการเดินทาง
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className={labelCls}>
                        ลักษณะที่นักเรียนพักอาศัย <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.housingType}
                        onChange={(e) => updateDraft('housingType', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกลักษณะที่พัก --</option>
                        {HOUSING_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelCls}>
                        การพักนอนประจำ <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.sleepingArrangement}
                        onChange={(e) => updateDraft('sleepingArrangement', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกการพักนอนประจำ --</option>
                        {SLEEPING_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {draft.sleepingArrangement === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.sleepingArrangementOther}
                          onChange={(e) =>
                            updateDraft('sleepingArrangementOther', e.target.value)
                          }
                          placeholder="โปรดระบุสถานที่พักนอนประจำ"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        ลักษณะการเดินทางมาโรงเรียน <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.transportMode}
                        onChange={(e) => updateDraft('transportMode', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกวิธีเดินทาง --</option>
                        {TRANSPORT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelCls}>
                        ระยะทาง - ถนนลูกรัง (กิโลเมตร) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.dirtRoadKm}
                        onChange={(e) => updateDraft('dirtRoadKm', sanitizeDecimal(e.target.value))}
                        placeholder="ไม่มีใส่ 0 (รองรับทศนิยม เช่น 1.5)"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>
                        ระยะทาง - ถนนลาดยาง (กิโลเมตร) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draft.pavedRoadKm}
                        onChange={(e) =>
                          updateDraft('pavedRoadKm', sanitizeDecimal(e.target.value))
                        }
                        placeholder="ไม่มีใส่ 0 (รองรับทศนิยม เช่น 3.2)"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>
                        ระยะเวลาจากบ้านถึงโรงเรียน (นาที) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={draft.travelMinutes}
                        onChange={(e) =>
                          updateDraft('travelMinutes', sanitizeDigits(e.target.value, 4))
                        }
                        placeholder="ตัวอย่าง: 20 (ตัวเลขเท่านั้น)"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* ==================== STEP 2: SECTIONS 5-10 ==================== */}
            {draft.currentStep === 2 && (
              <>
                {/* 5. ข้อมูลพี่น้อง */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="pb-2.5 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">
                      5. ข้อมูลพี่น้องของนักเรียน
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      เฉพาะพี่น้องร่วมบิดา-มารดาเท่านั้น (รับตัวเลขเท่านั้น ค่าเริ่มต้น 0)
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div className="col-span-2 sm:col-span-1">
                      <label className={labelCls}>
                        กำลังศึกษาอยู่ (ไม่รวมตัวนักเรียน) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft.studyingSiblings}
                        onChange={(e) =>
                          updateDraft('studyingSiblings', sanitizeDigits(e.target.value, 2))
                        }
                        placeholder="0"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        จำนวนพี่ชาย <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft.olderBrothers}
                        onChange={(e) =>
                          updateDraft('olderBrothers', sanitizeDigits(e.target.value, 2))
                        }
                        placeholder="0"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        จำนวนน้องชาย <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft.youngerBrothers}
                        onChange={(e) =>
                          updateDraft('youngerBrothers', sanitizeDigits(e.target.value, 2))
                        }
                        placeholder="0"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        จำนวนพี่สาว <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft.olderSisters}
                        onChange={(e) =>
                          updateDraft('olderSisters', sanitizeDigits(e.target.value, 2))
                        }
                        placeholder="0"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        จำนวนน้องสาว <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={2}
                        value={draft.youngerSisters}
                        onChange={(e) =>
                          updateDraft('youngerSisters', sanitizeDigits(e.target.value, 2))
                        }
                        placeholder="0"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>เป็นบุตรคนที่ (คำนวณอัตโนมัติ)</label>
                      <input
                        type="text"
                        readOnly
                        value={String(childOrder)}
                        className="w-full h-11 px-3.5 rounded-lg border border-[#DDD1EB] bg-[#F5F0FA] text-[#4B236E] font-bold text-sm tabular-nums cursor-not-allowed"
                      />
                    </div>
                  </div>
                </section>

                {/* 6. ข้อมูลบิดา */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">6. ข้อมูลบิดา</h2>
                    {fatherAllLocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1">
                        <Lock className="w-3.5 h-3.5" />
                        ล็อกทั้งหัวข้อ (ไม่ปรากฏในสูติบัตร)
                      </span>
                    )}
                    {!fatherAllLocked && fatherWorkLocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1">
                        <Lock className="w-3.5 h-3.5" />
                        ล็อกอาชีพ รายได้ และเบอร์โทร
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className={labelCls}>
                        สถานะการมีชีวิต <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.father.status}
                        onChange={(e) => handleFatherStatusChange(e.target.value)}
                        className={selectCls}
                      >
                        {FATHER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        หมายเลขประจำตัวประชาชน-บิดา{' '}
                        {!fatherAllLocked && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        maxLength={13}
                        disabled={fatherAllLocked || isLocked}
                        value={draft.father.id}
                        onChange={(e) =>
                          updateFather({ id: sanitizePersonID(e.target.value, 13) })
                        }
                        placeholder="เลขบัตรไทย 13 หลัก / G + 12 หลัก / 00 + 11 หลัก"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      {fatherIdHint && (
                        <p
                          className={`text-[11px] mt-1 ${
                            fatherIdHint.ok ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {fatherIdHint.label}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        คำนำหน้าชื่อ-บิดา{' '}
                        {!fatherAllLocked && <span className="text-rose-600">*</span>}
                      </label>
                      <select
                        disabled={fatherAllLocked || isLocked}
                        value={draft.father.prefix}
                        onChange={(e) => updateFather({ prefix: e.target.value })}
                        className={selectCls}
                      >
                        {FATHER_PREFIX_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      {!fatherAllLocked && draft.father.prefix === OTHER_OPTION && (
                        <input
                          type="text"
                          disabled={isLocked}
                          value={draft.father.prefixOther}
                          onChange={(e) => updateFather({ prefixOther: e.target.value })}
                          placeholder="โปรดระบุคำนำหน้า"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        ชื่อ-บิดา (ไม่มีคำนำหน้า){' '}
                        {!fatherAllLocked && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        disabled={fatherAllLocked || isLocked}
                        value={draft.father.firstName}
                        onChange={(e) => updateFather({ firstName: e.target.value })}
                        placeholder="ตัวอย่าง: สมชาย (ไม่ต้องใส่คำนำหน้า)"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        นามสกุล-บิดา{' '}
                        {!fatherAllLocked && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        disabled={fatherAllLocked || isLocked}
                        value={draft.father.lastName}
                        onChange={(e) => updateFather({ lastName: e.target.value })}
                        placeholder="ตัวอย่าง: ใจมั่น"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>อาชีพ-บิดา</label>
                      <select
                        disabled={fatherWorkLocked || isLocked}
                        value={draft.father.occupation}
                        onChange={(e) => updateFather({ occupation: e.target.value })}
                        className={selectCls}
                      >
                        <option value="">-- เลือกอาชีพบิดา --</option>
                        {OCCUPATION_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                      {!fatherWorkLocked && draft.father.occupation === OTHER_OPTION && (
                        <input
                          type="text"
                          disabled={isLocked}
                          value={draft.father.occupationOther}
                          onChange={(e) => updateFather({ occupationOther: e.target.value })}
                          placeholder="โปรดระบุอาชีพบิดา"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>รายได้ต่อเดือน-บิดา (บาท)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={fatherWorkLocked || isLocked}
                        value={draft.father.income}
                        onChange={(e) =>
                          updateFather({ income: sanitizeDigits(e.target.value, 9) })
                        }
                        placeholder="ตัวเลขเท่านั้น เช่น 15000"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>หมายเลขโทรศัพท์-บิดา</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        disabled={fatherWorkLocked || isLocked}
                        value={draft.father.phone}
                        onChange={(e) =>
                          updateFather({ phone: sanitizeDigits(e.target.value, 10) })
                        }
                        placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0812345678"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                </section>

                {/* 7. ข้อมูลมารดา */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">7. ข้อมูลมารดา</h2>
                    {motherWorkLocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1">
                        <Lock className="w-3.5 h-3.5" />
                        ล็อกอาชีพ รายได้ และเบอร์โทร
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className={labelCls}>
                        สถานะการมีชีวิต <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.mother.status}
                        onChange={(e) => handleMotherStatusChange(e.target.value)}
                        className={selectCls}
                      >
                        {MOTHER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        หมายเลขประจำตัวประชาชน-มารดา <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={13}
                        value={draft.mother.id}
                        onChange={(e) =>
                          updateMother({ id: sanitizePersonID(e.target.value, 13) })
                        }
                        placeholder="เลขบัตรไทย 13 หลัก / G + 12 หลัก / 00 + 11 หลัก"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      {motherIdHint && (
                        <p
                          className={`text-[11px] mt-1 ${
                            motherIdHint.ok ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {motherIdHint.label}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        คำนำหน้าชื่อ-มารดา <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.mother.prefix}
                        onChange={(e) => updateMother({ prefix: e.target.value })}
                        className={selectCls}
                      >
                        {MOTHER_PREFIX_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      {draft.mother.prefix === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.mother.prefixOther}
                          onChange={(e) => updateMother({ prefixOther: e.target.value })}
                          placeholder="โปรดระบุคำนำหน้า"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        ชื่อ-มารดา (ไม่มีคำนำหน้า) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.mother.firstName}
                        onChange={(e) => updateMother({ firstName: e.target.value })}
                        placeholder="ตัวอย่าง: สมศรี (ไม่ต้องใส่คำนำหน้า)"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        นามสกุล-มารดา <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={draft.mother.lastName}
                        onChange={(e) => updateMother({ lastName: e.target.value })}
                        placeholder="ตัวอย่าง: ใจมั่น"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>อาชีพ-มารดา</label>
                      <select
                        disabled={motherWorkLocked || isLocked}
                        value={draft.mother.occupation}
                        onChange={(e) => updateMother({ occupation: e.target.value })}
                        className={selectCls}
                      >
                        <option value="">-- เลือกอาชีพมารดา --</option>
                        {OCCUPATION_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                      {!motherWorkLocked && draft.mother.occupation === OTHER_OPTION && (
                        <input
                          type="text"
                          disabled={isLocked}
                          value={draft.mother.occupationOther}
                          onChange={(e) => updateMother({ occupationOther: e.target.value })}
                          placeholder="โปรดระบุอาชีพมารดา"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>รายได้ต่อเดือน-มารดา (บาท)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={motherWorkLocked || isLocked}
                        value={draft.mother.income}
                        onChange={(e) =>
                          updateMother({ income: sanitizeDigits(e.target.value, 9) })
                        }
                        placeholder="ตัวเลขเท่านั้น เช่น 12000"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>หมายเลขโทรศัพท์-มารดา</label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        disabled={motherWorkLocked || isLocked}
                        value={draft.mother.phone}
                        onChange={(e) =>
                          updateMother({ phone: sanitizeDigits(e.target.value, 10) })
                        }
                        placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0891234567"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                </section>

                {/* 8. ข้อมูลครอบครัว */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-semibold text-slate-900 pb-2.5 border-b border-slate-100">
                    8. ข้อมูลครอบครัว
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className={labelCls}>
                        สภาพครอบครัว <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.familyStatus}
                        onChange={(e) => updateDraft('familyStatus', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกสภาพครอบครัว --</option>
                        {FAMILY_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelCls}>
                        บุคคลที่นักเรียนพักอาศัยอยู่ด้วย <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.livingWith}
                        onChange={(e) => updateDraft('livingWith', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกบุคคลที่พักอาศัยอยู่ด้วย --</option>
                        {LIVING_WITH_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {draft.livingWith === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.livingWithOther}
                          onChange={(e) => updateDraft('livingWithOther', e.target.value)}
                          placeholder="โปรดระบุบุคคลที่พักอาศัยอยู่ด้วย"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>
                  </div>
                </section>

                {/* 9. ข้อมูลผู้ปกครอง */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">9. ข้อมูลผู้ปกครอง</h2>
                    {guardianIsParent && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4B236E] bg-[#F5F0FA] border border-[#DDD1EB] rounded-lg px-2.5 py-1">
                        <Lock className="w-3.5 h-3.5" />
                        ดึงข้อมูลจาก{draft.guardianRelation} (ข้อ{' '}
                        {draft.guardianRelation === 'บิดา' ? '6' : '7'}) อัตโนมัติ
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        ความเกี่ยวข้องของผู้ปกครองกับนักเรียน <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={draft.guardianRelation}
                        onChange={(e) => updateDraft('guardianRelation', e.target.value)}
                        className={selectCls}
                      >
                        {GUARDIAN_REL_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {draft.guardianRelation === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.guardianRelationOther}
                          onChange={(e) => updateDraft('guardianRelationOther', e.target.value)}
                          placeholder="โปรดระบุความเกี่ยวข้อง เช่น ปู่ ย่า ตา ยาย ป้า น้า"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        หมายเลขบัตรประชาชน-ผู้ปกครอง{' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        maxLength={13}
                        disabled={guardianIsParent || isLocked}
                        value={guardianIsParent ? mirroredParent.id : draft.guardianId}
                        onChange={(e) =>
                          updateDraft('guardianId', sanitizePersonID(e.target.value, 13))
                        }
                        placeholder="เลขบัตรไทย 13 หลัก / G + 12 หลัก / 00 + 11 หลัก"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      {guardianIdHint && (
                        <p
                          className={`text-[11px] mt-1 ${
                            guardianIdHint.ok ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {guardianIdHint.label}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        คำนำหน้าชื่อ-ผู้ปกครอง{' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <select
                        disabled={guardianIsParent || isLocked}
                        value={guardianIsParent ? mirroredParent.prefix : draft.guardianPrefix}
                        onChange={(e) => updateDraft('guardianPrefix', e.target.value)}
                        className={selectCls}
                      >
                        {GUARDIAN_PREFIX_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      {!guardianIsParent && draft.guardianPrefix === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.guardianPrefixOther}
                          onChange={(e) => updateDraft('guardianPrefixOther', e.target.value)}
                          placeholder="โปรดระบุคำนำหน้า"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        ชื่อ-ผู้ปกครอง (ไม่มีคำนำหน้า){' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        disabled={guardianIsParent || isLocked}
                        value={
                          guardianIsParent ? mirroredParent.firstName : draft.guardianFirstName
                        }
                        onChange={(e) => updateDraft('guardianFirstName', e.target.value)}
                        placeholder="ไม่ต้องใส่คำนำหน้า"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        นามสกุล-ผู้ปกครอง{' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        disabled={guardianIsParent || isLocked}
                        value={guardianIsParent ? mirroredParent.lastName : draft.guardianLastName}
                        onChange={(e) => updateDraft('guardianLastName', e.target.value)}
                        placeholder="ระบุนามสกุลผู้ปกครอง"
                        className={inputCls}
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label className={labelCls}>
                        อาชีพ-ผู้ปกครอง{' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <select
                        disabled={guardianIsParent || isLocked}
                        value={
                          guardianIsParent ? mirroredParent.occupation : draft.guardianOccupation
                        }
                        onChange={(e) => updateDraft('guardianOccupation', e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- เลือกอาชีพผู้ปกครอง --</option>
                        {OCCUPATION_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                      {!guardianIsParent && draft.guardianOccupation === OTHER_OPTION && (
                        <input
                          type="text"
                          value={draft.guardianOccupationOther}
                          onChange={(e) => updateDraft('guardianOccupationOther', e.target.value)}
                          placeholder="โปรดระบุอาชีพผู้ปกครอง"
                          className={`${inputCls} mt-2`}
                        />
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>
                        รายได้ต่อเดือน-ผู้ปกครอง (บาท){' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={guardianIsParent || isLocked}
                        value={guardianIsParent ? mirroredParent.income : draft.guardianIncome}
                        onChange={(e) =>
                          updateDraft('guardianIncome', sanitizeDigits(e.target.value, 9))
                        }
                        placeholder="ตัวเลขเท่านั้น"
                        className={`${inputCls} tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>
                        หมายเลขโทรศัพท์-ผู้ปกครอง{' '}
                        {!guardianIsParent && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        disabled={guardianIsParent || isLocked}
                        value={guardianIsParent ? mirroredParent.phone : draft.guardianPhone}
                        onChange={(e) =>
                          updateDraft('guardianPhone', sanitizeDigits(e.target.value, 10))
                        }
                        placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0891234567"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                    </div>
                  </div>
                </section>

                {/* 10. ที่อยู่ปัจจุบัน */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <h2 className="text-base font-semibold text-slate-900">10. ที่อยู่ปัจจุบัน</h2>
                    {currAddressLocked && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4B236E] bg-[#F5F0FA] border border-[#DDD1EB] rounded-lg px-2.5 py-1">
                        <Lock className="w-3.5 h-3.5" />
                        ตรงตามทะเบียนบ้าน (ล็อกการแก้ไข)
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    <label className={labelCls}>
                      ที่อยู่ปัจจุบันตรงตามทะเบียนบ้านหรือไม่ <span className="text-rose-600">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-3 max-w-sm">
                      {(['ใช่', 'ไม่ใช่'] as const).map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border cursor-pointer transition-colors ${
                            draft.sameAsRegistered === opt
                              ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="sameAsRegistered"
                            checked={draft.sameAsRegistered === opt}
                            onChange={() => updateDraft('sameAsRegistered', opt)}
                            className="h-4 w-4 text-[#4B236E] focus:ring-[#4B236E]"
                          />
                          <span className="text-sm font-medium">{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {currAddressLocked ? (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 space-y-1">
                      <p className="font-medium text-slate-900">ใช้ที่อยู่ตามทะเบียนบ้านจากขั้นตอนที่ 1:</p>
                      <p>
                        รหัสประจำบ้าน:{' '}
                        <span className="font-mono tabular-nums">
                          {unlockedStudent.HouseCode || '-'}
                        </span>
                      </p>
                      <p className="leading-relaxed">
                        {[
                          unlockedStudent.HouseNo ? `บ้านเลขที่ ${unlockedStudent.HouseNo}` : '',
                          unlockedStudent.Moo ? `หมู่ ${unlockedStudent.Moo}` : '',
                          unlockedStudent.Road ? `ซอย/ถนน ${unlockedStudent.Road}` : '',
                          unlockedStudent.SubDistrict ? `ตำบล/แขวง ${unlockedStudent.SubDistrict}` : '',
                          unlockedStudent.District ? `อำเภอ/เขต ${unlockedStudent.District}` : '',
                          unlockedStudent.Province ? `จังหวัด${unlockedStudent.Province}` : '',
                          unlockedStudent.PostalCode || '',
                        ]
                          .filter(Boolean)
                          .join(' ') || '-'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="sm:col-span-2">
                          <label className={labelCls}>
                            รหัสประจำบ้าน-ที่อยู่ปัจจุบัน (11 หลัก){' '}
                            <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={11}
                            value={draft.currHouseCode}
                            onChange={(e) =>
                              updateDraft('currHouseCode', sanitizeDigits(e.target.value, 11))
                            }
                            placeholder="กรอกตัวเลข 11 หลัก"
                            className={`${inputCls} font-mono tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>
                            บ้านเลขที่-ที่อยู่ปัจจุบัน <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            value={draft.currHouseNo}
                            onChange={(e) => updateDraft('currHouseNo', e.target.value)}
                            placeholder="เช่น 99/1"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>หมู่ที่-ที่อยู่ปัจจุบัน</label>
                          <input
                            type="text"
                            value={draft.currMoo}
                            onChange={(e) => updateDraft('currMoo', e.target.value)}
                            placeholder="ถ้ามี"
                            className={inputCls}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelCls}>ซอย-ที่อยู่ปัจจุบัน</label>
                          <input
                            type="text"
                            value={draft.currSoi}
                            onChange={(e) => updateDraft('currSoi', e.target.value)}
                            placeholder="ถ้ามี"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>
                            รหัสไปรษณีย์-ที่อยู่ปัจจุบัน (5 หลัก){' '}
                            <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            value={draft.currPostalCode}
                            onChange={(e) => handleCurrPostalCodeChange(e.target.value)}
                            placeholder="เช่น 62130"
                            className={`${inputCls} font-mono tabular-nums`}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>
                            จังหวัด-ที่อยู่ปัจจุบัน <span className="text-rose-600">*</span>
                          </label>
                          <select
                            value={draft.currProvince}
                            onChange={(e) => {
                              setCurrPostalMatches([]);
                              setDraft((prev) => ({
                                ...prev,
                                currProvince: e.target.value,
                                currDistrict: '',
                                currSubDistrict: '',
                              }));
                            }}
                            className={selectCls}
                          >
                            <option value="">-- เลือกจังหวัด --</option>
                            {provinceNames.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelCls}>
                            อำเภอ/เขต-ที่อยู่ปัจจุบัน <span className="text-rose-600">*</span>
                          </label>
                          {currDistrictOptions.length > 0 ? (
                            <select
                              value={draft.currDistrict}
                              disabled={!draft.currProvince || isLocked}
                              onChange={(e) => {
                                setCurrPostalMatches([]);
                                setDraft((prev) => ({
                                  ...prev,
                                  currDistrict: e.target.value,
                                  currSubDistrict: '',
                                }));
                              }}
                              className={selectCls}
                            >
                              <option value="">-- เลือกอำเภอ/เขต --</option>
                              {currDistrictOptions.map((d) => (
                                <option key={d.id} value={d.name}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={draft.currDistrict}
                              onChange={(e) => updateDraft('currDistrict', e.target.value)}
                              placeholder="ระบุอำเภอ/เขต"
                              className={inputCls}
                            />
                          )}
                        </div>
                        <div className="sm:col-span-2">
                          <label className={labelCls}>
                            ตำบล/แขวง-ที่อยู่ปัจจุบัน <span className="text-rose-600">*</span>
                          </label>
                          {currSubDistrictOptions.length > 0 ? (
                            <select
                              value={draft.currSubDistrict}
                              disabled={!draft.currDistrict || isLocked}
                              onChange={(e) => {
                                const nextSub = e.target.value;
                                const found = currSubDistrictOptions.find(
                                  (s) => s.name === nextSub
                                );
                                setCurrPostalMatches([]);
                                setDraft((prev) => ({
                                  ...prev,
                                  currSubDistrict: nextSub,
                                  currPostalCode: found?.zipCode || prev.currPostalCode,
                                }));
                              }}
                              className={selectCls}
                            >
                              <option value="">-- เลือกตำบล/แขวง --</option>
                              {currSubDistrictOptions.map((s) => (
                                <option key={s.id} value={s.name}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={draft.currSubDistrict}
                              onChange={(e) => updateDraft('currSubDistrict', e.target.value)}
                              placeholder="ระบุตำบล/แขวง"
                              className={inputCls}
                            />
                          )}
                        </div>
                      </div>

                      {currPostalMatches.length > 1 && (
                        <div className="rounded-xl bg-[#F5F0FA] border border-[#DDD1EB] p-3.5 space-y-2">
                          <p className="text-xs font-medium text-[#4B236E]">
                            พบรหัสไปรษณีย์ {draft.currPostalCode} จำนวน {currPostalMatches.length} พื้นที่ กรุณาคลิกเลือกตำบล:
                          </p>
                          <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                            {currPostalMatches.map((m, idx) => (
                              <button
                                key={`${m.province}-${m.district}-${m.subDistrict}-${idx}`}
                                type="button"
                                onClick={() => handleApplyCurrPostalMatch(m)}
                                className="px-2.5 py-1.5 rounded-lg text-xs border bg-white border-[#DDD1EB] text-slate-700 hover:border-[#4B236E]"
                              >
                                ต.{m.subDistrict} · อ.{m.district} · จ.{m.province}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* ConsentSensitive before final submit */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    ความยินยอมการจัดเก็บข้อมูลส่วนบุคคลอ่อนไหว
                  </h3>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700 bg-amber-50/70 border border-amber-200 rounded-xl p-4 cursor-pointer leading-relaxed">
                    <input
                      type="checkbox"
                      checked={draft.consentSensitive}
                      onChange={(e) => updateDraft('consentSensitive', e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#4B236E] focus:ring-[#4B236E]"
                    />
                    <span>
                      ข้าพเจ้ายินยอมให้โรงเรียนขาณุวิทยาเก็บรวบรวมและใช้ข้อมูลอ่อนไหว ได้แก่{' '}
                      <strong>ข้อมูลสุขภาพ</strong> (หมู่เลือด โรคประจำตัว แพ้ยา ความพิการ) และ{' '}
                      <strong>ข้อมูลความด้อยโอกาส</strong> เพื่อประโยชน์ในการดูแลความปลอดภัยและการจัดสวัสดิการทางการศึกษาของนักเรียน <span className="text-rose-600">*</span>
                    </span>
                  </label>
                </section>
              </>
            )}
          </fieldset>

          {/* Validation Errors Banner */}
          {formErrors.length > 0 && (
            <div
              ref={errorBannerRef}
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900 space-y-1.5"
            >
              <p className="font-semibold flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                <span>กรุณาตรวจสอบข้อมูลต่อไปนี้ให้ครบถ้วนและถูกต้อง ({formErrors.length} รายการ)</span>
              </p>
              <ul className="list-disc pl-7 space-y-0.5 text-xs sm:text-sm">
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              {draft.currentStep === 2 && (
                <button
                  type="button"
                  onClick={handleBackStep}
                  className="w-full sm:w-auto h-12 px-6 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>ย้อนกลับ</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              {draft.currentStep === 1 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="h-12 px-7 rounded-xl bg-[#4B236E] hover:bg-[#361752] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>บันทึกฉบับร่างและถัดไป</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                !isLocked && (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-12 px-7 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>กำลังส่งข้อมูลมอบตัว...</span>
                      </>
                    ) : (
                      <span>ตรวจสอบและยืนยันส่งข้อมูลมอบตัว</span>
                    )}
                  </button>
                )
              )}

              {canProceedToStep3 && (
                <button
                  type="button"
                  onClick={handleGoToStep3}
                  className={`h-12 px-6 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    isLocked
                      ? 'bg-[#4B236E] hover:bg-[#361752] text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <span>ไปขั้นที่ 3 (ส่งเอกสารเพิ่มเติม)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
