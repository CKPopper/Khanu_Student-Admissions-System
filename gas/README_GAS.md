# คู่มือเชื่อมต่อระบบกับ Google Apps Script (GAS) + GitHub Pages

ชุดโค้ดนี้รองรับทั้ง **โหมดจำลอง (Mock Mode)** และ **โหมดใช้งานจริงผ่าน Google Sheets/Drive (GAS Mode)** โดยสลับอัตโนมัติจากค่า `VITE_GAS_WEB_APP_URL`

---

## ขั้นตอนที่ 1: สร้าง Backend บน Google Apps Script
1. สร้าง **Google Sheet** ใหม่ ตั้งชื่อเช่น `ระบบรับสมัครนักเรียน ขาณุวิทยา 2569`
2. ไปที่เมนู **ส่วนขยาย (Extensions) → Apps Script**
3. ลบโค้ดเดิมใน `Code.gs` แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `/gas/Code.gs` ไปวางแล้วกด **บันทึก (Save)**
4. เลือกฟังก์ชัน **`setupSheets`** ที่แถบด้านบนแล้วกด **Run** (ระบบจะขออนุญาตเข้าถึง Sheets/Drive ในครั้งแรก ให้กด Allow)
   - ระบบจะสร้างชีต `Students`, `Admin_Logs`, `Config`, `Admins` และโฟลเดอร์ Google Drive ชื่อ `KanuAdmissions_Files` ให้อัตโนมัติ
   - ระบบ **ไม่ฝังรหัสผ่านไว้ในโค้ด** หากต้องการตั้งหรือเปลี่ยนรหัสผ่านบัญชี `admin` (Super Admin) ให้ไปที่ **Project Settings → Script Properties → Add script property** ใส่ชื่อ `ADMIN_INIT_PASSWORD` และค่าเป็นรหัสผ่านที่ต้องการ (อย่างน้อย 8 ตัวอักษร) แล้วกด Run ฟังก์ชัน **`setAdminPasswordFromProperty`** จากนั้นระบบจะเข้ารหัสลงชีต `Admins` และลบค่านั้นทิ้งอัตโนมัติ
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
- **ตั้งรหัสผ่านบัญชี `admin`** ผ่าน Script Properties ตามขั้นตอนด้านบน และเพิ่มบัญชีเจ้าหน้าที่ทั่วไป (`staff`) จากหน้าเว็บเมนู **สมัคร Staff** ได้โดยตรง (สิทธิ์ `staff` จะไม่เห็นและเรียกใช้คำสั่งเปิด-ปิดระบบ, นำเข้าผล CSV หรือจัดการ Staff ไม่ได้ทั้งหน้าเว็บและหลังบ้าน)
- แผง **Dev Control** มุมล่างขวาจะถูกซ่อนอัตโนมัติทันทีที่ตั้งค่า `VITE_GAS_WEB_APP_URL`
