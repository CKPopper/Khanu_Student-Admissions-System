import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Loader2,
  Lock,
  MapPin,
  Printer,
  RotateCcw,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useMockStore } from '../../mockStore';
import {
  APPLY_TYPES_M4,
  DocTypeOption,
  getRankedTracks,
  isM4General,
  isM4Quota,
  LevelOption,
  NO_TRACK_LABEL,
  PREFIX_OPTIONS,
  SCHOOL_INFO,
  StudentRecord,
  TRACK_OPTIONS_M4,
  UploadedFileMeta,
} from '../../types';
import {
  findMatchesByPostalCode,
  isInM1ServiceArea,
  loadThaiAddressDatabase,
  M1_SERVICE_AREA_SUBDISTRICTS,
  PostalMatch,
  THAI_PROVINCES_FALLBACK,
  ThaiProvince,
} from '../../data/thaiAddress';
import {
  compressImageWithCanvas,
  formatBirthDateBEInput,
  formatThaiDateOnly,
  formatThaiDateTime,
  formatThaiID,
  isValidThaiIDForApp,
  normalizeBirthDateToBE,
  sanitizeDigits,
  sanitizePersonID,
  validateTotalUploadSize,
} from '../../utils';
import { downloadSlipAsPdf } from '../../utils/confirmationPdf';
import { SchoolEmblem } from '../SchoolImages';
import { StepStatusBadge } from '../StatusBadge';

const THAI_MONTHS = [
  { value: 1, label: 'มกราคม' },
  { value: 2, label: 'กุมภาพันธ์' },
  { value: 3, label: 'มีนาคม' },
  { value: 4, label: 'เมษายน' },
  { value: 5, label: 'พฤษภาคม' },
  { value: 6, label: 'มิถุนายน' },
  { value: 7, label: 'กรกฎาคม' },
  { value: 8, label: 'สิงหาคม' },
  { value: 9, label: 'กันยายน' },
  { value: 10, label: 'ตุลาคม' },
  { value: 11, label: 'พฤศจิกายน' },
  { value: 12, label: 'ธันวาคม' },
];

const CURRENT_YEAR_BE = new Date().getFullYear() + 543;
const BIRTH_YEARS_BE = Array.from(
  { length: 22 },
  (_, idx) => CURRENT_YEAR_BE - 9 - idx
);

const RELIGION_MAIN_OPTION = 'พุทธ';

function getDaysInMonthBE(month: number, yearBE: number): number {
  if (!month) return 31;
  const yearCE = yearBE ? yearBE - 543 : 2024;
  return new Date(yearCE, month, 0).getDate();
}

function parseIsoBirthDateToBEParts(iso: string): {
  day: string;
  month: string;
  yearBE: string;
} {
  const m = String(iso || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return { day: '', month: '', yearBE: '' };
  const rawY = Number(m[1]);
  const yearBE = rawY < 2400 ? rawY + 543 : rawY;
  return {
    day: String(Number(m[3])),
    month: String(Number(m[2])),
    yearBE: String(yearBE),
  };
}

function buildIsoFromBEParts(day: string, month: string, yearBE: string): string {
  const d = Number(day);
  const m = Number(month);
  const yBE = Number(yearBE);
  if (!d || !m || !yBE) return '';
  const yCE = yBE - 543;
  return `${String(yCE).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const Step1FormTab: React.FC = () => {
  const {
    configFlags,
    submitStep1,
    getApplicationSlip,
    getStudentById,
    prefillNationalId,
    setPrefillNationalId,
    jumpToStudentTabWithId,
  } = useMockStore();

  // Sub-view mode inside Step 1: form vs slip PDF lookup menu
  const [subMode, setSubMode] = useState<'form' | 'slip'>('form');

  // Personal fields
  const [nationalId, setNationalId] = useState(prefillNationalId || '');
  const [prefix, setPrefix] = useState('นาย');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYearBE, setBirthYearBE] = useState('');
  const [gender, setGender] = useState('ชาย');

  // Nationality, Ethnicity, Religion (default ไทย / ไทย / พุทธ, or custom input)
  const [nationalityMode, setNationalityMode] = useState<'ไทย' | 'อื่นๆ'>('ไทย');
  const [nationalityCustom, setNationalityCustom] = useState('');
  const [ethnicityMode, setEthnicityMode] = useState<'ไทย' | 'อื่นๆ'>('ไทย');
  const [ethnicityCustom, setEthnicityCustom] = useState('');
  const [religionMode, setReligionMode] = useState<'พุทธ' | 'อื่นๆ'>(RELIGION_MAIN_OPTION);
  const [religionCustom, setReligionCustom] = useState('');

  // School & phone
  const [phone, setPhone] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [prevSchool, setPrevSchool] = useState('');
  const [prevSchoolProvince, setPrevSchoolProvince] = useState('กำแพงเพชร');
  const [gpax, setGpax] = useState('');

  // Thai address database from CDN
  const [geoProvinces, setGeoProvinces] = useState<ThaiProvince[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Registered address
  const [houseCode, setHouseCode] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [moo, setMoo] = useState('');
  const [road, setRoad] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [subDistrict, setSubDistrict] = useState('');
  const [postalMatches, setPostalMatches] = useState<PostalMatch[]>([]);

  // Level, ApplyType, TrackChoice
  const [level, setLevel] = useState<LevelOption>('ม.4');
  const [m4ApplyType, setM4ApplyType] = useState<string>(APPLY_TYPES_M4[0]);
  const [rankedTracks, setRankedTracks] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [docType, setDocType] = useState<DocTypeOption>('ปพ.1');
  const [consentPDPA, setConsentPDPA] = useState(false);
  const [showRankValidation, setShowRankValidation] = useState(false);

  const isM1Open = configFlags.IS_OPEN_STEP1 && configFlags.IS_OPEN_STEP1_M1;
  const isM4QuotaOpen = configFlags.IS_OPEN_STEP1 && configFlags.IS_OPEN_STEP1_M4_QUOTA;
  const isM4GeneralOpen = configFlags.IS_OPEN_STEP1 && configFlags.IS_OPEN_STEP1_M4_GENERAL;
  const isM4Open = isM4QuotaOpen || isM4GeneralOpen;
  const isAnyStep1RoundOpen = isM1Open || isM4Open;

  const isQuotaM4 = isM4Quota(level, m4ApplyType);
  const isGeneralM4 = isM4General(level, m4ApplyType);
  const filledTrackCount = rankedTracks.filter((t) => t.trim().length > 0).length;

  // File uploads
  const [photoMeta, setPhotoMeta] = useState<UploadedFileMeta | undefined>();
  const [docMeta, setDocMeta] = useState<UploadedFileMeta | undefined>();
  const [specialDocMeta, setSpecialDocMeta] = useState<UploadedFileMeta | undefined>();
  const [compressingField, setCompressingField] = useState<string | null>(null);

  // Modals / submit / PDF
  const [pdpaModalOpen, setPdpaModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<StudentRecord | null>(null);
  const [isRevisionMode, setIsRevisionMode] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    if (isRevisionMode || !isAnyStep1RoundOpen) return;
    if (level === 'ม.1' && !isM1Open && isM4Open) {
      setLevel('ม.4');
      setM4ApplyType(isM4QuotaOpen ? 'โควตา' : 'รอบทั่วไป');
      setRankedTracks(['', '', '', '']);
    } else if (level === 'ม.4' && !isM4Open && isM1Open) {
      setLevel('ม.1');
      setRankedTracks(['', '', '', '']);
    } else if (level === 'ม.4' && m4ApplyType === 'โควตา' && !isM4QuotaOpen && isM4GeneralOpen) {
      setM4ApplyType('รอบทั่วไป');
      setRankedTracks(['', '', '', '']);
    } else if (level === 'ม.4' && m4ApplyType === 'รอบทั่วไป' && !isM4GeneralOpen && isM4QuotaOpen) {
      setM4ApplyType('โควตา');
      setRankedTracks(['', '', '', '']);
    }
  }, [
    isRevisionMode,
    isAnyStep1RoundOpen,
    isM1Open,
    isM4Open,
    isM4QuotaOpen,
    isM4GeneralOpen,
    level,
    m4ApplyType,
  ]);

  // Slip lookup states ("พิมพ์ใบยืนยันการสมัคร" menu)
  const [slipLookupId, setSlipLookupId] = useState('');
  const [slipLookupDobBE, setSlipLookupDobBE] = useState('');
  const [showSlipDob, setShowSlipDob] = useState(false);
  const [slipLookupLoading, setSlipLookupLoading] = useState(false);
  const [slipLookupError, setSlipLookupError] = useState<string | null>(null);

  // Load real Thai geography dataset from CDN once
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
          setGeoError('ไม่สามารถเชื่อมต่อฐานข้อมูลที่อยู่อัตโนมัติได้ สามารถพิมพ์ระบุจังหวัด อำเภอ และตำบลด้วยตนเองได้');
        }
      })
      .finally(() => {
        if (active) setGeoLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const provinceNames = useMemo(() => {
    if (geoProvinces.length > 0) return geoProvinces.map((p) => p.name);
    return THAI_PROVINCES_FALLBACK;
  }, [geoProvinces]);

  const selectedProvinceObj = useMemo(
    () => geoProvinces.find((p) => p.name === province),
    [geoProvinces, province]
  );

  const districtOptions = useMemo(
    () => selectedProvinceObj?.districts ?? [],
    [selectedProvinceObj]
  );

  const selectedDistrictObj = useMemo(
    () => districtOptions.find((d) => d.name === district),
    [districtOptions, district]
  );

  const subDistrictOptions = useMemo(
    () => selectedDistrictObj?.subDistricts ?? [],
    [selectedDistrictObj]
  );

  // Auto-calculate M.1 service area whenever the registered address changes
  const addressCompleteForZone = Boolean(province && district && subDistrict);
  const addressInM1ServiceArea = useMemo(
    () => isInM1ServiceArea(province, district, subDistrict),
    [province, district, subDistrict]
  );
  const m1ServiceArea: 'ในเขตพื้นที่บริการ' | 'นอกเขตพื้นที่บริการ' = addressInM1ServiceArea
    ? 'ในเขตพื้นที่บริการ'
    : 'นอกเขตพื้นที่บริการ';

  // Clamp birth day when month or Buddhist Era year changes
  const maxBirthDay = useMemo(
    () => getDaysInMonthBE(Number(birthMonth), Number(birthYearBE)),
    [birthMonth, birthYearBE]
  );
  useEffect(() => {
    if (birthDay && Number(birthDay) > maxBirthDay) {
      setBirthDay(String(maxBirthDay));
    }
  }, [birthDay, maxBirthDay]);

  const loadExistingIntoForm = (id: string) => {
    const clean = sanitizePersonID(id, 13);
    const existing = getStudentById(clean);
    if (!existing) {
      setIsRevisionMode(false);
      return;
    }
    setNationalId(existing.NationalID);
    setPrefix(existing.Prefix);
    setFirstName(existing.FirstName);
    setLastName(existing.LastName);
    const parts = parseIsoBirthDateToBEParts(existing.BirthDate);
    setBirthDay(parts.day);
    setBirthMonth(parts.month);
    setBirthYearBE(parts.yearBE);
    setGender(existing.Gender);

    if (!existing.Nationality || existing.Nationality === 'ไทย') {
      setNationalityMode('ไทย');
      setNationalityCustom('');
    } else {
      setNationalityMode('อื่นๆ');
      setNationalityCustom(existing.Nationality);
    }

    if (!existing.Ethnicity || existing.Ethnicity === 'ไทย') {
      setEthnicityMode('ไทย');
      setEthnicityCustom('');
    } else {
      setEthnicityMode('อื่นๆ');
      setEthnicityCustom(existing.Ethnicity);
    }

    if (!existing.Religion || existing.Religion === RELIGION_MAIN_OPTION) {
      setReligionMode(RELIGION_MAIN_OPTION);
      setReligionCustom('');
    } else {
      setReligionMode('อื่นๆ');
      setReligionCustom(existing.Religion);
    }

    setLevel(existing.Level);
    if (existing.Level === 'ม.1') {
      setRankedTracks(['', '', '', '']);
    } else {
      const normalizedType = String(existing.ApplyType || '')
        .trim()
        .replace('โควต้า', 'โควตา');
      const nextApplyType = (APPLY_TYPES_M4 as readonly string[]).includes(normalizedType)
        ? normalizedType
        : APPLY_TYPES_M4[0];
      setM4ApplyType(nextApplyType);
      const validM4 = TRACK_OPTIONS_M4 as readonly string[];
      const pick = (v?: string) => {
        const cleanV = String(v || '').trim();
        return cleanV && validM4.includes(cleanV) ? cleanV : '';
      };
      if (nextApplyType === 'รอบทั่วไป') {
        setRankedTracks([
          pick(existing.TrackChoice),
          pick(existing.TrackChoice2),
          pick(existing.TrackChoice3),
          pick(existing.TrackChoice4),
        ]);
      } else {
        setRankedTracks(['', '', '', '']);
      }
    }

    setPhone(sanitizeDigits(existing.Phone || '', 10));
    setGuardianPhone(sanitizeDigits(existing.GuardianPhone || '', 10));
    setPrevSchool(existing.PrevSchool);
    setPrevSchoolProvince(existing.PrevSchoolProvince || 'กำแพงเพชร');
    setGpax(existing.GPAX);
    setDocType(existing.DocType);
    setHouseCode(existing.HouseCode || '');
    setHouseNo(existing.HouseNo || '');
    setMoo(existing.Moo || '');
    setRoad(existing.Road || '');
    setPostalCode(existing.PostalCode || '');
    setProvince(existing.Province || '');
    setDistrict(existing.District || '');
    setSubDistrict(existing.SubDistrict || '');
    setPostalMatches([]);
    setConsentPDPA(existing.ConsentPDPA);
    setPhotoMeta(existing.PhotoMeta);
    setDocMeta(existing.DocMeta);
    setSpecialDocMeta(existing.SpecialDocMeta);
    setIsRevisionMode(true);
  };

  useEffect(() => {
    if (prefillNationalId) {
      setSubMode('form');
      setNationalId(prefillNationalId);
      loadExistingIntoForm(prefillNationalId);
      setPrefillNationalId('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillNationalId]);

  const handleLevelChange = (nextLevel: LevelOption) => {
    if (nextLevel === 'ม.1' && !isM1Open) return;
    if (nextLevel === 'ม.4' && !isM4Open) return;
    setLevel(nextLevel);
    setErrorMsg(null);
    setShowRankValidation(false);
    if (nextLevel === 'ม.1') {
      setRankedTracks(['', '', '', '']);
    } else {
      setM4ApplyType(isM4QuotaOpen ? APPLY_TYPES_M4[0] : APPLY_TYPES_M4[1]);
      setRankedTracks(['', '', '', '']);
    }
  };

  const handleM4ApplyTypeChange = (nextType: string) => {
    if (nextType === 'โควตา' && !isM4QuotaOpen) return;
    if (nextType === 'รอบทั่วไป' && !isM4GeneralOpen) return;
    setM4ApplyType(nextType);
    setErrorMsg(null);
    setShowRankValidation(false);
    if (nextType === 'โควตา') {
      setRankedTracks(['', '', '', '']);
      setPhotoMeta(undefined);
      setDocMeta(undefined);
      setSpecialDocMeta(undefined);
    }
  };

  const handleRankedTrackChange = (index: number, value: string) => {
    // ป้องกันเลือกซ้ำแม้กรณีเบราว์เซอร์ข้าม disabled option
    if (value && rankedTracks.some((picked, idx) => idx !== index && picked === value)) {
      setErrorMsg(`แผนการเรียน "${value}" ถูกเลือกไว้แล้ว กรุณาเลือกแผนอื่นที่ไม่ซ้ำกัน`);
      return;
    }
    setRankedTracks((prev) => {
      const next: [string, string, string, string] = [...prev];
      next[index] = value;
      return next;
    });
    setErrorMsg(null);
  };

  const handleMoveRankedTrack = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target > 3) return;
    setRankedTracks((prev) => {
      const next: [string, string, string, string] = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const handleClearRankedTracks = () => {
    setRankedTracks(['', '', '', '']);
    setShowRankValidation(false);
    setErrorMsg(null);
  };

  const handlePostalCodeChange = (rawVal: string) => {
    const clean = sanitizeDigits(rawVal, 5);
    setPostalCode(clean);
    if (clean.length === 5 && geoProvinces.length > 0) {
      const matches = findMatchesByPostalCode(geoProvinces, clean);
      setPostalMatches(matches);
      if (matches.length === 1) {
        setProvince(matches[0].province);
        setDistrict(matches[0].district);
        setSubDistrict(matches[0].subDistrict);
      } else if (matches.length > 1) {
        const stillValid = matches.some(
          (m) =>
            m.province === province &&
            m.district === district &&
            m.subDistrict === subDistrict
        );
        if (!stillValid) {
          const uniqueProvinces = Array.from(new Set(matches.map((m) => m.province)));
          const uniqueDistricts = Array.from(new Set(matches.map((m) => m.district)));
          setProvince(uniqueProvinces.length === 1 ? uniqueProvinces[0] : matches[0].province);
          setDistrict(uniqueDistricts.length === 1 ? uniqueDistricts[0] : '');
          setSubDistrict('');
        }
      }
    } else {
      setPostalMatches([]);
    }
  };

  const handleApplyPostalMatch = (match: PostalMatch) => {
    setPostalCode(match.zipCode);
    setProvince(match.province);
    setDistrict(match.district);
    setSubDistrict(match.subDistrict);
  };

  const handleProvinceChange = (nextProv: string) => {
    setProvince(nextProv);
    setDistrict('');
    setSubDistrict('');
    setPostalCode('');
    setPostalMatches([]);
  };

  const handleDistrictChange = (nextDist: string) => {
    setDistrict(nextDist);
    setSubDistrict('');
    setPostalCode('');
    setPostalMatches([]);
  };

  const handleSubDistrictChange = (nextSub: string) => {
    setSubDistrict(nextSub);
    const found = subDistrictOptions.find((s) => s.name === nextSub);
    if (found?.zipCode) {
      setPostalCode(found.zipCode);
      setPostalMatches([]);
    }
  };

  const clearAddressFields = () => {
    setHouseCode('');
    setHouseNo('');
    setMoo('');
    setRoad('');
    setPostalCode('');
    setProvince('');
    setDistrict('');
    setSubDistrict('');
    setPostalMatches([]);
  };

  const handleFileChange = async (
    field: 'photo' | 'doc' | 'special',
    file: File | undefined
  ) => {
    if (!file) return;
    setCompressingField(field);
    setErrorMsg(null);
    try {
      const result = await compressImageWithCanvas(file, 960, 0.72);
      const meta: UploadedFileMeta = {
        ...result,
        uploadedAt: new Date().toISOString(),
      };
      if (field === 'photo') setPhotoMeta(meta);
      if (field === 'doc') setDocMeta(meta);
      if (field === 'special') setSpecialDocMeta(meta);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถประมวลผลไฟล์ได้');
    } finally {
      setCompressingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidThaiIDForApp(nationalId)) {
      setErrorMsg('เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('กรุณากรอกชื่อและนามสกุลให้ครบถ้วน');
      return;
    }
    const isoBirthDate = buildIsoFromBEParts(birthDay, birthMonth, birthYearBE);
    if (!isoBirthDate) {
      setErrorMsg('กรุณาเลือกวัน เดือน และปีเกิด (พ.ศ.) ให้ครบถ้วน');
      return;
    }

    const finalNationality =
      nationalityMode === 'ไทย' ? 'ไทย' : nationalityCustom.trim();
    const finalEthnicity =
      ethnicityMode === 'ไทย' ? 'ไทย' : ethnicityCustom.trim();
    const finalReligion =
      religionMode === RELIGION_MAIN_OPTION ? RELIGION_MAIN_OPTION : religionCustom.trim();

    if (!finalNationality || !finalEthnicity || !finalReligion) {
      setErrorMsg('กรุณาระบุสัญชาติ เชื้อชาติ และศาสนาให้ครบถ้วน');
      return;
    }
    if (!prevSchool.trim() || !prevSchoolProvince.trim()) {
      setErrorMsg('กรุณาระบุโรงเรียนเดิมและจังหวัดของโรงเรียนเดิมให้ครบถ้วน');
      return;
    }
    if (phone.length < 9 || phone.length > 10) {
      setErrorMsg('กรุณากรอกเบอร์นักเรียนเป็นตัวเลขเท่านั้น 9–10 หลัก (ไม่ใส่เว้นวรรคหรือ -)');
      return;
    }
    if (guardianPhone.length < 9 || guardianPhone.length > 10) {
      setErrorMsg('กรุณากรอกเบอร์โทรผู้ปกครองเป็นตัวเลขเท่านั้น 9–10 หลัก (ไม่ใส่เว้นวรรคหรือ -)');
      return;
    }
    if (houseCode.length !== 11) {
      setErrorMsg('รหัสประจำบ้านต้องเป็นตัวเลขครบ 11 หลัก');
      return;
    }
    if (!houseNo.trim() || !province.trim() || !district.trim() || !subDistrict.trim()) {
      setErrorMsg('กรุณากรอกข้อมูลที่อยู่ตามทะเบียนบ้านให้ครบถ้วน');
      return;
    }
    if (postalCode.length !== 5) {
      setErrorMsg('กรุณากรอกรหัสไปรษณีย์ให้ครบ 5 หลัก');
      return;
    }
    const validM4List = TRACK_OPTIONS_M4 as readonly string[];
    if (isGeneralM4) {
      if (rankedTracks.some((t) => !t || !validM4List.includes(t))) {
        setShowRankValidation(true);
        setErrorMsg('ผู้สมัคร ม.4 รอบทั่วไป กรุณาเลือกแผนการเรียนให้ครบทั้ง 4 อันดับ');
        document
          .getElementById('m4-ranked-tracks-section')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (new Set(rankedTracks).size !== 4) {
        setShowRankValidation(true);
        setErrorMsg('ไม่สามารถเลือกแผนการเรียนซ้ำกันได้ กรุณาตรวจสอบทั้ง 4 อันดับ');
        document
          .getElementById('m4-ranked-tracks-section')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    setShowRankValidation(false);
    if (!consentPDPA) {
      setErrorMsg('กรุณาทำเครื่องหมายยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคลก่อนส่งใบสมัคร');
      return;
    }
    if (!isQuotaM4) {
      const sizeCheck = validateTotalUploadSize([photoMeta, docMeta, specialDocMeta], 7);
      if (!sizeCheck.ok) {
        setErrorMsg(sizeCheck.message || 'ขนาดไฟล์รวมกันเกิน 7 MB กรุณาลดขนาดไฟล์ก่อนส่ง');
        return;
      }
    }

    const resolvedApplyType =
      level === 'ม.1' ? `รอบทั่วไป (${m1ServiceArea})` : m4ApplyType;
    const resolvedTrackChoice = isGeneralM4 ? rankedTracks[0] : NO_TRACK_LABEL;

    if (level === 'ม.1' && !isM1Open) {
      setErrorMsg('ขณะนี้ระบบปิดรับสมัครชั้น ม.1 รอบทั่วไปแล้ว');
      return;
    }
    if (level === 'ม.4' && isQuotaM4 && !isM4QuotaOpen) {
      setErrorMsg('ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบโควตาแล้ว');
      return;
    }
    if (level === 'ม.4' && isGeneralM4 && !isM4GeneralOpen) {
      setErrorMsg('ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบทั่วไปแล้ว');
      return;
    }

    setSubmitting(true);
    const res = await submitStep1({
      NationalID: nationalId,
      Prefix: prefix,
      FirstName: firstName,
      LastName: lastName,
      BirthDate: isoBirthDate,
      Gender: gender,
      Nationality: finalNationality,
      Ethnicity: finalEthnicity,
      Religion: finalReligion,
      Level: level,
      ApplyType: resolvedApplyType,
      TrackChoice: resolvedTrackChoice,
      TrackChoice2: isGeneralM4 ? rankedTracks[1] : '',
      TrackChoice3: isGeneralM4 ? rankedTracks[2] : '',
      TrackChoice4: isGeneralM4 ? rankedTracks[3] : '',
      Phone: sanitizeDigits(phone, 10),
      GuardianPhone: sanitizeDigits(guardianPhone, 10),
      PrevSchool: prevSchool,
      PrevSchoolProvince: prevSchoolProvince,
      GPAX: gpax,
      DocType: docType,
      HouseCode: houseCode,
      HouseNo: houseNo,
      Moo: moo,
      Road: road,
      SubDistrict: subDistrict,
      District: district,
      Province: province,
      PostalCode: postalCode,
      PhotoMeta: isQuotaM4 ? undefined : photoMeta,
      DocMeta: isQuotaM4 ? undefined : docMeta,
      SpecialDocMeta: isQuotaM4 ? undefined : specialDocMeta,
      ConsentPDPA: consentPDPA,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setErrorMsg(res.message || 'ส่งข้อมูลไม่สำเร็จ');
      return;
    }

    setSubmittedRecord(res.data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadPdf = async () => {
    if (!submittedRecord) return;
    setDownloadingPdf(true);
    setErrorMsg(null);
    try {
      await downloadSlipAsPdf(submittedRecord);
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      setErrorMsg(
        detail
          ? `ไม่สามารถสร้างไฟล์ PDF ได้ (${detail}) สามารถกดปุ่ม "สั่งพิมพ์" แล้วเลือกบันทึกเป็น PDF แทนได้`
          : 'ไม่สามารถสร้างไฟล์ PDF ได้ สามารถกดปุ่ม "สั่งพิมพ์" แล้วเลือกบันทึกเป็น PDF แทนได้'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleLookupSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSlipLookupError(null);
    const cleanId = sanitizePersonID(slipLookupId, 13);
    const normalizedDob = normalizeBirthDateToBE(slipLookupDobBE);
    if (!isValidThaiIDForApp(cleanId)) {
      setSlipLookupError('เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)');
      return;
    }
    if (!normalizedDob) {
      setSlipLookupError('กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554');
      return;
    }
    setSlipLookupLoading(true);
    const res = await getApplicationSlip(cleanId, normalizedDob);
    setSlipLookupLoading(false);
    if (!res.ok || !res.data) {
      setSlipLookupError(res.message || 'ไม่พบข้อมูลการสมัคร');
      return;
    }
    setSubmittedRecord(res.data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForNew = () => {
    setSubmittedRecord(null);
    setNationalId('');
    setFirstName('');
    setLastName('');
    setBirthDay('');
    setBirthMonth('');
    setBirthYearBE('');
    setNationalityMode('ไทย');
    setNationalityCustom('');
    setEthnicityMode('ไทย');
    setEthnicityCustom('');
    setReligionMode(RELIGION_MAIN_OPTION);
    setReligionCustom('');
    setPhone('');
    setGuardianPhone('');
    setPrevSchool('');
    setPrevSchoolProvince('กำแพงเพชร');
    setGpax('');
    clearAddressFields();
    setConsentPDPA(false);
    setPhotoMeta(undefined);
    setDocMeta(undefined);
    setSpecialDocMeta(undefined);
    setIsRevisionMode(false);
    setErrorMsg(null);
  };

  const existingRecord =
    nationalId.length === 13 ? getStudentById(nationalId) : undefined;

  // Sub-navigation toggle (always allows printing slip PDF even if Step 1 registration is closed)
  const modeSwitcher = (
    <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
      <button
        type="button"
        onClick={() => {
          setSubMode('form');
          setSubmittedRecord(null);
        }}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
          subMode === 'form' && !submittedRecord
            ? 'bg-white text-[#4B236E] shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <FileText className="w-4 h-4" />
        <span>กรอกใบสมัครเรียน</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setSubMode('slip');
          setSubmittedRecord(null);
          setSlipLookupError(null);
        }}
        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
          subMode === 'slip'
            ? 'bg-white text-[#4B236E] shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        <Download className="w-4 h-4" />
        <span>พิมพ์ใบยืนยันการสมัคร (PDF)</span>
      </button>
    </div>
  );

  // Downloadable PDF Confirmation Slip View (shown after submit OR after slip lookup)
  if (submittedRecord) {
    const fullAddress = [
      submittedRecord.HouseNo ? `บ้านเลขที่ ${submittedRecord.HouseNo}` : '',
      submittedRecord.Moo ? `หมู่ ${submittedRecord.Moo}` : '',
      submittedRecord.Road ? `ถนน${submittedRecord.Road}` : '',
      submittedRecord.SubDistrict ? `ตำบล/แขวง ${submittedRecord.SubDistrict}` : '',
      submittedRecord.District ? `อำเภอ/เขต ${submittedRecord.District}` : '',
      submittedRecord.Province ? `จังหวัด${submittedRecord.Province}` : '',
      submittedRecord.PostalCode || '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div className="space-y-4 animate-soft-enter">
        <div className="no-print bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">
                {subMode === 'slip'
                  ? 'พร้อมดาวน์โหลดใบยืนยันการสมัคร'
                  : 'ส่งใบสมัครเรียบร้อยแล้ว'}
              </p>
              <p className="text-xs opacity-90">
                กรุณากดปุ่มเพื่อบันทึกไฟล์ PDF เก็บไว้เป็นหลักฐานการสมัครเรียน
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>สั่งพิมพ์ / บันทึก PDF</span>
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-[#4B236E]/40 hover:bg-[#F5F0FA] disabled:bg-slate-100 disabled:text-slate-400 text-[#4B236E] text-xs sm:text-sm font-medium transition-colors"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{downloadingPdf ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลดไฟล์ PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => jumpToStudentTabWithId('status', submittedRecord.NationalID)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors"
            >
              <span>ตรวจสอบสถานะ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (subMode === 'slip') {
                  setSubmittedRecord(null);
                } else {
                  resetForNew();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-600 hover:bg-emerald-100/60 text-xs font-medium transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{subMode === 'slip' ? 'ค้นหาใหม่' : 'กรอกใบใหม่'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="no-print rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800">
            {errorMsg}
          </div>
        )}

        {/* Slip Document rendered to A4 PDF */}
        <article
          className="print-slip bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 max-w-3xl mx-auto"
        >
          <div className="flex items-center justify-between gap-4 pb-5 border-b-2 border-[#4B236E]">
            <div className="flex items-center gap-3.5">
              <SchoolEmblem className="w-16 h-16 shrink-0" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#4B236E]">
                  ใบยืนยันการสมัครเรียนออนไลน์
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  {SCHOOL_INFO.name} · ปีการศึกษา {SCHOOL_INFO.academicYear}
                </p>
                <p className="text-xs text-slate-500">{SCHOOL_INFO.affiliation}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] text-slate-500">เลขที่ใบสมัคร</p>
              <p className="text-base sm:text-lg font-mono font-semibold text-[#4B236E] tabular-nums">
                {submittedRecord.ApplicationNo}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500">ชื่อ - นามสกุล ผู้สมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submittedRecord.Prefix}
                {submittedRecord.FirstName} {submittedRecord.LastName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เลขประจำตัวประชาชน</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatThaiID(submittedRecord.NationalID)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">วันเดือนปีเกิด (พ.ศ.)</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {formatThaiDateOnly(submittedRecord.BirthDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">สัญชาติ / เชื้อชาติ / ศาสนา</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submittedRecord.Nationality || 'ไทย'} / {submittedRecord.Ethnicity || 'ไทย'} /{' '}
                {submittedRecord.Religion || 'พุทธ'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ระดับชั้นที่สมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                มัธยมศึกษาปีที่ {submittedRecord.Level === 'ม.1' ? '1' : '4'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ประเภทการสมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5">{submittedRecord.ApplyType}</dd>
            </div>
            {submittedRecord.Level === 'ม.4' && (
              <div className={isM4General(submittedRecord.Level, submittedRecord.ApplyType) ? 'sm:col-span-2' : ''}>
                <dt className="text-xs text-slate-500">แผนการเรียนที่เลือก</dt>
                {(() => {
                  const ranks = getRankedTracks(submittedRecord);
                  if (ranks.length === 0) {
                    return (
                      <dd className="font-medium text-slate-700 mt-0.5">{NO_TRACK_LABEL}</dd>
                    );
                  }
                  if (ranks.length === 1) {
                    return <dd className="font-medium text-slate-900 mt-0.5">{ranks[0]}</dd>;
                  }
                  return (
                    <dd className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ranks.map((name, i) => (
                        <div
                          key={`${i}-${name}`}
                          className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#4B236E] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {i + 1}
                          </span>
                          <span>{name}</span>
                        </div>
                      ))}
                    </dd>
                  );
                })()}
              </div>
            )}
            <div>
              <dt className="text-xs text-slate-500">โรงเรียนเดิม</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {submittedRecord.PrevSchool || '-'}
                {submittedRecord.PrevSchoolProvince
                  ? ` (จังหวัด${submittedRecord.PrevSchoolProvince})`
                  : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">ผลการเรียนเฉลี่ยสะสม</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.GPAX || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เบอร์นักเรียน</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.Phone || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เบอร์โทรผู้ปกครอง</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.GuardianPhone || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">เอกสารประกอบที่ใช้</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {isM4Quota(submittedRecord.Level, submittedRecord.ApplyType)
                  ? 'ไม่ต้องอัปโหลดในขั้นตอนที่ 1'
                  : submittedRecord.DocType || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">รหัสประจำบ้าน</dt>
              <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {submittedRecord.HouseCode || '-'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">ที่อยู่ตามทะเบียนบ้าน</dt>
              <dd className="font-medium text-slate-900 mt-0.5 leading-relaxed">
                {fullAddress || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">สถานะเอกสารขั้นที่ 1</dt>
              <dd className="mt-1">
                <StepStatusBadge status={submittedRecord.Status_S1} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">วันเวลาที่ส่งใบสมัคร</dt>
              <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatThaiDateTime(submittedRecord.SubmittedAt_S1)}
              </dd>
            </div>
          </dl>

          <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row justify-between gap-3 text-xs text-slate-500">
            <p>ยืนยันความยินยอมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล เรียบร้อยแล้ว</p>
            <p>{SCHOOL_INFO.website}</p>
          </div>
        </article>
      </div>
    );
  }

  // Sub-mode: "พิมพ์ใบยืนยันการสมัคร (PDF)" lookup view
  if (subMode === 'slip') {
    return (
      <div className="space-y-6 animate-soft-enter">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#7C4BA6] mb-1">ขั้นที่ 1 จาก 3</p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
              พิมพ์ใบยืนยันการสมัคร
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              กรอกเลขประจำตัวประชาชนและวัน/เดือน/ปีเกิด (พ.ศ.) เพื่อดาวน์โหลดใบยืนยันการสมัครเป็นไฟล์ PDF
            </p>
          </div>
          {modeSwitcher}
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <form
            onSubmit={(e) => void handleLookupSlip(e)}
            className="grid grid-cols-1 md:grid-cols-[1fr_240px_auto] gap-3 items-end"
          >
            <div>
              <label
                htmlFor="slip-national-id"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                เลขประจำตัวประชาชน / รหัส G-Code / ผู้ไม่มีสัญชาติ 00+11หลัก
              </label>
              <input
                id="slip-national-id"
                type="text"
                maxLength={13}
                value={slipLookupId}
                onChange={(e) => setSlipLookupId(sanitizePersonID(e.target.value, 13))}
                placeholder="เช่น 1100400123456 หรือ G123456789012"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>
            <div>
              <label
                htmlFor="slip-dob-be"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                วัน/เดือน/ปีเกิด (พ.ศ.)
              </label>
              <div className="relative">
                <input
                  id="slip-dob-be"
                  type={showSlipDob ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="off"
                  value={slipLookupDobBE}
                  onChange={(e) => setSlipLookupDobBE(formatBirthDateBEInput(e.target.value))}
                  placeholder="วว/ดด/ปปปป"
                  className="w-full h-11 pl-3.5 pr-10 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums tracking-wider placeholder:font-sans placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
                <button
                  type="button"
                  onClick={() => setShowSlipDob((v) => !v)}
                  aria-label={showSlipDob ? 'ซ่อนวันเกิด' : 'แสดงวันเกิด'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showSlipDob ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={slipLookupLoading}
              className="h-11 px-6 rounded-lg bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {slipLookupLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>ค้นหาใบสมัคร</span>
            </button>
          </form>

          {slipLookupError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{slipLookupError}</span>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Closed state when IS_OPEN_STEP1 = false or all rounds are closed
  if (!configFlags.IS_OPEN_STEP1 || !isAnyStep1RoundOpen) {
    return (
      <div className="space-y-4 animate-soft-enter">
        <div className="flex justify-end">{modeSwitcher}</div>
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-semibold text-slate-900">
            ปิดรับสมัครนักเรียนในขั้นตอนที่ 1 แล้ว
          </h2>
          <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
            ขณะนี้ระบบปิดรับส่งใบสมัครใหม่และแก้ไขเอกสารขั้นที่ 1 แต่ยังสามารถพิมพ์ใบยืนยันการสมัครเดิมได้จากเมนูด้านบน
          </p>
        </div>
      </div>
    );
  }

  const dayOptions = Array.from({ length: maxBirthDay }, (_, i) => i + 1);

  return (
    <div className="space-y-6 animate-soft-enter">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#7C4BA6] mb-1">ขั้นที่ 1 จาก 3</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
            รับสมัคร และแนบเอกสาร
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            กรอกข้อมูลส่วนตัว ที่อยู่ตามทะเบียนบ้าน และอัปโหลดเอกสารประกอบการสมัครให้ครบถ้วน
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isRevisionMode && existingRecord && (
            <StepStatusBadge status={existingRecord.Status_S1} />
          )}
          {modeSwitcher}
        </div>
      </div>

      {/* Revision Alert Banner */}
      {isRevisionMode && existingRecord?.Status_S1 === 'ต้องแก้ไขเอกสาร' && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 text-rose-900 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">โหมดส่งแก้ไขเอกสารขั้นที่ 1</p>
            <p className="mt-0.5">
              หมายเหตุจากเจ้าหน้าที่:{' '}
              <span className="font-medium">{existingRecord.Remark_S1}</span>
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-2.5 text-rose-900 text-sm"
        >
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Applicant Info */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            ข้อมูลผู้สมัคร
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2 lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เลขประจำตัวประชาชน <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  maxLength={13}
                  required
                  value={nationalId}
                  onChange={(e) => {
                    const val = sanitizePersonID(e.target.value, 13);
                    setNationalId(val);
                    if (val.length === 13 && getStudentById(val)) {
                      loadExistingIntoForm(val);
                    } else if (val.length < 13 && isRevisionMode) {
                      setIsRevisionMode(false);
                    }
                  }}
                  placeholder="13 หลัก / G + 12 หลัก / 00 + 11 หลัก"
                  className="w-full h-11 pl-3.5 pr-12 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-mono tabular-nums">
                  {nationalId.length}/13
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                คำนำหน้า <span className="text-rose-600">*</span>
              </label>
              <select
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              >
                {PREFIX_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เพศ <span className="text-rose-600">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              >
                <option value="ชาย">ชาย</option>
                <option value="หญิง">หญิง</option>
                <option value="ไม่ระบุ">ไม่ระบุ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ชื่อ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="ชื่อจริงภาษาไทย"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                นามสกุล <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="นามสกุลภาษาไทย"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เบอร์โทรนักเรียน <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={phone}
                onChange={(e) => setPhone(sanitizeDigits(e.target.value, 10))}
                placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0812345678"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                กรอกเฉพาะตัวเลข 9–10 หลักติดกัน ห้ามใส่ช่องว่างหรือเครื่องหมาย -
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เบอร์โทรผู้ปกครอง <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(sanitizeDigits(e.target.value, 10))}
                placeholder="ตัวเลขเท่านั้น ไม่ใส่เว้นวรรคหรือ - เช่น 0891234567"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                กรอกเฉพาะตัวเลข 9–10 หลักติดกัน ห้ามใส่ช่องว่างหรือเครื่องหมาย -
              </p>
            </div>

            {/* 1.1 วันเดือนปีเกิด แบบ พ.ศ. เท่านั้น */}
            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                วัน/เดือน/ปีเกิด (พ.ศ.) <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <select
                  required
                  aria-label="วันเกิด"
                  value={birthDay}
                  onChange={(e) => setBirthDay(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                >
                  <option value="">วัน</option>
                  {dayOptions.map((d) => (
                    <option key={d} value={String(d)}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  required
                  aria-label="เดือนเกิด"
                  value={birthMonth}
                  onChange={(e) => setBirthMonth(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                >
                  <option value="">เดือน</option>
                  {THAI_MONTHS.map((m) => (
                    <option key={m.value} value={String(m.value)}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  required
                  aria-label="ปีเกิด พ.ศ."
                  value={birthYearBE}
                  onChange={(e) => setBirthYearBE(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                >
                  <option value="">ปี พ.ศ.</option>
                  {BIRTH_YEARS_BE.map((y) => (
                    <option key={y} value={String(y)}>
                      พ.ศ. {y}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                วันเกิดนี้จะใช้สำหรับยืนยันตัวตนเพื่อพิมพ์ใบสมัครและดำเนินการในขั้นที่ 2 และ 3
              </p>
            </div>

            {/* 1.2 สัญชาติ เชื้อชาติ ศาสนา */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                สัญชาติ <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['ไทย', 'อื่นๆ'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setNationalityMode(opt)}
                    className={`rounded-md text-sm font-medium transition-colors ${
                      nationalityMode === opt
                        ? 'bg-white text-[#4B236E] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt === 'อื่นๆ' ? 'อื่นๆ (กรอกเอง)' : 'ไทย'}
                  </button>
                ))}
              </div>
              {nationalityMode === 'อื่นๆ' && (
                <input
                  type="text"
                  required
                  value={nationalityCustom}
                  onChange={(e) => setNationalityCustom(e.target.value)}
                  placeholder="ระบุสัญชาติ"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                เชื้อชาติ <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['ไทย', 'อื่นๆ'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setEthnicityMode(opt)}
                    className={`rounded-md text-sm font-medium transition-colors ${
                      ethnicityMode === opt
                        ? 'bg-white text-[#4B236E] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt === 'อื่นๆ' ? 'อื่นๆ (กรอกเอง)' : 'ไทย'}
                  </button>
                ))}
              </div>
              {ethnicityMode === 'อื่นๆ' && (
                <input
                  type="text"
                  required
                  value={ethnicityCustom}
                  onChange={(e) => setEthnicityCustom(e.target.value)}
                  placeholder="ระบุเชื้อชาติ"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">
                ศาสนา <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['พุทธ', 'อื่นๆ'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setReligionMode(opt)}
                    className={`rounded-md text-sm font-medium transition-colors ${
                      religionMode === opt
                        ? 'bg-white text-[#4B236E] shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt === 'อื่นๆ' ? 'อื่นๆ (กรอกเอง)' : 'พุทธ'}
                  </button>
                ))}
              </div>
              {religionMode === 'อื่นๆ' && (
                <input
                  type="text"
                  required
                  value={religionCustom}
                  onChange={(e) => setReligionCustom(e.target.value)}
                  placeholder="ระบุศาสนา"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
              )}
            </div>

            {/* 1.3 โรงเรียนเดิม + จังหวัดโรงเรียนเดิม */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                โรงเรียนเดิม <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={prevSchool}
                onChange={(e) => setPrevSchool(e.target.value)}
                placeholder="ระบุชื่อโรงเรียนเดิม"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                จังหวัดโรงเรียนเดิม <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={prevSchoolProvince}
                onChange={(e) => setPrevSchoolProvince(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              >
                <option value="">เลือกจังหวัด</option>
                {provinceNames.map((pName) => (
                  <option key={pName} value={pName}>
                    {pName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เกรดเฉลี่ยสะสม <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4"
                required
                value={gpax}
                onChange={(e) => setGpax(e.target.value)}
                placeholder="เช่น 3.50"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>
          </div>
        </section>

        {/* 1.4 Section: Registered House Address with Real Thai CDN Data */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#4B236E]" />
              <h2 className="text-base font-semibold text-slate-900">
                ที่อยู่ตามทะเบียนบ้าน
              </h2>
              {geoLoading && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>กำลังโหลดข้อมูลที่อยู่...</span>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={clearAddressFields}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors self-start sm:self-auto"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>ล้างข้อมูลที่อยู่</span>
            </button>
          </div>

          {geoError && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
              {geoError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            {/* รหัสประจำบ้าน 11 หลัก */}
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสประจำบ้าน (11 หลัก) <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  required
                  value={houseCode}
                  onChange={(e) => setHouseCode(sanitizeDigits(e.target.value, 11))}
                  placeholder="กรอกตัวเลข 11 หลัก"
                  className={`w-full h-11 pl-3.5 pr-12 rounded-lg border bg-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 ${
                    houseCode.length > 0 && houseCode.length < 11
                      ? 'border-amber-400 focus:ring-amber-200 focus:border-amber-500'
                      : 'border-slate-300 focus:ring-[#4B236E]/20 focus:border-[#4B236E]'
                  }`}
                />
                <span
                  className={`absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono tabular-nums ${
                    houseCode.length === 11 ? 'text-emerald-600 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {houseCode.length}/11
                </span>
              </div>
              {houseCode.length > 0 && houseCode.length < 11 && (
                <p className="text-[11px] text-amber-700 mt-1">
                  กรุณากรอกรหัสประจำบ้านให้ครบ 11 หลัก (ขาดอีก {11 - houseCode.length} หลัก)
                </p>
              )}
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                บ้านเลขที่ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                placeholder="เช่น 99/1"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หมู่ที่
              </label>
              <input
                type="text"
                value={moo}
                onChange={(e) => setMoo(e.target.value)}
                placeholder="ถ้ามี"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ถนน / ซอย
              </label>
              <input
                type="text"
                value={road}
                onChange={(e) => setRoad(e.target.value)}
                placeholder="ระบุหรือเว้นว่าง"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            {/* รหัสไปรษณีย์ (auto-lookup) */}
            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสไปรษณีย์ <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                required
                value={postalCode}
                onChange={(e) => handlePostalCodeChange(e.target.value)}
                placeholder="เช่น 62130"
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              />
            </div>

            {/* จังหวัด */}
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                จังหวัด <span className="text-rose-600">*</span>
              </label>
              <select
                required
                value={province}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
              >
                <option value="">เลือกจังหวัด</option>
                {provinceNames.map((pName) => (
                  <option key={pName} value={pName}>
                    {pName}
                  </option>
                ))}
              </select>
            </div>

            {/* อำเภอ / เขต */}
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                อำเภอ / เขต <span className="text-rose-600">*</span>
              </label>
              {geoProvinces.length > 0 ? (
                <select
                  required
                  value={district}
                  disabled={!province}
                  onChange={(e) => handleDistrictChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                >
                  <option value="">{province ? 'เลือกอำเภอ / เขต' : 'กรุณาเลือกจังหวัดก่อน'}</option>
                  {districtOptions.map((d) => (
                    <option key={d.id || d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="ระบุอำเภอ / เขต"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
              )}
            </div>

            {/* ตำบล / แขวง */}
            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ตำบล / แขวง <span className="text-rose-600">*</span>
              </label>
              {geoProvinces.length > 0 ? (
                <select
                  required
                  value={subDistrict}
                  disabled={!district}
                  onChange={(e) => handleSubDistrictChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                >
                  <option value="">{district ? 'เลือกตำบล / แขวง' : 'เลือกอำเภอก่อน'}</option>
                  {subDistrictOptions.map((s) => (
                    <option key={s.id || s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={subDistrict}
                  onChange={(e) => setSubDistrict(e.target.value)}
                  placeholder="ระบุตำบล / แขวง"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                />
              )}
            </div>
          </div>

          {/* Duplicate postal code chooser */}
          {postalMatches.length > 1 && (
            <div className="rounded-xl bg-[#F5F0FA] border border-[#DDD1EB] p-3.5 space-y-2">
              <p className="text-xs font-medium text-[#4B236E]">
                พบรหัสไปรษณีย์ {postalCode} จำนวน {postalMatches.length} พื้นที่ กรุณาคลิกเลือกตำบลที่ตรงกับทะเบียนบ้าน:
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                {postalMatches.map((m, idx) => {
                  const selected =
                    province === m.province &&
                    district === m.district &&
                    subDistrict === m.subDistrict;
                  return (
                    <button
                      key={`${m.province}-${m.district}-${m.subDistrict}-${idx}`}
                      type="button"
                      onClick={() => handleApplyPostalMatch(m)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                        selected
                          ? 'bg-[#4B236E] border-[#4B236E] text-white'
                          : 'bg-white border-[#DDD1EB] text-slate-700 hover:border-[#4B236E]'
                      }`}
                    >
                      ต.{m.subDistrict} · อ.{m.district} · จ.{m.province}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 1.5 Section: Application Level, Type & Track */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            ระดับชั้นและประเภทการสมัคร
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* ระดับชั้น */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ระดับชั้น
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                {(['ม.1', 'ม.4'] as LevelOption[]).map((lv) => {
                  const lvOpen = lv === 'ม.1' ? isM1Open : isM4Open;
                  return (
                    <button
                      key={lv}
                      type="button"
                      disabled={!lvOpen}
                      onClick={() => handleLevelChange(lv)}
                      title={!lvOpen ? `ปิดรับสมัครระดับชั้น ${lv} แล้ว` : undefined}
                      className={`rounded-md text-sm font-medium transition-colors ${
                        level === lv
                          ? 'bg-white text-[#4B236E] shadow-sm'
                          : lvOpen
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-slate-400 cursor-not-allowed opacity-60'
                      }`}
                    >
                      {lv}
                      {!lvOpen ? ' (ปิด)' : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ประเภทการสมัคร */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ประเภทการสมัคร
              </label>
              {level === 'ม.1' ? (
                <div className="h-11 px-3 rounded-lg border border-slate-200 bg-slate-100 text-slate-700 text-sm font-medium flex items-center justify-between">
                  <span>รอบทั่วไป</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                </div>
              ) : (
                <div
                  className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11"
                  role="radiogroup"
                  aria-label="ประเภทการสมัคร ม.4"
                >
                  {APPLY_TYPES_M4.map((opt) => {
                    const active = m4ApplyType === opt;
                    const roundOpen = opt === 'โควตา' ? isM4QuotaOpen : isM4GeneralOpen;
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={!roundOpen}
                        title={!roundOpen ? `ปิดรับสมัคร ม.4 ${opt} แล้ว` : undefined}
                        onClick={() => handleM4ApplyTypeChange(opt)}
                        className={`rounded-md text-sm font-medium transition-colors ${
                          active
                            ? 'bg-white text-[#4B236E] shadow-sm'
                            : roundOpen
                            ? 'text-slate-600 hover:text-slate-900'
                            : 'text-slate-400 cursor-not-allowed opacity-60'
                        }`}
                      >
                        {opt}
                        {!roundOpen ? ' (ปิด)' : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* แผนการเรียน (ล็อกสำหรับ ม.1 และ ม.4 โควตา / แจ้งไปเลือก 4 อันดับสำหรับ ม.4 รอบทั่วไป) */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                แผนการเรียน
              </label>
              {isGeneralM4 ? (
                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById('m4-ranked-tracks-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="w-full h-11 px-3 rounded-lg border border-[#DDD1EB] bg-[#F5F0FA] text-[#4B236E] text-sm font-medium flex items-center justify-between hover:bg-[#EDE4F7] transition-colors"
                >
                  <span>เลือก 4 อันดับ ({filledTrackCount}/4)</span>
                  <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : (
                <div className="h-11 px-3 rounded-lg border border-slate-200 bg-slate-100 text-slate-500 text-sm flex items-center justify-between">
                  <span className="truncate">{NO_TRACK_LABEL}</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              )}
            </div>

            {/* เอกสารผลการเรียน (ล็อกสำหรับ ม.4 โควตา) */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เอกสารผลการเรียน
              </label>
              {isQuotaM4 ? (
                <div className="h-11 px-3 rounded-lg border border-slate-200 bg-slate-100 text-slate-500 text-sm flex items-center justify-between">
                  <span className="truncate">ไม่ต้องแนบเอกสารในขั้นนี้</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                  {(['ปพ.1', 'ปพ.7'] as DocTypeOption[]).map((dt) => (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => setDocType(dt)}
                      className={`rounded-md text-sm font-medium transition-colors ${
                        docType === dt
                          ? 'bg-white text-[#4B236E] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {dt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* หมายเหตุเมื่อเลือก ม.4 ประเภทโควตา */}
          {isQuotaM4 && (
            <div className="rounded-xl bg-[#F5F0FA] border border-[#DDD1EB] p-3.5 flex items-start gap-2.5 text-sm text-[#361752]">
              <Lock className="w-4 h-4 text-[#4B236E] mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-semibold">ประเภทโควตา (ม.4) ระบบล็อกข้ามการเลือกแผนและอัปโหลดไฟล์</p>
                <p className="text-xs text-[#4B236E]/90 leading-relaxed">
                  ผู้สมัคร ม.4 ประเภทโควตา ไม่ต้องเลือกแผนการเรียน และไม่ต้องอัปโหลดเอกสารในขั้นตอนที่ 1 สามารถตรวจสอบข้อมูลและกดยืนยันส่งใบสมัครได้ทันที
                </p>
              </div>
            </div>
          )}

          {/* 1.5.1 เขตพื้นที่บริการ สำหรับ ม.1 (ล็อกอิงจากที่อยู่ตามทะเบียนบ้านเท่านั้น) */}
          {level === 'ม.1' && (
            <div className="pt-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
                  <span>เขตพื้นที่บริการ (สำหรับผู้สมัครชั้น ม.1)</span>
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B236E] bg-[#F5F0FA] border border-[#DDD1EB] rounded-lg px-2.5 py-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    {addressCompleteForZone
                      ? `ล็อกตามทะเบียนบ้าน: ${m1ServiceArea}`
                      : 'กรุณากรอกที่อยู่ตามทะเบียนบ้านเพื่อคำนวณอัตโนมัติ'}
                  </span>
                </span>
              </div>

              {!addressCompleteForZone && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  <span>
                    ไม่สามารถเลือกเขตพื้นที่บริการเองได้ กรุณาระบุจังหวัด อำเภอ/เขต และตำบล/แขวง ในส่วน “ที่อยู่ตามทะเบียนบ้าน” ด้านบนให้ครบถ้วน
                  </span>
                </p>
              )}

              <div
                className="grid grid-cols-1 md:grid-cols-2 gap-3 select-none"
                role="radiogroup"
                aria-label="เขตพื้นที่บริการ (คำนวณอัตโนมัติจากที่อยู่ตามทะเบียนบ้าน)"
                aria-disabled="true"
              >
                <div
                  aria-checked={addressCompleteForZone && m1ServiceArea === 'ในเขตพื้นที่บริการ'}
                  role="radio"
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-not-allowed transition-colors ${
                    addressCompleteForZone && m1ServiceArea === 'ในเขตพื้นที่บริการ'
                      ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                      : 'bg-slate-50 border-slate-200 text-slate-400 opacity-75'
                  }`}
                >
                  <input
                    type="radio"
                    name="m1ServiceArea"
                    checked={addressCompleteForZone && m1ServiceArea === 'ในเขตพื้นที่บริการ'}
                    disabled
                    readOnly
                    tabIndex={-1}
                    className="mt-1 h-4 w-4 accent-[#4B236E] cursor-not-allowed pointer-events-none"
                  />
                  <div className="space-y-0.5 text-sm flex-1 min-w-0">
                    <p className="font-semibold flex items-center justify-between gap-2">
                      <span>ในเขตพื้นที่บริการ</span>
                      {addressCompleteForZone && m1ServiceArea === 'ในเขตพื้นที่บริการ' && (
                        <Lock className="w-3.5 h-3.5 text-[#4B236E] shrink-0" />
                      )}
                    </p>
                    <p className="text-xs opacity-85 leading-relaxed">
                      ครอบคลุม 4 ตำบล ในอำเภอขาณุวรลักษบุรี จังหวัดกำแพงเพชร ได้แก่{' '}
                      {M1_SERVICE_AREA_SUBDISTRICTS.map((s) => `ตำบล${s}`).join(' ')}
                    </p>
                  </div>
                </div>

                <div
                  aria-checked={addressCompleteForZone && m1ServiceArea === 'นอกเขตพื้นที่บริการ'}
                  role="radio"
                  className={`flex items-start gap-3 p-4 rounded-xl border cursor-not-allowed transition-colors ${
                    addressCompleteForZone && m1ServiceArea === 'นอกเขตพื้นที่บริการ'
                      ? 'bg-[#F5F0FA] border-[#4B236E] text-[#361752]'
                      : 'bg-slate-50 border-slate-200 text-slate-400 opacity-75'
                  }`}
                >
                  <input
                    type="radio"
                    name="m1ServiceArea"
                    checked={addressCompleteForZone && m1ServiceArea === 'นอกเขตพื้นที่บริการ'}
                    disabled
                    readOnly
                    tabIndex={-1}
                    className="mt-1 h-4 w-4 accent-[#4B236E] cursor-not-allowed pointer-events-none"
                  />
                  <div className="space-y-0.5 text-sm flex-1 min-w-0">
                    <p className="font-semibold flex items-center justify-between gap-2">
                      <span>นอกเขตพื้นที่บริการ</span>
                      {addressCompleteForZone && m1ServiceArea === 'นอกเขตพื้นที่บริการ' && (
                        <Lock className="w-3.5 h-3.5 text-[#4B236E] shrink-0" />
                      )}
                    </p>
                    <p className="text-xs opacity-85 leading-relaxed">
                      กรณีที่อยู่ตามทะเบียนบ้านไม่อยู่ใน 4 ตำบลข้างต้น
                    </p>
                  </div>
                </div>
              </div>

              {addressCompleteForZone && (
                <p className="text-[11px] text-slate-500">
                  อ้างอิงจากที่อยู่ตามทะเบียนบ้าน: ตำบล{subDistrict} อำเภอ{district} จังหวัด{province} (หากต้องการเปลี่ยนเขต กรุณาแก้ไขที่อยู่ตามทะเบียนบ้านด้านบน)
                </p>
              )}
            </div>
          )}
        </section>

        {/* Dedicated Section: M.4 General 4-Rank Study Track Selection */}
        {isGeneralM4 && (
          <section
            id="m4-ranked-tracks-section"
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 scroll-mt-24"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  เลือกแผนการเรียน 4 อันดับ (สำหรับ ม.4 รอบทั่วไป)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  กรุณาเรียงลำดับแผนการเรียนที่ต้องการเข้าศึกษาให้ครบทั้ง 4 อันดับ โดยห้ามเลือกซ้ำกัน สามารถกดปุ่มขึ้น/ลงเพื่อสลับอันดับได้
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                    filledTrackCount === 4
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  เลือกแล้ว {filledTrackCount} / 4 อันดับ
                </span>
                {filledTrackCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearRankedTracks}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>ล้างทั้งหมด</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {([0, 1, 2, 3] as const).map((rankIdx) => {
                const value = rankedTracks[rankIdx];
                const isMissingError = showRankValidation && !value;
                return (
                  <div
                    key={rankIdx}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors ${
                      isMissingError
                        ? 'bg-rose-50/70 border-rose-300'
                        : value
                          ? 'bg-[#F5F0FA]/60 border-[#DDD1EB]'
                          : 'bg-slate-50/60 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 sm:w-44 shrink-0">
                      <span
                        className={`w-8 h-8 rounded-full text-sm font-bold flex items-center justify-center shrink-0 ${
                          value
                            ? 'bg-[#4B236E] text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {rankIdx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          อันดับที่ {rankIdx + 1}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rankIdx === 0 ? 'แผนหลักที่ต้องการที่สุด' : 'แผนสำรอง'}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1">
                      <select
                        value={value}
                        onChange={(e) => handleRankedTrackChange(rankIdx, e.target.value)}
                        aria-label={`แผนการเรียนอันดับที่ ${rankIdx + 1}`}
                        className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#4B236E]/20 focus:border-[#4B236E]"
                      >
                        <option value="">-- เลือกแผนการเรียนอันดับที่ {rankIdx + 1} --</option>
                        {TRACK_OPTIONS_M4.map((opt) => {
                          const usedAt = rankedTracks.findIndex(
                            (picked, idx) => idx !== rankIdx && picked === opt
                          );
                          const isDisabled = usedAt !== -1;
                          return (
                            <option key={opt} value={opt} disabled={isDisabled}>
                              {opt}
                              {isDisabled ? ` (เลือกในอันดับที่ ${usedAt + 1} แล้ว)` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveRankedTrack(rankIdx, -1)}
                        disabled={rankIdx === 0}
                        title="เลื่อนขึ้น"
                        aria-label={`เลื่อนอันดับที่ ${rankIdx + 1} ขึ้น`}
                        className="h-9 w-9 rounded-lg border border-slate-300 bg-white hover:border-[#4B236E] hover:text-[#4B236E] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-slate-600 transition-colors"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveRankedTrack(rankIdx, 1)}
                        disabled={rankIdx === 3}
                        title="เลื่อนลง"
                        aria-label={`เลื่อนอันดับที่ ${rankIdx + 1} ลง`}
                        className="h-9 w-9 rounded-lg border border-slate-300 bg-white hover:border-[#4B236E] hover:text-[#4B236E] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-slate-600 transition-colors"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRankedTrackChange(rankIdx, '')}
                        disabled={!value}
                        title="ล้างอันดับนี้"
                        aria-label={`ล้างแผนการเรียนอันดับที่ ${rankIdx + 1}`}
                        className="h-9 w-9 rounded-lg border border-slate-300 bg-white hover:border-rose-400 hover:text-rose-600 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-slate-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {filledTrackCount === 4 ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs sm:text-sm text-emerald-900 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>สรุปลำดับแผนการเรียนที่เลือกครบ 4 อันดับแล้ว</span>
                </p>
                <p className="leading-relaxed pl-5.5">
                  {rankedTracks.map((t, idx) => `อันดับ ${idx + 1}: ${t}`).join(' · ')}
                </p>
              </div>
            ) : (
              <p className="text-xs text-amber-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  เหลืออีก {4 - filledTrackCount} อันดับ กรุณาเลือกให้ครบทั้ง 4 อันดับก่อนกดส่งใบสมัคร
                </span>
              </p>
            )}
          </section>
        )}

        {/* Section 3: File Uploads (Locked for M.4 Quota) */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                อัปโหลดเอกสารประกอบการสมัคร
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isQuotaM4
                  ? 'ปิดการใช้งานชั่วคราวสำหรับผู้สมัครระดับชั้น ม.4 ประเภทโควตา'
                  : 'แนะนำถ่ายรูปจากมือถือ (ย่ออัตโนมัติ) หรือ PDF ไม่เกิน 2 MB/ไฟล์ (รวมไม่เกิน 7 MB)'}
              </p>
            </div>
            {isQuotaM4 ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1">
                <Lock className="w-3.5 h-3.5" />
                <span>ล็อกไว้ (ไม่ต้องอัปโหลดไฟล์)</span>
              </span>
            ) : (() => {
              const sizeInfo = validateTotalUploadSize([photoMeta, docMeta, specialDocMeta], 7);
              if (sizeInfo.totalMB <= 0) return null;
              return (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg border ${
                    sizeInfo.ok
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700 font-semibold'
                  }`}
                >
                  ขนาดรวม {sizeInfo.totalMB.toFixed(2)} / 7.00 MB
                </span>
              );
            })()}
          </div>

          {isQuotaM4 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 sm:p-8 text-center space-y-2">
              <div className="w-11 h-11 mx-auto rounded-full bg-slate-200/80 text-slate-500 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                ผู้สมัคร ม.4 ประเภท &ldquo;โควตา&rdquo; ไม่ต้องอัปโหลดไฟล์ในขั้นตอนนี้
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                ระบบล็อกส่วนอัปโหลดเอกสารประกอบการสมัครไว้ให้อัตโนมัติ เพื่อลดความยุ่งยากในการสมัคร สามารถตรวจสอบความยินยอมด้านล่างแล้วกดส่งใบสมัครได้ทันที
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <FileUploadBox
                label="บัตรประชาชน"
                hint="ภาพถ่ายหรือสแกนบัตรประชาชนนักเรียนให้ชัดเจน"
                meta={photoMeta}
                busy={compressingField === 'photo'}
                onPick={(f) => void handleFileChange('photo', f)}
                onClear={() => setPhotoMeta(undefined)}
                accept="image/*,application/pdf"
              />
              <FileUploadBox
                label="ทะเบียนบ้านนักเรียน"
                hint="หน้าที่มีชื่อนักเรียน ชัดเจน"
                meta={docMeta}
                busy={compressingField === 'doc'}
                onPick={(f) => void handleFileChange('doc', f)}
                onClear={() => setDocMeta(undefined)}
                accept="image/*,application/pdf"
              />
              {/* 1.6 เอกสาร ปพ.1 / ปพ.7 */}
              <FileUploadBox
                label={`เอกสาร ${docType}`}
                hint={docType === 'ปพ.1' ? 'ระเบียนแสดงผลการเรียน (ปพ.1)' : 'ใบรับรองความเป็นนักเรียน (ปพ.7)'}
                meta={specialDocMeta}
                busy={compressingField === 'special'}
                onPick={(f) => void handleFileChange('special', f)}
                onClear={() => setSpecialDocMeta(undefined)}
                accept="image/*,application/pdf"
              />
            </div>
          )}
        </section>

        {/* Consent & Submit */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <input
              id="pdpa-consent-s1"
              type="checkbox"
              checked={consentPDPA}
              onChange={(e) => setConsentPDPA(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#4B236E] focus:ring-[#4B236E]"
            />
            <div className="text-sm text-slate-700 leading-relaxed">
              <label htmlFor="pdpa-consent-s1" className="cursor-pointer">
                ข้าพเจ้ายินยอมให้โรงเรียนขาณุวิทยาเก็บรวบรวม ใช้ และเปิดเผยข้อมูลส่วนบุคคลเพื่อวัตถุประสงค์ในการรับสมัครนักเรียนและการจัดการศึกษาตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล
              </label>{' '}
              <button
                type="button"
                onClick={() => setPdpaModalOpen(true)}
                className="text-[#4B236E] font-medium underline underline-offset-4 hover:opacity-80 whitespace-nowrap"
              >
                อ่านรายละเอียด
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-rose-900 text-sm"
            >
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {isRevisionMode
                ? 'การส่งซ้ำจะเปลี่ยนสถานะขั้นที่ 1 กลับเป็น "รอตรวจสอบ" ทันที'
                : 'หลังส่งใบสมัครสำเร็จ สามารถดาวน์โหลดใบยืนยันการสมัครเป็นไฟล์ PDF ได้ทันที'}
            </p>
            <button
              type="submit"
              disabled={submitting || compressingField !== null}
              className="h-12 px-7 rounded-xl bg-[#4B236E] hover:bg-[#361752] disabled:bg-slate-400 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>กำลังส่งใบสมัคร...</span>
                </>
              ) : (
                <span>{isRevisionMode ? 'ส่งแก้ไขเอกสารขั้นที่ 1' : 'ยืนยันส่งใบสมัครขั้นที่ 1'}</span>
              )}
            </button>
          </div>
        </section>
      </form>

      {/* Privacy Policy Detail Modal */}
      {pdpaModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdpa-modal-title"
        >
          <div className="animate-soft-enter bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 id="pdpa-modal-title" className="text-base font-semibold text-[#4B236E]">
                คำชี้แจงนโยบายคุ้มครองข้อมูลส่วนบุคคล
              </h3>
              <button
                type="button"
                onClick={() => setPdpaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-600 leading-relaxed max-h-[65vh] overflow-y-auto">
              <p>
                <strong className="text-slate-900">1. วัตถุประสงค์:</strong>{' '}
                โรงเรียนขาณุวิทยาเก็บรวบรวมข้อมูลผู้สมัคร เอกสารการศึกษา และข้อมูลติดต่อ เพื่อตรวจสอบคุณสมบัติ คัดเลือก จัดห้องเรียน และรายงานข้อมูลทางการศึกษา
              </p>
              <p>
                <strong className="text-slate-900">2. การเปิดเผยบนหน้าตรวจสอบสถานะ:</strong>{' '}
                ชื่อและนามสกุลของผู้สมัครจะถูกปิดบังบางส่วน เช่น &ldquo;ด.ช. ก**** ใจ***&rdquo; เพื่อคุ้มครองความเป็นส่วนตัว
              </p>
              <p>
                <strong className="text-slate-900">3. ข้อมูลอ่อนไหว:</strong>{' '}
                ข้อมูลสุขภาพและกรุ๊ปเลือดจะแยกขอความยินยอมต่างหากในขั้นตอนที่ 2 (มอบตัวนักเรียน)
              </p>
              <p>
                <strong className="text-slate-900">4. สิทธิของเจ้าของข้อมูล:</strong>{' '}
                ผู้สมัครหรือผู้ปกครองสามารถขอเข้าถึง แก้ไข หรือตรวจสอบข้อมูลของตนได้ที่กลุ่มบริหารวิชาการ โรงเรียนขาณุวิทยา
              </p>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConsentPDPA(true);
                  setPdpaModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-[#4B236E] hover:bg-[#361752] text-white text-sm font-medium"
              >
                รับทราบและยินยอม
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface FileUploadBoxProps {
  label: string;
  hint: string;
  meta?: UploadedFileMeta;
  busy: boolean;
  accept: string;
  onPick: (file: File | undefined) => void;
  onClear: () => void;
}

const FileUploadBox: React.FC<FileUploadBoxProps> = ({
  label,
  hint,
  meta,
  busy,
  accept,
  onPick,
  onClear,
}) => {
  return (
    <div className="border border-dashed border-slate-300 rounded-xl p-4 flex flex-col justify-between bg-slate-50/60 hover:bg-slate-50 transition-colors">
      <div>
        <p className="text-xs font-semibold text-slate-800">{label}</p>
        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{hint}</p>
      </div>

      {busy ? (
        <div className="mt-4 py-4 flex items-center justify-center gap-2 text-xs text-[#4B236E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>กำลังเตรียมไฟล์...</span>
        </div>
      ) : meta ? (
        <div className="mt-3 space-y-2">
          {meta.dataUrl.startsWith('data:image/') ? (
            <img
              src={meta.dataUrl}
              alt={meta.fileName}
              className="w-full h-28 object-cover rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="w-full h-20 rounded-lg border border-slate-200 bg-white flex flex-col items-center justify-center text-slate-500">
              <FileImage className="w-5 h-5 mb-1" />
              <span className="text-[11px] px-2 truncate max-w-full">{meta.fileName}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="truncate font-mono">
              {meta.originalSizeKB && meta.compressedSizeKB
                ? `${meta.originalSizeKB} กิโลไบต์ → ${meta.compressedSizeKB} กิโลไบต์`
                : meta.fileName}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="text-rose-600 hover:underline shrink-0"
            >
              ลบไฟล์
            </button>
          </div>
        </div>
      ) : (
        <label className="mt-4 inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:border-[#4B236E] hover:text-[#4B236E] cursor-pointer transition-colors">
          <Upload className="w-3.5 h-3.5" />
          <span>เลือกไฟล์</span>
          <input
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              onPick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      )}
    </div>
  );
};
