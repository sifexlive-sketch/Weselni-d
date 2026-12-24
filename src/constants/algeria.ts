export const WILAYAS: string[] = [
  'أدرار', 'الشلف', 'الأغواط', 'أم البواقي', 'باتنة', 'بجاية', 'بسكرة', 'بشار',
  'البليدة', 'البويرة', 'تمنراست', 'تبسة', 'تلمسان', 'تيارت', 'تيزي وزو', 'الجزائر',
  'الجلفة', 'جيجل', 'سطيف', 'سعيدة', 'سكيكدة', 'سيدي بلعباس', 'عنابة', 'قالمة',
  'قسنطينة', 'المدية', 'مستغانم', 'المسيلة', 'معسكر', 'ورقلة', 'وهران', 'البيض',
  'إليزي', 'برج بوعريريج', 'بومرداس', 'الطارف', 'تندوف', 'تيسمسيلت', 'الوادي', 'خنشلة',
  'سوق أهراس', 'تيبازة', 'ميلة', 'عين الدفلى', 'النعامة', 'عين تموشنت', 'غرداية', 'غليزان',
  'تيميمون', 'برج باجي مختار', 'أولاد جلال', 'بني عباس', 'عين صالح', 'عين قزام', 'تقرت', 'جانت',
  'المغير', 'المنيعة', 'أفلو', 'بريكة', 'قصر الشلالة', 'مسعد', 'عين وسارة', 'بوسعادة',
  'الأبيض سيدي الشيخ', 'القنطرة', 'بئر العاتر', 'قصر البخاري', 'العريشة',
];

export const WILAYA_COORDS: Record<string, { lat: number; lng: number }> = {
  'الجزائر': { lat: 36.7538, lng: 3.0588 },
  'وهران': { lat: 35.6971, lng: -0.6308 },
  'قسنطينة': { lat: 36.365, lng: 6.6147 },
  'عنابة': { lat: 36.9, lng: 7.7667 },
  'البليدة': { lat: 36.47, lng: 2.83 },
  'سطيف': { lat: 36.1898, lng: 5.4108 },
  'باتنة': { lat: 35.5559, lng: 6.1741 },
  'تلمسان': { lat: 34.8783, lng: -1.315 },
  'بجاية': { lat: 36.7509, lng: 5.0567 },
  'تيزي وزو': { lat: 36.7169, lng: 4.0497 },
  'بسكرة': { lat: 34.85, lng: 5.7333 },
  'ورقلة': { lat: 31.95, lng: 5.3333 },
  'بشار': { lat: 31.6167, lng: -2.2167 },
  'أدرار': { lat: 27.8742, lng: -0.2939 },
  'تمنراست': { lat: 22.785, lng: 5.5228 },
  'غرداية': { lat: 32.4909, lng: 3.6735 },
  'الشلف': { lat: 36.1652, lng: 1.3345 },
  'الأغواط': { lat: 33.8, lng: 2.8651 },
  'الجلفة': { lat: 34.6728, lng: 3.263 },
  'سيدي بلعباس': { lat: 35.1899, lng: -0.6308 },
  'سكيكدة': { lat: 36.8762, lng: 6.9092 },
  'جيجل': { lat: 36.8206, lng: 5.7667 },
  'مستغانم': { lat: 35.9311, lng: 0.0892 },
  'بومرداس': { lat: 36.7667, lng: 3.4772 },
  'تيبازة': { lat: 36.5897, lng: 2.4475 },
  'الوادي': { lat: 33.3683, lng: 6.8674 },
  'تقرت': { lat: 33.1053, lng: 6.058 },
  'برج بوعريريج': { lat: 36.0732, lng: 4.7611 },
  'المسيلة': { lat: 35.7058, lng: 4.5419 },
  'معسكر': { lat: 35.3966, lng: 0.1403 },
};

export const ALGERIA_CENTER = { lat: 36.7538, lng: 3.0588 };

export interface AlgeriaPlace {
  name: string;
  wilaya: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

export const ALGERIA_PLACES: AlgeriaPlace[] = [
  // Algiers communes & landmarks (accurate coordinates)
  { name: 'براقي', wilaya: 'الجزائر', lat: 36.6667, lng: 3.0958, aliases: ['يراقي', 'baraki'] },
  { name: 'باب الواد', wilaya: 'الجزائر', lat: 36.7906, lng: 3.0497, aliases: ['باب الوادي', 'bab el oued'] },
  { name: 'الجزائر الوسطى', wilaya: 'الجزائر', lat: 36.7689, lng: 3.0542, aliases: ['وسط العاصمة', 'أودان', 'alger centre'] },
  { name: 'حيدرة', wilaya: 'الجزائر', lat: 36.7429, lng: 3.0419, aliases: ['hydra'] },
  { name: 'القبة', wilaya: 'الجزائر', lat: 36.7239, lng: 3.0897, aliases: ['kouba'] },
  { name: 'باب الزوار', wilaya: 'الجزائر', lat: 36.7261, lng: 3.1828, aliases: ['bab ezzouar'] },
  { name: 'جامعة باب الزوار (USTHB)', wilaya: 'الجزائر', lat: 36.7118, lng: 3.1806, aliases: ['usthb', 'جامعة هواري بومدين'] },
  { name: 'الدار البيضاء', wilaya: 'الجزائر', lat: 36.7142, lng: 3.2125, aliases: ['dar el beida'] },
  { name: 'مطار هواري بومدين', wilaya: 'الجزائر', lat: 36.691, lng: 3.2154, aliases: ['مطار الجزائر', 'airport'] },
  { name: 'حسين داي', wilaya: 'الجزائر', lat: 36.7434, lng: 3.0953, aliases: ['hussein dey'] },
  { name: 'بئر مراد رايس', wilaya: 'الجزائر', lat: 36.7405, lng: 3.0544, aliases: ['بير مراد رايس'] },
  { name: 'بئر خادم', wilaya: 'الجزائر', lat: 36.7155, lng: 3.0494, aliases: ['بير خادم', 'birkhadem'] },
  { name: 'الأبيار', wilaya: 'الجزائر', lat: 36.7667, lng: 3.0333, aliases: ['el biar'] },
  { name: 'بوزريعة', wilaya: 'الجزائر', lat: 36.7911, lng: 3.0169, aliases: ['bouzareah'] },
  { name: 'دالي إبراهيم', wilaya: 'الجزائر', lat: 36.758, lng: 2.9875, aliases: ['dely ibrahim'] },
  { name: 'الشراقة', wilaya: 'الجزائر', lat: 36.7675, lng: 2.9592, aliases: ['cheraga'] },
  { name: 'زرالدة', wilaya: 'الجزائر', lat: 36.7117, lng: 2.8425, aliases: ['zeralda'] },
  { name: 'الرويبة', wilaya: 'الجزائر', lat: 36.7383, lng: 3.2808, aliases: ['رويبة', 'rouiba'] },
  { name: 'الرغاية', wilaya: 'الجزائر', lat: 36.7358, lng: 3.3403, aliases: ['رغاية', 'reghaia'] },
  { name: 'عين النعجة', wilaya: 'الجزائر', lat: 36.7019, lng: 3.0772, aliases: ['ain naadja'] },
  { name: 'جسر قسنطينة', wilaya: 'الجزائر', lat: 36.7086, lng: 3.0906, aliases: ['دجور'] },
  { name: 'الحراش', wilaya: 'الجزائر', lat: 36.7219, lng: 3.1372, aliases: ['el harrach'] },
  { name: 'باش جراح', wilaya: 'الجزائر', lat: 36.7267, lng: 3.1167, aliases: ['bachdjerrah'] },
  { name: 'سيدي أمحمد', wilaya: 'الجزائر', lat: 36.7589, lng: 3.0589, aliases: ['سيدي امحمد'] },
  { name: 'الكاليتوس', wilaya: 'الجزائر', lat: 36.6472, lng: 3.1306, aliases: ['eucalyptus'] },
  { name: 'برج الكيفان', wilaya: 'الجزائر', lat: 36.7486, lng: 3.1925, aliases: ['bordj el kiffan'] },
  { name: 'سطاوالي', wilaya: 'الجزائر', lat: 36.7536, lng: 2.89, aliases: ['staoueli'] },
  { name: 'عين البنيان', wilaya: 'الجزائر', lat: 36.8031, lng: 2.9219, aliases: ['ain benian'] },
  { name: 'المحمدية', wilaya: 'الجزائر', lat: 36.7333, lng: 3.1536, aliases: ['محمدية'] },
  { name: 'بن عكنون', wilaya: 'الجزائر', lat: 36.76, lng: 3.01, aliases: ['ben aknoun'] },
  { name: 'المدنية', wilaya: 'الجزائر', lat: 36.7422, lng: 3.0686, aliases: ['el madania'] },
  { name: 'بلوزداد', wilaya: 'الجزائر', lat: 36.7511, lng: 3.0736, aliases: ['بلكور', 'belouizdad'] },
  { name: 'أولاد فايت', wilaya: 'الجزائر', lat: 36.7333, lng: 2.95, aliases: ['ouled fayet'] },
  { name: 'درارية', wilaya: 'الجزائر', lat: 36.7167, lng: 3.0, aliases: ['draria'] },
  { name: 'العاشور', wilaya: 'الجزائر', lat: 36.7333, lng: 2.9833, aliases: ['el achour'] },
  { name: 'السحاولة', wilaya: 'الجزائر', lat: 36.7064, lng: 3.025, aliases: ['saoula'] },
  { name: 'بابا حسن', wilaya: 'الجزائر', lat: 36.6956, lng: 2.9767, aliases: ['baba hassen'] },
  { name: 'برج البحري', wilaya: 'الجزائر', lat: 36.7911, lng: 3.2511, aliases: ['bordj el bahri'] },
  { name: 'عين طاية', wilaya: 'الجزائر', lat: 36.7931, lng: 3.2869, aliases: ['ain taya'] },
  { name: 'واد السمار', wilaya: 'الجزائر', lat: 36.7056, lng: 3.175, aliases: ['oued smar'] },
  { name: 'سيدي موسى', wilaya: 'الجزائر', lat: 36.6056, lng: 3.0889, aliases: ['sidi moussa'] },
  { name: 'بولوغين', wilaya: 'الجزائر', lat: 36.8072, lng: 3.0408, aliases: ['bologhine'] },
  { name: 'القصبة', wilaya: 'الجزائر', lat: 36.7853, lng: 3.0597, aliases: ['casbah'] },
  { name: 'المرادية', wilaya: 'الجزائر', lat: 36.7525, lng: 3.0497, aliases: ['el mouradia'] },
  // Major cities & hubs across Algeria
  { name: 'وهران الوسطى', wilaya: 'وهران', lat: 35.6971, lng: -0.6308, aliases: ['oran'] },
  { name: 'السانية', wilaya: 'وهران', lat: 35.6478, lng: -0.6239, aliases: ['es senia'] },
  { name: 'بئر الجير', wilaya: 'وهران', lat: 35.7219, lng: -0.5486, aliases: ['bir el djir'] },
  { name: 'قسنطينة الوسطى', wilaya: 'قسنطينة', lat: 36.365, lng: 6.6147, aliases: ['constantine'] },
  { name: 'علي منجلي', wilaya: 'قسنطينة', lat: 36.2508, lng: 6.5789, aliases: ['ali mendjeli'] },
  { name: 'عنابة الوسطى', wilaya: 'عنابة', lat: 36.9, lng: 7.7667, aliases: ['annaba'] },
  { name: 'البوني', wilaya: 'عنابة', lat: 36.8475, lng: 7.7428, aliases: ['el bouni'] },
  { name: 'سطيف الوسطى', wilaya: 'سطيف', lat: 36.1898, lng: 5.4108, aliases: ['setif'] },
  { name: 'العلمة', wilaya: 'سطيف', lat: 36.1528, lng: 5.69, aliases: ['el eulma'] },
  { name: 'بجاية الوسطى', wilaya: 'بجاية', lat: 36.7509, lng: 5.0567, aliases: ['bejaia'] },
  { name: 'تيزي وزو الوسطى', wilaya: 'تيزي وزو', lat: 36.7169, lng: 4.0497, aliases: ['tizi ouzou'] },
  { name: 'البليدة الوسطى', wilaya: 'البليدة', lat: 36.47, lng: 2.83, aliases: ['blida'] },
  { name: 'بوفاريك', wilaya: 'البليدة', lat: 36.5742, lng: 2.9122, aliases: ['boufarik'] },
  { name: 'باتنة الوسطى', wilaya: 'باتنة', lat: 35.5559, lng: 6.1741, aliases: ['batna'] },
  { name: 'تلمسان الوسطى', wilaya: 'تلمسان', lat: 34.8783, lng: -1.315, aliases: ['tlemcen'] },
  { name: 'برج بوعريريج الوسطى', wilaya: 'برج بوعريريج', lat: 36.0732, lng: 4.7611 },
  { name: 'الشلف الوسطى', wilaya: 'الشلف', lat: 36.1652, lng: 1.3345 },
  { name: 'بسكرة الوسطى', wilaya: 'بسكرة', lat: 34.85, lng: 5.7333 },
  { name: 'غرداية الوسطى', wilaya: 'غرداية', lat: 32.4909, lng: 3.6735 },
  { name: 'ورقلة الوسطى', wilaya: 'ورقلة', lat: 31.95, lng: 5.3333 },
  { name: 'بومرداس الوسطى', wilaya: 'بومرداس', lat: 36.7667, lng: 3.4772 },
  { name: 'تيبازة الوسطى', wilaya: 'تيبازة', lat: 36.5897, lng: 2.4475 },
  { name: 'القليعة', wilaya: 'تيبازة', lat: 36.6386, lng: 2.7686 },
];

export const POPULAR_QUICK_ROUTES: Array<{
  label: string;
  from: AlgeriaPlace;
  to: AlgeriaPlace;
}> = [
  {
    label: 'براقي ← باب الواد',
    from: ALGERIA_PLACES[0],
    to: ALGERIA_PLACES[1],
  },
  {
    label: 'باب الزوار ← الجزائر الوسطى',
    from: ALGERIA_PLACES[5],
    to: ALGERIA_PLACES[2],
  },
  {
    label: 'الشراقة ← حيدرة',
    from: ALGERIA_PLACES[15],
    to: ALGERIA_PLACES[3],
  },
  {
    label: 'الدار البيضاء ← مطار هواري بومدين',
    from: ALGERIA_PLACES[7],
    to: ALGERIA_PLACES[8],
  },
];

export function normalizeArabicPlace(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function matchAlgeriaPlaces(query: string, limit = 8): AlgeriaPlace[] {
  const q = normalizeArabicPlace(query);
  if (!q) return ALGERIA_PLACES.slice(0, limit);
  const scored: Array<{ place: AlgeriaPlace; score: number }> = [];
  for (const place of ALGERIA_PLACES) {
    const nName = normalizeArabicPlace(place.name);
    const nWilaya = normalizeArabicPlace(place.wilaya);
    const aliases = (place.aliases ?? []).map(normalizeArabicPlace);
    let score = 0;
    if (nName === q || aliases.includes(q)) score = 100;
    else if (nName.startsWith(q)) score = 80;
    else if (nName.includes(q)) score = 60;
    else if (aliases.some((a) => a.includes(q))) score = 55;
    else if (nWilaya.includes(q)) score = 35;
    if (score > 0) scored.push({ place, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.place);
}

export function resolvePlaceCoords(
  text?: string | null,
  wilaya?: string | null
): { lat: number; lng: number } | null {
  const nText = normalizeArabicPlace(text || '');
  if (nText) {
    const matched = ALGERIA_PLACES.find((p) => {
      const np = normalizeArabicPlace(p.name);
      return nText.includes(np) || np.includes(nText);
    });
    if (matched) return { lat: matched.lat, lng: matched.lng };
  }
  if (wilaya && WILAYA_COORDS[wilaya]) {
    return WILAYA_COORDS[wilaya];
  }
  return null;
}

export const VEHICLE_CATEGORIES = [
  {
    id: 'economy',
    label: 'اقتصادي',
    subtitle: 'سيارة مدمجة يومية',
    baseFare: 120,
    perKm: 35,
    seats: 4,
    etaOffset: 0,
  },
  {
    id: 'comfort',
    label: 'مريح',
    subtitle: 'سيارة حديثة ومكيّفة',
    baseFare: 180,
    perKm: 50,
    seats: 4,
    etaOffset: 2,
  },
  {
    id: 'moto',
    label: 'دراجة نارية',
    subtitle: 'الأسرع وسط الازدحام',
    baseFare: 80,
    perKm: 25,
    seats: 1,
    etaOffset: -2,
  },
  {
    id: 'truck',
    label: 'شاحنة صغيرة',
    subtitle: 'نقل أغراض وطرود كبيرة',
    baseFare: 350,
    perKm: 75,
    seats: 2,
    etaOffset: 5,
  },
] as const;

export type VehicleCategoryId = (typeof VEHICLE_CATEGORIES)[number]['id'];

export function estimateRideFare(distanceKm: number, category: VehicleCategoryId): number {
  const cat = VEHICLE_CATEGORIES.find((v) => v.id === category) ?? VEHICLE_CATEGORIES[0];
  const raw = cat.baseFare + Math.max(1, distanceKm) * cat.perKm;
  return Math.round(raw / 10) * 10;
}

export function normalizeAlgerianPhone(phone: string): string {
  return phone.replace(/[\s.\-()]/g, '');
}

export function isValidAlgerianPhone(phone: string): boolean {
  return /^0[5-7]\d{8}$/.test(normalizeAlgerianPhone(phone));
}

export function toE164DZ(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('0')) return `+213${digits.slice(1)}`;
  if (digits.startsWith('213')) return `+${digits}`;
  return `+213${digits}`;
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}
