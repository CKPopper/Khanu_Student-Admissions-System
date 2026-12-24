# คู่มือเชื่อมต่อระบบกับ Google Apps Script (GAS) + GitHub Pages

ชุดโค้ดนี้รองรับทั้ง **โหมดจำลอง (Mock Mode)** และ **โหมดใช้งานจริงผ่าน Google Sheets/Drive (GAS Mode)** โดยสลับอัตโนมัติจากค่า `VITE_GAS_WEB_APP_URL`

---

## ขั้นตอนที่ 1: สร้าง Backend บน Google Apps Script
1. สร้าง **Google Sheet** ใหม่ ตั้งชื่อเช่น `ระบบรับสมัครนักเรียน ขาณุวิทยา 2569`
2. ไปที่เมนู **ส่วนขยาย (Extensions) → Apps Script**
3. ลบโค้ดเดิมใน `Code.gs` แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `/gas/Code.gs` ไปวางแล้วกด **บันทึก (Save)**
4. เลือกฟังก์ชัน **`setupSheets`** ที่แถบด้านบนแล้วกด **Run** (ระบบจะขออนุญาตเข้าถึง Sheets/Drive ในครั้งแรก ให้กด Allow)
   - ระบบจะสร้างชีต `Students`, `Admin_Logs`, `Config`, `Admins` และโฟลเดอร์ Google Drive ชื่อ `KanuAdmissions_Files` ให้อัตโนมัติ
   - บัญชีแอดมินเริ่มต้นคือ `admin` / `1234` (เข้ารหัสด้วย SHA-256 + Salt)
5. *(ตัวเลือก)* หากต้องการข้อมูลตัวอย่าง 3 คน ให้เลือกฟังก์ชัน **`seedMockData`** แล้วกด **Run**

---

## ขั้นตอนที่ 2: Deploy เป็น Web App
1. กดปุ่ม **Deploy → New deployment**
2. เลือกประเภทเป็น **Web app**
3. ตั้งค่า:
   - **Execute as:** `Me` (บัญชีเจ้าของโรงเรียน)
   - **Who has access:** `Anyone` (ทุกคนเข้าใช้งานได้)
4. กด **Deploy** แล้วคัดลอก **Web app URL** (`https://script.google.com/macros/s/.../exec`)

---

## ขั้นตอนที่ 3: เชื่อมกับหน้าเว็บ (รันบนเครื่อง / GitHub Pages / Vercel)
1. คัดลอกไฟล์ `.env.example` เป็น `.env`
2. ใส่ URL จากขั้นตอนที่ 2 ลงใน:
   ```env
   VITE_GAS_WEB_APP_URL="https://script.google.com/macros/s/XXXX/exec"
   ```
3. ทดสอบในเครื่องหรือ Build ขึ้นโฮสติ้ง:
   ```bash
   npm install
   npm run build
   ```
4. ไฟล์ในโฟลเดอร์ `dist/` สามารถนำไปวางบน **GitHub Pages**, **Cloudflare Pages**, **Vercel**, หรือ **Netlify** ได้ฟรีทันที **ไม่ต้องใช้เซิร์ฟเวอร์ Node.js** และโค้ดใช้ `Content-Type: text/plain` เพื่อหลีกเลี่ยงปัญหา CORS Preflight เรียบร้อยแล้ว

---

## ข้อควรจำก่อนเปิดรับสมัครจริง
- **เปลี่ยนรหัสผ่านแอดมิน** และลบแถว `seedIds` ในฟังก์ชัน `isValidThaiId_()` ภายใน `/gas/Code.gs` ก่อนเปิดใช้งานจริง
- แผง **Dev Control** มุมล่างขวาจะถูกซ่อนอัตโนมัติทันทีที่ตั้งค่า `VITE_GAS_WEB_APP_URL`
