export const GAS_WEB_APP_URL: string = (
  import.meta.env.VITE_GAS_WEB_APP_URL || ''
).trim();

/**
 * หากยังไม่ได้ตั้งค่า VITE_GAS_WEB_APP_URL ระบบจะทำงานในโหมดจำลอง (Mock Mode) อัตโนมัติ
 * เมื่อใส่ Web App URL จาก Google Apps Script แล้ว จะสลับไปเรียก Google Sheets/Drive จริงทันที
 */
export const USE_MOCK_DATA: boolean = !GAS_WEB_APP_URL;

export interface GasRequestBody {
  action: string;
  token?: string;
  payload?: Record<string, unknown>;
}

const MAX_GAS_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 1200;
const READ_TIMEOUT_MS = 30000;
const WRITE_TIMEOUT_MS = 60000;

const WRITE_TIMEOUT_ACTIONS = new Set([
  'submitStep1',
  'submitStep2',
  'submitStep3',
  'adminImportResults',
]);

// งานเขียน/อัปโหลดที่ไม่ควร retry อัตโนมัติเมื่อเน็ตหลุดหรือ timeout
// เพราะคำขอแรกอาจบันทึกข้อมูลหรืออัปโหลดไฟล์เข้า Drive สำเร็จไปแล้ว
const NON_IDEMPOTENT_WRITE_ACTIONS = new Set([
  'submitStep1',
  'submitStep2',
  'submitStep3',
]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelayMs(attempt: number): number {
  return BASE_RETRY_DELAY_MS * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
}

/**
 * ส่งคำขอ POST แบบ text/plain เพื่อหลีกเลี่ยง CORS Preflight (OPTIONS) ของ Google Apps Script
 * พร้อม Timeout (AbortController) และระบบลองส่งใหม่อย่างปลอดภัย (Exponential Backoff + Jitter)
 */
export async function gasPost<T>(
  action: string,
  payload?: Record<string, unknown>,
  token?: string | null
): Promise<T> {
  if (!GAS_WEB_APP_URL) {
    throw new Error('ยังไม่ได้ตั้งค่า VITE_GAS_WEB_APP_URL');
  }

  const body: GasRequestBody = {
    action,
    payload: payload || {},
    ...(token ? { token } : {}),
  };
  const serializedBody = JSON.stringify(body);
  const timeoutMs = WRITE_TIMEOUT_ACTIONS.has(action) ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS;
  const isNonIdempotentWrite = NON_IDEMPOTENT_WRITE_ACTIONS.has(action);

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_GAS_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(GAS_WEB_APP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: serializedBody,
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!response.ok) {
        const canRetryStatus =
          response.status === 429 || (!isNonIdempotentWrite && response.status >= 500);
        if (canRetryStatus && attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
        throw new Error(
          response.status === 429 || response.status >= 500
            ? isNonIdempotentWrite
              ? 'การส่งข้อมูลขัดข้องชั่วคราว กรุณาตรวจสอบสถานะการสมัครก่อนกดส่งซ้ำ'
              : 'ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : `เชื่อมต่อ Google Apps Script ไม่สำเร็จ (HTTP ${response.status})`
        );
      }

      const rawText = await response.text();
      let parsed: T;
      try {
        parsed = JSON.parse(rawText) as T;
      } catch {
        // กรณี GAS คืนหน้า HTML ชั่วคราวเมื่อชนเพดาน concurrent executions
        if (!isNonIdempotentWrite && attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
        throw new Error(
          isNonIdempotentWrite
            ? 'ระบบตอบกลับไม่สมบูรณ์ กรุณาตรวจสอบสถานะการสมัครก่อนกดส่งซ้ำ เพื่อป้องกันการบันทึกซ้ำ'
            : 'ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
        );
      }

      const maybeApi = parsed as unknown as { ok?: boolean; error?: string };
      if (maybeApi && maybeApi.ok === false && maybeApi.error === 'SERVER_BUSY') {
        // SERVER_BUSY เกิดจาก LockService ยังไม่ว่าง (ยังไม่ได้บันทึกข้อมูล) จึง retry ได้อย่างปลอดภัย
        if (attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
      }

      return parsed;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(
          isNonIdempotentWrite
            ? 'หมดเวลารอการตอบกลับ (60 วินาที) กรุณาตรวจสอบสถานะการสมัครก่อนกดส่งซ้ำ เพื่อป้องกันไฟล์หรือข้อมูลซ้ำ'
            : 'การเชื่อมต่อใช้เวลานานเกินกำหนด กรุณาลองใหม่อีกครั้ง'
        );
      }

      lastError =
        err instanceof Error
          ? err
          : new Error('เกิดข้อผิดพลาดในการเชื่อมต่อกับ Google Apps Script');
      const isNetworkError = err instanceof TypeError;
      if (isNetworkError && !isNonIdempotentWrite && attempt < MAX_GAS_RETRIES) {
        await sleep(getRetryDelayMs(attempt));
        continue;
      }
      if (isNetworkError && isNonIdempotentWrite) {
        throw new Error(
          'การเชื่อมต่อขาดหายระหว่างส่งข้อมูล กรุณาตรวจสอบสถานะการสมัครก่อนกดส่งซ้ำ เพื่อป้องกันการบันทึกซ้ำ'
        );
      }
      if (!isNetworkError) {
        throw lastError;
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  throw (
    lastError ||
    new Error('ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง')
  );
}
