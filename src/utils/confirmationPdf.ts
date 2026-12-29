import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import {
  getRankedTracks,
  isM4Quota,
  NO_TRACK_LABEL,
  SCHOOL_INFO,
  StudentRecord,
} from '../types';
import { formatThaiDateOnly, formatThaiDateTime, formatThaiID } from '../utils';

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  styles?: Partial<CSSStyleDeclaration>,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (styles) Object.assign(el.style, styles);
  if (text !== undefined) el.textContent = text;
  return el;
}

function addField(
  grid: HTMLElement,
  label: string,
  value: string,
  options?: { fullWidth?: boolean; mono?: boolean }
): void {
  const wrap = makeEl('div', {
    gridColumn: options?.fullWidth ? '1 / -1' : 'auto',
    paddingBottom: '10px',
    borderBottom: '1px solid #F1F5F9',
  });
  const dt = makeEl(
    'div',
    {
      fontSize: '12px',
      color: '#64748B',
      marginBottom: '3px',
    },
    label
  );
  const dd = makeEl(
    'div',
    {
      fontSize: '15px',
      fontWeight: '500',
      color: '#0F172A',
      fontFamily: options?.mono
        ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
        : "'Kanit', sans-serif",
      lineHeight: '1.45',
      wordBreak: 'break-word',
    },
    value || '-'
  );
  wrap.appendChild(dt);
  wrap.appendChild(dd);
  grid.appendChild(wrap);
}

/**
 * Generates and downloads a crisp A4 Thai PDF confirmation slip using pure hex colors
 * (avoiding html2canvas v1.4 incompatibility with Tailwind v4 oklch() colors).
 */
export async function downloadSlipAsPdf(record: StudentRecord): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Create off-screen A4 container with pure hex colors only (zero Tailwind classes)
  const host = makeEl('div', {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: '794px',
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontFamily: "'Kanit', sans-serif",
    padding: '44px 48px',
    boxSizing: 'border-box',
    zIndex: '-1',
  });
  host.id = '__kanu_pdf_slip__';

  // Header
  const header = makeEl('div', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '20px',
    paddingBottom: '20px',
    borderBottom: '3px solid #4B236E',
  });

  const brandWrap = makeEl('div', {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  });

  const crest = document.createElement('img');
  crest.src = `${import.meta.env.BASE_URL}assets/aistudio/cropped-logo-khanu512_8972c15f.png`;
  Object.assign(crest.style, {
    width: '68px',
    height: '68px',
    objectFit: 'contain',
    flexShrink: '0',
  });
  await new Promise<void>((resolve) => {
    if (crest.complete && crest.naturalWidth > 0) {
      resolve();
      return;
    }
    const timer = window.setTimeout(resolve, 2000);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    crest.onload = done;
    crest.onerror = () => {
      crest.style.display = 'none';
      done();
    };
  });

  const titleBox = makeEl('div');
  titleBox.appendChild(
    makeEl(
      'div',
      { fontSize: '22px', fontWeight: '700', color: '#4B236E', lineHeight: '1.25' },
      'ใบยืนยันการสมัครเรียนออนไลน์'
    )
  );
  titleBox.appendChild(
    makeEl(
      'div',
      { fontSize: '14px', color: '#334155', marginTop: '3px' },
      `${SCHOOL_INFO.name} · ปีการศึกษา ${SCHOOL_INFO.academicYear}`
    )
  );
  titleBox.appendChild(
    makeEl(
      'div',
      { fontSize: '12px', color: '#64748B', marginTop: '2px' },
      SCHOOL_INFO.affiliation
    )
  );

  brandWrap.appendChild(crest);
  brandWrap.appendChild(titleBox);

  const appNoBox = makeEl('div', {
    textAlign: 'right',
    backgroundColor: '#F5F0FA',
    border: '1px solid #DDD1EB',
    borderRadius: '10px',
    padding: '10px 14px',
    flexShrink: '0',
  });
  appNoBox.appendChild(
    makeEl('div', { fontSize: '11px', color: '#64748B' }, 'เลขที่ใบสมัคร')
  );
  appNoBox.appendChild(
    makeEl(
      'div',
      {
        fontSize: '18px',
        fontWeight: '700',
        color: '#4B236E',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      },
      record.ApplicationNo || '-'
    )
  );

  header.appendChild(brandWrap);
  header.appendChild(appNoBox);
  host.appendChild(header);

  // Body grid
  const grid = makeEl('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: '28px',
    rowGap: '14px',
    padding: '28px 0 24px',
  });

  const fullAddress = [
    record.HouseNo ? `บ้านเลขที่ ${record.HouseNo}` : '',
    record.Moo ? `หมู่ ${record.Moo}` : '',
    record.Road ? `ถนน${record.Road}` : '',
    record.SubDistrict ? `ตำบล/แขวง ${record.SubDistrict}` : '',
    record.District ? `อำเภอ/เขต ${record.District}` : '',
    record.Province ? `จังหวัด${record.Province}` : '',
    record.PostalCode || '',
  ]
    .filter(Boolean)
    .join(' ');

  addField(grid, 'ชื่อ - นามสกุล ผู้สมัคร', `${record.Prefix}${record.FirstName} ${record.LastName}`);
  addField(grid, 'เลขประจำตัวประชาชน', formatThaiID(record.NationalID), { mono: true });
  addField(grid, 'วันเดือนปีเกิด (พ.ศ.)', formatThaiDateOnly(record.BirthDate));
  addField(
    grid,
    'สัญชาติ / เชื้อชาติ / ศาสนา',
    `${record.Nationality || 'ไทย'} / ${record.Ethnicity || 'ไทย'} / ${record.Religion || 'พุทธ'}`
  );
  addField(
    grid,
    'ระดับชั้นที่สมัคร',
    `มัธยมศึกษาปีที่ ${record.Level === 'ม.1' ? '1' : '4'}`
  );
  addField(grid, 'ประเภทการสมัคร', record.ApplyType);
  if (record.Level === 'ม.4') {
    const ranks = getRankedTracks(record);
    const trackDisplay =
      ranks.length > 1
        ? ranks.map((t, i) => `อันดับ ${i + 1}: ${t}`).join('  |  ')
        : ranks[0] || NO_TRACK_LABEL;
    addField(grid, 'แผนการเรียนที่เลือก', trackDisplay, { fullWidth: true });
  }
  addField(
    grid,
    'โรงเรียนเดิม',
    `${record.PrevSchool || '-'}${record.PrevSchoolProvince ? ` (จังหวัด${record.PrevSchoolProvince})` : ''}`
  );
  addField(grid, 'ผลการเรียนเฉลี่ยสะสม', record.GPAX || '-');
  addField(grid, 'เบอร์นักเรียน', record.Phone || '-', { mono: true });
  addField(grid, 'เบอร์โทรผู้ปกครอง', record.GuardianPhone || '-', { mono: true });
  addField(
    grid,
    'เอกสารประกอบที่ใช้',
    isM4Quota(record.Level, record.ApplyType)
      ? 'ไม่ต้องอัปโหลดในขั้นตอนที่ 1'
      : record.DocType || '-'
  );
  addField(grid, 'รหัสประจำบ้าน', record.HouseCode || '-', { mono: true });
  addField(grid, 'สถานะเอกสารขั้นที่ 1', record.Status_S1 || 'รอตรวจสอบ');
  addField(grid, 'ที่อยู่ตามทะเบียนบ้าน', fullAddress || '-', { fullWidth: true });
  addField(grid, 'วันเวลาที่ส่งใบสมัคร', formatThaiDateTime(record.SubmittedAt_S1), {
    fullWidth: true,
  });

  host.appendChild(grid);

  // Notice & Footer
  const notice = makeEl(
    'div',
    {
      marginTop: '8px',
      padding: '14px 16px',
      backgroundColor: '#F8FAFC',
      border: '1px solid #E2E8F0',
      borderRadius: '10px',
      fontSize: '12px',
      color: '#475569',
      lineHeight: '1.6',
    },
    'หมายเหตุ: กรุณาเก็บเอกสารฉบับนี้ไว้เป็นหลักฐานการสมัครเรียน และตรวจสอบผลการตรวจสอบเอกสารได้ที่หน้าตรวจสอบสถานะ โดยใช้วัน/เดือน/ปีเกิด (พ.ศ.) เป็นข้อมูลยืนยันตัวตนในขั้นตอนถัดไป'
  );
  host.appendChild(notice);

  const footer = makeEl('div', {
    marginTop: '24px',
    paddingTop: '14px',
    borderTop: '1px solid #CBD5E1',
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
    color: '#64748B',
  });
  footer.appendChild(
    makeEl('span', undefined, 'ยืนยันความยินยอมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล เรียบร้อยแล้ว')
  );
  footer.appendChild(
    makeEl('span', undefined, `${SCHOOL_INFO.website} · โทร ${SCHOOL_INFO.phone}`)
  );
  host.appendChild(footer);

  document.body.appendChild(host);
  try {
    const canvas = await html2canvas(host, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#FFFFFF',
      logging: false,
      width: 794,
      windowWidth: 794,
      scrollX: 0,
      scrollY: 0,
      x: 0,
      y: 0,
      onclone: (clonedDoc) => {
        // Strip Tailwind v4 stylesheets that contain oklch() colors incompatible with html2canvas v1.4
        clonedDoc.querySelectorAll('style').forEach((el) => el.remove());
        clonedDoc.querySelectorAll('link[rel="stylesheet"]').forEach((el) => {
          const href = el.getAttribute('href') || '';
          if (!href.includes('fonts.googleapis.com')) {
            el.remove();
          }
        });
        const clonedHost = clonedDoc.getElementById('__kanu_pdf_slip__');
        if (clonedHost) {
          clonedDoc.body.innerHTML = '';
          clonedDoc.body.style.margin = '0';
          clonedDoc.body.style.padding = '0';
          clonedDoc.body.style.backgroundColor = '#FFFFFF';
          clonedDoc.body.style.fontFamily = "'Kanit', sans-serif";
          Object.assign(clonedHost.style, {
            position: 'static',
            left: '0',
            top: '0',
            zIndex: '1',
            margin: '0',
          });
          clonedDoc.body.appendChild(clonedHost);
        }
      },
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const maxWidth = pageWidth - margin * 2;
    const maxHeight = pageHeight - margin * 2;
    const ratio = Math.min(maxWidth / canvas.width, maxHeight / canvas.height);
    const renderWidth = canvas.width * ratio;
    const renderHeight = canvas.height * ratio;
    const offsetX = (pageWidth - renderWidth) / 2;

    pdf.addImage(imgData, 'PNG', offsetX, margin, renderWidth, renderHeight, undefined, 'FAST');

    const safeNo = (record.ApplicationNo || 'slip').replace(/[^a-zA-Z0-9ก-๙_-]/g, '_');
    pdf.save(`ใบยืนยันการสมัคร_${safeNo}.pdf`);
  } finally {
    document.body.removeChild(host);
  }
}
