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

/**
 * ส่งคำขอ POST แบบ text/plain เพื่อหลีกเลี่ยง CORS Preflight (OPTIONS) ของ Google Apps Script
 * ทำให้วางหน้าเว็บบน GitHub Pages / Vercel / Netlify ฟรีได้ทันทีโดยไม่ติด CORS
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

  const response = await fetch(GAS_WEB_APP_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`เชื่อมต่อ Google Apps Script ไม่สำเร็จ (HTTP ${response.status})`);
  }

  return (await response.json()) as T;
}
