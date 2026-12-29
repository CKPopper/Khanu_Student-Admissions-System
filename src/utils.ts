import {
  ADMISSION_RESULT_OPTIONS,
  AdmissionResultStatus,
  CsvResultRow,
  SEED_TEST_IDS,
  StudentRecord,
  USE_MOCK_DATA,
} from './types';

/**
 * Strip non-digit characters from numeric input.
 */
export function sanitizeDigits(value: string, maxLen = 13): string {
  return value.replace(/\D/g, '').slice(0, maxLen);
}

/**
 * Sanitize personal ID supporting:
 * - Thai 13-digit ID (digits only)
 * - G-Code (leading G/g normalized to uppercase G + up to 12 digits)
 * - Stateless ID (leading 00 + up to 11 digits)
 */
export function sanitizePersonID(value: string, maxLen = 13): string {
  const trimmed = String(value || '').trim().toUpperCase();
  if (trimmed.startsWith('G')) {
    const restDigits = trimmed.slice(1).replace(/\D/g, '');
    return `G${restDigits}`.slice(0, maxLen);
  }
  return trimmed.replace(/\D/g, '').slice(0, maxLen);
}

/**
 * Format 13-char Thai National ID / G-Code / 00-prefix ID as X-XXXX-XXXXX-XX-X for display.
 */
export function formatThaiID(id: string): string {
  const normalized = sanitizePersonID(id, 13);
  if (normalized.length !== 13) return id;
  return `${normalized[0]}-${normalized.slice(1, 5)}-${normalized.slice(5, 10)}-${normalized.slice(10, 12)}-${normalized[12]}`;
}

/**
 * Real Thai 13-digit National ID checksum formula:
 * Sum(d[i] * (13 - i)) for i = 0..11; checkDigit = (11 - (sum % 11)) % 10
 */
export function validateThaiIDChecksum(id: string): boolean {
  const digits = id.replace(/\D/g, '');
  if (!/^\d{13}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(digits[12]);
}

/**
 * Validates all 3 supported ID formats:
 * a) Thai ID: 13 digits passing standard checksum
 * b) G-Code: uppercase G + 12 digits (13 chars total)
 * c) Stateless: 00 + 11 digits (13 digits total)
 */
export function validatePersonID(id: string): {
  valid: boolean;
  kind?: 'thai' | 'gcode' | 'stateless';
  normalized: string;
} {
  const normalized = sanitizePersonID(id, 13);
  if (/^G\d{12}$/.test(normalized)) {
    return { valid: true, kind: 'gcode', normalized };
  }
  if (/^00\d{11}$/.test(normalized)) {
    return { valid: true, kind: 'stateless', normalized };
  }
  if (/^\d{13}$/.test(normalized) && validateThaiIDChecksum(normalized)) {
    return { valid: true, kind: 'thai', normalized };
  }
  return { valid: false, normalized };
}

export function isSeedTestID(id: string): boolean {
  return (SEED_TEST_IDS as readonly string[]).includes(id.replace(/\D/g, ''));
}

/**
 * Validates Thai ID checksum, G-Code (G + 12 digits), or stateless ID (00 + 11 digits).
 * Also allows seed test IDs when USE_MOCK_DATA is true (local prototype preview).
 */
export function isValidThaiIDForApp(id: string): boolean {
  const normalized = sanitizePersonID(id, 13);
  if (normalized.length !== 13) return false;
  if (USE_MOCK_DATA && isSeedTestID(normalized)) return true;
  return validatePersonID(normalized).valid;
}

/**
 * Masks Thai first and last name for PDPA compliance on public status check.
 * Example: ด.ช. กิตติพงศ์ ใจดี -> ด.ช. ก**** ใจ***
 */
export function maskNamePDPA(prefix: string, firstName: string, lastName: string): string {
  const cleanFirst = firstName.trim();
  const cleanLast = lastName.trim();

  const maskWord = (word: string, keepChars: number) => {
    if (!word) return '';
    const chars = Array.from(word);
    if (chars.length <= keepChars) return chars[0] + '***';
    return chars.slice(0, keepChars).join('') + '*'.repeat(Math.min(4, Math.max(3, chars.length - keepChars)));
  };

  const maskedFirst = maskWord(cleanFirst, 1);
  const maskedLast = maskWord(cleanLast, 2);
  return [prefix.trim(), maskedFirst, maskedLast].filter(Boolean).join(' ');
}

/**
 * Escapes any value safely for CSV cells and prevents formula injection.
 */
export function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  const trimmedStart = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(trimmedStart)) {
    return `"${trimmedStart.replace(/"/g, '""')}"`;
  }
  return trimmedStart;
}

/**
 * Exports students array to UTF-8 BOM CSV so Thai characters open cleanly in Excel.
 */
export function exportStudentsToCSV(students: StudentRecord[]): void {
  const headers = [
    'ApplicationNo',
    'NationalID',
    'Prefix',
    'FirstName',
    'LastName',
    'BirthDate',
    'Gender',
    'Ethnicity',
    'Level',
    'ApplyType',
    'TrackChoice',
    'TrackChoice2',
    'TrackChoice3',
    'TrackChoice4',
    'Phone',
    'PrevSchool',
    'PrevSchoolProvince',
    'GPAX',
    'DocType',
    'Status_S1',
    'Remark_S1',
    'NameEN',
    'Nationality',
    'Religion',
    'BloodGroup',
    'MedicalAllergy',
    'HouseCode',
    'HouseNo',
    'Moo',
    'Road',
    'SubDistrict',
    'District',
    'Province',
    'PostalCode',
    'FatherName',
    'FatherPhone',
    'MotherName',
    'MotherPhone',
    'GuardianName',
    'GuardianRelation',
    'GuardianPhone',
    'Status_S2',
    'Remark_S2',
    'Status_S3',
    'Remark_S3',
    'AdmissionResult',
    'AssignedTrack',
    'AssignedRoom',
    'ReserveRank',
    'ConfirmDeadline',
    'UpdatedAt',
  ];

  const rows = students.map((s) =>
    headers.map((key) => csvEscape((s as unknown as Record<string, unknown>)[key])).join(',')
  );

  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const nowStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `kanu_admissions_${nowStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads a sample CSV file for testing adminImportResults.
 */
export function downloadSampleResultCSV(): void {
  const bom = '\uFEFF';
  const lines = [
    'NationalID,AdmissionResult,AssignedTrack,AssignedRoom,ReserveRank,ConfirmDeadline',
    '1100400123456,ผ่านการคัดเลือก (ตัวจริง),วิทย์-คณิต,ม.4/1,,2027-04-05',
    '1100400999999,ตัวสำรอง,ศิลป์-คำนวณ,,3,2027-04-08',
    '1100400888888,ไม่ผ่านการคัดเลือก,,,,',
    '1234567890123,ผ่านการคัดเลือก (ตัวจริง),วิทย์-คณิต,ม.4/2,,2027-04-05',
  ];
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'sample_admission_results.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Parses a single CSV line honoring quoted commas.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses admission results CSV text and validates every row against Thai 13-digit checksum
 * and existing student records.
 */
export function parseResultsCSV(
  csvText: string,
  existingIDs: Set<string>
): { rows: CsvResultRow[]; error?: string } {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { rows: [], error: 'ไม่พบข้อมูลในไฟล์ CSV' };
  }

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { rows: [], error: 'ไฟล์ CSV ต้องมีแถวหัวคอลัมน์และข้อมูลอย่างน้อย 1 แถว' };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const idx = (name: string) =>
    headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const idIdx = idx('NationalID');
  const resIdx = idx('AdmissionResult');
  const trackIdx = idx('AssignedTrack');
  const roomIdx = idx('AssignedRoom');
  const rankIdx = idx('ReserveRank');
  const deadlineIdx = idx('ConfirmDeadline');

  if (idIdx === -1 || resIdx === -1) {
    return {
      rows: [],
      error: 'ไม่พบคอลัมน์จำเป็น: ต้องมี NationalID และ AdmissionResult',
    };
  }

  const rows: CsvResultRow[] = lines.slice(1).map((line, i) => {
    const cols = parseCsvLine(line);
    const rawId = sanitizePersonID(cols[idIdx] ?? '', 13);
    const rawResult = (cols[resIdx] ?? '').trim();
    const isSeed = isSeedTestID(rawId);
    const check = validatePersonID(rawId);
    const realValid = check.valid;
    const isValidId = rawId.length === 13 && (realValid || (USE_MOCK_DATA && isSeed));
    const existsInSystem = existingIDs.has(rawId);
    const isValidResult = (ADMISSION_RESULT_OPTIONS as readonly string[]).includes(rawResult);

    let validationMessage = 'พร้อมนำเข้า';
    if (rawId.length !== 13) {
      validationMessage = 'เลขประจำตัวไม่ครบ 13 ตัวอักษร';
    } else if (!isValidId) {
      validationMessage = 'รูปแบบเลขบัตรไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, G + 12 หลัก หรือ 00 + 11 หลัก)';
    } else if (!existsInSystem) {
      validationMessage = 'ไม่พบเลขประจำตัวนี้ในระบบ';
    } else if (!isValidResult) {
      validationMessage = 'ค่า AdmissionResult ไม่ตรงสเปก';
    } else if (isSeed && !realValid) {
      validationMessage = 'รหัสทดสอบระบบ (Seed ID)';
    }

    return {
      rowNumber: i + 2,
      NationalID: rawId,
      AdmissionResult: (isValidResult ? rawResult : 'รอประกาศผล') as AdmissionResultStatus,
      AssignedTrack: trackIdx >= 0 ? (cols[trackIdx] ?? '').trim() : '',
      AssignedRoom: roomIdx >= 0 ? (cols[roomIdx] ?? '').trim() : '',
      ReserveRank: rankIdx >= 0 ? (cols[rankIdx] ?? '').trim() : '',
      ConfirmDeadline: deadlineIdx >= 0 ? (cols[deadlineIdx] ?? '').trim() : '',
      isValidId: isValidId && isValidResult,
      isSeedTestId: isSeed,
      existsInSystem,
      validationMessage,
    };
  });

  return { rows };
}

const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB (สอดคล้องกับเพดานฝั่ง Google Apps Script)
const MAX_DECODED_IMAGE_BYTES = 1 * 1024 * 1024; // 1 MB หลังบีบอัด
const DEFAULT_MAX_TOTAL_UPLOAD_MB = 7;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
    reader.readAsDataURL(file);
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.round((base64.length * 3) / 4);
}

/**
 * Validates combined decoded size of uploaded files against the per-request budget
 * to avoid oversized JSON payloads hitting GAS timeouts or Drive quota spikes.
 */
export function validateTotalUploadSize(
  metas: Array<{ dataUrl?: string } | undefined | null>,
  maxTotalMB = DEFAULT_MAX_TOTAL_UPLOAD_MB
): { ok: boolean; totalMB: number; message?: string } {
  const maxBytes = maxTotalMB * 1024 * 1024;
  let totalBytes = 0;
  for (const meta of metas) {
    if (meta && meta.dataUrl && meta.dataUrl.startsWith('data:')) {
      totalBytes += estimateBase64Bytes(meta.dataUrl);
    }
  }
  const totalMB = Math.round((totalBytes / (1024 * 1024)) * 100) / 100;
  if (totalBytes > maxBytes) {
    return {
      ok: false,
      totalMB,
      message: `ขนาดไฟล์รวมกัน ${totalMB.toFixed(2)} MB เกินเพดาน ${maxTotalMB} MB ต่อครั้ง แนะนำถ่ายรูปหน้าเอกสารแทน PDF (ระบบย่อขนาดให้อัตโนมัติ)`,
    };
  }
  return { ok: true, totalMB };
}

/**
 * Compresses images client-side via HTML5 Canvas.
 * Reads real PDF files (up to 2 MB) as Data URLs so Google Apps Script uploads them to Google Drive.
 */
export async function compressImageWithCanvas(
  file: File,
  maxDimension = 1000,
  quality = 0.72
): Promise<{
  fileName: string;
  dataUrl: string;
  originalSizeKB: number;
  compressedSizeKB: number;
}> {
  const originalSizeKB = Math.max(1, Math.round(file.size / 1024));
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!file.type.startsWith('image/')) {
    if (!isPdf) {
      throw new Error('รองรับเฉพาะไฟล์รูปภาพ (JPG/PNG) และไฟล์ PDF เท่านั้น');
    }
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('ขนาดไฟล์ PDF ใหญ่เกิน 2 MB กรุณาย่อไฟล์ก่อนอัปโหลด');
    }
    const dataUrl = await readFileAsDataUrl(file);
    return {
      fileName: file.name,
      dataUrl,
      originalSizeKB,
      compressedSizeKB: originalSizeKB,
    };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถสร้าง Canvas สำหรับบีบอัดรูปได้'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const compressedBytes = estimateBase64Bytes(dataUrl);
        if (compressedBytes > MAX_DECODED_IMAGE_BYTES) {
          reject(new Error('ขนาดไฟล์รูปภาพหลังบีบอัดยังใหญ่เกิน 1 MB กรุณาลดความละเอียดรูปภาพ'));
          return;
        }
        const compressedSizeKB = Math.max(1, Math.round(compressedBytes / 1024));
        resolve({
          fileName: file.name,
          dataUrl,
          originalSizeKB,
          compressedSizeKB,
        });
      };
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้องหรือเสียหาย'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
    reader.readAsDataURL(file);
  });
}

/**
 * Formats ISO date/timestamp cleanly in Thai Buddhist Era style.
 */
export function formatThaiDateTime(isoString?: string): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatThaiDateOnly(dateStr?: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

/**
 * Normalizes a birth date string (ISO YYYY-MM-DD, DD/MM/YYYY CE/BE, DDMMYYYY, or Date string)
 * into canonical Thai Buddhist Era format: DD/MM/YYYY (พ.ศ.). Returns '' if invalid.
 */
export function normalizeBirthDateToBE(raw?: string): string {
  if (!raw) return '';
  const text = String(raw).trim();
  if (!text) return '';

  const toCanonical = (day: number, month: number, year: number): string => {
    if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return '';
    if (month < 1 || month > 12 || day < 1 || day > 31) return '';
    const yearBE = year < 2400 ? year + 543 : year;
    const yearCE = yearBE - 543;
    if (yearCE < 1900 || yearCE > 2100) return '';
    const checkDate = new Date(Date.UTC(yearCE, month - 1, day));
    if (
      checkDate.getUTCFullYear() !== yearCE ||
      checkDate.getUTCMonth() !== month - 1 ||
      checkDate.getUTCDate() !== day
    ) {
      return '';
    }
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${String(yearBE)}`;
  };

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return toCanonical(Number(isoMatch[3]), Number(isoMatch[2]), Number(isoMatch[1]));
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return toCanonical(Number(dmyMatch[1]), Number(dmyMatch[2]), Number(dmyMatch[3]));
  }

  // DDMMYYYY digits only
  const digits = text.replace(/\D/g, '');
  if (digits.length === 8) {
    return toCanonical(
      Number(digits.slice(0, 2)),
      Number(digits.slice(2, 4)),
      Number(digits.slice(4, 8))
    );
  }

  // Fallback for standard Date string
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return toCanonical(parsed.getDate(), parsed.getMonth() + 1, parsed.getFullYear());
  }

  return '';
}

/**
 * Formats user input digits into DD/MM/YYYY (auto-inserts slashes up to 8 digits).
 */
export function formatBirthDateBEInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function nowTimestampString(): string {
  return new Date().toISOString();
}
