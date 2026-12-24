export { USE_MOCK_DATA } from './config';

export const SEED_TEST_IDS = [
  '1100400123456',
  '1100400999999',
  '1100400888888',
] as const;

export type StepStatus =
  | 'ยังไม่ได้ดำเนินการ'
  | 'รอตรวจสอบ'
  | 'ต้องแก้ไขเอกสาร'
  | 'ผ่านการตรวจสอบ';

export type AdmissionResultStatus =
  | 'รอประกาศผล'
  | 'ผ่านการคัดเลือก (ตัวจริง)'
  | 'ตัวสำรอง'
  | 'ไม่ผ่านการคัดเลือก';

export type DocTypeOption = 'ปพ.1' | 'ปพ.7';
export type LevelOption = 'ม.1' | 'ม.4';
export type ViewMode = 'student' | 'admin';
export type StudentTab = 'status' | 'step1' | 'step2' | 'step3';

export interface SystemConfigFlags {
  IS_OPEN_STEP1: boolean;
  IS_OPEN_STEP2: boolean;
  IS_OPEN_STEP3: boolean;
  IS_OPEN_RESULT: boolean;
}

export interface UploadedFileMeta {
  fileName: string;
  dataUrl: string;
  originalSizeKB?: number;
  compressedSizeKB?: number;
  uploadedAt: string;
}

export interface StudentRecord {
  // Core / Step 1
  NationalID: string;
  Prefix: string;
  FirstName: string;
  LastName: string;
  BirthDate: string;
  Gender: string;
  Level: LevelOption;
  ApplyType: string;
  TrackChoice: string;
  Phone: string;
  PrevSchool: string;
  GPAX: string;
  DocType: DocTypeOption;
  PhotoURL: string;
  DocURL: string;
  SpecialDocURL: string;
  PhotoMeta?: UploadedFileMeta;
  DocMeta?: UploadedFileMeta;
  SpecialDocMeta?: UploadedFileMeta;
  ConsentPDPA: boolean;
  SubmittedAt_S1: string;
  Status_S1: StepStatus;
  Remark_S1: string;

  // Step 2 (text-only DMC & parent/guardian info)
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
  SubmittedAt_S2: string;
  Status_S2: StepStatus;
  Remark_S2: string;

  // Step 3 (additional document uploads)
  PorPor1FullURL: string;
  HouseRegURL: string;
  IDCardURL: string;
  OtherDocURL: string;
  PorPor1FullMeta?: UploadedFileMeta;
  HouseRegMeta?: UploadedFileMeta;
  IDCardMeta?: UploadedFileMeta;
  OtherDocMeta?: UploadedFileMeta;
  SubmittedAt_S3: string;
  Status_S3: StepStatus;
  Remark_S3: string;

  // Admission Result
  AdmissionResult: AdmissionResultStatus;
  AssignedTrack: string;
  AssignedRoom: string;
  ReserveRank: string;
  ConfirmDeadline: string;

  // Metadata
  ApplicationNo: string;
  UpdatedAt: string;
}

export interface AdminLogRecord {
  Timestamp: string;
  AdminUser: string;
  Action: string;
  TargetNationalID: string;
  ChangedFieldsSummary: string;
}

export type ApiErrorCode =
  | 'INVALID_ID'
  | 'NOT_FOUND'
  | 'STEP1_REQUIRED'
  | 'STEP_CLOSED'
  | 'NOT_ADMITTED'
  | 'RATE_LIMITED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_DOB'
  | 'ALREADY_VERIFIED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'SERVER_BUSY';

export type AdminRole = 'superadmin' | 'staff';

export interface AdminAccountRecord {
  Username: string;
  Role: AdminRole;
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: ApiErrorCode;
  message?: string;
}

export interface StatusCheckResponse {
  NationalID: string;
  ApplicationNo: string;
  MaskedName: string;
  Prefix: string;
  Level: LevelOption;
  ApplyType: string;
  TrackChoice: string;
  SubmittedAt_S1: string;
  Status_S1: StepStatus;
  Remark_S1: string;
  Status_S2: StepStatus;
  Remark_S2: string;
  Status_S3: StepStatus;
  Remark_S3: string;
  IS_OPEN_RESULT: boolean;
  AdmissionResult?: AdmissionResultStatus;
  AssignedTrack?: string;
  AssignedRoom?: string;
  ReserveRank?: string;
  ConfirmDeadline?: string;
  UpdatedAt: string;
}

export interface CsvResultRow {
  rowNumber: number;
  NationalID: string;
  AdmissionResult: AdmissionResultStatus;
  AssignedTrack: string;
  AssignedRoom: string;
  ReserveRank: string;
  ConfirmDeadline: string;
  isValidId: boolean;
  isSeedTestId: boolean;
  existsInSystem: boolean;
  validationMessage: string;
}

export const PREFIX_OPTIONS = ['ด.ช.', 'ด.ญ.', 'นาย', 'นางสาว'];

export const APPLY_TYPES_M1 = [
  'ในเขตพื้นที่บริการ',
  'นอกเขตพื้นที่บริการ',
  'ความสามารถพิเศษ',
  'โควตา/ห้องเรียนพิเศษ',
];

export const APPLY_TYPES_M4 = [
  'โควตานักเรียนเดิม ม.3',
  'ห้องเรียนทั่วไป (สอบคัดเลือก)',
  'ความสามารถพิเศษ',
  'เงื่อนไขพิเศษ',
];

export const TRACK_OPTIONS_M1 = [
  'ห้องเรียนพิเศษ (SMTE)',
  'ห้องเรียนทั่วไป (วิทย์-คณิต)',
  'ห้องเรียนทั่วไป (ภาษา)',
];

export const TRACK_OPTIONS_M4 = [
  'วิทย์-คณิต',
  'ศิลป์-คำนวณ',
  'ศิลป์-ภาษา (อังกฤษ-จีน)',
  'ศิลป์-ทั่วไป (เทคโนโลยีดิจิทัล)',
];

export const STEP_STATUS_OPTIONS: StepStatus[] = [
  'ยังไม่ได้ดำเนินการ',
  'รอตรวจสอบ',
  'ต้องแก้ไขเอกสาร',
  'ผ่านการตรวจสอบ',
];

export const ADMISSION_RESULT_OPTIONS: AdmissionResultStatus[] = [
  'รอประกาศผล',
  'ผ่านการคัดเลือก (ตัวจริง)',
  'ตัวสำรอง',
  'ไม่ผ่านการคัดเลือก',
];

export const BLOOD_GROUP_OPTIONS = ['A', 'B', 'AB', 'O', 'ไม่ทราบ'];
export const RELIGION_OPTIONS = ['พุทธ', 'อิสลาม', 'คริสต์', 'ฮินดู', 'ซิกข์', 'อื่นๆ'];
export const GUARDIAN_RELATION_OPTIONS = ['บิดา', 'มารดา', 'ปู่/ย่า', 'ตา/ยาย', 'ลุง/ป้า/น้า/อา', 'ผู้ปกครองอื่น'];

export const SCHOOL_INFO = {
  name: 'โรงเรียนขาณุวิทยา',
  district: 'อำเภอขาณุวรลักษบุรี จังหวัดกำแพงเพชร',
  affiliation: 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษากำแพงเพชร',
  academicYear: '2569',
  phone: '055-771-145',
  website: 'www.kanu.ac.th',
};
