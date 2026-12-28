export interface ThaiSubDistrict {
  id: number;
  name: string;
  zipCode: string;
}

export interface ThaiDistrict {
  id: number;
  name: string;
  subDistricts: ThaiSubDistrict[];
}

export interface ThaiProvince {
  id: number;
  name: string;
  districts: ThaiDistrict[];
}

export interface PostalMatch {
  province: string;
  district: string;
  subDistrict: string;
  zipCode: string;
}

// Primary CDN (jsDelivr) + GitHub Raw fallback for kongvut/thai-province-data (v3 latest)
const THAI_ADDRESS_URLS = [
  'https://raw.githubusercontent.com/kongvut/thai-province-data/refs/heads/master/api/latest/province_with_district_and_sub_district.json',
  'https://cdn.jsdelivr.net/gh/kongvut/thai-province-data@master/api/latest/province_with_district_and_sub_district.json',
];

// Static 77 provinces fallback so province dropdown works instantaneously before/if CDN fails
export const THAI_PROVINCES_FALLBACK: string[] = [
  'กรุงเทพมหานคร', 'กระบี่', 'กาญจนบุรี', 'กาฬสินธุ์', 'กำแพงเพชร',
  'ขอนแก่น', 'จันทบุรี', 'ฉะเชิงเทรา', 'ชลบุรี', 'ชัยนาท',
  'ชัยภูมิ', 'ชุมพร', 'เชียงราย', 'เชียงใหม่', 'ตรัง',
  'ตราด', 'ตาก', 'นครนายก', 'นครปฐม', 'นครพนม',
  'นครราชสีมา', 'นครศรีธรรมราช', 'นครสวรรค์', 'นนทบุรี', 'นราธิวาส',
  'น่าน', 'บึงกาฬ', 'บุรีรัมย์', 'ปทุมธานี', 'ประจวบคีรีขันธ์',
  'ปราจีนบุรี', 'ปัตตานี', 'พระนครศรีอยุธยา', 'พะเยา', 'พังงา',
  'พัทลุง', 'พิจิตร', 'พิษณุโลก', 'เพชรบุรี', 'เพชรบูรณ์',
  'แพร่', 'ภูเก็ต', 'มหาสารคาม', 'มุกดาหาร', 'แม่ฮ่องสอน',
  'ยโสธร', 'ยะลา', 'ร้อยเอ็ด', 'ระนอง', 'ระยอง',
  'ราชบุรี', 'ลพบุรี', 'ลำปาง', 'ลำพูน', 'เลย',
  'ศรีสะเกษ', 'สกลนคร', 'สงขลา', 'สตูล', 'สมุทรปราการ',
  'สมุทรสงคราม', 'สมุทรสาคร', 'สระแก้ว', 'สระบุรี', 'สิงห์บุรี',
  'สุโขทัย', 'สุพรรณบุรี', 'สุราษฎร์ธานี', 'สุรินทร์', 'หนองคาย',
  'หนองบัวลำภู', 'อ่างทอง', 'อำนาจเจริญ', 'อุดรธานี', 'อุตรดิตถ์',
  'อุทัยธานี', 'อุบลราชธานี',
];

export const M1_SERVICE_AREA_PROVINCE = 'กำแพงเพชร';
export const M1_SERVICE_AREA_DISTRICT = 'ขาณุวรลักษบุรี';
export const M1_SERVICE_AREA_SUBDISTRICTS = ['แสนตอ', 'เกาะตาล', 'ยางสูง', 'ป่าพุทรา'] as const;

export function isInM1ServiceArea(province: string, district: string, subDistrict: string): boolean {
  const p = province.trim().replace(/^(จังหวัด|จ\.)/, '').trim();
  const d = district.trim().replace(/^(อำเภอ|อ\.)/, '').trim();
  const s = subDistrict.trim().replace(/^(ตำบล|ต\.)/, '').trim();
  return (
    p === M1_SERVICE_AREA_PROVINCE &&
    d === M1_SERVICE_AREA_DISTRICT &&
    (M1_SERVICE_AREA_SUBDISTRICTS as readonly string[]).includes(s)
  );
}

let cachedProvinces: ThaiProvince[] | null = null;
let inflightPromise: Promise<ThaiProvince[]> | null = null;

function extractThaiName(rawName: unknown): string {
  if (typeof rawName === 'string') return rawName.trim();
  if (rawName && typeof rawName === 'object' && 'th' in rawName) {
    return String((rawName as { th?: unknown }).th ?? '').trim();
  }
  return '';
}

function normalizeGeoData(rawList: unknown): ThaiProvince[] {
  if (!Array.isArray(rawList)) return [];
  const provinces: ThaiProvince[] = [];

  for (const p of rawList) {
    if (!p || typeof p !== 'object') continue;
    const pObj = p as Record<string, unknown>;
    const pName = extractThaiName(pObj.name ?? pObj.name_th);
    if (!pName) continue;

    const rawDistricts = Array.isArray(pObj.districts)
      ? pObj.districts
      : Array.isArray(pObj.amphure)
      ? pObj.amphure
      : [];

    const districts: ThaiDistrict[] = [];
    for (const d of rawDistricts) {
      if (!d || typeof d !== 'object') continue;
      const dObj = d as Record<string, unknown>;
      const dName = extractThaiName(dObj.name ?? dObj.name_th);
      if (!dName) continue;

      const rawSubs = Array.isArray(dObj.sub_districts)
        ? dObj.sub_districts
        : Array.isArray(dObj.tambon)
        ? dObj.tambon
        : [];

      const subDistricts: ThaiSubDistrict[] = [];
      for (const s of rawSubs) {
        if (!s || typeof s !== 'object') continue;
        const sObj = s as Record<string, unknown>;
        const sName = extractThaiName(sObj.name ?? sObj.name_th);
        const zip = String(sObj.zip_code ?? '').replace(/\D/g, '').slice(0, 5);
        if (!sName) continue;
        subDistricts.push({
          id: Number(sObj.id) || 0,
          name: sName,
          zipCode: zip,
        });
      }

      subDistricts.sort((a, b) => a.name.localeCompare(b.name, 'th'));
      districts.push({
        id: Number(dObj.id) || 0,
        name: dName,
        subDistricts,
      });
    }

    districts.sort((a, b) => a.name.localeCompare(b.name, 'th'));
    provinces.push({
      id: Number(pObj.id) || 0,
      name: pName,
      districts,
    });
  }

  provinces.sort((a, b) => a.name.localeCompare(b.name, 'th'));
  return provinces;
}

export async function loadThaiAddressDatabase(): Promise<ThaiProvince[]> {
  if (cachedProvinces && cachedProvinces.length > 0) {
    return cachedProvinces;
  }
  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    for (const url of THAI_ADDRESS_URLS) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) continue;
        const json = (await res.json()) as unknown;
        const parsed = normalizeGeoData(json);
        if (parsed.length > 0) {
          cachedProvinces = parsed;
          return parsed;
        }
      } catch {
        // Try fallback URL
      }
    }
    inflightPromise = null;
    throw new Error('ไม่สามารถโหลดฐานข้อมูลที่อยู่ประเทศไทยได้ในขณะนี้');
  })();

  return inflightPromise;
}

export function findMatchesByPostalCode(
  provinces: ThaiProvince[],
  postalCode: string
): PostalMatch[] {
  const clean = postalCode.replace(/\D/g, '').slice(0, 5);
  if (clean.length !== 5) return [];

  const matches: PostalMatch[] = [];
  for (const p of provinces) {
    for (const d of p.districts) {
      for (const s of d.subDistricts) {
        if (s.zipCode === clean) {
          matches.push({
            province: p.name,
            district: d.name,
            subDistrict: s.name,
            zipCode: clean,
          });
        }
      }
    }
  }
  return matches;
}
