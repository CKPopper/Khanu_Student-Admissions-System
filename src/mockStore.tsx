import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AdminLogRecord,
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
import {
  isValidThaiIDForApp,
  maskNamePDPA,
  nowTimestampString,
  sanitizeDigits,
} from './utils';

const ADMIN_TOKEN_KEY = 'kanu_mock_admin_token';
const ADMIN_ATTEMPTS_KEY = 'kanu_mock_admin_failed_attempts';
const ADMIN_USER_KEY = 'kanu_mock_admin_user';
const MAX_LOGIN_ATTEMPTS = 5;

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
      Level: 'ม.4',
      ApplyType: 'โควตานักเรียนเดิม ม.3',
      TrackChoice: 'วิทย์-คณิต',
      Phone: '089-412-5588',
      PrevSchool: 'โรงเรียนขาณุวิทยา',
      GPAX: '3.78',
      DocType: 'ปพ.1',
      PhotoURL: 'mock-doc://student-photo/1100400123456',
      DocURL: 'mock-doc://porpor1/1100400123456',
      SpecialDocURL: 'mock-doc://quota-cert/1100400123456',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-10T09:15:00.000Z',
      Status_S1: 'ผ่านการตรวจสอบ',
      Remark_S1: 'เอกสารครบถ้วนและชัดเจน',
      NameEN: '',
      Nationality: '',
      Religion: '',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '',
      Moo: '',
      Road: '',
      SubDistrict: '',
      District: '',
      Province: 'กำแพงเพชร',
      PostalCode: '',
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
      OtherDocURL: '',
      SubmittedAt_S3: '',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      Remark_S3: '',
      AdmissionResult: 'ผ่านการคัดเลือก (ตัวจริง)',
      AssignedTrack: 'วิทย์-คณิต',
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
      Level: 'ม.4',
      ApplyType: 'ห้องเรียนทั่วไป (สอบคัดเลือก)',
      TrackChoice: 'ศิลป์-คำนวณ',
      Phone: '081-904-3321',
      PrevSchool: 'โรงเรียนสลกบาตรวิทยา',
      GPAX: '3.25',
      DocType: 'ปพ.1',
      PhotoURL: 'mock-doc://student-photo/1100400999999',
      DocURL: 'mock-doc://porpor1-blur/1100400999999',
      SpecialDocURL: '',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-12T10:42:00.000Z',
      Status_S1: 'ต้องแก้ไขเอกสาร',
      Remark_S1: 'รูปถ่าย ปพ.1 ไม่ชัด กรุณาอัปโหลดใหม่',
      NameEN: '',
      Nationality: '',
      Religion: '',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '',
      Moo: '',
      Road: '',
      SubDistrict: '',
      District: '',
      Province: 'กำแพงเพชร',
      PostalCode: '',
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
      Level: 'ม.1',
      ApplyType: 'นอกเขตพื้นที่บริการ',
      TrackChoice: 'ห้องเรียนทั่วไป (วิทย์-คณิต)',
      Phone: '092-311-7745',
      PrevSchool: 'โรงเรียนอนุบาลขาณุวรลักษบุรี',
      GPAX: '3.12',
      DocType: 'ปพ.7',
      PhotoURL: 'mock-doc://student-photo/1100400888888',
      DocURL: 'mock-doc://porpor7/1100400888888',
      SpecialDocURL: '',
      ConsentPDPA: true,
      SubmittedAt_S1: '2026-12-14T15:05:00.000Z',
      Status_S1: 'รอตรวจสอบ',
      Remark_S1: '',
      NameEN: '',
      Nationality: '',
      Religion: '',
      BloodGroup: '',
      MedicalAllergy: '',
      ConsentSensitive: false,
      HouseNo: '',
      Moo: '',
      Road: '',
      SubDistrict: '',
      District: '',
      Province: 'กำแพงเพชร',
      PostalCode: '',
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
  Level: 'ม.1' | 'ม.4';
  ApplyType: string;
  TrackChoice: string;
  Phone: string;
  PrevSchool: string;
  GPAX: string;
  DocType: 'ปพ.1' | 'ปพ.7';
  PhotoMeta?: UploadedFileMeta;
  DocMeta?: UploadedFileMeta;
  SpecialDocMeta?: UploadedFileMeta;
  ConsentPDPA: boolean;
}

export interface SubmitStep2Payload {
  NationalID: string;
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
}

export interface SubmitStep3Payload {
  NationalID: string;
  PorPor1FullMeta?: UploadedFileMeta;
  HouseRegMeta?: UploadedFileMeta;
  IDCardMeta?: UploadedFileMeta;
  OtherDocMeta?: UploadedFileMeta;
}

interface MockStoreContextValue {
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  studentTab: StudentTab;
  setStudentTab: (tab: StudentTab) => void;
  prefillNationalId: string;
  setPrefillNationalId: (id: string) => void;
  jumpToStudentTabWithId: (tab: StudentTab, nationalId: string) => void;
  configFlags: SystemConfigFlags;
  toggleConfigFlag: (key: keyof SystemConfigFlags) => void;
  students: StudentRecord[];
  adminLogs: AdminLogRecord[];
  adminToken: string | null;
  adminUser: string | null;
  failedLoginAttempts: number;
  maxLoginAttempts: number;
  resetMockData: () => void;
  // Student actions
  checkStatus: (nationalId: string) => Promise<ApiResult<StatusCheckResponse>>;
  getStudentById: (nationalId: string) => StudentRecord | undefined;
  submitStep1: (payload: SubmitStep1Payload) => Promise<ApiResult<StudentRecord>>;
  submitStep2: (payload: SubmitStep2Payload) => Promise<ApiResult<StudentRecord>>;
  submitStep3: (payload: SubmitStep3Payload) => Promise<ApiResult<StudentRecord>>;
  // Admin actions
  adminLogin: (username: string, password: string) => Promise<ApiResult<{ token: string; username: string }>>;
  adminLogout: () => Promise<ApiResult<null>>;
  adminGetAll: () => Promise<ApiResult<StudentRecord[]>>;
  adminUpdateStudent: (
    nationalId: string,
    partial: Partial<StudentRecord>
  ) => Promise<ApiResult<StudentRecord>>;
  adminImportResults: (rows: CsvResultRow[]) => Promise<ApiResult<{ updatedCount: number; skippedCount: number }>>;
}

const MockStoreContext = createContext<MockStoreContextValue | null>(null);

export const MockStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('student');
  const [studentTab, setStudentTab] = useState<StudentTab>('status');
  const [prefillNationalId, setPrefillNationalId] = useState<string>('');
  const [configFlags, setConfigFlags] = useState<SystemConfigFlags>({
    IS_OPEN_STEP1: true,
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
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [adminUser, setAdminUser] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_USER_KEY);
    } catch {
      return null;
    }
  });
  const [failedLoginAttempts, setFailedLoginAttempts] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(ADMIN_ATTEMPTS_KEY);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    try {
      if (adminToken) {
        sessionStorage.setItem(ADMIN_TOKEN_KEY, adminToken);
      } else {
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [adminToken]);

  useEffect(() => {
    try {
      if (adminUser) {
        sessionStorage.setItem(ADMIN_USER_KEY, adminUser);
      } else {
        sessionStorage.removeItem(ADMIN_USER_KEY);
      }
    } catch {
      // Ignore storage failures
    }
  }, [adminUser]);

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
          setConfigFlags(res.data);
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
      const nextVal = !configFlags[key];
      setConfigFlags((prev) => ({ ...prev, [key]: nextVal }));
      if (!USE_MOCK_DATA && adminToken) {
        void gasPost<ApiResult<SystemConfigFlags>>(
          'adminUpdateConfig',
          { key, value: nextVal },
          adminToken
        ).then((res) => {
          if (res.ok && res.data) {
            setConfigFlags(res.data);
          }
        });
      }
    },
    [configFlags, adminToken]
  );

  const jumpToStudentTabWithId = useCallback((tab: StudentTab, nationalId: string) => {
    setPrefillNationalId(sanitizeDigits(nationalId, 13));
    setStudentTab(tab);
    setViewMode('student');
  }, []);

  const resetMockData = useCallback(() => {
    setStudents(createInitialSeedStudents());
    setAdminLogs(createInitialAdminLogs());
    setConfigFlags({
      IS_OPEN_STEP1: true,
      IS_OPEN_STEP2: true,
      IS_OPEN_STEP3: true,
      IS_OPEN_RESULT: true,
    });
    setFailedLoginAttempts(0);
    setPrefillNationalId('');
  }, []);

  const getStudentById = useCallback(
    (nationalId: string) => {
      const clean = sanitizeDigits(nationalId, 13);
      return students.find((s) => s.NationalID === clean);
    },
    [students]
  );

  // Action: checkStatus
  const checkStatus = useCallback(
    async (nationalId: string): Promise<ApiResult<StatusCheckResponse>> => {
      const clean = sanitizeDigits(nationalId, 13);
      if (!isValidThaiIDForApp(clean)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (ไม่ผ่านการตรวจสอบ Checksum 13 หลัก)',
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
      const cleanId = sanitizeDigits(payload.NationalID, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชน 13 หลักไม่ถูกต้องตามสูตร Checksum',
        };
      }
      if (!payload.ConsentPDPA) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'กรุณาติ๊กยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) ก่อนส่งใบสมัคร',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('submitStep1', {
            ...payload,
            NationalID: cleanId,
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
          Level: payload.Level,
          ApplyType: payload.ApplyType,
          TrackChoice: payload.TrackChoice,
          Phone: payload.Phone.trim(),
          PrevSchool: payload.PrevSchool.trim(),
          GPAX: payload.GPAX.trim(),
          DocType: payload.DocType,
          PhotoURL: payload.PhotoMeta ? payload.PhotoMeta.dataUrl : existing.PhotoURL,
          DocURL: payload.DocMeta ? payload.DocMeta.dataUrl : existing.DocURL,
          SpecialDocURL: payload.SpecialDocMeta ? payload.SpecialDocMeta.dataUrl : existing.SpecialDocURL,
          PhotoMeta: payload.PhotoMeta ?? existing.PhotoMeta,
          DocMeta: payload.DocMeta ?? existing.DocMeta,
          SpecialDocMeta: payload.SpecialDocMeta ?? existing.SpecialDocMeta,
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
          Level: payload.Level,
          ApplyType: payload.ApplyType,
          TrackChoice: payload.TrackChoice,
          Phone: payload.Phone.trim(),
          PrevSchool: payload.PrevSchool.trim(),
          GPAX: payload.GPAX.trim(),
          DocType: payload.DocType,
          PhotoURL: payload.PhotoMeta?.dataUrl || '',
          DocURL: payload.DocMeta?.dataUrl || '',
          SpecialDocURL: payload.SpecialDocMeta?.dataUrl || '',
          PhotoMeta: payload.PhotoMeta,
          DocMeta: payload.DocMeta,
          SpecialDocMeta: payload.SpecialDocMeta,
          ConsentPDPA: true,
          SubmittedAt_S1: ts,
          Status_S1: 'รอตรวจสอบ',
          Remark_S1: '',
          NameEN: '',
          Nationality: '',
          Religion: '',
          BloodGroup: '',
          MedicalAllergy: '',
          ConsentSensitive: false,
          HouseNo: '',
          Moo: '',
          Road: '',
          SubDistrict: '',
          District: '',
          Province: '',
          PostalCode: '',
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
    [students, configFlags.IS_OPEN_STEP1]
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
      const cleanId = sanitizeDigits(payload.NationalID, 13);
      if (!isValidThaiIDForApp(cleanId)) {
        return {
          ok: false,
          error: 'INVALID_ID',
          message: 'เลขประจำตัวประชาชนไม่ถูกต้อง',
        };
      }
      if (!USE_MOCK_DATA) {
        try {
          return await gasPost<ApiResult<StudentRecord>>('submitStep2', {
            ...payload,
            NationalID: cleanId,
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
      const existing = students.find((s) => s.NationalID === cleanId);
      if (!existing) {
        return {
          ok: false,
          error: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลการสมัครขั้นที่ 1 ในระบบ',
        };
      }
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
        FatherID: sanitizeDigits(payload.FatherID, 13),
        FatherOccupation: payload.FatherOccupation.trim(),
        FatherPhone: payload.FatherPhone.trim(),
        MotherName: payload.MotherName.trim(),
        MotherID: sanitizeDigits(payload.MotherID, 13),
        MotherOccupation: payload.MotherOccupation.trim(),
        MotherPhone: payload.MotherPhone.trim(),
        GuardianRelation: payload.GuardianRelation,
        GuardianName: payload.GuardianName.trim(),
        GuardianID: sanitizeDigits(payload.GuardianID, 13),
        GuardianOccupation: payload.GuardianOccupation.trim(),
        GuardianPhone: payload.GuardianPhone.trim(),
        SubmittedAt_S2: ts,
        Status_S2: 'รอตรวจสอบ',
        UpdatedAt: ts,
      };
      setStudents((prev) => prev.map((s) => (s.NationalID === cleanId ? updated : s)));
      return { ok: true, data: updated };
    },
    [students, configFlags.IS_OPEN_STEP2]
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
      const cleanId = sanitizeDigits(payload.NationalID, 13);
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
      const existing = students.find((s) => s.NationalID === cleanId);
      if (!existing) {
        return {
          ok: false,
          error: 'NOT_FOUND',
          message: 'ไม่พบข้อมูลการสมัครในระบบ',
        };
      }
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

      const ts = nowTimestampString();
      const updated: StudentRecord = {
        ...existing,
        PorPor1FullURL: payload.PorPor1FullMeta ? payload.PorPor1FullMeta.dataUrl : existing.PorPor1FullURL,
        HouseRegURL: payload.HouseRegMeta ? payload.HouseRegMeta.dataUrl : existing.HouseRegURL,
        IDCardURL: payload.IDCardMeta ? payload.IDCardMeta.dataUrl : existing.IDCardURL,
        OtherDocURL: payload.OtherDocMeta ? payload.OtherDocMeta.dataUrl : existing.OtherDocURL,
        PorPor1FullMeta: payload.PorPor1FullMeta ?? existing.PorPor1FullMeta,
        HouseRegMeta: payload.HouseRegMeta ?? existing.HouseRegMeta,
        IDCardMeta: payload.IDCardMeta ?? existing.IDCardMeta,
        OtherDocMeta: payload.OtherDocMeta ?? existing.OtherDocMeta,
        SubmittedAt_S3: ts,
        Status_S3: 'รอตรวจสอบ',
        UpdatedAt: ts,
      };
      setStudents((prev) => prev.map((s) => (s.NationalID === cleanId ? updated : s)));
      return { ok: true, data: updated };
    },
    [students, configFlags.IS_OPEN_STEP3]
  );

  // Action: adminLogin
  const adminLogin = useCallback(
    async (
      username: string,
      password: string
    ): Promise<ApiResult<{ token: string; username: string }>> => {
      if (!USE_MOCK_DATA) {
        try {
          const res = await gasPost<ApiResult<{ token: string; username: string }>>('adminLogin', {
            username,
            password,
          });
          if (res.ok && res.data) {
            setAdminToken(res.data.token);
            setAdminUser(res.data.username);
            setFailedLoginAttempts(0);
          } else if (res.error === 'INVALID_CREDENTIALS') {
            setFailedLoginAttempts((n) => Math.min(MAX_LOGIN_ATTEMPTS, n + 1));
          } else if (res.error === 'RATE_LIMITED') {
            setFailedLoginAttempts(MAX_LOGIN_ATTEMPTS);
          }
          return res;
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
          message: 'กรอกรหัสผ่านผิดเกิน 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว (RATE_LIMITED)',
        };
      }

      if (username.trim() === 'admin' && password === '1234') {
        const token = `mock-jwt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        setAdminToken(token);
        setAdminUser('admin');
        setFailedLoginAttempts(0);
        setAdminLogs((prev) => [
          {
            Timestamp: nowTimestampString(),
            AdminUser: 'admin',
            Action: 'adminLogin',
            TargetNationalID: '-',
            ChangedFieldsSummary: 'เข้าสู่ระบบจัดการรับสมัครสำเร็จ',
          },
          ...prev,
        ]);
        return { ok: true, data: { token, username: 'admin' } };
      }

      const nextCount = failedLoginAttempts + 1;
      setFailedLoginAttempts(nextCount);
      if (nextCount >= MAX_LOGIN_ATTEMPTS) {
        return {
          ok: false,
          error: 'RATE_LIMITED',
          message: 'กรอกรหัสผ่านผิดครบ 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว (RATE_LIMITED)',
        };
      }
      return {
        ok: false,
        error: 'INVALID_CREDENTIALS',
        message: `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (เหลือโอกาส ${MAX_LOGIN_ATTEMPTS - nextCount} ครั้ง)`,
      };
    },
    [failedLoginAttempts]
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
      setStudents([]);
      setAdminLogs([]);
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
          }>
        >('adminGetAll', {}, adminToken);
        if (res.ok && res.data) {
          setStudents(res.data.students);
          setAdminLogs(res.data.logs);
          if (res.data.config) setConfigFlags(res.data.config);
          return { ok: true, data: res.data.students };
        }
        if (res.error === 'UNAUTHORIZED') {
          setAdminToken(null);
          setAdminUser(null);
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

  return (
    <MockStoreContext.Provider
      value={{
        viewMode,
        setViewMode,
        studentTab,
        setStudentTab,
        prefillNationalId,
        setPrefillNationalId,
        jumpToStudentTabWithId,
        configFlags,
        toggleConfigFlag,
        students,
        adminLogs,
        adminToken,
        adminUser,
        failedLoginAttempts,
        maxLoginAttempts: MAX_LOGIN_ATTEMPTS,
        resetMockData,
        checkStatus,
        getStudentById,
        submitStep1,
        submitStep2,
        submitStep3,
        adminLogin,
        adminLogout,
        adminGetAll,
        adminUpdateStudent,
        adminImportResults,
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
