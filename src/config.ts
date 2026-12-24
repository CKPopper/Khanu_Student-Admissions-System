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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelayMs(attempt: number): number {
  return BASE_RETRY_DELAY_MS * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
}

/**
 * ส่งคำขอ POST แบบ text/plain เพื่อหลีกเลี่ยง CORS Preflight (OPTIONS) ของ Google Apps Script
 * ทำให้วางหน้าเว็บบน GitHub Pages / Vercel / Netlify ฟรีได้ทันทีโดยไม่ติด CORS
 * พร้อมระบบลองส่งใหม่อัตโนมัติแบบหน่วงเวลา (Exponential Backoff + Jitter) เมื่อเซิร์ฟเวอร์มีผู้ใช้งานพร้อมกันจำนวนมาก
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

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_GAS_RETRIES; attempt++) {
    try {
      const response = await fetch(GAS_WEB_APP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: serializedBody,
        redirect: 'follow',
      });

      if (!response.ok) {
        const retryableHttp = response.status === 429 || response.status >= 500;
        if (retryableHttp && attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
        throw new Error(
          retryableHttp
            ? 'ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : `เชื่อมต่อ Google Apps Script ไม่สำเร็จ (HTTP ${response.status})`
        );
      }

      const rawText = await response.text();
      let parsed: T;
      try {
        parsed = JSON.parse(rawText) as T;
      } catch {
        // กรณี GAS คืนหน้า HTML ชั่วคราวเมื่อชนเพดาน concurrent executions
        if (attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
        throw new Error(
          'ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
        );
      }

      const maybeApi = parsed as unknown as { ok?: boolean; error?: string };
      if (maybeApi && maybeApi.ok === false && maybeApi.error === 'SERVER_BUSY') {
        if (attempt < MAX_GAS_RETRIES) {
          await sleep(getRetryDelayMs(attempt));
          continue;
        }
      }

      return parsed;
    } catch (err) {
      lastError =
        err instanceof Error
          ? err
          : new Error('เกิดข้อผิดพลาดในการเชื่อมต่อกับ Google Apps Script');
      const isNetworkError = err instanceof TypeError;
      if (isNetworkError && attempt < MAX_GAS_RETRIES) {
        await sleep(getRetryDelayMs(attempt));
        continue;
      }
      if (!isNetworkError) {
        throw lastError;
      }
    }
  }

  throw (
    lastError ||
    new Error('ขณะนี้มีผู้ใช้งานระบบพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่อีกครั้ง')
  );
}
