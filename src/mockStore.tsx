import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AdminAccountRecord,
  AdminLogRecord,
  AdminRole,
  ApiResult,
  CsvResultRow,
  StatusCheckResponse,
  StudentRecord,
  StudentTab,
  SystemConfigFlags,
  UploadedFileMeta,
  ViewMode,
} from './types';
import { gasPost, USE_MOCK_DATA } from './config';
import { isInM1ServiceArea } from './data/thaiAddress';
import {
  isValidThaiIDForApp,
  maskNamePDPA,
  normalizeBirthDateToBE,
  nowTimestampString,
  sanitizeDigits,
  sanitizePersonID,
} from './utils';

const ADMIN_TOKEN_KEY = 'kanu_mock_admin_token';
const ADMIN_ATTEMPTS_KEY = 'kanu_mock_admin_failed_attempts';
const ADMIN_USER_KEY = 'kanu_mock_admin_user';
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_DOB_ATTEMPTS = 5;
const DOB_LOCKOUT_MS = 15 * 60 * 1000;

interface MockAccount {
  Username: string;
  Role: AdminRole;
  Password: string;
}

function createInitialMockAccounts(): MockAccount[] {
  return [
    { Username: 'admin', Role: 'superadmin', Password: '1234' },
    { Username: 'staff01', Role: 'staff', Password: '1234' },
  ];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createInitialSeedStudents(): StudentRecord[] {
  return [
    {
      NationalID: '1100400123456',
      ApplicationNo: 'KW69-00101',
      Prefix: 'นาย',
      FirstName: 'กิตติพงศ์',
      LastName: 'ใจมั่น',
      BirthDate: '2011-05-14',
      Gender: 'ชาย',
      Ethnicity: 'ไทย',
      Level: 'ม.4',
      ApplyType: 'โควตา',
      TrackChoice: 'ไม่ต้องเลือกแผนการเรียน',
      TrackChoice2: '',
      TrackChoice3: '',
      TrackChoice4: '',
      Phone: '0894125588',
      PrevSchool: 'โรงเรียนขาณุวิทยา',
      PrevSchoolProvince: 'กำแพงเพชร',
      GPAX: '3.78',
      DocType: 'ปพ.1',
      HouseCode: '62040100123',
      PhotoURL: '',
      DocURL: '',
      SpecialDocURL: '',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-10T09:15:00.000Z',
      Status_S1: 'ผ่านการตรวจสอบ',
      Remark_S1: 'เอกสารครบถ้วนและชัดเจน',
      NameEN: '',
      Nationality: 'ไทย',
      Religion: 'พุทธ',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '99',
      Moo: '1',
      Road: '',
      SubDistrict: 'แสนตอ',
      District: 'ขาณุวรลักษบุรี',
      Province: 'กำแพงเพชร',
      PostalCode: '62130',
      FatherName: '',
      FatherID: '',
      FatherOccupation: '',
      FatherPhone: '',
      MotherName: '',
      MotherID: '',
      MotherOccupation: '',
      MotherPhone: '',
      GuardianRelation: '',
      GuardianName: '',
      GuardianID: '',
      GuardianOccupation: '',
      GuardianPhone: '',
      SubmittedAt_S2: '',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Remark_S2: '',
      PorPor1FullURL: '',
      HouseRegURL: '',
      IDCardURL: '',
      GuardianHouseRegURL: '',
      OtherDocURL: '',
      SubmittedAt_S3: '',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      Remark_S3: '',
      AdmissionResult: 'ผ่านการคัดเลือก (ตัวจริง)',
      AssignedTrack: 'วิทยาศาสตร์ และคณิตศาสตร์',
      AssignedRoom: 'ม.4/1',
      ReserveRank: '',
      ConfirmDeadline: '2027-04-05',
      UpdatedAt: '2026-12-18T14:30:00.000Z',
    },
    {
      NationalID: '1100400999999',
      ApplicationNo: 'KW69-00102',
      Prefix: 'นางสาว',
      FirstName: 'นภัสสร',
      LastName: 'สุขเจริญ',
      BirthDate: '2011-08-22',
      Gender: 'หญิง',
      Ethnicity: 'ไทย',
      Level: 'ม.4',
      ApplyType: 'รอบทั่วไป',
      TrackChoice: 'ภาษาอังกฤษ',
      TrackChoice2: 'ภาษาจีน',
      TrackChoice3: 'ภาษาไทย และสังคมศึกษา',
      TrackChoice4: 'ทั่วไป',
      Phone: '0819043321',
      PrevSchool: 'โรงเรียนสลกบาตรวิทยา',
      PrevSchoolProvince: 'กำแพงเพชร',
      GPAX: '3.25',
      DocType: 'ปพ.1',
      HouseCode: '62040200456',
      PhotoURL: 'mock-doc://student-photo/1100400999999',
      DocURL: 'mock-doc://porpor1-blur/1100400999999',
      SpecialDocURL: '',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-12T10:42:00.000Z',
      Status_S1: 'ต้องแก้ไขเอกสาร',
      Remark_S1: 'รูปถ่าย ปพ.1 ไม่ชัด กรุณาอัปโหลดใหม่',
      NameEN: '',
      Nationality: 'ไทย',
      Religion: 'พุทธ',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '45/2',
      Moo: '3',
      Road: '',
      SubDistrict: 'สลกบาตร',
      District: 'ขาณุวรลักษบุรี',
      Province: 'กำแพงเพชร',
      PostalCode: '62140',
      FatherName: '',
      FatherID: '',
      FatherOccupation: '',
      FatherPhone: '',
      MotherName: '',
      MotherID: '',
      MotherOccupation: '',
      MotherPhone: '',
      GuardianRelation: '',
      GuardianName: '',
      GuardianID: '',
      GuardianOccupation: '',
      GuardianPhone: '',
      SubmittedAt_S2: '',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Remark_S2: '',
      PorPor1FullURL: '',
      HouseRegURL: '',
      IDCardURL: '',
      GuardianHouseRegURL: '',
      OtherDocURL: '',
      SubmittedAt_S3: '',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      Remark_S3: '',
      AdmissionResult: 'รอประกาศผล',
      AssignedTrack: '',
      AssignedRoom: '',
      ReserveRank: '',
      ConfirmDeadline: '',
      UpdatedAt: '2026-12-15T11:20:00.000Z',
    },
    {
      NationalID: '1100400888888',
      ApplicationNo: 'KW69-00103',
      Prefix: 'ด.ช.',
      FirstName: 'ธนภัทร',
      LastName: 'วัฒนากูล',
      BirthDate: '2014-01-30',
      Gender: 'ชาย',
      Ethnicity: 'ไทย',
      Level: 'ม.1',
      ApplyType: 'รอบทั่วไป (นอกเขตพื้นที่บริการ)',
      TrackChoice: 'ไม่ต้องเลือกแผนการเรียน',
      Phone: '0923117745',
      PrevSchool: 'โรงเรียนอนุบาลขาณุวรลักษบุรี',
      PrevSchoolProvince: 'กำแพงเพชร',
      GPAX: '3.12',
      DocType: 'ปพ.7',
      HouseCode: '62040300789',
      PhotoURL: 'mock-doc://student-photo/1100400888888',
      DocURL: 'mock-doc://porpor7/1100400888888',
      SpecialDocURL: '',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-14T15:05:00.000Z',
      Status_S1: 'รอตรวจสอบ',
      Remark_S1: '',
      NameEN: '',
      Nationality: 'ไทย',
      Religion: 'พุทธ',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '18',
      Moo: '5',
      Road: '',
      SubDistrict: 'บ่อถ้ำ',
      District: 'ขาณุวรลักษบุรี',
      Province: 'กำแพงเพชร',
      PostalCode: '62130',
      FatherName: '',
      FatherID: '',
      FatherOccupation: '',
      FatherPhone: '',
      MotherName: '',
      MotherID: '',
      MotherOccupation: '',
      MotherPhone: '',
      GuardianRelation: '',
      GuardianName: '',
      GuardianID: '',
      GuardianOccupation: '',
      GuardianPhone: '',
      SubmittedAt_S2: '',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Remark_S2: '',
      PorPor1FullURL: '',
      HouseRegURL: '',
      IDCardURL: '',
      GuardianHouseRegURL: '',
      OtherDocURL: '',
      SubmittedAt_S3: '',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      Remark_S3: '',
      AdmissionResult: 'ไม่ผ่านการคัดเลือก',
      AssignedTrack: '',
      AssignedRoom: '',
      ReserveRank: '',
      ConfirmDeadline: '',
      UpdatedAt: '2026-12-19T08:45:00.000Z',
    },
  ];
}

function createInitialAdminLogs(): AdminLogRecord[] {
  return [
    {
      Timestamp: '2026-12-18T14:30:00.000Z',
      AdminUser: 'admin',
      Action: 'adminUpdateStudent',
      TargetNationalID: '1100400123456',
      ChangedFieldsSummary: 'Status_S1: รอตรวจสอบ → ผ่านการตรวจสอบ, AdmissionResult: ผ่านการคัดเลือก (ตัวจริง), AssignedRoom: ม.4/1',
    },
    {
      Timestamp: '2026-12-15T11:20:00.000Z',
      AdminUser: 'admin',
      Action: 'adminUpdateStudent',
      TargetNationalID: '1100400999999',
      ChangedFieldsSummary: 'Status_S1: รอตรวจสอบ → ต้องแก้ไขเอกสาร, Remark_S1: รูปถ่าย ปพ.1 ไม่ชัด กรุณาอัปโหลดใหม่',
    },
  ];
}

export interface SubmitStep1Payload {
  NationalID: string;
  Prefix: string;
  FirstName: string;
  LastName: string;
  BirthDate: string;
  Gender: string;
  Nationality: string;
  Ethnicity: string;
  Religion: string;
  Level: 'ม.1' | 'ม.4';
  ApplyType: string;
  TrackChoice: string;
  TrackChoice2?: string;
  TrackChoice3?: string;
  TrackChoice4?: string;
  Phone: string;
  GuardianPhone?: string;
  PrevSchool: string;
  PrevSchoolProvince: string;
  GPAX: string;
  DocType: 'ปพ.1' | 'ปพ.7';
  HouseCode: string;
  HouseNo: string;
  Moo: string;
  Road: string;
  SubDistrict: string;
  District: string;
  Province: string;
  PostalCode: string;
  PhotoMeta?: UploadedFileMeta;
  DocMeta?: UploadedFileMeta;
  SpecialDocMeta?: UploadedFileMeta;
  ConsentPDPA: boolean;
}

export interface SubmitStep2Payload {
  NationalID: string;
  BirthDateBE?: string;
  NameEN: string;
  Nationality: string;
  Religion: string;
  BloodGroup: string;
  MedicalAllergy: string;
  ConsentSensitive: boolean;
  HouseNo: string;
  Moo: string;
  Road: string;
  SubDistrict: string;
  District: string;
  Province: string;
  PostalCode: string;
  FatherName: string;
  FatherID: string;
  FatherOccupation: string;
  FatherPhone: string;
  MotherName: string;
  MotherID: string;
  MotherOccupation: string;
  MotherPhone: string;
  GuardianRelation: string;
  GuardianName: string;
  GuardianID: string;
  GuardianOccupation: string;
  GuardianPhone: string;
  Nickname?: string;
  StudentPhone?: string;
  BirthPlaceJSON?: string;
  HealthJSON?: string;
  DisadvantageJSON?: string;
  LivingTravelJSON?: string;
  SiblingsJSON?: string;
  FatherJSON?: string;
  MotherJSON?: string;
  FamilyJSON?: string;
  GuardianJSON?: string;
  CurrAddressJSON?: string;
}

export interface SubmitStep3Payload {
  NationalID: string;
  BirthDateBE?: string;
  PorPor1FullMeta?: UploadedFileMeta;
  HouseRegMeta?: UploadedFileMeta;
  IDCardMeta?: UploadedFileMeta;
  GuardianHouseRegMeta?: UploadedFileMeta;
  OtherDocMeta?: UploadedFileMeta;
}

interface MockStoreContextValue {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  studentTab: StudentTab;
  setStudentTab: (tab: StudentTab) => void;
  prefillNationalId: string;
  setPrefillNationalId: (id: string) => void;
  prefillBirthDateBE: string;
  setPrefillBirthDateBE: (dobBE: string) => void;
  jumpToStudentTabWithId: (tab: StudentTab, nationalId: string, birthDateBE?: string) => void;
  configFlags: SystemConfigFlags;
  toggleConfigFlag: (key: keyof SystemConfigFlags) => void;
  adminUpdateConfigFlags: (
    updates: Partial<SystemConfigFlags>
  ) => Promise<ApiResult<SystemConfigFlags>>;
  students: StudentRecord[];
  adminLogs: AdminLogRecord[];
  adminToken: string | null;
  adminUser: string | null;
  adminRole: AdminRole | null;
  adminAccounts: AdminAccountRecord[];
  failedLoginAttempts: number;
  maxLoginAttempts: number;
  resetMockData: () => void;
  // Student actions
  checkStatus: (nationalId: string) => Promise<ApiResult<StatusCheckResponse>>;
  verifyStudentAccess: (nationalId: string, birthDateBE: string) => Promise<ApiResult<StudentRecord>>;
  getApplicationSlip: (nationalId: string, birthDateBE: string) => Promise<ApiResult<StudentRecord>>;
  getStudentById: (nationalId: string) => StudentRecord | undefined;
  submitStep1: (payload: SubmitStep1Payload) => Promise<ApiResult<StudentRecord>>;
  submitStep2: (payload: SubmitStep2Payload) => Promise<ApiResult<StudentRecord>>;
  submitStep3: (payload: SubmitStep3Payload) => Promise<ApiResult<StudentRecord>>;
  // Admin actions
  adminLogin: (
    username: string,
    password: string
  ) => Promise<ApiResult<{ token: string; username: string; role: AdminRole }>>;
  adminLogout: () => Promise<ApiResult<null>>;
  adminGetAll: () => Promise<ApiResult<StudentRecord[]>>;
  adminUpdateStudent: (
    nationalId: string,
    partial: Partial<StudentRecord>
  ) => Promise<ApiResult<StudentRecord>>;
  adminImportResults: (rows: CsvResultRow[]) => Promise<ApiResult<{ updatedCount: number; skippedCount: number }>>;
  adminListAdmins: () => Promise<ApiResult<AdminAccountRecord[]>>;
  adminCreateStaff: (username: string, password: string) => Promise<ApiResult<AdminAccountRecord>>;
  adminResetStaffPassword: (username: string, password: string) => Promise<ApiResult<{ Username: string }>>;
  adminDeleteStaff: (username: string) => Promise<ApiResult<{ Username: string }>>;
  adminChangeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<ApiResult<{ Username: string }>>;
}

const MockStoreContext = createContext<MockStoreContextValue | null>(null);

export const MockStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('student');
  const [studentTab, setStudentTab] = useState<StudentTab>('status');
  const [prefillNationalId, setPrefillNationalId] = useState<string>('');
  const [prefillBirthDateBE, setPrefillBirthDateBE] = useState<string>('');
  const [dobFailMap, setDobFailMap] = useState<Record<string, { count: number; lockedUntil: number }>>({});
  const [configFlags, setConfigFlags] = useState<SystemConfigFlags>({
    IS_OPEN_STEP1: true,
    IS_OPEN_STEP1_M1: true,
    IS_OPEN_STEP1_M4_QUOTA: true,
    IS_OPEN_STEP1_M4_GENERAL: true,
    IS_OPEN_STEP2: true,
    IS_OPEN_STEP3: true,
    IS_OPEN_RESULT: true,
  });
  const [students, setStudents] = useState<StudentRecord[]>(() =>
    USE_MOCK_DATA ? createInitialSeedStudents() : []
  );
  const [adminLogs, setAdminLogs] = useState<AdminLogRecord[]>(() =>
    USE_MOCK_DATA ? createInitialAdminLogs() : []
  );
  // เก็บ Token และสิทธิ์ไว้ในหน่วยความจำ React เท่านั้น (ไม่บันทึกลง localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [mockAccounts, setMockAccounts] = useState<MockAccount[]>(() =>
    USE_MOCK_DATA ? createInitialMockAccounts() : []
  );
  const [adminAccounts, setAdminAccounts] = useState<AdminAccountRecord[]>(() =>
    USE_MOCK_DATA ? createInitialMockAccounts().map(({ Username, Role }) => ({ Username, Role })) : []
  );
  const [failedLoginAttempts, setFailedLoginAttempts] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(ADMIN_ATTEMPTS_KEY);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });

  // ล้างคีย์ Token เก่าที่อาจค้างอยู่ใน sessionStorage จากเวอร์ชันก่อน
  useEffect(() => {
    try {
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
      sessionStorage.removeItem(ADMIN_USER_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(ADMIN_ATTEMPTS_KEY, String(failedLoginAttempts));
    } catch {
      // Ignore storage failures
    }
  }, [failedLoginAttempts]);

  // Fetch live config flags from Google Sheets when running against GAS
  useEffect(() => {
    if (USE_MOCK_DATA) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await gasPost<ApiResult<SystemConfigFlags>>('getConfig');
        if (!cancelled && res.ok && res.data) {
          setConfigFlags((prev) => ({ ...prev, ...res.data }));
        }
      } catch {
        // Keep defaults if offline during boot
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleConfigFlag = useCallback(
    (key: keyof SystemConfigFlags) => {
      if (adminToken && adminRole !== 'superadmin') return;
      const prevVal = configFlags[key];
      const nextVal = !prevVal;
      setConfigFlags((prev) => ({ ...prev, [key]: nextVal }));
      if (!USE_MOCK_DATA && adminToken) {
        void gasPost<ApiResult<SystemConfigFlags>>(
          'adminUpdateConfig',
          { key, value: nextVal },
          adminToken
        )
          .then((res) => {
            if (res.ok && res.data) {
              setConfigFlags((prev) => ({ ...prev, ...res.data }));
            } else {
              setConfigFlags((prev) => ({ ...prev, [key]: prevVal }));
            }
          })
          .catch(() => {
            setConfigFlags((prev) => ({ ...prev, [key]: prevVal }));
          });
      }
    },
    [configFlags, adminToken, adminRole]
  );

  const adminUpdateConfigFlags = useCallback(
    async (
      updates: Partial<SystemConfigFlags>
    ): Promise<ApiResult<SystemConfigFlags>> => {
      if (adminToken && adminRole !== 'superadmin') {
        return {
          ok: false,
          error: 'FORBIDDEN',
          message: 'บัญชีเจ้าหน้าที่ทั่วไป (Staff) ไม่มีสิทธิ์แก้ไขการตั้งค่าระบบ',
        };
      }
      const entries = Object.entries(updates) as Array<[keyof SystemConfigFlags, boolean]>;
      if (entries.length === 0) {
        return { ok: true, data: configFlags };
      }

      if (!USE_MOCK_DATA && adminToken) {
        try {
          const res = await gasPost<ApiResult<SystemConfigFlags>>(
            'adminUpdateConfig',
            { updates },
            adminToken
          );
          if (res.ok && res.data) {
            const merged: SystemConfigFlags = { ...configFlags, ...res.data };
            setConfigFlags((prev) => ({ ...prev, ...res.data }));
            return { ok: true, data: merged };
          }
          if (res.error === 'UNAUTHORIZED') {
            setAdminToken(null);
            setAdminUser(null);
            setAdminRole(null);
          }
          return {
            ok: false,
            error: res.error || 'VALIDATION_ERROR',
            message: res.message || 'บันทึกการตั้งค่าไม่สำเร็จ',
          };
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อ Google Apps Script ไม่สำเร็จ',
          };
        }
      }

      const nextFlags: SystemConfigFlags = { ...configFlags, ...updates };
      setConfigFlags(nextFlags);
      return { ok: true, data: nextFlags };
    },
    [configFlags, adminToken, adminRole]
  );

  const jumpToStudentTabWithId = useCallback(
    (tab: StudentTab, nationalId: string, birthDateBE?: string) => {
      setPrefillNationalId(sanitizePersonID(nationalId, 13));
      if (birthDateBE !== undefined) {
        setPrefillBirthDateBE(birthDateBE);
      }
      setStudentTab(tab);
      setViewMode('student');
    },
    []
  );

  const resetMockData = useCallback(() => {
    setStudents(createInitialSeedStudents());
    setAdminLogs(createInitialAdminLogs());
    setConfigFlags({
      IS_OPEN_STEP1: true,
      IS_OPEN_STEP1_M1: true,
      IS_OPEN_STEP1_M4_QUOTA: true,
      IS_OPEN_STEP1_M4_GENERAL: true,
      IS_OPEN_STEP2: true,
      IS_OPEN_STEP3: true,
      IS_OPEN_RESULT: true,
    });
    setFailedLoginAttempts(0);
    setPrefillNationalId('');
    setPrefillBirthDateBE('');
    setDobFailMap({});
    const initialAccounts = createInitialMockAccounts();
    setMockAccounts(initialAccounts);
    setAdminAccounts(initialAccounts.map(({ Username, Role }) => ({ Username, Role })));
  }, []);

  const getStudentById = useCallback(
    (nationalId: string) => {
      const clean = sanitizePersonID(nationalId, 13);
      return students.find((s) => s.NationalID === clean);
    },
    [students]
  );

  // Action: checkStatus
  const checkStatus = useCallback(
    async (nationalId: string): Promise<ApiResult<StatusCheckResponse>> => {
      const clean = sanitizePersonID(nationalId, 13);
      if (!isValidThaiIDForApp(clean)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StatusCheckResponse>>('checkStatus', {
            nationalId: clean,
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อ GAS ไม่สำเร็จ',
          };
        }
      }
      await sleep(320);
      const record = students.find((s) => s.NationalID === clean);
      if (!record) {
        return {
          ok: false,
          error: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลการสมัครของเลขประจำตัวประชาชนนี้ในระบบ',
        };
      }

      const payload: StatusCheckResponse = {
        NationalID: record.NationalID,
        ApplicationNo: record.ApplicationNo,
        MaskedName: maskNamePDPA(record.Prefix, record.FirstName, record.LastName),
        Prefix: record.Prefix,
        Level: record.Level,
        ApplyType: record.ApplyType,
        TrackChoice: record.TrackChoice,
        TrackChoice2: record.TrackChoice2 || '',
        TrackChoice3: record.TrackChoice3 || '',
        TrackChoice4: record.TrackChoice4 || '',
        SubmittedAt_S1: record.SubmittedAt_S1,
        Status_S1: record.Status_S1,
        Remark_S1: record.Remark_S1,
        Status_S2: record.Status_S2,
        Remark_S2: record.Remark_S2,
        Status_S3: record.Status_S3,
        Remark_S3: record.Remark_S3,
        IS_OPEN_RESULT: configFlags.IS_OPEN_RESULT,
        UpdatedAt: record.UpdatedAt,
      };

      if (configFlags.IS_OPEN_RESULT) {
        payload.AdmissionResult = record.AdmissionResult;
        payload.AssignedTrack = record.AssignedTrack;
        payload.AssignedRoom = record.AssignedRoom;
        payload.ReserveRank = record.ReserveRank;
        payload.ConfirmDeadline = record.ConfirmDeadline;
      }

      return { ok: true, data: payload };
    },
    [students, configFlags.IS_OPEN_RESULT]
  );

  const verifyStudentDobMock = useCallback(
    (nationalId: string, birthDateBE: string): ApiResult<StudentRecord> => {
      const cleanId = sanitizePersonID(nationalId, 13);
      const now = Date.now();
      const entry = dobFailMap[cleanId];
      if (entry && entry.lockedUntil > now) {
        const minsLeft = Math.max(1, Math.ceil((entry.lockedUntil - now) / 60000));
        return {
          ok: false,
          error: 'RATE_LIMITED',
          message: `กรอกวันเดือนปีเกิดผิดเกิน ${MAX_DOB_ATTEMPTS} ครั้ง กรุณารออีก ${minsLeft} นาทีแล้วลองใหม่`,
        };
      }
      const normalizedInput = normalizeBirthDateToBE(birthDateBE);
      if (!normalizedInput) {
        return {
          ok: false,
          error: 'INVALID_DOB',
          message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554',
        };
      }
      const record = students.find((s) => s.NationalID === cleanId);
      if (!record) {
        return {
          ok: false,
          error: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลการสมัครของเลขประจำตัวประชาชนนี้ในระบบ',
        };
      }
      const expected = normalizeBirthDateToBE(record.BirthDate);
      if (expected !== normalizedInput) {
        const prevCount = entry && entry.lockedUntil <= now ? 0 : entry?.count || 0;
        const nextCount = prevCount + 1;
        setDobFailMap((prev) => ({
          ...prev,
          [cleanId]: {
            count: nextCount,
            lockedUntil: nextCount >= MAX_DOB_ATTEMPTS ? now + DOB_LOCKOUT_MS : 0,
          },
        }));
        if (nextCount >= MAX_DOB_ATTEMPTS) {
          return {
            ok: false,
            error: 'RATE_LIMITED',
            message: 'กรอกวันเดือนปีเกิดผิดครบ 5 ครั้ง ระบบระงับชั่วคราว 15 นาที',
          };
        }
        return {
          ok: false,
          error: 'INVALID_DOB',
          message: `วัน/เดือน/ปีเกิด (พ.ศ.) ไม่ตรงกับข้อมูลที่สมัครไว้ (เหลือโอกาส ${MAX_DOB_ATTEMPTS - nextCount} ครั้ง)`,
        };
      }
      setDobFailMap((prev) => {
        if (!prev[cleanId]) return prev;
        const next = { ...prev };
        delete next[cleanId];
        return next;
      });
      return { ok: true, data: record };
    },
    [dobFailMap, students]
  );

  // Action: verifyStudentAccess (for Step 2 & Step 3 unlock and editing)
  const verifyStudentAccess = useCallback(
    async (nationalId: string, birthDateBE: string): Promise<ApiResult<StudentRecord>> => {
      const cleanId = sanitizePersonID(nationalId, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
        };
      }
      const normalizedDob = normalizeBirthDateToBE(birthDateBE);
      if (!normalizedDob) {
        return {
          ok: false,
          error: 'INVALID_DOB',
          message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('verifyStudentAccess', {
            NationalID: cleanId,
            BirthDateBE: normalizedDob,
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อระบบไม่สำเร็จ',
          };
        }
      }
      await sleep(280);
      const check = verifyStudentDobMock(cleanId, normalizedDob);
      if (!check.ok || !check.data) return check;
      if (check.data.Status_S1 !== 'ผ่านการตรวจสอบ') {
        return {
          ok: false,
          error: 'STEP1_REQUIRED',
          message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน จึงจะดำเนินการขั้นนี้ได้',
        };
      }
      if (check.data.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
        return {
          ok: false,
          error: 'NOT_ADMITTED',
          message: 'สงวนสิทธิ์เฉพาะผู้ผ่านการคัดเลือก (ตัวจริง) เท่านั้น',
        };
      }
      return { ok: true, data: check.data };
    },
    [verifyStudentDobMock]
  );

  // Action: getApplicationSlip (for printing confirmation PDF for any submitted Step 1 applicant)
  const getApplicationSlip = useCallback(
    async (nationalId: string, birthDateBE: string): Promise<ApiResult<StudentRecord>> => {
      const cleanId = sanitizePersonID(nationalId, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง กรุณาตรวจสอบให้ครบ 13 หลัก',
        };
      }
      const normalizedDob = normalizeBirthDateToBE(birthDateBE);
      if (!normalizedDob) {
        return {
          ok: false,
          error: 'INVALID_DOB',
          message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ให้ครบถ้วน เช่น 14/05/2554',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('getApplicationSlip', {
            NationalID: cleanId,
            BirthDateBE: normalizedDob,
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อระบบไม่สำเร็จ',
          };
        }
      }
      await sleep(250);
      return verifyStudentDobMock(cleanId, normalizedDob);
    },
    [verifyStudentDobMock]
  );

  // Action: submitStep1
  const submitStep1 = useCallback(
    async (payload: SubmitStep1Payload): Promise<ApiResult<StudentRecord>> => {
      if (!configFlags.IS_OPEN_STEP1) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับสมัครในขั้นตอนที่ 1 แล้ว',
        };
      }
      if (payload.Level === 'ม.1' && !configFlags.IS_OPEN_STEP1_M1) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.1 รอบทั่วไปแล้ว',
        };
      }
      if (payload.Level === 'ม.4' && payload.ApplyType === 'โควตา' && !configFlags.IS_OPEN_STEP1_M4_QUOTA) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบโควตาแล้ว',
        };
      }
      if (payload.Level === 'ม.4' && payload.ApplyType === 'รอบทั่วไป' && !configFlags.IS_OPEN_STEP1_M4_GENERAL) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบทั่วไปแล้ว',
        };
      }
      const cleanId = sanitizePersonID(payload.NationalID, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชน 13 หลักไม่ถูกต้อง',
        };
      }
      const cleanHouseCode = sanitizeDigits(payload.HouseCode || '', 11);
      if (cleanHouseCode && cleanHouseCode.length !== 11) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'รหัสประจำบ้านต้องเป็นตัวเลขครบ 11 หลัก',
        };
      }
      if (!payload.ConsentPDPA) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'กรุณาติ๊กยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคลก่อนส่งใบสมัคร',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('submitStep1', {
            ...payload,
            NationalID: cleanId,
            HouseCode: cleanHouseCode,
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อระบบไม่สำเร็จ',
          };
        }
      }
      await sleep(420);

      const resolvedApplyType =
        payload.Level === 'ม.1'
          ? `รอบทั่วไป (${isInM1ServiceArea(payload.Province, payload.District, payload.SubDistrict) ? 'ในเขตพื้นที่บริการ' : 'นอกเขตพื้นที่บริการ'})`
          : payload.ApplyType;
      const isQuotaM4 = payload.Level === 'ม.4' && resolvedApplyType === 'โควตา';
      const isGeneralM4 = payload.Level === 'ม.4' && resolvedApplyType === 'รอบทั่วไป';

      let resolvedTrack1 = 'ไม่ต้องเลือกแผนการเรียน';
      let resolvedTrack2 = '';
      let resolvedTrack3 = '';
      let resolvedTrack4 = '';

      if (isGeneralM4) {
        const ranked = [
          (payload.TrackChoice || '').trim(),
          (payload.TrackChoice2 || '').trim(),
          (payload.TrackChoice3 || '').trim(),
          (payload.TrackChoice4 || '').trim(),
        ];
        if (ranked.some((t) => !t)) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: 'ผู้สมัคร ม.4 รอบทั่วไป กรุณาเลือกแผนการเรียนให้ครบทั้ง 4 อันดับ',
          };
        }
        if (new Set(ranked).size !== 4) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: 'ไม่สามารถเลือกแผนการเรียนซ้ำกันได้ กรุณาตรวจสอบทั้ง 4 อันดับ',
          };
        }
        [resolvedTrack1, resolvedTrack2, resolvedTrack3, resolvedTrack4] = ranked;
      } else if (payload.Level === 'ม.4' && !isQuotaM4) {
        resolvedTrack1 = (payload.TrackChoice || '').trim() || 'ไม่ต้องเลือกแผนการเรียน';
      }

      const ts = nowTimestampString();
      const existing = students.find((s) => s.NationalID === cleanId);

      let savedRecord: StudentRecord;
      if (existing) {
        savedRecord = {
          ...existing,
          Prefix: payload.Prefix,
          FirstName: payload.FirstName.trim(),
          LastName: payload.LastName.trim(),
          BirthDate: payload.BirthDate,
          Gender: payload.Gender,
          Nationality: payload.Nationality.trim() || 'ไทย',
          Ethnicity: payload.Ethnicity.trim() || 'ไทย',
          Religion: payload.Religion.trim() || 'พุทธ',
          Level: payload.Level,
          ApplyType: resolvedApplyType,
          TrackChoice: resolvedTrack1,
          TrackChoice2: resolvedTrack2,
          TrackChoice3: resolvedTrack3,
          TrackChoice4: resolvedTrack4,
          Phone: sanitizeDigits(payload.Phone, 10),
          GuardianPhone:
            payload.GuardianPhone !== undefined
              ? sanitizeDigits(payload.GuardianPhone, 10)
              : existing.GuardianPhone || '',
          PrevSchool: payload.PrevSchool.trim(),
          PrevSchoolProvince: payload.PrevSchoolProvince.trim(),
          GPAX: payload.GPAX.trim(),
          DocType: payload.DocType,
          HouseCode: cleanHouseCode,
          HouseNo: payload.HouseNo.trim(),
          Moo: payload.Moo.trim(),
          Road: payload.Road.trim(),
          SubDistrict: payload.SubDistrict.trim(),
          District: payload.District.trim(),
          Province: payload.Province.trim(),
          PostalCode: sanitizeDigits(payload.PostalCode, 5),
          PhotoURL: isQuotaM4 ? '' : payload.PhotoMeta ? payload.PhotoMeta.dataUrl : existing.PhotoURL,
          DocURL: isQuotaM4 ? '' : payload.DocMeta ? payload.DocMeta.dataUrl : existing.DocURL,
          SpecialDocURL: isQuotaM4
            ? ''
            : payload.SpecialDocMeta
              ? payload.SpecialDocMeta.dataUrl
              : existing.SpecialDocURL,
          PhotoMeta: isQuotaM4 ? undefined : payload.PhotoMeta ?? existing.PhotoMeta,
          DocMeta: isQuotaM4 ? undefined : payload.DocMeta ?? existing.DocMeta,
          SpecialDocMeta: isQuotaM4 ? undefined : payload.SpecialDocMeta ?? existing.SpecialDocMeta,
          ConsentPDPA: true,
          SubmittedAt_S1: ts,
          Status_S1: 'รอตรวจสอบ',
          UpdatedAt: ts,
        };
        setStudents((prev) => prev.map((s) => (s.NationalID === cleanId ? savedRecord : s)));
      } else {
        const runningNo = String(students.length + 101).padStart(5, '0');
        savedRecord = {
          NationalID: cleanId,
          ApplicationNo: `KW69-${runningNo}`,
          Prefix: payload.Prefix,
          FirstName: payload.FirstName.trim(),
          LastName: payload.LastName.trim(),
          BirthDate: payload.BirthDate,
          Gender: payload.Gender,
          Ethnicity: payload.Ethnicity.trim() || 'ไทย',
          Level: payload.Level,
          ApplyType: resolvedApplyType,
          TrackChoice: resolvedTrack1,
          TrackChoice2: resolvedTrack2,
          TrackChoice3: resolvedTrack3,
          TrackChoice4: resolvedTrack4,
          Phone: sanitizeDigits(payload.Phone, 10),
          PrevSchool: payload.PrevSchool.trim(),
          PrevSchoolProvince: payload.PrevSchoolProvince.trim(),
          GPAX: payload.GPAX.trim(),
          DocType: payload.DocType,
          HouseCode: cleanHouseCode,
          PhotoURL: isQuotaM4 ? '' : payload.PhotoMeta?.dataUrl || '',
          DocURL: isQuotaM4 ? '' : payload.DocMeta?.dataUrl || '',
          SpecialDocURL: isQuotaM4 ? '' : payload.SpecialDocMeta?.dataUrl || '',
          PhotoMeta: isQuotaM4 ? undefined : payload.PhotoMeta,
          DocMeta: isQuotaM4 ? undefined : payload.DocMeta,
          SpecialDocMeta: isQuotaM4 ? undefined : payload.SpecialDocMeta,
          ConsentPDPA: true,
          SubmittedAt_S1: ts,
          Status_S1: 'รอตรวจสอบ',
          Remark_S1: '',
          NameEN: '',
          Nationality: payload.Nationality.trim() || 'ไทย',
          Religion: payload.Religion.trim() || 'พุทธ',
          BloodGroup: '',
          MedicalAllergy: '',
          ConsentSensitive: false,
          HouseNo: payload.HouseNo.trim(),
          Moo: payload.Moo.trim(),
          Road: payload.Road.trim(),
          SubDistrict: payload.SubDistrict.trim(),
          District: payload.District.trim(),
          Province: payload.Province.trim(),
          PostalCode: sanitizeDigits(payload.PostalCode, 5),
          FatherName: '',
          FatherID: '',
          FatherOccupation: '',
          FatherPhone: '',
          MotherName: '',
          MotherID: '',
          MotherOccupation: '',
          MotherPhone: '',
          GuardianRelation: '',
          GuardianName: '',
          GuardianID: '',
          GuardianOccupation: '',
          GuardianPhone: sanitizeDigits(payload.GuardianPhone || '', 10),
          SubmittedAt_S2: '',
          Status_S2: 'ยังไม่ได้ดำเนินการ',
          Remark_S2: '',
          PorPor1FullURL: '',
          HouseRegURL: '',
          IDCardURL: '',
          GuardianHouseRegURL: '',
          OtherDocURL: '',
          SubmittedAt_S3: '',
          Status_S3: 'ยังไม่ได้ดำเนินการ',
          Remark_S3: '',
          AdmissionResult: 'รอประกาศผล',
          AssignedTrack: '',
          AssignedRoom: '',
          ReserveRank: '',
          ConfirmDeadline: '',
          UpdatedAt: ts,
        };
        setStudents((prev) => [savedRecord, ...prev]);
      }

      return { ok: true, data: savedRecord };
    },
    [
      students,
      configFlags.IS_OPEN_STEP1,
      configFlags.IS_OPEN_STEP1_M1,
      configFlags.IS_OPEN_STEP1_M4_QUOTA,
      configFlags.IS_OPEN_STEP1_M4_GENERAL,
    ]
  );

  // Action: submitStep2
  const submitStep2 = useCallback(
    async (payload: SubmitStep2Payload): Promise<ApiResult<StudentRecord>> => {
      if (!configFlags.IS_OPEN_STEP2) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับบันทึกข้อมูลมอบตัว (ขั้นที่ 2) แล้ว',
        };
      }
      const cleanId = sanitizePersonID(payload.NationalID, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('submitStep2', {
            ...payload,
            NationalID: cleanId,
            BirthDateBE: normalizeBirthDateToBE(payload.BirthDateBE || ''),
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อ GAS ไม่สำเร็จ',
          };
        }
      }
      await sleep(400);
      const dobCheck = verifyStudentDobMock(cleanId, payload.BirthDateBE || '');
      if (!dobCheck.ok || !dobCheck.data) return dobCheck;
      const existing = dobCheck.data;
      if (existing.Status_S1 !== 'ผ่านการตรวจสอบ') {
        return {
          ok: false,
          error: 'STEP1_REQUIRED',
          message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน จึงจะดำเนินการขั้นที่ 2 ได้',
        };
      }
      if (existing.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
        return {
          ok: false,
          error: 'NOT_ADMITTED',
          message: 'สงวนสิทธิ์เฉพาะผู้มีสถานะ "ผ่านการคัดเลือก (ตัวจริง)" เท่านั้น',
        };
      }
      if (existing.Status_S2 === 'ผ่านการตรวจสอบ') {
        return {
          ok: false,
          error: 'ALREADY_VERIFIED',
          message: 'ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้',
        };
      }

      const ts = nowTimestampString();
      const updated: StudentRecord = {
        ...existing,
        NameEN: payload.NameEN.trim(),
        Nationality: payload.Nationality.trim(),
        Religion: payload.Religion,
        BloodGroup: payload.BloodGroup,
        MedicalAllergy: payload.MedicalAllergy.trim(),
        ConsentSensitive: payload.ConsentSensitive,
        HouseNo: payload.HouseNo.trim(),
        Moo: payload.Moo.trim(),
        Road: payload.Road.trim(),
        SubDistrict: payload.SubDistrict.trim(),
        District: payload.District.trim(),
        Province: payload.Province.trim(),
        PostalCode: sanitizeDigits(payload.PostalCode, 5),
        FatherName: payload.FatherName.trim(),
        FatherID: sanitizePersonID(payload.FatherID, 13),
        FatherOccupation: payload.FatherOccupation.trim(),
        FatherPhone: sanitizeDigits(payload.FatherPhone, 10),
        MotherName: payload.MotherName.trim(),
        MotherID: sanitizePersonID(payload.MotherID, 13),
        MotherOccupation: payload.MotherOccupation.trim(),
        MotherPhone: sanitizeDigits(payload.MotherPhone, 10),
        GuardianRelation: payload.GuardianRelation,
        GuardianName: payload.GuardianName.trim(),
        GuardianID: sanitizePersonID(payload.GuardianID, 13),
        GuardianOccupation: payload.GuardianOccupation.trim(),
        GuardianPhone: sanitizeDigits(payload.GuardianPhone, 10),
        Nickname: payload.Nickname?.trim() ?? existing.Nickname ?? '',
        StudentPhone: sanitizeDigits(payload.StudentPhone ?? existing.StudentPhone ?? '', 10),
        BirthPlaceJSON: payload.BirthPlaceJSON ?? existing.BirthPlaceJSON ?? '',
        HealthJSON: payload.HealthJSON ?? existing.HealthJSON ?? '',
        DisadvantageJSON: payload.DisadvantageJSON ?? existing.DisadvantageJSON ?? '',
        LivingTravelJSON: payload.LivingTravelJSON ?? existing.LivingTravelJSON ?? '',
        SiblingsJSON: payload.SiblingsJSON ?? existing.SiblingsJSON ?? '',
        FatherJSON: payload.FatherJSON ?? existing.FatherJSON ?? '',
        MotherJSON: payload.MotherJSON ?? existing.MotherJSON ?? '',
        FamilyJSON: payload.FamilyJSON ?? existing.FamilyJSON ?? '',
        GuardianJSON: payload.GuardianJSON ?? existing.GuardianJSON ?? '',
        CurrAddressJSON: payload.CurrAddressJSON ?? existing.CurrAddressJSON ?? '',
        SubmittedAt_S2: ts,
        Status_S2: 'รอตรวจสอบ',
        UpdatedAt: ts,
      };
      setStudents((prev) => prev.map((s) => (s.NationalID === cleanId ? updated : s)));
      return { ok: true, data: updated };
    },
    [configFlags.IS_OPEN_STEP2, verifyStudentDobMock]
  );

  // Action: submitStep3
  const submitStep3 = useCallback(
    async (payload: SubmitStep3Payload): Promise<ApiResult<StudentRecord>> => {
      if (!configFlags.IS_OPEN_STEP3) {
        return {
          ok: false,
          error: 'STEP_CLOSED',
          message: 'ขณะนี้ระบบปิดรับอัปโหลดหลักฐานเพิ่มเติม (ขั้นที่ 3) แล้ว',
        };
      }
      const cleanId = sanitizePersonID(payload.NationalID, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('submitStep3', {
            ...payload,
            NationalID: cleanId,
            BirthDateBE: normalizeBirthDateToBE(payload.BirthDateBE || ''),
          });
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อ GAS ไม่สำเร็จ',
          };
        }
      }
      await sleep(420);
      const dobCheck = verifyStudentDobMock(cleanId, payload.BirthDateBE || '');
      if (!dobCheck.ok || !dobCheck.data) return dobCheck;
      const existing = dobCheck.data;
      if (existing.Status_S1 !== 'ผ่านการตรวจสอบ') {
        return {
          ok: false,
          error: 'STEP1_REQUIRED',
          message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน จึงจะดำเนินการขั้นที่ 3 ได้',
        };
      }
      if (existing.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
        return {
          ok: false,
          error: 'NOT_ADMITTED',
          message: 'สงวนสิทธิ์เฉพาะผู้มีสถานะ "ผ่านการคัดเลือก (ตัวจริง)" เท่านั้น',
        };
      }
      if (existing.Status_S3 === 'ผ่านการตรวจสอบ') {
        return {
          ok: false,
          error: 'ALREADY_VERIFIED',
          message: 'เอกสารขั้นที่ 3 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้',
        };
      }

      const ts = nowTimestampString();
      const updated: StudentRecord = {
        ...existing,
        PorPor1FullURL: payload.PorPor1FullMeta ? payload.PorPor1FullMeta.dataUrl : existing.PorPor1FullURL,
        HouseRegURL: payload.HouseRegMeta ? payload.HouseRegMeta.dataUrl : existing.HouseRegURL,
        IDCardURL: payload.IDCardMeta ? payload.IDCardMeta.dataUrl : existing.IDCardURL,
        GuardianHouseRegURL: payload.GuardianHouseRegMeta
          ? payload.GuardianHouseRegMeta.dataUrl
          : existing.GuardianHouseRegURL || '',
        OtherDocURL: payload.OtherDocMeta ? payload.OtherDocMeta.dataUrl : existing.OtherDocURL,
        PorPor1FullMeta: payload.PorPor1FullMeta ?? existing.PorPor1FullMeta,
        HouseRegMeta: payload.HouseRegMeta ?? existing.HouseRegMeta,
        IDCardMeta: payload.IDCardMeta ?? existing.IDCardMeta,
        GuardianHouseRegMeta: payload.GuardianHouseRegMeta ?? existing.GuardianHouseRegMeta,
        OtherDocMeta: payload.OtherDocMeta ?? existing.OtherDocMeta,
        SubmittedAt_S3: ts,
        Status_S3: 'รอตรวจสอบ',
        UpdatedAt: ts,
      };
      setStudents((prev) => prev.map((s) => (s.NationalID === cleanId ? updated : s)));
      return { ok: true, data: updated };
    },
    [configFlags.IS_OPEN_STEP3, verifyStudentDobMock]
  );

  // Action: adminLogin
  const adminLogin = useCallback(
    async (
      username: string,
      password: string
    ): Promise<ApiResult<{ token: string; username: string; role: AdminRole }>> => {
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ token: string; username: string; role?: AdminRole }>>(
            'adminLogin',
            { username, password }
          );
          if (res.ok && res.data) {
            const resolvedRole: AdminRole = res.data.role === 'superadmin' ? 'superadmin' : 'staff';
            setAdminToken(res.data.token);
            setAdminUser(res.data.username);
            setAdminRole(resolvedRole);
            setFailedLoginAttempts(0);
            return {
              ok: true,
              data: { token: res.data.token, username: res.data.username, role: resolvedRole },
            };
          } else if (res.error === 'INVALID_CREDENTIALS') {
            setFailedLoginAttempts((n) => Math.min(MAX_LOGIN_ATTEMPTS, n + 1));
          } else if (res.error === 'RATE_LIMITED') {
            setFailedLoginAttempts(MAX_LOGIN_ATTEMPTS);
          }
          return { ok: false, error: res.error, message: res.message };
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เชื่อมต่อ GAS ไม่สำเร็จ',
          };
        }
      }
      await sleep(360);
      if (failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        return {
          ok: false,
          error: 'RATE_LIMITED',
          message: 'กรอกรหัสผ่านผิดเกิน 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว',
        };
      }

      const normalizedUser = username.trim().toLowerCase();
      const matched = mockAccounts.find(
        (acc) => acc.Username.toLowerCase() === normalizedUser && acc.Password === password
      );

      if (matched) {
        const token = `mock-jwt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        setAdminToken(token);
        setAdminUser(matched.Username);
        setAdminRole(matched.Role);
        setFailedLoginAttempts(0);
        setAdminLogs((prev) => [
          {
            Timestamp: nowTimestampString(),
            AdminUser: matched.Username,
            Action: 'adminLogin',
            TargetNationalID: '-',
            ChangedFieldsSummary: `เข้าสู่ระบบสำเร็จ (${matched.Role})`,
          },
          ...prev,
        ]);
        return { ok: true, data: { token, username: matched.Username, role: matched.Role } };
      }

      const nextCount = failedLoginAttempts + 1;
      setFailedLoginAttempts(nextCount);
      if (nextCount >= MAX_LOGIN_ATTEMPTS) {
        return {
          ok: false,
          error: 'RATE_LIMITED',
          message: 'กรอกรหัสผ่านผิดครบ 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว',
        };
      }
      return {
        ok: false,
        error: 'INVALID_CREDENTIALS',
        message: `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (เหลือโอกาส ${MAX_LOGIN_ATTEMPTS - nextCount} ครั้ง)`,
      };
    },
    [failedLoginAttempts, mockAccounts]
  );

  // Action: adminLogout
  const adminLogout = useCallback(async (): Promise<ApiResult<null>> => {
    if (!USE_MOCK_DATA) {
      try {
        await gasPost<ApiResult<null>>('adminLogout', {}, adminToken);
      } catch {
        // Always clear local session on logout
      }
      setAdminToken(null);
      setAdminUser(null);
      setAdminRole(null);
      setStudents([]);
      setAdminLogs([]);
      setAdminAccounts([]);
      return { ok: true, data: null };
    }
    await sleep(150);
    if (adminUser) {
      setAdminLogs((prev) => [
        {
          Timestamp: nowTimestampString(),
          AdminUser: adminUser,
          Action: 'adminLogout',
          TargetNationalID: '-',
          ChangedFieldsSummary: 'ออกจากระบบ',
        },
        ...prev,
      ]);
    }
    setAdminToken(null);
    setAdminUser(null);
    setAdminRole(null);
    return { ok: true, data: null };
  }, [adminUser, adminToken]);

  // Action: adminGetAll
  const adminGetAll = useCallback(async (): Promise<ApiResult<StudentRecord[]>> => {
    if (!adminToken) {
      return {
        ok: false,
        error: 'UNAUTHORIZED',
        message: 'กรุณาเข้าสู่ระบบผู้ดูแลก่อนเรียกดูข้อมูล',
      };
    }
    if (!USE_MOCK_DATA) {
      try {
        const res = await gasPost<
          ApiResult<{
            students: StudentRecord[];
            logs: AdminLogRecord[];
            config: SystemConfigFlags;
            role?: AdminRole;
          }>
        >('adminGetAll', {}, adminToken);
        if (res.ok && res.data) {
          setStudents(res.data.students);
          setAdminLogs(res.data.logs);
          if (res.data.config) {
            const nextConfig = res.data.config;
            setConfigFlags((prev) => ({ ...prev, ...nextConfig }));
          }
          if (res.data.role) {
            setAdminRole(res.data.role === 'superadmin' ? 'superadmin' : 'staff');
          }
          return { ok: true, data: res.data.students };
        }
        if (res.error === 'UNAUTHORIZED') {
          setAdminToken(null);
          setAdminUser(null);
          setAdminRole(null);
        }
        return { ok: false, error: res.error, message: res.message };
      } catch (err) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: err instanceof Error ? err.message : 'โหลดข้อมูลจาก GAS ไม่สำเร็จ',
        };
      }
    }
    await sleep(220);
    return { ok: true, data: students };
  }, [adminToken, students]);

  // Action: adminUpdateStudent (Partial Update + Instant Admin_Logs)
  const adminUpdateStudent = useCallback(
    async (
      nationalId: string,
      partial: Partial<StudentRecord>
    ): Promise<ApiResult<StudentRecord>> => {
      if (!adminToken) {
        return {
          ok: false,
          error: 'UNAUTHORIZED',
          message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<StudentRecord>>(
            'adminUpdateStudent',
            { nationalId, partial },
            adminToken
          );
          if (res.ok && res.data) {
            setStudents((prev) =>
              prev.map((s) => (s.NationalID === nationalId ? res.data! : s))
            );
            // Refresh logs silently
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) setAdminLogs(all.data.logs);
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'อัปเดตข้อมูลไม่สำเร็จ',
          };
        }
      }
      await sleep(340);
      const existing = students.find((s) => s.NationalID === nationalId);
      if (!existing) {
        return {
          ok: false,
          error: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลผู้สมัครนี้',
        };
      }

      const changes: string[] = [];
      (Object.keys(partial) as Array<keyof StudentRecord>).forEach((key) => {
        if (key === 'UpdatedAt' || key === 'NationalID') return;
        const oldVal = existing[key];
        const newVal = partial[key];
        if (newVal !== undefined && String(oldVal ?? '') !== String(newVal ?? '')) {
          changes.push(`${key}: ${String(oldVal || '(ว่าง)')} → ${String(newVal || '(ว่าง)')}`);
        }
      });

      const ts = nowTimestampString();
      const updated: StudentRecord = {
        ...existing,
        ...partial,
        NationalID: existing.NationalID,
        UpdatedAt: ts,
      };

      setStudents((prev) => prev.map((s) => (s.NationalID === nationalId ? updated : s)));

      if (changes.length > 0) {
        setAdminLogs((prev) => [
          {
            Timestamp: ts,
            AdminUser: adminUser || 'admin',
            Action: 'adminUpdateStudent',
            TargetNationalID: nationalId,
            ChangedFieldsSummary: changes.join(', '),
          },
          ...prev,
        ]);
      }

      return { ok: true, data: updated };
    },
    [adminToken, adminUser, students]
  );

  // Action: adminImportResults
  const adminImportResults = useCallback(
    async (
      rows: CsvResultRow[]
    ): Promise<ApiResult<{ updatedCount: number; skippedCount: number }>> => {
      if (!adminToken) {
        return {
          ok: false,
          error: 'UNAUTHORIZED',
          message: 'กรุณาเข้าสู่ระบบผู้ดูแลก่อนนำเข้าข้อมูล',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ updatedCount: number; skippedCount: number }>>(
            'adminImportResults',
            { rows },
            adminToken
          );
          if (res.ok) {
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) {
                setStudents(all.data.students);
                setAdminLogs(all.data.logs);
              }
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ',
          };
        }
      }
      await sleep(450);

      const validRows = rows.filter((r) => r.isValidId && r.existsInSystem);
      const validMap = new Map(validRows.map((r) => [r.NationalID, r]));
      const ts = nowTimestampString();

      let updatedCount = 0;
      const updatedIds: string[] = [];

      setStudents((prev) =>
        prev.map((student) => {
          const match = validMap.get(student.NationalID);
          if (!match) return student;
          updatedCount++;
          updatedIds.push(student.NationalID);
          return {
            ...student,
            AdmissionResult: match.AdmissionResult,
            AssignedTrack: match.AssignedTrack,
            AssignedRoom: match.AssignedRoom,
            ReserveRank: match.ReserveRank,
            ConfirmDeadline: match.ConfirmDeadline,
            UpdatedAt: ts,
          };
        })
      );

      if (validRows.length > 0) {
        setAdminLogs((prev) => [
          {
            Timestamp: ts,
            AdminUser: adminUser || 'admin',
            Action: 'adminImportResults',
            TargetNationalID: validRows.map((r) => r.NationalID).join(', '),
            ChangedFieldsSummary: `นำเข้าผลการคัดเลือกจำนวน ${validRows.length} รายการ (ข้าม ${rows.length - validRows.length} รายการ)`,
          },
          ...prev,
        ]);
      }

      return {
        ok: true,
        data: {
          updatedCount: validRows.length,
          skippedCount: rows.length - validRows.length,
        },
      };
    },
    [adminToken, adminUser]
  );

  // Action: adminListAdmins (Super Admin only)
  const adminListAdmins = useCallback(async (): Promise<ApiResult<AdminAccountRecord[]>> => {
    if (!adminToken) {
      return { ok: false, error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบใหม่' };
    }
    if (adminRole !== 'superadmin') {
      return { ok: false, error: 'FORBIDDEN', message: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหลักเท่านั้น' };
    }
    if (!USE_MOCK_DATA) {
      try {
        const res = await gasPost<ApiResult<AdminAccountRecord[]>>(
          'adminListAdmins',
          {},
          adminToken
        );
        if (res.ok && res.data) setAdminAccounts(res.data);
        return res;
      } catch (err) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: err instanceof Error ? err.message : 'โหลดรายชื่อบัญชีเจ้าหน้าที่ไม่สำเร็จ',
        };
      }
    }
    await sleep(180);
    const list = mockAccounts.map(({ Username, Role }) => ({ Username, Role }));
    setAdminAccounts(list);
    return { ok: true, data: list };
  }, [adminToken, adminRole, mockAccounts]);

  // Action: adminCreateStaff (Super Admin only)
  const adminCreateStaff = useCallback(
    async (username: string, password: string): Promise<ApiResult<AdminAccountRecord>> => {
      if (!adminToken) {
        return { ok: false, error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบใหม่' };
      }
      if (adminRole !== 'superadmin') {
        return { ok: false, error: 'FORBIDDEN', message: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหลักเท่านั้น' };
      }
      const cleanUser = username.trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,32}$/.test(cleanUser)) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข หรือ . _ - ความยาว 3–32 ตัว',
        };
      }
      if (password.length < 8) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<AdminAccountRecord>>(
            'adminCreateStaff',
            { username: cleanUser, password },
            adminToken
          );
          if (res.ok && res.data) {
            setAdminAccounts((prev) => [...prev, res.data!]);
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) setAdminLogs(all.data.logs);
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'สร้างบัญชี Staff ไม่สำเร็จ',
          };
        }
      }
      await sleep(240);
      if (mockAccounts.some((a) => a.Username.toLowerCase() === cleanUser)) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'มีชื่อผู้ใช้นี้อยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น',
        };
      }
      const newAcc: MockAccount = { Username: cleanUser, Role: 'staff', Password: password };
      setMockAccounts((prev) => [...prev, newAcc]);
      setAdminAccounts((prev) => [...prev, { Username: cleanUser, Role: 'staff' }]);
      setAdminLogs((prev) => [
        {
          Timestamp: nowTimestampString(),
          AdminUser: adminUser || 'admin',
          Action: 'adminCreateStaff',
          TargetNationalID: '-',
          ChangedFieldsSummary: `สร้างบัญชี Staff: ${cleanUser}`,
        },
        ...prev,
      ]);
      return { ok: true, data: { Username: cleanUser, Role: 'staff' } };
    },
    [adminToken, adminRole, adminUser, mockAccounts]
  );

  // Action: adminResetStaffPassword (Super Admin only)
  const adminResetStaffPassword = useCallback(
    async (username: string, password: string): Promise<ApiResult<{ Username: string }>> => {
      if (!adminToken) {
        return { ok: false, error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบใหม่' };
      }
      if (adminRole !== 'superadmin') {
        return { ok: false, error: 'FORBIDDEN', message: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหลักเท่านั้น' };
      }
      const cleanUser = username.trim().toLowerCase();
      if (password.length < 8) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ Username: string }>>(
            'adminResetStaffPassword',
            { username: cleanUser, password },
            adminToken
          );
          if (res.ok) {
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) setAdminLogs(all.data.logs);
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'รีเซ็ตรหัสผ่านไม่สำเร็จ',
          };
        }
      }
      await sleep(220);
      setMockAccounts((prev) =>
        prev.map((a) => (a.Username.toLowerCase() === cleanUser ? { ...a, Password: password } : a))
      );
      setAdminLogs((prev) => [
        {
          Timestamp: nowTimestampString(),
          AdminUser: adminUser || 'admin',
          Action: 'adminResetStaffPassword',
          TargetNationalID: '-',
          ChangedFieldsSummary: `รีเซ็ตรหัสผ่านบัญชี Staff: ${cleanUser}`,
        },
        ...prev,
      ]);
      return { ok: true, data: { Username: cleanUser } };
    },
    [adminToken, adminRole, adminUser]
  );

  // Action: adminDeleteStaff (Super Admin only)
  const adminDeleteStaff = useCallback(
    async (username: string): Promise<ApiResult<{ Username: string }>> => {
      if (!adminToken) {
        return { ok: false, error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบใหม่' };
      }
      if (adminRole !== 'superadmin') {
        return { ok: false, error: 'FORBIDDEN', message: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหลักเท่านั้น' };
      }
      const cleanUser = username.trim().toLowerCase();
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ Username: string }>>(
            'adminDeleteStaff',
            { username: cleanUser },
            adminToken
          );
          if (res.ok) {
            setAdminAccounts((prev) => prev.filter((a) => a.Username.toLowerCase() !== cleanUser));
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) setAdminLogs(all.data.logs);
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'ลบบัญชี Staff ไม่สำเร็จ',
          };
        }
      }
      await sleep(200);
      setMockAccounts((prev) => prev.filter((a) => a.Username.toLowerCase() !== cleanUser));
      setAdminAccounts((prev) => prev.filter((a) => a.Username.toLowerCase() !== cleanUser));
      setAdminLogs((prev) => [
        {
          Timestamp: nowTimestampString(),
          AdminUser: adminUser || 'admin',
          Action: 'adminDeleteStaff',
          TargetNationalID: '-',
          ChangedFieldsSummary: `ลบบัญชี Staff: ${cleanUser}`,
        },
        ...prev,
      ]);
      return { ok: true, data: { Username: cleanUser } };
    },
    [adminToken, adminRole, adminUser]
  );

  // Action: adminChangeOwnPassword
  const adminChangeOwnPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<ApiResult<{ Username: string }>> => {
      if (!adminToken || !adminUser) {
        return { ok: false, error: 'UNAUTHORIZED', message: 'กรุณาเข้าสู่ระบบใหม่' };
      }
      if (newPassword.length < 8) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
        };
      }
      if (newPassword === currentPassword) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ Username: string }>>(
            'adminChangeOwnPassword',
            { currentPassword, newPassword },
            adminToken
          );
          if (res.ok) {
            void gasPost<
              ApiResult<{
                students: StudentRecord[];
                logs: AdminLogRecord[];
                config: SystemConfigFlags;
              }>
            >('adminGetAll', {}, adminToken).then((all) => {
              if (all.ok && all.data) setAdminLogs(all.data.logs);
            });
          }
          return res;
        } catch (err) {
          return {
            ok: false,
            error: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ',
          };
        }
      }
      await sleep(220);
      const current = mockAccounts.find(
        (a) => a.Username.toLowerCase() === adminUser.toLowerCase()
      );
      if (!current || current.Password !== currentPassword) {
        return {
          ok: false,
          error: 'INVALID_CREDENTIALS',
          message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
        };
      }
      setMockAccounts((prev) =>
        prev.map((a) =>
          a.Username.toLowerCase() === adminUser.toLowerCase()
            ? { ...a, Password: newPassword }
            : a
        )
      );
      setAdminLogs((prev) => [
        {
          Timestamp: nowTimestampString(),
          AdminUser: adminUser,
          Action: 'adminChangeOwnPassword',
          TargetNationalID: '-',
          ChangedFieldsSummary: 'เปลี่ยนรหัสผ่านบัญชีตนเองเรียบร้อย',
        },
        ...prev,
      ]);
      return { ok: true, data: { Username: adminUser } };
    },
    [adminToken, adminUser, mockAccounts]
  );

  return (
    <MockStoreContext.Provider
      value={{
        viewMode,
        setViewMode,
        studentTab,
        setStudentTab,
        prefillNationalId,
        setPrefillNationalId,
        prefillBirthDateBE,
        setPrefillBirthDateBE,
        jumpToStudentTabWithId,
        configFlags,
        toggleConfigFlag,
        adminUpdateConfigFlags,
        students,
        adminLogs,
        adminToken,
        adminUser,
        adminRole,
        adminAccounts,
        failedLoginAttempts,
        maxLoginAttempts: MAX_LOGIN_ATTEMPTS,
        resetMockData,
        checkStatus,
        verifyStudentAccess,
        getApplicationSlip,
        getStudentById,
        submitStep1,
        submitStep2,
        submitStep3,
        adminLogin,
        adminLogout,
        adminGetAll,
        adminUpdateStudent,
        adminImportResults,
        adminListAdmins,
        adminCreateStaff,
        adminResetStaffPassword,
        adminDeleteStaff,
        adminChangeOwnPassword,
      }}
    >
      {children}
    </MockStoreContext.Provider>
  );
};

export function useMockStore(): MockStoreContextValue {
  const ctx = useContext(MockStoreContext);
  if (!ctx) {
    throw new Error('useMockStore must be used inside MockStoreProvider');
  }
  return ctx;
}
