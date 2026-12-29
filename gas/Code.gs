/**
 * ระบบรับสมัครนักเรียนออนไลน์ โรงเรียนขาณุวิทยา — Backend (Google Apps Script)
 * เก็บข้อมูลลง Google Sheets และเก็บไฟล์รูป/เอกสารลง Google Drive
 *
 * วิธีติดตั้งเบื้องต้น:
 * 1. สร้าง Google Sheet ใหม่ -> ไปที่ ส่วนขยาย (Extensions) > Apps Script
 * 2. ลบโค้ดเดิม แล้ววางไฟล์นี้ทั้งหมด -> กดบันทึก (Save)
 * 3. เลือกฟังก์ชัน setupSheets จากแถบด้านบน แล้วกด Run (อนุญาตสิทธิ์ครั้งแรก)
 * 4. (ถ้าต้องการข้อมูลทดสอบ) เลือกฟังก์ชัน seedMockData แล้วกด Run
 * 5. กด Deploy > New deployment > เลือกประเภท Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. นำ Web App URL ที่ได้ไปใส่ในตัวแปร VITE_GAS_WEB_APP_URL ในไฟล์ .env ของหน้าเว็บ
 */

var SHEET_NAMES = {
  STUDENTS: 'Students',
  LOGS: 'Admin_Logs',
  CONFIG: 'Config',
  ADMINS: 'Admins',
};

var DRIVE_FOLDER_NAME = 'KanuAdmissions_Files';
var TOKEN_TTL_SECONDS = 6 * 60 * 60; // 6 ชั่วโมง
var MAX_LOGIN_ATTEMPTS = 5;
var LOCKOUT_TTL_SECONDS = 15 * 60; // 15 นาที

var STUDENT_HEADERS = [
  'ApplicationNo', 'NationalID', 'Prefix', 'FirstName', 'LastName',
  'BirthDate', 'Gender', 'Level', 'ApplyType', 'TrackChoice',
  'Phone', 'PrevSchool', 'GPAX', 'DocType',
  'PhotoURL', 'DocURL', 'SpecialDocURL', 'ConsentPDPA',
  'SubmittedAt_S1', 'Status_S1', 'Remark_S1',
  'NameEN', 'Nationality', 'Religion', 'BloodGroup', 'MedicalAllergy', 'ConsentSensitive',
  'HouseNo', 'Moo', 'Road', 'SubDistrict', 'District', 'Province', 'PostalCode',
  'FatherName', 'FatherID', 'FatherOccupation', 'FatherPhone',
  'MotherName', 'MotherID', 'MotherOccupation', 'MotherPhone',
  'GuardianRelation', 'GuardianName', 'GuardianID', 'GuardianOccupation', 'GuardianPhone',
  'SubmittedAt_S2', 'Status_S2', 'Remark_S2',
  'PorPor1FullURL', 'HouseRegURL', 'IDCardURL', 'OtherDocURL',
  'SubmittedAt_S3', 'Status_S3', 'Remark_S3',
  'AdmissionResult', 'AssignedTrack', 'AssignedRoom', 'ReserveRank', 'ConfirmDeadline',
  'UpdatedAt',
  'Ethnicity', 'PrevSchoolProvince', 'HouseCode',
  'TrackChoice2', 'TrackChoice3', 'TrackChoice4',
  'Nickname', 'StudentPhone',
  'BirthPlaceJSON', 'HealthJSON', 'DisadvantageJSON', 'LivingTravelJSON',
  'SiblingsJSON', 'FatherJSON', 'MotherJSON', 'FamilyJSON', 'GuardianJSON', 'CurrAddressJSON',
  'GuardianHouseRegURL',
];

var LOG_HEADERS = [
  'Timestamp', 'AdminUser', 'Action', 'TargetNationalID', 'ChangedFieldsSummary',
];

var CONFIG_HEADERS = ['Key', 'Value', 'Description'];
var ADMIN_HEADERS = ['Username', 'Salt', 'PasswordHash', 'Role'];

var EDITABLE_BY_ADMIN = [
  'Prefix', 'FirstName', 'LastName', 'BirthDate', 'Gender', 'Ethnicity', 'Nationality', 'Religion',
  'Level', 'ApplyType', 'TrackChoice', 'TrackChoice2', 'TrackChoice3', 'TrackChoice4',
  'Phone', 'PrevSchool', 'PrevSchoolProvince', 'GPAX', 'DocType', 'HouseCode',
  'HouseNo', 'Moo', 'Road', 'SubDistrict', 'District', 'Province', 'PostalCode',
  'Status_S1', 'Remark_S1', 'Status_S2', 'Remark_S2', 'Status_S3', 'Remark_S3',
  'AdmissionResult', 'AssignedTrack', 'AssignedRoom', 'ReserveRank', 'ConfirmDeadline',
];

var VALID_M4_TRACKS = [
  'วิทยาศาสตร์ และคณิตศาสตร์',
  'วิทยาศาสตร์ และเทคโนโลยี',
  'ภาษาอังกฤษ',
  'ภาษาจีน',
  'ภาษาไทย และสังคมศึกษา',
  'อาชีพ',
  'ทั่วไป',
];

var VALID_STEP_STATUSES = [
  'ยังไม่ได้ดำเนินการ', 'รอตรวจสอบ', 'ต้องแก้ไขเอกสาร', 'ผ่านการตรวจสอบ',
];

var VALID_ADMISSION_RESULTS = [
  'รอประกาศผล', 'ผ่านการคัดเลือก (ตัวจริง)', 'ตัวสำรอง', 'ไม่ผ่านการคัดเลือก',
];

/**
 * ตั้งค่า Sheet ทั้ง 4 แผ่น + โฟลเดอร์ Google Drive
 * ไม่ฝังรหัสผ่านไว้ในโค้ด — หากต้องการตั้งหรือเปลี่ยนรหัส admin ให้ตั้งค่า Script Property ชื่อ
 * ADMIN_INIT_PASSWORD แล้วรัน setAdminPasswordFromProperty() จากนั้นระบบจะลบ property อัตโนมัติ
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
  ensureSheet_(ss, SHEET_NAMES.LOGS, LOG_HEADERS);

  var configSheet = ensureSheet_(ss, SHEET_NAMES.CONFIG, CONFIG_HEADERS);
  if (configSheet.getLastRow() === 1) {
    configSheet.getRange(2, 1, 7, 3).setValues([
      ['IS_OPEN_STEP1', 'true', 'เปิดรับสมัครขั้นที่ 1 (สวิตช์หลัก)'],
      ['IS_OPEN_STEP1_M1', 'true', 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.1 รอบทั่วไป'],
      ['IS_OPEN_STEP1_M4_QUOTA', 'true', 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.4 รอบโควตา'],
      ['IS_OPEN_STEP1_M4_GENERAL', 'true', 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.4 รอบทั่วไป'],
      ['IS_OPEN_STEP2', 'true', 'เปิดบันทึกข้อมูลมอบตัวขั้นที่ 2'],
      ['IS_OPEN_STEP3', 'true', 'เปิดส่งเอกสารเพิ่มเติมขั้นที่ 3'],
      ['IS_OPEN_RESULT', 'true', 'เปิดประกาศผลการคัดเลือก'],
    ]);
  }

  var adminSheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('ADMIN_INIT_PASSWORD')) {
    setAdminPasswordFromProperty();
  } else if (adminSheet.getLastRow() === 1) {
    Logger.log('ยังไม่มีบัญชีแอดมิน: กรุณาเพิ่ม Script Property ชื่อ ADMIN_INIT_PASSWORD ใน Project Settings แล้วกด Run ฟังก์ชัน setAdminPasswordFromProperty');
  }

  var folderId = getOrCreateRootFolderId_();
  Logger.log('ตั้งค่าเสร็จสมบูรณ์! โฟลเดอร์ Drive ID: ' + folderId);
}

/**
 * ตั้งค่าหรือเปลี่ยนรหัสผ่านบัญชี admin (superadmin) อย่างปลอดภัยโดยไม่ฝังรหัสไว้ในโค้ด
 * วิธีใช้:
 * 1. ไปที่ Project Settings (รูปเฟือง) > Script Properties > Add script property
 *    - Property: ADMIN_INIT_PASSWORD
 *    - Value: รหัสผ่านที่ต้องการ (อย่างน้อย 8 ตัวอักษร)
 * 2. กดบันทึก (Save script properties)
 * 3. เลือกฟังก์ชัน setAdminPasswordFromProperty ด้านบน แล้วกด Run
 *    (ระบบจะเข้ารหัสแบบสุ่ม Salt + SHA-256 ลงชีต Admins และลบ Property ทิ้งทันที)
 */
function setAdminPasswordFromProperty() {
  var props = PropertiesService.getScriptProperties();
  var rawProp = props.getProperty('ADMIN_INIT_PASSWORD');
  var newPassword = String(rawProp || '').trim();
  if (!newPassword || newPassword.length < 8) {
    throw new Error('ไม่พบค่า ADMIN_INIT_PASSWORD ใน Script Properties หรือรหัสผ่านสั้นกว่า 8 ตัวอักษร กรุณาตรวจสอบชื่อ Property ให้ตรงเป๊ะ (ตัวพิมพ์ใหญ่ทั้งหมด) แล้วกด Save script properties ก่อนกด Run');
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var adminSheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
  var result = upsertAdminCredential_(adminSheet, 'admin', newPassword, 'superadmin');

  props.deleteProperty('ADMIN_INIT_PASSWORD');
  CacheService.getScriptCache().remove('fail_admin');
  appendLog_('system', 'setAdminPassword', '-', 'ตั้ง/รีเซ็ตรหัสผ่านบัญชี admin ผ่าน Script Properties เรียบร้อย');
  SpreadsheetApp.flush();
  Logger.log(
    'ตั้งรหัสผ่านบัญชี admin สำเร็จ (แถวที่ ' + result.row +
    ', ลบแถวซ้ำ ' + result.removedDuplicates + ' แถว, hash len=' + result.hashLen +
    ') และลบ ADMIN_INIT_PASSWORD ออกจาก Script Properties แล้ว'
  );
}

/**
 * ตรวจสอบสถานะบัญชีในชีต Admins (ไม่แสดงรหัสผ่านหรือค่า Hash)
 */
function checkAdminSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var adminSheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
  var rows = adminSheet.getDataRange().getValues();
  Logger.log('จำนวนแถวในชีต Admins (รวมหัวตาราง): ' + rows.length);
  for (var i = 1; i < rows.length; i++) {
    var u = String(rows[i][0] || '').trim();
    var s = String(rows[i][1] || '').trim();
    var h = String(rows[i][2] || '').trim();
    var r = String(rows[i][3] || '').trim();
    Logger.log(
      'แถว ' + (i + 1) + ': username="' + u + '", role="' + r + '", saltLen=' + s.length + ', hashLen=' + h.length
    );
  }
  var hasPendingProp = Boolean(PropertiesService.getScriptProperties().getProperty('ADMIN_INIT_PASSWORD'));
  Logger.log('มี ADMIN_INIT_PASSWORD ค้างอยู่ใน Script Properties หรือไม่: ' + hasPendingProp);
}

function upsertAdminCredential_(adminSheet, username, password, role) {
  var target = String(username || '').trim().toLowerCase();
  var rows = adminSheet.getDataRange().getValues();
  var salt = Utilities.getUuid().slice(0, 16);
  var hash = sha256Hex_(salt + ':' + password);
  var matchedRows = [];

  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim().toLowerCase() === target) {
      matchedRows.push(i + 1);
    }
  }

  var targetRow = -1;
  var removedDuplicates = 0;

  if (matchedRows.length > 0) {
    targetRow = matchedRows[0];
    var writeRange = adminSheet.getRange(targetRow, 1, 1, 4);
    writeRange.setNumberFormat('@');
    writeRange.setValues([[target, salt, hash, role]]);
    // ลบแถวซ้ำจากล่างขึ้นบน เพื่อไม่ให้เหลือรหัสเก่าค้าง
    for (var j = matchedRows.length - 1; j >= 1; j--) {
      adminSheet.deleteRow(matchedRows[j]);
      removedDuplicates++;
    }
  } else {
    targetRow = adminSheet.getLastRow() + 1;
    var appendRange = adminSheet.getRange(targetRow, 1, 1, 4);
    appendRange.setNumberFormat('@');
    appendRange.setValues([[target, salt, hash, role]]);
  }

  return { row: targetRow, removedDuplicates: removedDuplicates, hashLen: hash.length };
}

/**
 * เพิ่มข้อมูลทดสอบ 3 รายการลงในชีต Students (optional)
 */
function seedMockData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
  var now = new Date().toISOString();

  var existingIds = getExistingIdsMap_(sheet);
  var samples = [
    {
      ApplicationNo: 'KW69-00101',
      NationalID: '1100400123456',
      Prefix: 'นาย',
      FirstName: 'กิตติพงศ์',
      LastName: 'ใจมั่น',
      BirthDate: '2011-05-14',
      Gender: 'ชาย',
      Level: 'ม.4',
      ApplyType: 'โควตานักเรียนเดิม ม.3',
      TrackChoice: 'วิทย์-คณิต',
      Phone: '0894125588',
      PrevSchool: 'โรงเรียนขาณุวิทยา',
      GPAX: '3.78',
      DocType: 'ปพ.1',
      ConsentPDPA: 'true',
      SubmittedAt_S1: now,
      Status_S1: 'ผ่านการตรวจสอบ',
      Remark_S1: 'เอกสารครบถ้วนและชัดเจน',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      AdmissionResult: 'ผ่านการคัดเลือก (ตัวจริง)',
      AssignedTrack: 'วิทย์-คณิต',
      AssignedRoom: 'ม.4/1',
      ConfirmDeadline: '2027-04-05',
      UpdatedAt: now,
    },
    {
      ApplicationNo: 'KW69-00102',
      NationalID: '1100400999999',
      Prefix: 'นางสาว',
      FirstName: 'นภัสสร',
      LastName: 'สุขเจริญ',
      BirthDate: '2011-08-22',
      Gender: 'หญิง',
      Level: 'ม.4',
      ApplyType: 'ห้องเรียนทั่วไป (สอบคัดเลือก)',
      TrackChoice: 'ศิลป์-คำนวณ',
      Phone: '0819043321',
      PrevSchool: 'โรงเรียนสลกบาตรวิทยา',
      GPAX: '3.25',
      DocType: 'ปพ.1',
      ConsentPDPA: 'true',
      SubmittedAt_S1: now,
      Status_S1: 'ต้องแก้ไขเอกสาร',
      Remark_S1: 'รูปถ่าย ปพ.1 ไม่ชัด กรุณาอัปโหลดใหม่',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      AdmissionResult: 'รอประกาศผล',
      UpdatedAt: now,
    },
    {
      ApplicationNo: 'KW69-00103',
      NationalID: '1100400888888',
      Prefix: 'ด.ช.',
      FirstName: 'ธนภัทร',
      LastName: 'วัฒนากูล',
      BirthDate: '2014-01-30',
      Gender: 'ชาย',
      Level: 'ม.1',
      ApplyType: 'นอกเขตพื้นที่บริการ',
      TrackChoice: 'ห้องเรียนทั่วไป (วิทย์-คณิต)',
      Phone: '0923117745',
      PrevSchool: 'โรงเรียนอนุบาลขาณุวรลักษบุรี',
      GPAX: '3.12',
      DocType: 'ปพ.7',
      ConsentPDPA: 'true',
      SubmittedAt_S1: now,
      Status_S1: 'รอตรวจสอบ',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      AdmissionResult: 'ไม่ผ่านการคัดเลือก',
      UpdatedAt: now,
    },
  ];

  samples.forEach(function (obj) {
    if (!existingIds[obj.NationalID]) {
      appendObjectAsRow_(sheet, STUDENT_HEADERS, obj);
    }
  });
}

/**
 * HTTP GET (สำหรับตรวจสุขภาพ endpoint หรือดึงค่า Config เบื้องต้น)
 */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'getConfig';
  if (action === 'getConfig') {
    return jsonResponse_({ ok: true, data: getConfigFlags_() });
  }
  return jsonResponse_({ ok: true, message: 'Kanu Admissions GAS API Ready' });
}

/**
 * HTTP POST — รับ Content-Type: text/plain JSON เพื่อหลีกเลี่ยง CORS preflight บน GitHub Pages
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = String(body.action || '');
    var payload = body.payload || {};
    var token = String(body.token || '');

    switch (action) {
      case 'getConfig':
        return jsonResponse_({ ok: true, data: getConfigFlags_() });
      case 'checkStatus':
        return jsonResponse_(handleCheckStatus_(payload));
      case 'verifyStudentAccess':
        return jsonResponse_(handleVerifyStudentAccess_(payload));
      case 'getApplicationSlip':
        return jsonResponse_(handleGetApplicationSlip_(payload));
      case 'submitStep1':
        return jsonResponse_(handleSubmitStep1_(payload));
      case 'submitStep2':
        return jsonResponse_(handleSubmitStep2_(payload));
      case 'submitStep3':
        return jsonResponse_(handleSubmitStep3_(payload));
      case 'adminLogin':
        return jsonResponse_(handleAdminLogin_(payload));
      case 'adminLogout':
        return jsonResponse_(handleAdminLogout_(token));
      case 'adminGetAll':
        return jsonResponse_(handleAdminGetAll_(token));
      case 'adminUpdateStudent':
        return jsonResponse_(handleAdminUpdateStudent_(token, payload));
      case 'adminImportResults':
        return jsonResponse_(handleAdminImportResults_(token, payload));
      case 'adminUpdateConfig':
        return jsonResponse_(handleAdminUpdateConfig_(token, payload));
      case 'adminListAdmins':
        return jsonResponse_(handleAdminListAdmins_(token));
      case 'adminCreateStaff':
        return jsonResponse_(handleAdminCreateStaff_(token, payload));
      case 'adminResetStaffPassword':
        return jsonResponse_(handleAdminResetStaffPassword_(token, payload));
      case 'adminDeleteStaff':
        return jsonResponse_(handleAdminDeleteStaff_(token, payload));
      case 'adminChangeOwnPassword':
        return jsonResponse_(handleAdminChangeOwnPassword_(token, payload));
      default:
        return jsonResponse_({
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'ไม่รู้จัก action: ' + action,
        });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: 'VALIDATION_ERROR',
      message: 'เกิดข้อผิดพลาดฝั่งเซิร์ฟเวอร์: ' + String(err.message || err),
    });
  }
}

/* ==================== PUBLIC STUDENT ACTIONS ==================== */

function handleCheckStatus_(payload) {
  var id = sanitizePersonId_(payload.nationalId || payload.NationalID || '', 13);
  if (!isValidThaiId_(id)) {
    return {
      ok: false,
      error: 'INVALID_ID',
      message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
    };
  }

  var cfg = getConfigFlags_();
  var cache = CacheService.getScriptCache();
  var cacheKey = 'chk_v1_' + id + '_' + (cfg.IS_OPEN_RESULT ? '1' : '0');
  var cached = cache.get(cacheKey);
  if (cached) {
    try {
      return { ok: true, data: JSON.parse(cached) };
    } catch (e) {
      // หากแคชเสียหายให้ดึงข้อมูลใหม่จากชีต
    }
  }

  var record = findStudentById_(id);
  if (!record) {
    return {
      ok: false,
      error: 'NOT_FOUND',
      message: 'ไม่พบข้อมูลการสมัครของเลขประจำตัวประชาชนนี้ในระบบ',
    };
  }

  var out = {
    NationalID: record.NationalID,
    ApplicationNo: record.ApplicationNo,
    MaskedName: maskNamePDPA_(record.Prefix, record.FirstName, record.LastName),
    Prefix: record.Prefix,
    Level: record.Level,
    ApplyType: record.ApplyType,
    TrackChoice: record.TrackChoice,
    TrackChoice2: record.TrackChoice2 || '',
    TrackChoice3: record.TrackChoice3 || '',
    TrackChoice4: record.TrackChoice4 || '',
    SubmittedAt_S1: record.SubmittedAt_S1,
    Status_S1: record.Status_S1 || 'ยังไม่ได้ดำเนินการ',
    Remark_S1: record.Remark_S1 || '',
    Status_S2: record.Status_S2 || 'ยังไม่ได้ดำเนินการ',
    Remark_S2: record.Remark_S2 || '',
    Status_S3: record.Status_S3 || 'ยังไม่ได้ดำเนินการ',
    Remark_S3: record.Remark_S3 || '',
    IS_OPEN_RESULT: cfg.IS_OPEN_RESULT,
    UpdatedAt: record.UpdatedAt,
  };

  if (cfg.IS_OPEN_RESULT) {
    out.AdmissionResult = record.AdmissionResult || 'รอประกาศผล';
    out.AssignedTrack = record.AssignedTrack || '';
    out.AssignedRoom = record.AssignedRoom || '';
    out.ReserveRank = record.ReserveRank || '';
    out.ConfirmDeadline = record.ConfirmDeadline || '';
  }

  // แคชเฉพาะข้อมูลที่ปิดบังชื่อแบบ PDPA แล้วเท่านั้น (30 วินาที)
  cache.put(cacheKey, JSON.stringify(out), 30);

  return { ok: true, data: out };
}

function invalidateStatusCache_(nationalId) {
  var id = sanitizePersonId_(nationalId || '', 13);
  if (!id) return;
  CacheService.getScriptCache().removeAll([
    'chk_v1_' + id + '_0',
    'chk_v1_' + id + '_1',
  ]);
}

function invalidateStatusCacheBatch_(ids) {
  if (!ids || ids.length === 0) return;
  var cache = CacheService.getScriptCache();
  var keys = [];
  var seen = {};
  for (var i = 0; i < ids.length; i++) {
    var id = sanitizePersonId_(ids[i] || '', 13);
    if (!id || seen[id]) continue;
    seen[id] = true;
    keys.push('chk_v1_' + id + '_0', 'chk_v1_' + id + '_1');
  }
  for (var k = 0; k < keys.length; k += 100) {
    cache.removeAll(keys.slice(k, k + 100));
  }
}

function handleSubmitStep1_(payload) {
  var cfg = getConfigFlags_();
  if (!cfg.IS_OPEN_STEP1) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับสมัครในขั้นตอนที่ 1 แล้ว' };
  }

  var id = sanitizePersonId_(payload.NationalID || '', 13);
  if (!isValidThaiId_(id)) {
    return { ok: false, error: 'INVALID_ID', message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)' };
  }
  var houseCode = sanitizeDigits_(payload.HouseCode || '', 11);
  if (houseCode && houseCode.length !== 11) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'รหัสประจำบ้านต้องเป็นตัวเลขครบ 11 หลัก' };
  }
  if (!payload.ConsentPDPA) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'กรุณาติ๊กยินยอมนโยบายคุ้มครองข้อมูลส่วนบุคคลก่อนส่งใบสมัคร' };
  }

  var reqLevel = str_(payload.Level);
  var reqApplyType = str_(payload.ApplyType);
  if (reqLevel === 'ม.1') {
    var normProv = str_(payload.Province).replace(/^(จังหวัด|จ\.)/, '').trim();
    var normDist = str_(payload.District).replace(/^(อำเภอ|อ\.)/, '').trim();
    var normSub = str_(payload.SubDistrict).replace(/^(ตำบล|ต\.)/, '').trim();
    var m1ServiceSubDistricts = ['แสนตอ', 'เกาะตาล', 'ยางสูง', 'ป่าพุทรา'];
    var inM1Zone =
      normProv === 'กำแพงเพชร' &&
      normDist === 'ขาณุวรลักษบุรี' &&
      m1ServiceSubDistricts.indexOf(normSub) !== -1;
    reqApplyType = inM1Zone
      ? 'รอบทั่วไป (ในเขตพื้นที่บริการ)'
      : 'รอบทั่วไป (นอกเขตพื้นที่บริการ)';
  }
  var isQuotaM4 = reqLevel === 'ม.4' && reqApplyType === 'โควตา';
  var isGeneralM4 = reqLevel === 'ม.4' && reqApplyType === 'รอบทั่วไป';
  if (reqLevel === 'ม.1' && !cfg.IS_OPEN_STEP1_M1) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.1 รอบทั่วไปแล้ว' };
  }
  if (isQuotaM4 && !cfg.IS_OPEN_STEP1_M4_QUOTA) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบโควตาแล้ว' };
  }
  if (isGeneralM4 && !cfg.IS_OPEN_STEP1_M4_GENERAL) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับสมัครชั้น ม.4 รอบทั่วไปแล้ว' };
  }

  var resolvedTrack1 = 'ไม่ต้องเลือกแผนการเรียน';
  var resolvedTrack2 = '';
  var resolvedTrack3 = '';
  var resolvedTrack4 = '';

  if (isGeneralM4) {
    var ranked = [
      str_(payload.TrackChoice),
      str_(payload.TrackChoice2),
      str_(payload.TrackChoice3),
      str_(payload.TrackChoice4),
    ];
    var seenTracks = {};
    for (var ti = 0; ti < ranked.length; ti++) {
      var tk = ranked[ti];
      if (!tk || VALID_M4_TRACKS.indexOf(tk) === -1) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'ผู้สมัคร ม.4 รอบทั่วไป กรุณาเลือกแผนการเรียนให้ครบทั้ง 4 อันดับ',
        };
      }
      if (seenTracks[tk]) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'ไม่สามารถเลือกแผนการเรียนซ้ำกันได้ กรุณาตรวจสอบทั้ง 4 อันดับ',
        };
      }
      seenTracks[tk] = true;
    }
    resolvedTrack1 = ranked[0];
    resolvedTrack2 = ranked[1];
    resolvedTrack3 = ranked[2];
    resolvedTrack4 = ranked[3];
  } else if (reqLevel === 'ม.4' && !isQuotaM4) {
    resolvedTrack1 = str_(payload.TrackChoice) || 'ไม่ต้องเลือกแผนการเรียน';
  }

  // 1) อัปโหลดไฟล์เข้า Google Drive นอก LockService เพื่อไม่ให้บล็อกผู้สมัครคนอื่น
  // (ผู้สมัคร ม.4 ประเภทโควตาไม่ต้องอัปโหลดไฟล์ในขั้นตอนที่ 1)
  var photoUrl = '';
  var docUrl = '';
  var specialUrl = '';
  if (!isQuotaM4) {
    try {
      validateTotalUploadSize_([payload.PhotoMeta, payload.DocMeta, payload.SpecialDocMeta], 7);
      var hasS1Upload = [payload.PhotoMeta, payload.DocMeta, payload.SpecialDocMeta].some(function (m) {
        return Boolean(m && m.dataUrl && String(m.dataUrl).indexOf('data:') === 0);
      });
      var s1Folder = hasS1Upload ? getOrCreateStudentFolder_(id) : null;
      // คงชื่อคอลัมน์ใน Google Sheets (PhotoURL / DocURL / SpecialDocURL) ไว้เพื่อไม่ให้กระทบข้อมูลเดิม
      photoUrl = maybeUploadFile_(id, 'IDCard_S1', payload.PhotoMeta, s1Folder); // บัตรประชาชน
      docUrl = maybeUploadFile_(id, 'HouseReg_S1', payload.DocMeta, s1Folder); // ทะเบียนบ้านนักเรียน
      specialUrl = maybeUploadFile_(id, 'Doc_' + String(payload.DocType || 'PP1'), payload.SpecialDocMeta, s1Folder); // เอกสาร ปพ.1 / ปพ.7
    } catch (uploadErr) {
      return { ok: false, error: 'VALIDATION_ERROR', message: String(uploadErr.message || uploadErr) };
    }
  }

  // 2) ล็อกเฉพาะช่วงสั้น ๆ (~0.2–0.4 วิ) สำหรับอ่าน/เขียนแถวใน Google Sheets เท่านั้น
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return {
      ok: false,
      error: 'SERVER_BUSY',
      message: 'ขณะนี้มีผู้ใช้งานส่งข้อมูลพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วกดส่งอีกครั้ง',
    };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
    var now = new Date().toISOString();
    var existingRow = findRowIndexById_(sheet, id);

    if (existingRow > 0) {
      var current = rowToObject_(sheet, STUDENT_HEADERS, existingRow);
      var updated = mergeObjects_(current, {
        Prefix: str_(payload.Prefix),
        FirstName: str_(payload.FirstName),
        LastName: str_(payload.LastName),
        BirthDate: str_(payload.BirthDate),
        Gender: str_(payload.Gender),
        Nationality: str_(payload.Nationality || current.Nationality || 'ไทย'),
        Ethnicity: str_(payload.Ethnicity || current.Ethnicity || 'ไทย'),
        Religion: str_(payload.Religion || current.Religion || 'พุทธ'),
        Level: reqLevel,
        ApplyType: reqApplyType,
        TrackChoice: resolvedTrack1,
        TrackChoice2: resolvedTrack2,
        TrackChoice3: resolvedTrack3,
        TrackChoice4: resolvedTrack4,
        Phone: sanitizeDigits_(payload.Phone || '', 10),
        GuardianPhone: payload.GuardianPhone !== undefined
          ? sanitizeDigits_(payload.GuardianPhone || '', 10)
          : (current.GuardianPhone || ''),
        PrevSchool: str_(payload.PrevSchool),
        PrevSchoolProvince: str_(payload.PrevSchoolProvince || current.PrevSchoolProvince || ''),
        GPAX: str_(payload.GPAX),
        DocType: isQuotaM4 ? '' : str_(payload.DocType),
        HouseCode: houseCode || current.HouseCode || '',
        HouseNo: str_(payload.HouseNo || current.HouseNo || ''),
        Moo: str_(payload.Moo !== undefined ? payload.Moo : current.Moo || ''),
        Road: str_(payload.Road !== undefined ? payload.Road : current.Road || ''),
        SubDistrict: str_(payload.SubDistrict || current.SubDistrict || ''),
        District: str_(payload.District || current.District || ''),
        Province: str_(payload.Province || current.Province || ''),
        PostalCode: sanitizeDigits_(payload.PostalCode || current.PostalCode || '', 5),
        PhotoURL: isQuotaM4 ? '' : (photoUrl || current.PhotoURL || ''),
        DocURL: isQuotaM4 ? '' : (docUrl || current.DocURL || ''),
        SpecialDocURL: isQuotaM4 ? '' : (specialUrl || current.SpecialDocURL || ''),
        ConsentPDPA: 'true',
        SubmittedAt_S1: now,
        Status_S1: 'รอตรวจสอบ',
        UpdatedAt: now,
      });
      writeObjectToRow_(sheet, STUDENT_HEADERS, existingRow, updated);
      invalidateStatusCache_(id);
      SpreadsheetApp.flush();
      return { ok: true, data: normalizeStudentOut_(updated) };
    }

    var appNo = nextApplicationNo_(sheet);
    var newObj = {
      ApplicationNo: appNo,
      NationalID: id,
      Prefix: str_(payload.Prefix),
      FirstName: str_(payload.FirstName),
      LastName: str_(payload.LastName),
      BirthDate: str_(payload.BirthDate),
      Gender: str_(payload.Gender),
      Nationality: str_(payload.Nationality || 'ไทย'),
      Ethnicity: str_(payload.Ethnicity || 'ไทย'),
      Religion: str_(payload.Religion || 'พุทธ'),
      Level: reqLevel,
      ApplyType: reqApplyType,
      TrackChoice: resolvedTrack1,
      TrackChoice2: resolvedTrack2,
      TrackChoice3: resolvedTrack3,
      TrackChoice4: resolvedTrack4,
      Phone: sanitizeDigits_(payload.Phone || '', 10),
      GuardianPhone: sanitizeDigits_(payload.GuardianPhone || '', 10),
      PrevSchool: str_(payload.PrevSchool),
      PrevSchoolProvince: str_(payload.PrevSchoolProvince),
      GPAX: str_(payload.GPAX),
      DocType: isQuotaM4 ? '' : str_(payload.DocType),
      HouseCode: houseCode,
      HouseNo: str_(payload.HouseNo),
      Moo: str_(payload.Moo),
      Road: str_(payload.Road),
      SubDistrict: str_(payload.SubDistrict),
      District: str_(payload.District),
      Province: str_(payload.Province),
      PostalCode: sanitizeDigits_(payload.PostalCode || '', 5),
      PhotoURL: isQuotaM4 ? '' : (photoUrl || ''),
      DocURL: isQuotaM4 ? '' : (docUrl || ''),
      SpecialDocURL: isQuotaM4 ? '' : (specialUrl || ''),
      ConsentPDPA: 'true',
      SubmittedAt_S1: now,
      Status_S1: 'รอตรวจสอบ',
      Remark_S1: '',
      Status_S2: 'ยังไม่ได้ดำเนินการ',
      Status_S3: 'ยังไม่ได้ดำเนินการ',
      AdmissionResult: 'รอประกาศผล',
      UpdatedAt: now,
    };
    appendObjectAsRow_(sheet, STUDENT_HEADERS, newObj);
    invalidateStatusCache_(id);
    SpreadsheetApp.flush();
    return { ok: true, data: normalizeStudentOut_(newObj) };
  } finally {
    lock.releaseLock();
  }
}

function handleGetApplicationSlip_(payload) {
  var id = sanitizePersonId_(payload.nationalId || payload.NationalID || '', 13);
  var birthDateBE = str_(payload.birthDateBE || payload.BirthDateBE || '');
  if (!isValidThaiId_(id)) {
    return { ok: false, error: 'INVALID_ID', message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)' };
  }
  var authCheck = verifyStudentDob_(id, birthDateBE);
  if (!authCheck.ok) {
    return authCheck.error;
  }
  return { ok: true, data: authCheck.record };
}

function handleVerifyStudentAccess_(payload) {
  var id = sanitizePersonId_(payload.nationalId || payload.NationalID || '', 13);
  var birthDateBE = str_(payload.birthDateBE || payload.BirthDateBE || '');

  if (!isValidThaiId_(id)) {
    return { ok: false, error: 'INVALID_ID', message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)' };
  }
  var normalizedInput = normalizeBirthDateToBE_(birthDateBE);
  if (!normalizedInput) {
    return { ok: false, error: 'INVALID_DOB', message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ในรูปแบบ วว/ดด/ปปปป เช่น 14/05/2554' };
  }

  var cache = CacheService.getScriptCache();
  var failKey = 'dobfail_' + id;
  var failCount = Number(cache.get(failKey) || 0);
  if (failCount >= MAX_LOGIN_ATTEMPTS) {
    return {
      ok: false,
      error: 'RATE_LIMITED',
      message: 'กรอกวัน/เดือน/ปีเกิดไม่ถูกต้องเกิน 5 ครั้ง ระบบระงับการเข้าใช้งานชั่วคราว 15 นาที',
    };
  }

  var record = findStudentById_(id);
  if (!record) {
    return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบข้อมูลการสมัครขั้นที่ 1 สำหรับเลขประจำตัวประชาชนนี้' };
  }

  var storedBE = normalizeBirthDateToBE_(record.BirthDate);
  if (!storedBE || storedBE !== normalizedInput) {
    var nextFail = failCount + 1;
    cache.put(failKey, String(nextFail), LOCKOUT_TTL_SECONDS);
    if (nextFail >= MAX_LOGIN_ATTEMPTS) {
      return {
        ok: false,
        error: 'RATE_LIMITED',
        message: 'กรอกวัน/เดือน/ปีเกิดไม่ถูกต้องครบ 5 ครั้ง ระบบระงับการเข้าใช้งานชั่วคราว 15 นาที',
      };
    }
    return {
      ok: false,
      error: 'INVALID_DOB',
      message: 'วัน/เดือน/ปีเกิด (พ.ศ.) ไม่ตรงกับข้อมูลที่สมัครไว้ (เหลือโอกาส ' + (MAX_LOGIN_ATTEMPTS - nextFail) + ' ครั้ง)',
    };
  }

  cache.remove(failKey);

  if (record.Status_S1 !== 'ผ่านการตรวจสอบ') {
    return {
      ok: false,
      error: 'STEP1_REQUIRED',
      message: 'ยังไม่ผ่านการตรวจสอบเอกสารขั้นที่ 1 (สถานะปัจจุบัน: ' + (record.Status_S1 || 'รอตรวจสอบ') + ')',
    };
  }
  if (record.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
    return {
      ok: false,
      error: 'NOT_ADMITTED',
      message: 'ไม่สามารถเข้าใช้งานได้ เนื่องจากผลคัดเลือกคือ "' + (record.AdmissionResult || 'รอประกาศผล') + '" (เปิดเฉพาะตัวจริงเท่านั้น)',
    };
  }

  return { ok: true, data: record };
}

function handleSubmitStep2_(payload) {
  var cfg = getConfigFlags_();
  if (!cfg.IS_OPEN_STEP2) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับบันทึกข้อมูลมอบตัว (ขั้นที่ 2) แล้ว' };
  }

  var id = sanitizePersonId_(payload.NationalID || '', 13);
  if (!isValidThaiId_(id)) {
    return {
      ok: false,
      error: 'INVALID_ID',
      message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)',
    };
  }
  var authCheck = verifyStudentDob_(id, payload.BirthDateBE || payload.birthDateBE || '');
  if (!authCheck.ok) return authCheck.error;

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return {
      ok: false,
      error: 'SERVER_BUSY',
      message: 'ขณะนี้มีผู้ใช้งานส่งข้อมูลพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วกดส่งอีกครั้ง',
    };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
    var rowIdx = findRowIndexById_(sheet, id);
    if (rowIdx < 0) {
      return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบข้อมูลการสมัครขั้นที่ 1 ในระบบ' };
    }
    var current = rowToObject_(sheet, STUDENT_HEADERS, rowIdx);
    if (current.Status_S1 !== 'ผ่านการตรวจสอบ') {
      return { ok: false, error: 'STEP1_REQUIRED', message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน' };
    }
    if (current.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
      return { ok: false, error: 'NOT_ADMITTED', message: 'สงวนสิทธิ์เฉพาะผู้ผ่านการคัดเลือก (ตัวจริง) เท่านั้น' };
    }
    if (current.Status_S2 === 'ผ่านการตรวจสอบ') {
      return {
        ok: false,
        error: 'ALREADY_VERIFIED',
        message: 'ข้อมูลขั้นที่ 2 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้',
      };
    }

    var now = new Date().toISOString();
    var updated = mergeObjects_(current, {
      NameEN: str_(payload.NameEN),
      Nationality: str_(payload.Nationality),
      Religion: str_(payload.Religion),
      BloodGroup: str_(payload.BloodGroup),
      MedicalAllergy: str_(payload.MedicalAllergy),
      ConsentSensitive: payload.ConsentSensitive ? 'true' : 'false',
      HouseNo: str_(payload.HouseNo),
      Moo: str_(payload.Moo),
      Road: str_(payload.Road),
      SubDistrict: str_(payload.SubDistrict),
      District: str_(payload.District),
      Province: str_(payload.Province),
      PostalCode: sanitizeDigits_(payload.PostalCode || '', 5),
      FatherName: str_(payload.FatherName),
      FatherID: sanitizePersonId_(payload.FatherID || '', 13),
      FatherOccupation: str_(payload.FatherOccupation),
      FatherPhone: sanitizeDigits_(payload.FatherPhone || '', 10),
      MotherName: str_(payload.MotherName),
      MotherID: sanitizePersonId_(payload.MotherID || '', 13),
      MotherOccupation: str_(payload.MotherOccupation),
      MotherPhone: sanitizeDigits_(payload.MotherPhone || '', 10),
      GuardianRelation: str_(payload.GuardianRelation),
      GuardianName: str_(payload.GuardianName),
      GuardianID: sanitizePersonId_(payload.GuardianID || '', 13),
      GuardianOccupation: str_(payload.GuardianOccupation),
      GuardianPhone: sanitizeDigits_(payload.GuardianPhone || '', 10),
      Nickname: str_(payload.Nickname),
      StudentPhone: sanitizeDigits_(payload.StudentPhone || '', 10),
      BirthPlaceJSON: str_(payload.BirthPlaceJSON),
      HealthJSON: str_(payload.HealthJSON),
      DisadvantageJSON: str_(payload.DisadvantageJSON),
      LivingTravelJSON: str_(payload.LivingTravelJSON),
      SiblingsJSON: str_(payload.SiblingsJSON),
      FatherJSON: str_(payload.FatherJSON),
      MotherJSON: str_(payload.MotherJSON),
      FamilyJSON: str_(payload.FamilyJSON),
      GuardianJSON: str_(payload.GuardianJSON),
      CurrAddressJSON: str_(payload.CurrAddressJSON),
      SubmittedAt_S2: now,
      Status_S2: 'รอตรวจสอบ',
      UpdatedAt: now,
    });
    writeObjectToRow_(sheet, STUDENT_HEADERS, rowIdx, updated);
    invalidateStatusCache_(id);
    SpreadsheetApp.flush();
    return { ok: true, data: normalizeStudentOut_(updated) };
  } finally {
    lock.releaseLock();
  }
}

function handleSubmitStep3_(payload) {
  var cfg = getConfigFlags_();
  if (!cfg.IS_OPEN_STEP3) {
    return { ok: false, error: 'STEP_CLOSED', message: 'ขณะนี้ระบบปิดรับส่งเอกสารเพิ่มเติม (ขั้นที่ 3) แล้ว' };
  }

  var id = sanitizePersonId_(payload.NationalID || '', 13);
  if (!isValidThaiId_(id)) {
    return { ok: false, error: 'INVALID_ID', message: 'เลขประจำตัวประชาชนไม่ถูกต้อง (รองรับบัตรไทย 13 หลัก, รหัส G + 12 หลัก หรือ 00 + 11 หลัก)' };
  }

  // 1) ตรวจสอบสิทธิ์และวันเดือนปีเกิด (พ.ศ.) แบบ Read-only ก่อนอัปโหลดไฟล์ (ไม่ถือ Lock)
  var verifyPre = verifyStudentDob_(id, payload.BirthDateBE || payload.birthDateBE || '');
  if (!verifyPre.ok) {
    return verifyPre.error;
  }
  var preCheck = verifyPre.record;
  if (preCheck.Status_S1 !== 'ผ่านการตรวจสอบ') {
    return { ok: false, error: 'STEP1_REQUIRED', message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน' };
  }
  if (preCheck.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
    return { ok: false, error: 'NOT_ADMITTED', message: 'สงวนสิทธิ์เฉพาะผู้ผ่านการคัดเลือก (ตัวจริง) เท่านั้น' };
  }
  if (preCheck.Status_S3 === 'ผ่านการตรวจสอบ') {
    return {
      ok: false,
      error: 'ALREADY_VERIFIED',
      message: 'เอกสารขั้นที่ 3 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้',
    };
  }

  var hasMetaUpload_ = function (meta) {
    return Boolean(meta && meta.dataUrl && String(meta.dataUrl).indexOf('data:') === 0);
  };
  var missingRequired = [];
  if (!hasMetaUpload_(payload.PorPor1FullMeta) && !preCheck.PorPor1FullURL) {
    missingRequired.push('1. ปพ.1 สำเร็จการศึกษา');
  }
  if (!hasMetaUpload_(payload.HouseRegMeta) && !preCheck.HouseRegURL) {
    missingRequired.push('2. ทะเบียนบ้านบิดา');
  }
  if (!hasMetaUpload_(payload.IDCardMeta) && !preCheck.IDCardURL) {
    missingRequired.push('3. ทะเบียนบ้านมารดา');
  }
  if (missingRequired.length > 0) {
    return {
      ok: false,
      error: 'VALIDATION_ERROR',
      message: 'กรุณาอัปโหลดเอกสารบังคับให้ครบถ้วน: ' + missingRequired.join(', '),
    };
  }

  // 2) อัปโหลดไฟล์เข้า Google Drive นอก LockService เพื่อไม่ให้บล็อกคิวคนอื่น
  var pp1Url = '';
  var houseUrl = '';
  var idCardUrl = '';
  var guardianHouseUrl = '';
  var otherUrl = '';
  try {
    var s3Metas = [
      payload.PorPor1FullMeta,
      payload.HouseRegMeta,
      payload.IDCardMeta,
      payload.GuardianHouseRegMeta,
      payload.OtherDocMeta,
    ];
    validateTotalUploadSize_(s3Metas, 7);
    var hasS3Upload = s3Metas.some(function (m) {
      return Boolean(m && m.dataUrl && String(m.dataUrl).indexOf('data:') === 0);
    });
    var s3Folder = hasS3Upload ? getOrCreateStudentFolder_(id) : null;
    // คงชื่อคอลัมน์เดิมใน Google Sheets (PorPor1FullURL / HouseRegURL / IDCardURL / OtherDocURL)
    // และเพิ่ม GuardianHouseRegURL ต่อท้าย เพื่อไม่ให้กระทบข้อมูลเดิมในชีต
    pp1Url = maybeUploadFile_(id, 'PorPor1Full', payload.PorPor1FullMeta, s3Folder); // 1. ปพ.1 สำเร็จการศึกษา
    houseUrl = maybeUploadFile_(id, 'FatherHouseReg', payload.HouseRegMeta, s3Folder); // 2. ทะเบียนบ้านบิดา
    idCardUrl = maybeUploadFile_(id, 'MotherHouseReg', payload.IDCardMeta, s3Folder); // 3. ทะเบียนบ้านมารดา
    guardianHouseUrl = maybeUploadFile_(id, 'GuardianHouseReg', payload.GuardianHouseRegMeta, s3Folder); // 4. ทะเบียนบ้านผู้ปกครอง
    otherUrl = maybeUploadFile_(id, 'OtherDoc', payload.OtherDocMeta, s3Folder); // 5. เอกสารอื่นๆ
  } catch (uploadErr) {
    return { ok: false, error: 'VALIDATION_ERROR', message: String(uploadErr.message || uploadErr) };
  }

  // 3) ล็อกเฉพาะช่วงสั้น ๆ เพื่อบันทึก URL ลง Google Sheets อย่างปลอดภัย
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return {
      ok: false,
      error: 'SERVER_BUSY',
      message: 'ขณะนี้มีผู้ใช้งานส่งข้อมูลพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วกดส่งอีกครั้ง',
    };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
    var rowIdx = findRowIndexById_(sheet, id);
    if (rowIdx < 0) {
      return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบข้อมูลการสมัครในระบบ' };
    }
    var current = rowToObject_(sheet, STUDENT_HEADERS, rowIdx);
    if (current.Status_S1 !== 'ผ่านการตรวจสอบ') {
      return { ok: false, error: 'STEP1_REQUIRED', message: 'ต้องผ่านการตรวจสอบเอกสารขั้นที่ 1 ก่อน' };
    }
    if (current.AdmissionResult !== 'ผ่านการคัดเลือก (ตัวจริง)') {
      return { ok: false, error: 'NOT_ADMITTED', message: 'สงวนสิทธิ์เฉพาะผู้ผ่านการคัดเลือก (ตัวจริง) เท่านั้น' };
    }
    if (current.Status_S3 === 'ผ่านการตรวจสอบ') {
      return {
        ok: false,
        error: 'ALREADY_VERIFIED',
        message: 'เอกสารขั้นที่ 3 ผ่านการตรวจสอบจากเจ้าหน้าที่แล้ว ไม่สามารถแก้ไขเพิ่มเติมได้',
      };
    }

    var now = new Date().toISOString();
    var finalPp1Url = pp1Url || current.PorPor1FullURL || '';
    var finalHouseUrl = houseUrl || current.HouseRegURL || '';
    var finalIdCardUrl = idCardUrl || current.IDCardURL || '';
    var missingAfterLock = [];
    if (!finalPp1Url) missingAfterLock.push('1. ปพ.1 สำเร็จการศึกษา');
    if (!finalHouseUrl) missingAfterLock.push('2. ทะเบียนบ้านบิดา');
    if (!finalIdCardUrl) missingAfterLock.push('3. ทะเบียนบ้านมารดา');
    if (missingAfterLock.length > 0) {
      return {
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'กรุณาอัปโหลดเอกสารบังคับให้ครบถ้วน: ' + missingAfterLock.join(', '),
      };
    }

    var updated = mergeObjects_(current, {
      PorPor1FullURL: finalPp1Url,
      HouseRegURL: finalHouseUrl,
      IDCardURL: finalIdCardUrl,
      GuardianHouseRegURL: guardianHouseUrl || current.GuardianHouseRegURL || '',
      OtherDocURL: otherUrl || current.OtherDocURL || '',
      SubmittedAt_S3: now,
      Status_S3: 'รอตรวจสอบ',
      UpdatedAt: now,
    });
    writeObjectToRow_(sheet, STUDENT_HEADERS, rowIdx, updated);
    invalidateStatusCache_(id);
    SpreadsheetApp.flush();
    return { ok: true, data: normalizeStudentOut_(updated) };
  } finally {
    lock.releaseLock();
  }
}

/* ==================== ADMIN ACTIONS ==================== */

function handleAdminLogin_(payload) {
  var username = str_(payload.username).toLowerCase();
  var password = String(payload.password || '');
  var cache = CacheService.getScriptCache();
  var failKey = 'fail_' + (username || 'anon');
  var failCount = Number(cache.get(failKey) || 0);

  if (failCount >= MAX_LOGIN_ATTEMPTS) {
    return {
      ok: false,
      error: 'RATE_LIMITED',
      message: 'กรอกรหัสผ่านผิดเกิน 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว (RATE_LIMITED)',
    };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var adminSheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
  var rows = adminSheet.getDataRange().getValues();
  var matched = null;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toLowerCase() === username) {
      var rawRole = String(rows[i][3] || 'staff').trim().toLowerCase();
      matched = {
        username: String(rows[i][0] || '').trim().toLowerCase(),
        salt: String(rows[i][1] || '').trim(),
        hash: String(rows[i][2] || '').trim(),
        role: rawRole === 'superadmin' ? 'superadmin' : 'staff',
      };
      break;
    }
  }

  if (!matched || sha256Hex_(matched.salt + ':' + password) !== matched.hash) {
    var nextFail = failCount + 1;
    cache.put(failKey, String(nextFail), LOCKOUT_TTL_SECONDS);
    if (nextFail >= MAX_LOGIN_ATTEMPTS) {
      return {
        ok: false,
        error: 'RATE_LIMITED',
        message: 'กรอกรหัสผ่านผิดครบ 5 ครั้ง ระบบระงับการเข้าสู่ระบบชั่วคราว 15 นาที',
      };
    }
    return {
      ok: false,
      error: 'INVALID_CREDENTIALS',
      message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง (เหลือโอกาส ' + (MAX_LOGIN_ATTEMPTS - nextFail) + ' ครั้ง)',
    };
  }

  cache.remove(failKey);
  var token = 'kw-' + Utilities.getUuid().replace(/-/g, '');
  cache.put(
    'tok_' + token,
    JSON.stringify({ username: matched.username, role: matched.role }),
    TOKEN_TTL_SECONDS
  );
  appendLog_(matched.username, 'adminLogin', '-', 'เข้าสู่ระบบสำเร็จ (' + matched.role + ')');
  return {
    ok: true,
    data: { token: token, username: matched.username, role: matched.role },
  };
}

function handleAdminLogout_(token) {
  var session = verifyAdminSession_(token);
  if (session) {
    CacheService.getScriptCache().remove('tok_' + token);
    appendLog_(session.username, 'adminLogout', '-', 'ออกจากระบบ');
  }
  return { ok: true, data: null };
}

function handleAdminGetAll_(token) {
  var session = verifyAdminSession_(token);
  if (!session) {
    return { ok: false, error: 'UNAUTHORIZED', message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' };
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var studentSheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
  var logSheet = ensureSheet_(ss, SHEET_NAMES.LOGS, LOG_HEADERS);

  var students = sheetToObjects_(studentSheet, STUDENT_HEADERS).map(normalizeStudentOut_);
  // ส่งกลับเฉพาะประวัติ 300 รายการล่าสุดเพื่อกัน JSON ใหญ่เกินไป (ข้อมูลเก่ายังอยู่ครบในชีต Admin_Logs)
  var logs = sheetToObjects_(logSheet, LOG_HEADERS).slice(-300).reverse();
  var config = getConfigFlags_();

  return { ok: true, data: { students: students, logs: logs, config: config, role: session.role } };
}

function handleAdminUpdateStudent_(token, payload) {
  var session = verifyAdminSession_(token);
  if (!session) {
    return { ok: false, error: 'UNAUTHORIZED', message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' };
  }
  var user = session.username;

  var id = sanitizePersonId_(payload.nationalId || payload.NationalID || '', 13);
  var partial = payload.partial || {};

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
    var rowIdx = findRowIndexById_(sheet, id);
    if (rowIdx < 0) {
      return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบข้อมูลผู้สมัครนี้' };
    }

    var current = rowToObject_(sheet, STUDENT_HEADERS, rowIdx);
    var changes = [];

    EDITABLE_BY_ADMIN.forEach(function (field) {
      if (partial[field] === undefined) return;
      var newVal = str_(partial[field]);
      if (field.indexOf('Status_') === 0 && VALID_STEP_STATUSES.indexOf(newVal) === -1) return;
      if (field === 'AdmissionResult' && VALID_ADMISSION_RESULTS.indexOf(newVal) === -1) return;

      var oldVal = str_(current[field]);
      if (oldVal !== newVal) {
        changes.push(field + ': ' + (oldVal || '(ว่าง)') + ' → ' + (newVal || '(ว่าง)'));
        current[field] = newVal;
      }
    });

    current.UpdatedAt = new Date().toISOString();
    writeObjectToRow_(sheet, STUDENT_HEADERS, rowIdx, current);
    invalidateStatusCache_(id);

    if (changes.length > 0) {
      appendLog_(user, 'adminUpdateStudent', id, changes.join(', '));
    }
    SpreadsheetApp.flush();

    return { ok: true, data: normalizeStudentOut_(current) };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminImportResults_(token, payload) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;
  var user = guard.session.username;

  var rows = Array.isArray(payload.rows) ? payload.rows : [];
  if (rows.length === 0) {
    return { ok: true, data: { updatedCount: 0, skippedCount: 0 } };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { ok: true, data: { updatedCount: 0, skippedCount: rows.length } };
    }

    var numRows = lastRow - 1;
    var idColIdx = STUDENT_HEADERS.indexOf('NationalID');
    var resultCols = [
      STUDENT_HEADERS.indexOf('AdmissionResult'),
      STUDENT_HEADERS.indexOf('AssignedTrack'),
      STUDENT_HEADERS.indexOf('AssignedRoom'),
      STUDENT_HEADERS.indexOf('ReserveRank'),
      STUDENT_HEADERS.indexOf('ConfirmDeadline'),
      STUDENT_HEADERS.indexOf('UpdatedAt'),
    ];
    var minCol = resultCols[0];
    var isContiguous = resultCols.every(function (colIdx, i) {
      return colIdx >= 0 && colIdx === minCol + i;
    });

    // อ่านคอลัมน์ NationalID ครั้งเดียวเพื่อทำ Map ค้นหาแบบ O(1)
    var idVals = sheet.getRange(2, idColIdx + 1, numRows, 1).getValues();
    var idToRowOffset = {};
    for (var i = 0; i < numRows; i++) {
      var normalizedSheetId = sanitizePersonId_(idVals[i][0], 13);
      if (normalizedSheetId && idToRowOffset[normalizedSheetId] === undefined) {
        idToRowOffset[normalizedSheetId] = i;
      }
    }

    // อ่านเฉพาะกลุ่มคอลัมน์ผลคัดเลือกครั้งเดียว (ไม่แตะต้องคอลัมน์ข้อมูลอื่นของนักเรียน)
    var targetRange = isContiguous
      ? sheet.getRange(2, minCol + 1, numRows, resultCols.length)
      : sheet.getRange(2, 1, numRows, STUDENT_HEADERS.length);
    var dataMatrix = targetRange.getValues();

    var now = new Date().toISOString();
    var updatedCount = 0;
    var updatedIds = [];

    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      var id = sanitizePersonId_(r && r.NationalID ? r.NationalID : '', 13);
      var res = str_(r && r.AdmissionResult ? r.AdmissionResult : '');
      if (!isValidThaiId_(id) || VALID_ADMISSION_RESULTS.indexOf(res) === -1) continue;
      var offset = idToRowOffset[id];
      if (offset === undefined) continue;

      if (isContiguous) {
        dataMatrix[offset][0] = res;
        dataMatrix[offset][1] = str_(r.AssignedTrack);
        dataMatrix[offset][2] = str_(r.AssignedRoom);
        dataMatrix[offset][3] = str_(r.ReserveRank);
        dataMatrix[offset][4] = str_(r.ConfirmDeadline);
        dataMatrix[offset][5] = now;
      } else {
        dataMatrix[offset][resultCols[0]] = res;
        dataMatrix[offset][resultCols[1]] = str_(r.AssignedTrack);
        dataMatrix[offset][resultCols[2]] = str_(r.AssignedRoom);
        dataMatrix[offset][resultCols[3]] = str_(r.ReserveRank);
        dataMatrix[offset][resultCols[4]] = str_(r.ConfirmDeadline);
        dataMatrix[offset][resultCols[5]] = now;
      }
      updatedCount++;
      updatedIds.push(id);
    }

    if (updatedCount > 0) {
      targetRange.setValues(dataMatrix);
      invalidateStatusCacheBatch_(updatedIds);
      var logIds = updatedIds.length > 100
        ? updatedIds.slice(0, 100).join(', ') + ' ... (+' + (updatedIds.length - 100) + ')'
        : updatedIds.join(', ');
      appendLog_(
        user,
        'adminImportResults',
        logIds,
        'นำเข้าผลการคัดเลือกจำนวน ' + updatedCount + ' รายการ'
      );
      SpreadsheetApp.flush();
    }

    return {
      ok: true,
      data: {
        updatedCount: updatedCount,
        skippedCount: rows.length - updatedCount,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminUpdateConfig_(token, payload) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;
  var user = guard.session.username;

  var descriptions = {
    IS_OPEN_STEP1: 'เปิดรับสมัครขั้นที่ 1 (สวิตช์หลัก)',
    IS_OPEN_STEP1_M1: 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.1 รอบทั่วไป',
    IS_OPEN_STEP1_M4_QUOTA: 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.4 รอบโควตา',
    IS_OPEN_STEP1_M4_GENERAL: 'เปิดรับสมัครขั้นที่ 1 ชั้น ม.4 รอบทั่วไป',
    IS_OPEN_STEP2: 'เปิดบันทึกข้อมูลมอบตัวขั้นที่ 2',
    IS_OPEN_STEP3: 'เปิดส่งเอกสารเพิ่มเติมขั้นที่ 3',
    IS_OPEN_RESULT: 'เปิดประกาศผลการคัดเลือก',
  };

  // รองรับทั้งแบบส่งหลายรายการพร้อมกัน { updates: { ... } } และแบบเดี่ยว { key, value }
  var rawUpdates = {};
  if (payload && payload.updates && typeof payload.updates === 'object') {
    rawUpdates = payload.updates;
  } else {
    var singleKey = str_(payload && payload.key);
    if (!singleKey) {
      return { ok: false, error: 'VALIDATION_ERROR', message: 'ไม่พบรายการตั้งค่าที่ต้องการบันทึก' };
    }
    rawUpdates[singleKey] = Boolean(payload && payload.value);
  }

  var keysToUpdate = Object.keys(rawUpdates);
  if (keysToUpdate.length === 0) {
    return { ok: true, data: getConfigFlags_() };
  }
  for (var kIdx = 0; kIdx < keysToUpdate.length; kIdx++) {
    if (!descriptions[keysToUpdate[kIdx]]) {
      return {
        ok: false,
        error: 'VALIDATION_ERROR',
        message: 'คีย์การตั้งค่าไม่ถูกต้อง: ' + keysToUpdate[kIdx],
      };
    }
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return {
      ok: false,
      error: 'SERVER_BUSY',
      message: 'ขณะนี้มีการบันทึกข้อมูลพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วกดบันทึกอีกครั้ง',
    };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.CONFIG, CONFIG_HEADERS);
    var data = sheet.getDataRange().getValues();
    var rowMap = {};
    for (var i = 1; i < data.length; i++) {
      rowMap[String(data[i][0]).trim()] = i + 1;
    }

    var changedSummaries = [];
    for (var u = 0; u < keysToUpdate.length; u++) {
      var key = keysToUpdate[u];
      var valStr = rawUpdates[key] ? 'true' : 'false';
      if (rowMap[key]) {
        sheet.getRange(rowMap[key], 2).setValue(valStr);
      } else {
        sheet.appendRow([key, valStr, descriptions[key]]);
      }
      changedSummaries.push(key + ' → ' + valStr);
    }

    appendLog_(user, 'adminUpdateConfig', '-', changedSummaries.join(', '));
    SpreadsheetApp.flush();
    // ล้างแคชหลัง flush เท่านั้น เพื่อป้องกัน Request อื่นอ่านค่าเก่าไปเก็บแคชซ้ำ
    var cache = CacheService.getScriptCache();
    cache.remove('cfg_flags_v1');

    var latestRows = sheet.getDataRange().getValues();
    var latestFlags = {
      IS_OPEN_STEP1: true,
      IS_OPEN_STEP1_M1: true,
      IS_OPEN_STEP1_M4_QUOTA: true,
      IS_OPEN_STEP1_M4_GENERAL: true,
      IS_OPEN_STEP2: true,
      IS_OPEN_STEP3: true,
      IS_OPEN_RESULT: true,
    };
    for (var r = 1; r < latestRows.length; r++) {
      var lk = String(latestRows[r][0]).trim();
      if (latestFlags[lk] !== undefined) {
        latestFlags[lk] = String(latestRows[r][1]).trim().toLowerCase() === 'true';
      }
    }
    cache.put('cfg_flags_v1', JSON.stringify(latestFlags), 30);
    return { ok: true, data: latestFlags };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminListAdmins_(token) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var uname = String(rows[i][0] || '').trim();
    if (!uname) continue;
    var r = String(rows[i][3] || 'staff').trim().toLowerCase();
    list.push({
      Username: uname,
      Role: r === 'superadmin' ? 'superadmin' : 'staff',
    });
  }
  return { ok: true, data: list };
}

function handleAdminCreateStaff_(token, payload) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;

  var username = str_(payload.username).toLowerCase();
  var password = String(payload.password || '');

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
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

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === username) {
        return {
          ok: false,
          error: 'VALIDATION_ERROR',
          message: 'มีชื่อผู้ใช้นี้อยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น',
        };
      }
    }

    var salt = Utilities.getUuid().slice(0, 16);
    var hash = sha256Hex_(salt + ':' + password);
    var nextRow = sheet.getLastRow() + 1;
    var range = sheet.getRange(nextRow, 1, 1, 4);
    range.setNumberFormat('@');
    range.setValues([[username, salt, hash, 'staff']]);
    appendLog_(guard.session.username, 'adminCreateStaff', '-', 'สร้างบัญชี Staff: ' + username);
    SpreadsheetApp.flush();

    return { ok: true, data: { Username: username, Role: 'staff' } };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminResetStaffPassword_(token, payload) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;

  var username = str_(payload.username).toLowerCase();
  var password = String(payload.password || '');
  if (!username) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'ไม่พบชื่อผู้ใช้ที่ต้องการรีเซ็ต' };
  }
  if (password.length < 8) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === username) {
        var existingRole = String(rows[i][3] || 'staff').trim().toLowerCase();
        if (existingRole === 'superadmin') {
          return {
            ok: false,
            error: 'FORBIDDEN',
            message: 'กรุณาเปลี่ยนรหัสผ่านบัญชี Super Admin ผ่าน Script Properties เท่านั้น',
          };
        }
        var salt = Utilities.getUuid().slice(0, 16);
        var hash = sha256Hex_(salt + ':' + password);
        var pwRange = sheet.getRange(i + 1, 2, 1, 2);
        pwRange.setNumberFormat('@');
        pwRange.setValues([[salt, hash]]);
        CacheService.getScriptCache().remove('fail_' + username);
        appendLog_(guard.session.username, 'adminResetStaffPassword', '-', 'รีเซ็ตรหัสผ่านบัญชี Staff: ' + username);
        SpreadsheetApp.flush();
        return { ok: true, data: { Username: username } };
      }
    }
    return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบบัญชี Staff นี้ในระบบ' };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminChangeOwnPassword_(token, payload) {
  var session = verifyAdminSession_(token);
  if (!session) {
    return { ok: false, error: 'UNAUTHORIZED', message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' };
  }

  var currentPassword = String(payload.currentPassword || '');
  var newPassword = String(payload.newPassword || '');
  if (!currentPassword) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'กรุณากรอกรหัสผ่านปัจจุบัน' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร' };
  }
  if (newPassword === currentPassword) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
    var rows = sheet.getDataRange().getValues();
    var matched = null;
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === session.username) {
        matched = {
          salt: String(rows[i][1] || '').trim(),
          hash: String(rows[i][2] || '').trim(),
          role: String(rows[i][3] || 'staff').trim().toLowerCase() === 'superadmin' ? 'superadmin' : 'staff',
        };
        break;
      }
    }

    if (!matched || sha256Hex_(matched.salt + ':' + currentPassword) !== matched.hash) {
      return {
        ok: false,
        error: 'INVALID_CREDENTIALS',
        message: 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
      };
    }

    upsertAdminCredential_(sheet, session.username, newPassword, matched.role);
    CacheService.getScriptCache().remove('fail_' + session.username);
    appendLog_(session.username, 'adminChangeOwnPassword', '-', 'เปลี่ยนรหัสผ่านบัญชีตนเองเรียบร้อย');
    SpreadsheetApp.flush();
    return { ok: true, data: { Username: session.username } };
  } finally {
    lock.releaseLock();
  }
}

function handleAdminDeleteStaff_(token, payload) {
  var guard = requireSuperAdmin_(token);
  if (!guard.ok) return guard.error;

  var username = str_(payload.username).toLowerCase();
  if (!username) {
    return { ok: false, error: 'VALIDATION_ERROR', message: 'ไม่พบชื่อผู้ใช้ที่ต้องการลบ' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    return { ok: false, error: 'SERVER_BUSY', message: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSheet_(ss, SHEET_NAMES.ADMINS, ADMIN_HEADERS);
    var rows = sheet.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === username) {
        var existingRole = String(rows[i][3] || 'staff').trim().toLowerCase();
        if (existingRole === 'superadmin' || username === guard.session.username) {
          return {
            ok: false,
            error: 'FORBIDDEN',
            message: 'ไม่สามารถลบบัญชีผู้ดูแลระบบหลัก (Super Admin) ได้',
          };
        }
        sheet.deleteRow(i + 1);
        appendLog_(guard.session.username, 'adminDeleteStaff', '-', 'ลบบัญชี Staff: ' + username);
        SpreadsheetApp.flush();
        return { ok: true, data: { Username: username } };
      }
    }
    return { ok: false, error: 'NOT_FOUND', message: 'ไม่พบบัญชี Staff นี้ในระบบ' };
  } finally {
    lock.releaseLock();
  }
}

/* ==================== HELPERS ==================== */

function verifyAdminSession_(token) {
  if (!token) return null;
  var raw = CacheService.getScriptCache().get('tok_' + token);
  if (!raw) return null;
  try {
    var parsed = JSON.parse(raw);
    if (parsed && parsed.username) {
      return {
        username: String(parsed.username),
        role: String(parsed.role || 'staff').toLowerCase() === 'superadmin' ? 'superadmin' : 'staff',
      };
    }
  } catch (e) {
    // ไม่อนุญาตเซสชันรูปแบบเก่าที่ไม่มีข้อมูล role เพื่อความปลอดภัย
    return null;
  }
  return null;
}

function requireSuperAdmin_(token) {
  var session = verifyAdminSession_(token);
  if (!session) {
    return {
      ok: false,
      error: { ok: false, error: 'UNAUTHORIZED', message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' },
    };
  }
  if (session.role !== 'superadmin') {
    return {
      ok: false,
      error: {
        ok: false,
        error: 'FORBIDDEN',
        message: 'บัญชีเจ้าหน้าที่ทั่วไป (Staff) ไม่มีสิทธิ์ใช้งานคำสั่งนี้',
      },
    };
  }
  return { ok: true, session: session };
}

function nextApplicationNo_(sheet) {
  var props = PropertiesService.getScriptProperties();
  var saved = Number(props.getProperty('APP_NO_COUNTER') || 0);
  var floorFromSheet = Math.max(100, sheet.getLastRow() + 99);
  var next = Math.max(saved, floorFromSheet) + 1;
  props.setProperty('APP_NO_COUNTER', String(next));
  return 'KW69-' + String(next).padStart(5, '0');
}

function getConfigFlags_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('cfg_flags_v1');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (e) {
      // อ่านจาก Sheet ใหม่ถ้า cache เสียหาย
    }
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEET_NAMES.CONFIG, CONFIG_HEADERS);
  var rows = sheet.getDataRange().getValues();
  var flags = {
    IS_OPEN_STEP1: true,
    IS_OPEN_STEP1_M1: true,
    IS_OPEN_STEP1_M4_QUOTA: true,
    IS_OPEN_STEP1_M4_GENERAL: true,
    IS_OPEN_STEP2: true,
    IS_OPEN_STEP3: true,
    IS_OPEN_RESULT: true,
  };
  for (var i = 1; i < rows.length; i++) {
    var k = String(rows[i][0]).trim();
    if (flags[k] !== undefined) {
      flags[k] = String(rows[i][1]).trim().toLowerCase() === 'true';
    }
  }
  cache.put('cfg_flags_v1', JSON.stringify(flags), 30);
  return flags;
}

function appendLog_(adminUser, action, targetId, summary) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEET_NAMES.LOGS, LOG_HEADERS);
  sheet.appendRow([new Date().toISOString(), adminUser, action, targetId, summary]);
}

function getOrCreateRootFolderId_() {
  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('UPLOAD_FOLDER_ID');
  if (savedId) {
    try {
      DriveApp.getFolderById(savedId);
      return savedId;
    } catch (e) {
      // โฟลเดอร์ถูกลบ สร้างใหม่
    }
  }
  var iter = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  var folder = iter.hasNext() ? iter.next() : DriveApp.createFolder(DRIVE_FOLDER_NAME);
  props.setProperty('UPLOAD_FOLDER_ID', folder.getId());
  return folder.getId();
}

function estimateDataUrlBytes_(dataUrl) {
  var parts = String(dataUrl || '').split(',');
  if (parts.length !== 2) return 0;
  return Math.round((parts[1].length * 3) / 4);
}

function validateTotalUploadSize_(metas, maxTotalMB) {
  var limitMB = maxTotalMB || 7;
  var maxBytes = limitMB * 1024 * 1024;
  var totalBytes = 0;
  if (!Array.isArray(metas)) return;
  for (var i = 0; i < metas.length; i++) {
    var meta = metas[i];
    if (meta && meta.dataUrl && String(meta.dataUrl).indexOf('data:') === 0) {
      totalBytes += estimateDataUrlBytes_(meta.dataUrl);
    }
  }
  if (totalBytes > maxBytes) {
    var totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
    throw new Error('ขนาดไฟล์รวมกัน ' + totalMB + ' MB เกินเพดาน ' + limitMB + ' MB ต่อครั้ง กรุณาลดขนาดไฟล์ก่อนอัปโหลด');
  }
}

function getOrCreateStudentFolder_(nationalId) {
  var rootFolder = DriveApp.getFolderById(getOrCreateRootFolderId_());
  var subIter = rootFolder.getFoldersByName(nationalId);
  return subIter.hasNext() ? subIter.next() : rootFolder.createFolder(nationalId);
}

function maybeUploadFile_(nationalId, label, meta, optStudentFolder) {
  if (!meta || !meta.dataUrl || String(meta.dataUrl).indexOf('data:') !== 0) {
    return '';
  }
  var parts = String(meta.dataUrl).split(',');
  if (parts.length !== 2) return '';
  var mimeMatch = parts[0].match(/data:([^;]+);base64/);
  var mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  var isPdf = mimeType.indexOf('pdf') >= 0;
  var ext = isPdf ? '.pdf' : '.jpg';
  var bytes = Utilities.base64Decode(parts[1]);
  var maxBytes = isPdf ? 2 * 1024 * 1024 : 1 * 1024 * 1024;
  if (bytes.length > maxBytes) {
    throw new Error(
      isPdf
        ? 'ไฟล์ PDF ' + label + ' มีขนาดใหญ่เกิน 2 MB กรุณาลดขนาดไฟล์ก่อนอัปโหลด'
        : 'ไฟล์รูปภาพ ' + label + ' มีขนาดใหญ่เกิน 1 MB กรุณาลดความละเอียดรูปภาพก่อนอัปโหลด'
    );
  }
  var blob = Utilities.newBlob(bytes, mimeType, nationalId + '_' + label + '_' + Date.now() + ext);

  var studentFolder = optStudentFolder || getOrCreateStudentFolder_(nationalId);
  var file = studentFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  var lastCol = sheet.getLastColumn();
  if (lastCol < headers.length) {
    var existing = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    var missing = headers.slice(existing.length);
    if (missing.length > 0) {
      sheet.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
    }
  }
  return sheet;
}

function findRowIndexById_(sheet, nationalId) {
  var idColIdx = STUDENT_HEADERS.indexOf('NationalID') + 1;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  var target = sanitizePersonId_(nationalId, 13);
  var vals = sheet.getRange(2, idColIdx, lastRow - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (sanitizePersonId_(vals[i][0], 13) === target) {
      return i + 2;
    }
  }
  return -1;
}

function findStudentById_(nationalId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEET_NAMES.STUDENTS, STUDENT_HEADERS);
  var idx = findRowIndexById_(sheet, nationalId);
  if (idx < 0) return null;
  return normalizeStudentOut_(rowToObject_(sheet, STUDENT_HEADERS, idx));
}

function getExistingIdsMap_(sheet) {
  var map = {};
  var idColIdx = STUDENT_HEADERS.indexOf('NationalID') + 1;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return map;
  var vals = sheet.getRange(2, idColIdx, lastRow - 1, 1).getValues();
  vals.forEach(function (r) {
    var k = sanitizePersonId_(r[0], 13);
    if (k) map[k] = true;
  });
  return map;
}

function rowToObject_(sheet, headers, rowIdx) {
  var vals = sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0];
  var obj = {};
  for (var i = 0; i < headers.length; i++) {
    obj[headers[i]] = vals[i] === undefined || vals[i] === null ? '' : String(vals[i]);
  }
  return obj;
}

function sheetToObjects_(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var rows = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return rows.map(function (r) {
    var obj = {};
    for (var i = 0; i < headers.length; i++) {
      obj[headers[i]] = r[i] === undefined || r[i] === null ? '' : String(r[i]);
    }
    return obj;
  });
}

function appendObjectAsRow_(sheet, headers, obj) {
  var row = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? "'" + String(obj[h]) : '';
  });
  sheet.appendRow(row);
}

function writeObjectToRow_(sheet, headers, rowIdx, obj) {
  var row = headers.map(function (h) {
    return obj[h] !== undefined && obj[h] !== null ? "'" + String(obj[h]) : '';
  });
  sheet.getRange(rowIdx, 1, 1, headers.length).setValues([row]);
}

function normalizeStudentOut_(obj) {
  return mergeObjects_(obj, {
    ConsentPDPA: String(obj.ConsentPDPA).toLowerCase() === 'true',
    ConsentSensitive: String(obj.ConsentSensitive).toLowerCase() === 'true',
  });
}

function mergeObjects_(base, patch) {
  var out = {};
  Object.keys(base).forEach(function (k) { out[k] = base[k]; });
  Object.keys(patch).forEach(function (k) { out[k] = patch[k]; });
  return out;
}

function sanitizeDigits_(val, maxLen) {
  return String(val || '').replace(/\D/g, '').slice(0, maxLen || 13);
}

function sanitizePersonId_(val, maxLen) {
  var limit = maxLen || 13;
  var s = String(val || '').trim().toUpperCase();
  if (s.charAt(0) === 'G') {
    return ('G' + s.slice(1).replace(/\D/g, '')).slice(0, limit);
  }
  return s.replace(/\D/g, '').slice(0, limit);
}

function str_(val) {
  return val === undefined || val === null ? '' : String(val).trim();
}

function isValidThaiId_(id) {
  var normalized = sanitizePersonId_(id, 13);
  if (/^G\d{12}$/.test(normalized)) return true;
  if (/^00\d{11}$/.test(normalized)) return true;
  if (!/^\d{13}$/.test(normalized)) return false;
  var sum = 0;
  for (var i = 0; i < 12; i++) {
    sum += Number(normalized[i]) * (13 - i);
  }
  var check = (11 - (sum % 11)) % 10;
  return check === Number(normalized[12]);
}

function maskNamePDPA_(prefix, first, last) {
  var maskWord = function (w, keep) {
    var chars = Array.from(String(w || '').trim());
    if (!chars.length) return '';
    if (chars.length <= keep) return chars[0] + '***';
    return chars.slice(0, keep).join('') + '*'.repeat(Math.min(4, Math.max(3, chars.length - keep)));
  };
  return [str_(prefix), maskWord(first, 1), maskWord(last, 2)].filter(Boolean).join(' ');
}

function sha256Hex_(input) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function verifyStudentDob_(id, birthDateBE) {
  var normalizedInput = normalizeBirthDateToBE_(birthDateBE);
  if (!normalizedInput) {
    return {
      ok: false,
      error: {
        ok: false,
        error: 'INVALID_DOB',
        message: 'กรุณากรอกวัน/เดือน/ปีเกิด (พ.ศ.) ในรูปแบบ วว/ดด/ปปปป เช่น 14/05/2554',
      },
    };
  }

  var cache = CacheService.getScriptCache();
  var failKey = 'dobfail_' + id;
  var failCount = Number(cache.get(failKey) || 0);
  if (failCount >= MAX_LOGIN_ATTEMPTS) {
    return {
      ok: false,
      error: {
        ok: false,
        error: 'RATE_LIMITED',
        message: 'กรอกวัน/เดือน/ปีเกิดไม่ถูกต้องเกิน 5 ครั้ง ระบบระงับการเข้าใช้งานชั่วคราว 15 นาที',
      },
    };
  }

  var record = findStudentById_(id);
  if (!record) {
    return {
      ok: false,
      error: { ok: false, error: 'NOT_FOUND', message: 'ไม่พบข้อมูลการสมัครขั้นที่ 1 ในระบบ' },
    };
  }

  var storedBE = normalizeBirthDateToBE_(record.BirthDate);
  if (!storedBE || storedBE !== normalizedInput) {
    var nextFail = failCount + 1;
    cache.put(failKey, String(nextFail), LOCKOUT_TTL_SECONDS);
    return {
      ok: false,
      error: {
        ok: false,
        error: nextFail >= MAX_LOGIN_ATTEMPTS ? 'RATE_LIMITED' : 'INVALID_DOB',
        message:
          nextFail >= MAX_LOGIN_ATTEMPTS
            ? 'กรอกวัน/เดือน/ปีเกิดไม่ถูกต้องครบ 5 ครั้ง ระบบระงับการเข้าใช้งานชั่วคราว 15 นาที'
            : 'วัน/เดือน/ปีเกิด (พ.ศ.) ไม่ตรงกับข้อมูลที่สมัครไว้ (เหลือโอกาส ' + (MAX_LOGIN_ATTEMPTS - nextFail) + ' ครั้ง)',
      },
    };
  }

  cache.remove(failKey);
  return { ok: true, record: record };
}

function normalizeBirthDateToBE_(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';

  // ISO YYYY-MM-DD (ค.ศ. หรือ พ.ศ.)
  var iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    var y = Number(iso[1]);
    var m = Number(iso[2]);
    var d = Number(iso[3]);
    if (y < 2400) y += 543;
    if (m < 1 || m > 12 || d < 1 || d > 31) return '';
    return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + String(y);
  }

  // DD/MM/YYYY หรือ D/M/YYYY หรือคั่นด้วย -
  var dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    var dd = Number(dmy[1]);
    var mm = Number(dmy[2]);
    var yy = Number(dmy[3]);
    if (yy < 2400) yy += 543;
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return '';
    return String(dd).padStart(2, '0') + '/' + String(mm).padStart(2, '0') + '/' + String(yy);
  }

  // เลขล้วน 8 หลัก DDMMYYYY (พ.ศ. หรือ ค.ศ.)
  var digits = s.replace(/\D/g, '');
  if (digits.length === 8) {
    var d2 = Number(digits.slice(0, 2));
    var m2 = Number(digits.slice(2, 4));
    var y2 = Number(digits.slice(4, 8));
    if (y2 < 2400) y2 += 543;
    if (m2 >= 1 && m2 <= 12 && d2 >= 1 && d2 <= 31) {
      return String(d2).padStart(2, '0') + '/' + String(m2).padStart(2, '0') + '/' + String(y2);
    }
  }

  // กรณี Google Sheets คืนค่าเป็น Date String เช่น "Sat May 14 2011 00:00:00 GMT+0700"
  var parsedDate = new Date(s);
  if (!isNaN(parsedDate.getTime())) {
    var tzDate = Utilities.formatDate(parsedDate, 'Asia/Bangkok', 'dd/MM/yyyy');
    var p = tzDate.split('/');
    var yr = Number(p[2]);
    if (yr < 2400) yr += 543;
    return p[0] + '/' + p[1] + '/' + String(yr);
  }

  return '';
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
