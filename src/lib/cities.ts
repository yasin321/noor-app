export type CityRegion =
  | 'iran'
  | 'middle_east'
  | 'europe'
  | 'north_america'
  | 'latin_america'
  | 'asia_oceania'
  | 'africa';

export type City = {
  id: string;
  name: string;
  nameFa: string;
  nameEs?: string;
  country: string;
  countryFa: string;
  countryEs?: string;
  countryCode?: string;
  region?: CityRegion;
  lat: number;
  lng: number;
  timezone: string;
};

export const CITIES: City[] = [
  // === ایران (۳۶ شهر اصلی و مراکز استان) ===
  { id: 'tehran', name: 'Tehran', nameFa: 'تهران', nameEs: 'Teherán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.6892, lng: 51.3890, timezone: 'Asia/Tehran' },
  { id: 'mashhad', name: 'Mashhad', nameFa: 'مشهد', nameEs: 'Mashhad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2605, lng: 59.6168, timezone: 'Asia/Tehran' },
  { id: 'qom', name: 'Qom', nameFa: 'قم', nameEs: 'Qom', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.6416, lng: 50.8746, timezone: 'Asia/Tehran' },
  { id: 'isfahan', name: 'Isfahan', nameFa: 'اصفهان', nameEs: 'Isfahán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.6546, lng: 51.6680, timezone: 'Asia/Tehran' },
  { id: 'shiraz', name: 'Shiraz', nameFa: 'شیراز', nameEs: 'Shiraz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.5918, lng: 52.5837, timezone: 'Asia/Tehran' },
  { id: 'tabriz', name: 'Tabriz', nameFa: 'تبریز', nameEs: 'Tabriz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.0962, lng: 46.2738, timezone: 'Asia/Tehran' },
  { id: 'karaj', name: 'Karaj', nameFa: 'کرج', nameEs: 'Karaj', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.8400, lng: 50.9391, timezone: 'Asia/Tehran' },
  { id: 'ahvaz', name: 'Ahvaz', nameFa: 'اهواز', nameEs: 'Ahvaz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.3183, lng: 48.6706, timezone: 'Asia/Tehran' },
  { id: 'kermanshah', name: 'Kermanshah', nameFa: 'کرمانشاه', nameEs: 'Kermanshah', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.3142, lng: 47.0650, timezone: 'Asia/Tehran' },
  { id: 'rasht', name: 'Rasht', nameFa: 'رشت', nameEs: 'Rasht', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.2808, lng: 49.5832, timezone: 'Asia/Tehran' },
  { id: 'yazd', name: 'Yazd', nameFa: 'یزد', nameEs: 'Yazd', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.8974, lng: 54.3569, timezone: 'Asia/Tehran' },
  { id: 'kerman', name: 'Kerman', nameFa: 'کرمان', nameEs: 'Kermán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.2839, lng: 57.0834, timezone: 'Asia/Tehran' },
  { id: 'sari', name: 'Sari', nameFa: 'ساری', nameEs: 'Sari', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.5633, lng: 53.0601, timezone: 'Asia/Tehran' },
  { id: 'gorgan', name: 'Gorgan', nameFa: 'گرگان', nameEs: 'Gorgán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.8427, lng: 54.4326, timezone: 'Asia/Tehran' },
  { id: 'bandar_abbas', name: 'Bandar Abbas', nameFa: 'بندرعباس', nameEs: 'Bandar Abás', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.1832, lng: 56.2666, timezone: 'Asia/Tehran' },
  { id: 'urmia', name: 'Urmia', nameFa: 'ارومیه', nameEs: 'Urmía', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.5527, lng: 45.0761, timezone: 'Asia/Tehran' },
  { id: 'ardabil', name: 'Ardabil', nameFa: 'اردبیل', nameEs: 'Ardabil', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.2498, lng: 48.2933, timezone: 'Asia/Tehran' },
  { id: 'hamedan', name: 'Hamedan', nameFa: 'همدان', nameEs: 'Hamadán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.7989, lng: 48.5150, timezone: 'Asia/Tehran' },
  { id: 'arak', name: 'Arak', nameFa: 'اراک', nameEs: 'Arak', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.0954, lng: 49.7013, timezone: 'Asia/Tehran' },
  { id: 'qazvin', name: 'Qazvin', nameFa: 'قزوین', nameEs: 'Qazvín', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2688, lng: 50.0041, timezone: 'Asia/Tehran' },
  { id: 'zanjan', name: 'Zanjan', nameFa: 'زنجان', nameEs: 'Zanyán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.6764, lng: 48.4963, timezone: 'Asia/Tehran' },
  { id: 'sanandaj', name: 'Sanandaj', nameFa: 'سنندج', nameEs: 'Sanandaj', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.3219, lng: 46.9862, timezone: 'Asia/Tehran' },
  { id: 'khorramabad', name: 'Khorramabad', nameFa: 'خرم‌آباد', nameEs: 'Jorramabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.4878, lng: 48.3558, timezone: 'Asia/Tehran' },
  { id: 'bushehr', name: 'Bushehr', nameFa: 'بوشهر', nameEs: 'Bushehr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 28.9234, lng: 50.8203, timezone: 'Asia/Tehran' },
  { id: 'zahedan', name: 'Zahedan', nameFa: 'زاهدان', nameEs: 'Zahedán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.4963, lng: 60.8629, timezone: 'Asia/Tehran' },
  { id: 'birjand', name: 'Birjand', nameFa: 'بیرجند', nameEs: 'Biryand', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.8649, lng: 59.2211, timezone: 'Asia/Tehran' },
  { id: 'bojnurd', name: 'Bojnurd', nameFa: 'بجنورد', nameEs: 'Bojnurd', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.4747, lng: 57.3290, timezone: 'Asia/Tehran' },
  { id: 'semnan', name: 'Semnan', nameFa: 'سمنان', nameEs: 'Semnán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.5769, lng: 53.3970, timezone: 'Asia/Tehran' },
  { id: 'shahr_e_kord', name: 'Shahr-e Kord', nameFa: 'شهرکرد', nameEs: 'Shahr-e Kord', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.3256, lng: 50.8644, timezone: 'Asia/Tehran' },
  { id: 'yasuj', name: 'Yasuj', nameFa: 'یاسوج', nameEs: 'Yasuj', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.6682, lng: 51.5880, timezone: 'Asia/Tehran' },
  { id: 'ilam', name: 'Ilam', nameFa: 'ایلام', nameEs: 'Ilam', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.6374, lng: 46.4227, timezone: 'Asia/Tehran' },
  { id: 'neyshabur', name: 'Neyshabur', nameFa: 'نیشابور', nameEs: 'Nishapur', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2133, lng: 58.7958, timezone: 'Asia/Tehran' },
  { id: 'sabzevar', name: 'Sabzevar', nameFa: 'سبزوار', nameEs: 'Sabzevar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2126, lng: 57.6819, timezone: 'Asia/Tehran' },
  { id: 'kashan', name: 'Kashan', nameFa: 'کاشان', nameEs: 'Kashán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.9850, lng: 51.4100, timezone: 'Asia/Tehran' },
  { id: 'dezful', name: 'Dezful', nameFa: 'دزفول', nameEs: 'Dezful', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.3811, lng: 48.4058, timezone: 'Asia/Tehran' },
  { id: 'abadan', name: 'Abadan', nameFa: 'آبادان', nameEs: 'Abadán', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.3392, lng: 48.3043, timezone: 'Asia/Tehran' },

  // === استان اردبیل (لاهرود، مشگین‌شهر و شهرهای تابعه) ===
  { id: 'lahroud', name: 'Lahroud', nameFa: 'لاهرود', nameEs: 'Lahroud', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.5108, lng: 47.8322, timezone: 'Asia/Tehran' },
  { id: 'meshginshahr', name: 'Meshginshahr', nameFa: 'مشگین‌شهر', nameEs: 'Meshginshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.3989, lng: 47.6820, timezone: 'Asia/Tehran' },
  { id: 'parsabad', name: 'Parsabad', nameFa: 'پارس‌آباد', nameEs: 'Parsabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 39.6482, lng: 47.9174, timezone: 'Asia/Tehran' },
  { id: 'khalkhal', name: 'Khalkhal', nameFa: 'خلخال', nameEs: 'Jalkhal', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.6189, lng: 48.5258, timezone: 'Asia/Tehran' },
  { id: 'germi', name: 'Germi', nameFa: 'گرمی', nameEs: 'Germi', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 39.0213, lng: 48.0801, timezone: 'Asia/Tehran' },
  { id: 'bileh_savar', name: 'Bileh Savar', nameFa: 'بیله‌سوار', nameEs: 'Bileh Savar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 39.3796, lng: 48.3546, timezone: 'Asia/Tehran' },
  { id: 'namin', name: 'Namin', nameFa: 'نمین', nameEs: 'Namin', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.4269, lng: 48.4839, timezone: 'Asia/Tehran' },
  { id: 'nir', name: 'Nir', nameFa: 'نیر', nameEs: 'Nir', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.0346, lng: 47.9986, timezone: 'Asia/Tehran' },
  { id: 'sarein', name: 'Sarein', nameFa: 'سرعین', nameEs: 'Sarein', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.1514, lng: 48.0708, timezone: 'Asia/Tehran' },
  { id: 'kowsar_givi', name: 'Kowsar (Givi)', nameFa: 'کوثر (گیوی)', nameEs: 'Kowsar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.6856, lng: 48.3422, timezone: 'Asia/Tehran' },
  { id: 'aslanduz', name: 'Aslanduz', nameFa: 'اصلاندوز', nameEs: 'Aslanduz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 39.4445, lng: 47.4064, timezone: 'Asia/Tehran' },
  { id: 'razi', name: 'Razi', nameFa: 'رضی', nameEs: 'Razi', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.6331, lng: 48.0975, timezone: 'Asia/Tehran' },
  { id: 'qasabeh', name: 'Qasabeh', nameFa: 'قصابه', nameEs: 'Qasabeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.3742, lng: 47.5306, timezone: 'Asia/Tehran' },
  { id: 'fakhrabad_meshgin', name: 'Fakhrabad', nameFa: 'فخرآباد (مشگین‌شهر)', nameEs: 'Fakhrabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.4986, lng: 47.7436, timezone: 'Asia/Tehran' },

  // === شهرستان‌ها و شهرهای مهم سراسر ایران (پوشش ۳۱ استان) ===
  { id: 'maragheh', name: 'Maragheh', nameFa: 'مراغه', nameEs: 'Maragheh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.3919, lng: 46.2392, timezone: 'Asia/Tehran' },
  { id: 'marand', name: 'Marand', nameFa: 'مرند', nameEs: 'Marand', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.4329, lng: 45.7749, timezone: 'Asia/Tehran' },
  { id: 'ahar', name: 'Ahar', nameFa: 'اهر', nameEs: 'Ahar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.4774, lng: 47.0699, timezone: 'Asia/Tehran' },
  { id: 'mianeh', name: 'Mianeh', nameFa: 'میانه', nameEs: 'Mianeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.4210, lng: 47.7150, timezone: 'Asia/Tehran' },
  { id: 'sarab', name: 'Sarab', nameFa: 'سراب', nameEs: 'Sarab', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.9408, lng: 47.5367, timezone: 'Asia/Tehran' },
  { id: 'bonab', name: 'Bonab', nameFa: 'بناب', nameEs: 'Bonab', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.3404, lng: 46.0561, timezone: 'Asia/Tehran' },
  { id: 'shabestar', name: 'Shabestar', nameFa: 'شبستر', nameEs: 'Shabestar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.1803, lng: 45.7028, timezone: 'Asia/Tehran' },
  { id: 'jolfa', name: 'Jolfa', nameFa: 'جلفا', nameEs: 'Jolfa', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.9405, lng: 45.6308, timezone: 'Asia/Tehran' },
  { id: 'khoy', name: 'Khoy', nameFa: 'خوی', nameEs: 'Khoy', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.5503, lng: 44.9521, timezone: 'Asia/Tehran' },
  { id: 'mahabad', name: 'Mahabad', nameFa: 'مهاباد', nameEs: 'Mahabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.7631, lng: 45.7222, timezone: 'Asia/Tehran' },
  { id: 'bukan', name: 'Bukan', nameFa: 'بوکان', nameEs: 'Bukan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.5210, lng: 46.2089, timezone: 'Asia/Tehran' },
  { id: 'miandoab', name: 'Miandoab', nameFa: 'میاندوآب', nameEs: 'Miandoab', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.9694, lng: 46.1027, timezone: 'Asia/Tehran' },
  { id: 'salmas', name: 'Salmas', nameFa: 'سلماس', nameEs: 'Salmas', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.1973, lng: 44.7653, timezone: 'Asia/Tehran' },
  { id: 'maku', name: 'Maku', nameFa: 'ماکو', nameEs: 'Maku', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 39.2951, lng: 44.4982, timezone: 'Asia/Tehran' },
  { id: 'piranshahr', name: 'Piranshahr', nameFa: 'پیرانشهر', nameEs: 'Piranshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.7010, lng: 45.1413, timezone: 'Asia/Tehran' },
  { id: 'bandar_anzali', name: 'Bandar Anzali', nameFa: 'بندر انزلی', nameEs: 'Bandar Anzali', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.4727, lng: 49.4622, timezone: 'Asia/Tehran' },
  { id: 'lahijan', name: 'Lahijan', nameFa: 'لاهیجان', nameEs: 'Lahijan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.2071, lng: 50.0039, timezone: 'Asia/Tehran' },
  { id: 'astara', name: 'Astara', nameFa: 'آستارا', nameEs: 'Astara', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 38.4291, lng: 48.8720, timezone: 'Asia/Tehran' },
  { id: 'talesh', name: 'Talesh', nameFa: 'تالش', nameEs: 'Talesh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.8016, lng: 48.9066, timezone: 'Asia/Tehran' },
  { id: 'rudsar', name: 'Rudsar', nameFa: 'رودسر', nameEs: 'Rudsar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.1376, lng: 50.2880, timezone: 'Asia/Tehran' },
  { id: 'fuman', name: 'Fuman', nameFa: 'فومن', nameEs: 'Fuman', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.2240, lng: 49.3125, timezone: 'Asia/Tehran' },
  { id: 'babol', name: 'Babol', nameFa: 'بابل', nameEs: 'Babol', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.5513, lng: 52.6790, timezone: 'Asia/Tehran' },
  { id: 'amol', name: 'Amol', nameFa: 'آمل', nameEs: 'Amol', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.4696, lng: 52.3507, timezone: 'Asia/Tehran' },
  { id: 'qaemshahr', name: 'Qaemshahr', nameFa: 'قائمشهر', nameEs: 'Qaemshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.4631, lng: 52.8606, timezone: 'Asia/Tehran' },
  { id: 'behshahr', name: 'Behshahr', nameFa: 'بهشهر', nameEs: 'Behshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.6923, lng: 53.5526, timezone: 'Asia/Tehran' },
  { id: 'chalus', name: 'Chalus', nameFa: 'چالوس', nameEs: 'Chalus', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.6550, lng: 51.4204, timezone: 'Asia/Tehran' },
  { id: 'nowshahr', name: 'Nowshahr', nameFa: 'نوشهر', nameEs: 'Nowshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.6489, lng: 51.4962, timezone: 'Asia/Tehran' },
  { id: 'ramsar', name: 'Ramsar', nameFa: 'رامسر', nameEs: 'Ramsar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.9268, lng: 50.6431, timezone: 'Asia/Tehran' },
  { id: 'tonekabon', name: 'Tonekabon', nameFa: 'تنکابن', nameEs: 'Tonekabon', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.8163, lng: 50.8738, timezone: 'Asia/Tehran' },
  { id: 'babolsar', name: 'Babolsar', nameFa: 'بابلسر', nameEs: 'Babolsar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.7025, lng: 52.6576, timezone: 'Asia/Tehran' },
  { id: 'gonbad_e_kavus', name: 'Gonbad-e Kavus', nameFa: 'گنبد کاووس', nameEs: 'Gonbad-e Kavus', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.2500, lng: 55.1672, timezone: 'Asia/Tehran' },
  { id: 'bandar_torkaman', name: 'Bandar Torkaman', nameFa: 'بندر ترکمن', nameEs: 'Bandar Torkaman', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.9016, lng: 54.0708, timezone: 'Asia/Tehran' },
  { id: 'aliabad_katul', name: 'Aliabad-e Katul', nameFa: 'علی‌آباد کتول', nameEs: 'Aliabad-e Katul', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.9084, lng: 54.8688, timezone: 'Asia/Tehran' },
  { id: 'islamshahr', name: 'Eslamshahr', nameFa: 'اسلامشهر', nameEs: 'Eslamshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.5522, lng: 51.2350, timezone: 'Asia/Tehran' },
  { id: 'varamin', name: 'Varamin', nameFa: 'ورامین', nameEs: 'Varamin', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.3242, lng: 51.6457, timezone: 'Asia/Tehran' },
  { id: 'shahriar', name: 'Shahriar', nameFa: 'شهریار', nameEs: 'Shahriar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.6597, lng: 51.0592, timezone: 'Asia/Tehran' },
  { id: 'pakdasht', name: 'Pakdasht', nameFa: 'پاکدشت', nameEs: 'Pakdasht', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.4817, lng: 51.6803, timezone: 'Asia/Tehran' },
  { id: 'damavand', name: 'Damavand', nameFa: 'دماوند', nameEs: 'Damavand', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.7178, lng: 52.0650, timezone: 'Asia/Tehran' },
  { id: 'firuzkuh', name: 'Firuzkuh', nameFa: 'فیروزکوه', nameEs: 'Firuzkuh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.7567, lng: 52.7706, timezone: 'Asia/Tehran' },
  { id: 'savojbolagh', name: 'Hashtgerd', nameFa: 'هشتگرد', nameEs: 'Hashtgerd', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.9619, lng: 50.6800, timezone: 'Asia/Tehran' },
  { id: 'saveh', name: 'Saveh', nameFa: 'ساوه', nameEs: 'Saveh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.0213, lng: 50.3566, timezone: 'Asia/Tehran' },
  { id: 'khomein', name: 'Khomein', nameFa: 'خمین', nameEs: 'Khomein', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.6423, lng: 50.0789, timezone: 'Asia/Tehran' },
  { id: 'mahallat', name: 'Mahallat', nameFa: 'محلات', nameEs: 'Mahallat', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.9084, lng: 50.4526, timezone: 'Asia/Tehran' },
  { id: 'abhar', name: 'Abhar', nameFa: 'ابهر', nameEs: 'Abhar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.1468, lng: 49.2180, timezone: 'Asia/Tehran' },
  { id: 'khorramdarreh', name: 'Khorramdarreh', nameFa: 'خرمدره', nameEs: 'Khorramdarreh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2031, lng: 49.1869, timezone: 'Asia/Tehran' },
  { id: 'takestan', name: 'Takestan', nameFa: 'تاکستان', nameEs: 'Takestan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.0696, lng: 49.6959, timezone: 'Asia/Tehran' },
  { id: 'shahroud', name: 'Shahroud', nameFa: 'شاهرود', nameEs: 'Shahroud', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.4182, lng: 54.9763, timezone: 'Asia/Tehran' },
  { id: 'damghan', name: 'Damghan', nameFa: 'دامغان', nameEs: 'Damghan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.1683, lng: 54.3480, timezone: 'Asia/Tehran' },
  { id: 'garmsar', name: 'Garmsar', nameFa: 'گرمسار', nameEs: 'Garmsar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.2182, lng: 52.3409, timezone: 'Asia/Tehran' },
  { id: 'torbat_e_heydariyeh', name: 'Torbat-e Heydariyeh', nameFa: 'تربت حیدریه', nameEs: 'Torbat-e Heydariyeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.2740, lng: 59.2195, timezone: 'Asia/Tehran' },
  { id: 'torbat_e_jam', name: 'Torbat-e Jam', nameFa: 'تربت جام', nameEs: 'Torbat-e Jam', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.2440, lng: 60.6225, timezone: 'Asia/Tehran' },
  { id: 'quchan', name: 'Quchan', nameFa: 'قوچان', nameEs: 'Quchan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.1060, lng: 58.5095, timezone: 'Asia/Tehran' },
  { id: 'kashmar', name: 'Kashmar', nameFa: 'کاشمر', nameEs: 'Kashmar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.2383, lng: 58.4656, timezone: 'Asia/Tehran' },
  { id: 'gonabad', name: 'Gonabad', nameFa: 'گناباد', nameEs: 'Gonabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.3529, lng: 58.6837, timezone: 'Asia/Tehran' },
  { id: 'shirvan', name: 'Shirvan', nameFa: 'شیروان', nameEs: 'Shirvan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.3967, lng: 57.9295, timezone: 'Asia/Tehran' },
  { id: 'esfarayen', name: 'Esfarayen', nameFa: 'اسفراین', nameEs: 'Esfarayen', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 37.0765, lng: 57.5101, timezone: 'Asia/Tehran' },
  { id: 'qaen', name: 'Qaen', nameFa: 'قائن', nameEs: 'Qaen', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.7265, lng: 59.1844, timezone: 'Asia/Tehran' },
  { id: 'tabas', name: 'Tabas', nameFa: 'طبس', nameEs: 'Tabas', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.5959, lng: 56.9244, timezone: 'Asia/Tehran' },
  { id: 'ferdows', name: 'Ferdows', nameFa: 'فردوس', nameEs: 'Ferdows', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.0185, lng: 58.1722, timezone: 'Asia/Tehran' },
  { id: 'najafabad', name: 'Najafabad', nameFa: 'نجف‌آباد', nameEs: 'Najafabad', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.6344, lng: 51.3668, timezone: 'Asia/Tehran' },
  { id: 'khomeinishahr', name: 'Khomeinishahr', nameFa: 'خمینی‌شهر', nameEs: 'Khomeinishahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.6856, lng: 51.5361, timezone: 'Asia/Tehran' },
  { id: 'shahinshahr', name: 'Shahinshahr', nameFa: 'شاهین‌شهر', nameEs: 'Shahinshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.8579, lng: 51.5529, timezone: 'Asia/Tehran' },
  { id: 'shahreza', name: 'Shahreza', nameFa: 'شهرضا', nameEs: 'Shahreza', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.0089, lng: 51.8668, timezone: 'Asia/Tehran' },
  { id: 'golpayegan', name: 'Golpayegan', nameFa: 'گلپایگان', nameEs: 'Golpayegan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.4537, lng: 50.2884, timezone: 'Asia/Tehran' },
  { id: 'natanz', name: 'Natanz', nameFa: 'نطنز', nameEs: 'Natanz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.5112, lng: 51.9181, timezone: 'Asia/Tehran' },
  { id: 'marvdasht', name: 'Marvdasht', nameFa: 'مرودشت', nameEs: 'Marvdasht', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.8742, lng: 52.8025, timezone: 'Asia/Tehran' },
  { id: 'jahrom', name: 'Jahrom', nameFa: 'جهرم', nameEs: 'Jahrom', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 28.5000, lng: 53.5605, timezone: 'Asia/Tehran' },
  { id: 'fasa', name: 'Fasa', nameFa: 'فسا', nameEs: 'Fasa', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 28.9383, lng: 53.6482, timezone: 'Asia/Tehran' },
  { id: 'kazerun', name: 'Kazerun', nameFa: 'کازرون', nameEs: 'Kazerun', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.6195, lng: 51.6541, timezone: 'Asia/Tehran' },
  { id: 'lar', name: 'Lar', nameFa: 'لار', nameEs: 'Lar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.6835, lng: 54.3413, timezone: 'Asia/Tehran' },
  { id: 'abadeh', name: 'Abadeh', nameFa: 'آباده', nameEs: 'Abadeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.1608, lng: 52.6506, timezone: 'Asia/Tehran' },
  { id: 'darab', name: 'Darab', nameFa: 'داراب', nameEs: 'Darab', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 28.7519, lng: 54.5444, timezone: 'Asia/Tehran' },
  { id: 'borujerd', name: 'Borujerd', nameFa: 'بروجرد', nameEs: 'Borujerd', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.8973, lng: 48.7516, timezone: 'Asia/Tehran' },
  { id: 'dorud', name: 'Dorud', nameFa: 'دورود', nameEs: 'Dorud', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.4933, lng: 49.0750, timezone: 'Asia/Tehran' },
  { id: 'aligudarz', name: 'Aligudarz', nameFa: 'الیگودرز', nameEs: 'Aligudarz', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.4006, lng: 49.6949, timezone: 'Asia/Tehran' },
  { id: 'malayer', name: 'Malayer', nameFa: 'ملایر', nameEs: 'Malayer', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.2969, lng: 48.8235, timezone: 'Asia/Tehran' },
  { id: 'nahavand', name: 'Nahavand', nameFa: 'نهاوند', nameEs: 'Nahavand', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.1883, lng: 48.3769, timezone: 'Asia/Tehran' },
  { id: 'tuyserkan', name: 'Tuyserkan', nameFa: 'تویسرکان', nameEs: 'Tuyserkan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.5481, lng: 48.4467, timezone: 'Asia/Tehran' },
  { id: 'eslamabad_gharb', name: 'Eslamabad-e Gharb', nameFa: 'اسلام‌آباد غرب', nameEs: 'Eslamabad-e Gharb', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.1094, lng: 46.5275, timezone: 'Asia/Tehran' },
  { id: 'kangavar', name: 'Kangavar', nameFa: 'کنگاور', nameEs: 'Kangavar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.5043, lng: 47.9653, timezone: 'Asia/Tehran' },
  { id: 'javanrud', name: 'Javanrud', nameFa: 'جوانرود', nameEs: 'Javanrud', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 34.8067, lng: 46.4914, timezone: 'Asia/Tehran' },
  { id: 'saqqez', name: 'Saqqez', nameFa: 'سقز', nameEs: 'Saqqez', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 36.2499, lng: 46.2735, timezone: 'Asia/Tehran' },
  { id: 'marivan', name: 'Marivan', nameFa: 'مریوان', nameEs: 'Marivan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.5269, lng: 46.1760, timezone: 'Asia/Tehran' },
  { id: 'baneh', name: 'Baneh', nameFa: 'بانه', nameEs: 'Baneh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.9975, lng: 45.8853, timezone: 'Asia/Tehran' },
  { id: 'qorveh', name: 'Qorveh', nameFa: 'قروه', nameEs: 'Qorveh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.1664, lng: 47.8045, timezone: 'Asia/Tehran' },
  { id: 'bijar', name: 'Bijar', nameFa: 'بیجار', nameEs: 'Bijar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 35.8668, lng: 47.6051, timezone: 'Asia/Tehran' },
  { id: 'khorramshahr', name: 'Khorramshahr', nameFa: 'خرمشهر', nameEs: 'Jorramshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.4397, lng: 48.1664, timezone: 'Asia/Tehran' },
  { id: 'andimeshk', name: 'Andimeshk', nameFa: 'اندیمشک', nameEs: 'Andimeshk', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.4600, lng: 48.3593, timezone: 'Asia/Tehran' },
  { id: 'behbahan', name: 'Behbahan', nameFa: 'بهبهان', nameEs: 'Behbahan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.5959, lng: 50.2417, timezone: 'Asia/Tehran' },
  { id: 'shushtar', name: 'Shushtar', nameFa: 'شوشتر', nameEs: 'Shushtar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.0455, lng: 48.8567, timezone: 'Asia/Tehran' },
  { id: 'masjed_soleyman', name: 'Masjed Soleyman', nameFa: 'مسجدسلیمان', nameEs: 'Masjed Soleyman', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.9364, lng: 49.3039, timezone: 'Asia/Tehran' },
  { id: 'izeh', name: 'Izeh', nameFa: 'ایذه', nameEs: 'Izeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.8341, lng: 49.8671, timezone: 'Asia/Tehran' },
  { id: 'mahshahr', name: 'Bandar Mahshahr', nameFa: 'بندر ماهشهر', nameEs: 'Bandar Mahshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.5589, lng: 49.1981, timezone: 'Asia/Tehran' },
  { id: 'borazjan', name: 'Borazjan', nameFa: 'برازجان', nameEs: 'Borazjan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.2667, lng: 51.2159, timezone: 'Asia/Tehran' },
  { id: 'bandar_ganaveh', name: 'Bandar Ganaveh', nameFa: 'بندر گناوه', nameEs: 'Bandar Ganaveh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.5791, lng: 50.5170, timezone: 'Asia/Tehran' },
  { id: 'asaluyeh', name: 'Asaluyeh', nameFa: 'عسلویه', nameEs: 'Asaluyeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.4761, lng: 52.6075, timezone: 'Asia/Tehran' },
  { id: 'kish', name: 'Kish Island', nameFa: 'جزیره کیش', nameEs: 'Isla de Kish', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 26.5578, lng: 53.9801, timezone: 'Asia/Tehran' },
  { id: 'qeshm', name: 'Qeshm Island', nameFa: 'جزیره قشم', nameEs: 'Isla de Qeshm', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 26.9581, lng: 56.2719, timezone: 'Asia/Tehran' },
  { id: 'minab', name: 'Minab', nameFa: 'میناب', nameEs: 'Minab', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.1467, lng: 57.0801, timezone: 'Asia/Tehran' },
  { id: 'bandar_lengeh', name: 'Bandar Lengeh', nameFa: 'بندر لنگه', nameEs: 'Bandar Lengeh', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 26.5579, lng: 54.8807, timezone: 'Asia/Tehran' },
  { id: 'sirjan', name: 'Sirjan', nameFa: 'سیرجان', nameEs: 'Sirjan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.4520, lng: 55.6814, timezone: 'Asia/Tehran' },
  { id: 'rafsanjan', name: 'Rafsanjan', nameFa: 'رفسنجان', nameEs: 'Rafsanjan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.4067, lng: 55.9939, timezone: 'Asia/Tehran' },
  { id: 'bam', name: 'Bam', nameFa: 'بم', nameEs: 'Bam', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 29.1060, lng: 58.3570, timezone: 'Asia/Tehran' },
  { id: 'jiroft', name: 'Jiroft', nameFa: 'جیرفت', nameEs: 'Jiroft', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 28.6781, lng: 57.7406, timezone: 'Asia/Tehran' },
  { id: 'zarand', name: 'Zarand', nameFa: 'زرند', nameEs: 'Zarand', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.8127, lng: 56.5640, timezone: 'Asia/Tehran' },
  { id: 'meybod', name: 'Meybod', nameFa: 'میبد', nameEs: 'Meybod', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.2501, lng: 54.0166, timezone: 'Asia/Tehran' },
  { id: 'ardakan', name: 'Ardakan', nameFa: 'اردکان', nameEs: 'Ardakan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.3100, lng: 54.0175, timezone: 'Asia/Tehran' },
  { id: 'zabol', name: 'Zabol', nameFa: 'زابل', nameEs: 'Zabol', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.0287, lng: 61.5012, timezone: 'Asia/Tehran' },
  { id: 'chabahar', name: 'Chabahar', nameFa: 'چابهار', nameEs: 'Chabahar', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 25.2919, lng: 60.6430, timezone: 'Asia/Tehran' },
  { id: 'iranshahr', name: 'Iranshahr', nameFa: 'ایرانشهر', nameEs: 'Iranshahr', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.2024, lng: 60.6848, timezone: 'Asia/Tehran' },
  { id: 'saravan', name: 'Saravan', nameFa: 'سراوان', nameEs: 'Saravan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 27.3709, lng: 62.3342, timezone: 'Asia/Tehran' },
  { id: 'borujen', name: 'Borujen', nameFa: 'بروجن', nameEs: 'Borujen', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.9652, lng: 51.2873, timezone: 'Asia/Tehran' },
  { id: 'lordegan', name: 'Lordegan', nameFa: 'لردگان', nameEs: 'Lordegan', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 31.5103, lng: 50.8294, timezone: 'Asia/Tehran' },
  { id: 'gachsaran', name: 'Gachsaran', nameFa: 'گچساران', nameEs: 'Gachsaran', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.3586, lng: 50.7981, timezone: 'Asia/Tehran' },
  { id: 'dehdasht', name: 'Dehdasht', nameFa: 'دهدشت', nameEs: 'Dehdasht', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 30.7937, lng: 50.5650, timezone: 'Asia/Tehran' },
  { id: 'dehloran', name: 'Dehloran', nameFa: 'دهلران', nameEs: 'Dehloran', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 32.6941, lng: 47.2679, timezone: 'Asia/Tehran' },
  { id: 'mehran', name: 'Mehran', nameFa: 'مهران', nameEs: 'Mehran', country: 'Iran', countryFa: 'ایران', countryEs: 'Irán', countryCode: 'IR', region: 'iran', lat: 33.1222, lng: 46.1646, timezone: 'Asia/Tehran' },

  // === عتبات مقدسه، حرمین و خاورمیانه ===
  { id: 'karbala', name: 'Karbala', nameFa: 'کربلا', nameEs: 'Kerbala', country: 'Iraq', countryFa: 'عراق (عتبات)', countryEs: 'Irak', countryCode: 'IQ', region: 'middle_east', lat: 32.6160, lng: 44.0249, timezone: 'Asia/Baghdad' },
  { id: 'najaf', name: 'Najaf', nameFa: 'نجف اشرف', nameEs: 'Náyaf', country: 'Iraq', countryFa: 'عراق (عتبات)', countryEs: 'Irak', countryCode: 'IQ', region: 'middle_east', lat: 31.9959, lng: 44.3146, timezone: 'Asia/Baghdad' },
  { id: 'baghdad', name: 'Baghdad', nameFa: 'بغداد (کاظمین)', nameEs: 'Bagdad', country: 'Iraq', countryFa: 'عراق (عتبات)', countryEs: 'Irak', countryCode: 'IQ', region: 'middle_east', lat: 33.3152, lng: 44.3661, timezone: 'Asia/Baghdad' },
  { id: 'samarra', name: 'Samarra', nameFa: 'سامرا', nameEs: 'Samarra', country: 'Iraq', countryFa: 'عراق (عتبات)', countryEs: 'Irak', countryCode: 'IQ', region: 'middle_east', lat: 34.1959, lng: 43.8857, timezone: 'Asia/Baghdad' },
  { id: 'makkah', name: 'Makkah', nameFa: 'مکه مکرمه', nameEs: 'La Meca', country: 'Saudi Arabia', countryFa: 'عربستان', countryEs: 'Arabia Saudita', countryCode: 'SA', region: 'middle_east', lat: 21.4225, lng: 39.8262, timezone: 'Asia/Riyadh' },
  { id: 'madinah', name: 'Madinah', nameFa: 'مدینه منوره', nameEs: 'Medina', country: 'Saudi Arabia', countryFa: 'عربستان', countryEs: 'Arabia Saudita', countryCode: 'SA', region: 'middle_east', lat: 24.4672, lng: 39.6112, timezone: 'Asia/Riyadh' },
  { id: 'riyadh', name: 'Riyadh', nameFa: 'ریاض', nameEs: 'Riad', country: 'Saudi Arabia', countryFa: 'عربستان', countryEs: 'Arabia Saudita', countryCode: 'SA', region: 'middle_east', lat: 24.7136, lng: 46.6753, timezone: 'Asia/Riyadh' },
  { id: 'dubai', name: 'Dubai', nameFa: 'دبی', nameEs: 'Dubái', country: 'United Arab Emirates', countryFa: 'امارات', countryEs: 'Emiratos Árabes Unidos', countryCode: 'AE', region: 'middle_east', lat: 25.2048, lng: 55.2708, timezone: 'Asia/Dubai' },
  { id: 'abu_dhabi', name: 'Abu Dhabi', nameFa: 'ابوظبی', nameEs: 'Abu Dabi', country: 'United Arab Emirates', countryFa: 'امارات', countryEs: 'Emiratos Árabes Unidos', countryCode: 'AE', region: 'middle_east', lat: 24.4539, lng: 54.3773, timezone: 'Asia/Dubai' },
  { id: 'doha', name: 'Doha', nameFa: 'دوحه', nameEs: 'Doha', country: 'Qatar', countryFa: 'قطر', countryEs: 'Catar', countryCode: 'QA', region: 'middle_east', lat: 25.2854, lng: 51.5310, timezone: 'Asia/Qatar' },
  { id: 'kuwait_city', name: 'Kuwait City', nameFa: 'کویت', nameEs: 'Ciudad de Kuwait', country: 'Kuwait', countryFa: 'کویت', countryEs: 'Kuwait', countryCode: 'KW', region: 'middle_east', lat: 29.3759, lng: 47.9774, timezone: 'Asia/Kuwait' },
  { id: 'muscat', name: 'Muscat', nameFa: 'مسقط', nameEs: 'Mascate', country: 'Oman', countryFa: 'عمان', countryEs: 'Omán', countryCode: 'OM', region: 'middle_east', lat: 23.5880, lng: 58.3829, timezone: 'Asia/Muscat' },
  { id: 'manama', name: 'Manama', nameFa: 'منامه', nameEs: 'Manama', country: 'Bahrain', countryFa: 'بحرین', countryEs: 'Baréin', countryCode: 'BH', region: 'middle_east', lat: 26.2285, lng: 50.5860, timezone: 'Asia/Bahrain' },
  { id: 'beirut', name: 'Beirut', nameFa: 'بیروت', nameEs: 'Beirut', country: 'Lebanon', countryFa: 'لبنان', countryEs: 'Líbano', countryCode: 'LB', region: 'middle_east', lat: 33.8938, lng: 35.5018, timezone: 'Asia/Beirut' },
  { id: 'damascus', name: 'Damascus', nameFa: 'دمشق', nameEs: 'Damasco', country: 'Syria', countryFa: 'سوریه', countryEs: 'Siria', countryCode: 'SY', region: 'middle_east', lat: 33.5138, lng: 36.2765, timezone: 'Asia/Damascus' },
  { id: 'jerusalem', name: 'Jerusalem (Al-Quds)', nameFa: 'قدس شریف', nameEs: 'Jerusalén', country: 'Palestine', countryFa: 'فلسطین', countryEs: 'Palestina', countryCode: 'PS', region: 'middle_east', lat: 31.7683, lng: 35.2137, timezone: 'Asia/Jerusalem' },
  { id: 'amman', name: 'Amman', nameFa: 'امان', nameEs: 'Amán', country: 'Jordan', countryFa: 'اردن', countryEs: 'Jordania', countryCode: 'JO', region: 'middle_east', lat: 31.9454, lng: 35.9284, timezone: 'Asia/Amman' },
  { id: 'istanbul', name: 'Istanbul', nameFa: 'استانبول', nameEs: 'Estambul', country: 'Turkey', countryFa: 'ترکیه', countryEs: 'Turquía', countryCode: 'TR', region: 'middle_east', lat: 41.0082, lng: 28.9784, timezone: 'Europe/Istanbul' },
  { id: 'ankara', name: 'Ankara', nameFa: 'آنکارا', nameEs: 'Ankara', country: 'Turkey', countryFa: 'ترکیه', countryEs: 'Turquía', countryCode: 'TR', region: 'middle_east', lat: 39.9334, lng: 32.8597, timezone: 'Europe/Istanbul' },
  { id: 'izmir', name: 'Izmir', nameFa: 'ازمیر', nameEs: 'Esmirna', country: 'Turkey', countryFa: 'ترکیه', countryEs: 'Turquía', countryCode: 'TR', region: 'middle_east', lat: 38.4237, lng: 27.1428, timezone: 'Europe/Istanbul' },
  { id: 'baku', name: 'Baku', nameFa: 'باکو', nameEs: 'Bakú', country: 'Azerbaijan', countryFa: 'آذربایجان', countryEs: 'Azerbaiyán', countryCode: 'AZ', region: 'middle_east', lat: 40.4093, lng: 49.8671, timezone: 'Asia/Baku' },
  { id: 'yerevan', name: 'Yerevan', nameFa: 'ایروان', nameEs: 'Ereván', country: 'Armenia', countryFa: 'ارمنستان', countryEs: 'Armenia', countryCode: 'AM', region: 'middle_east', lat: 40.1872, lng: 44.5152, timezone: 'Asia/Yerevan' },
  { id: 'tbilisi', name: 'Tbilisi', nameFa: 'تفلیس', nameEs: 'Tiflis', country: 'Georgia', countryFa: 'گرجستان', countryEs: 'Georgia', countryCode: 'GE', region: 'middle_east', lat: 41.7151, lng: 44.8271, timezone: 'Asia/Tbilisi' },

  // === اروپا (اسپانیا، بریتانیا، آلمان، فرانسه، اسکاندیناوی، ایتالیا و...) ===
  { id: 'madrid', name: 'Madrid', nameFa: 'مادرید', nameEs: 'Madrid', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 40.4168, lng: -3.7038, timezone: 'Europe/Madrid' },
  { id: 'barcelona', name: 'Barcelona', nameFa: 'بارسلونا', nameEs: 'Barcelona', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 41.3874, lng: 2.1686, timezone: 'Europe/Madrid' },
  { id: 'valencia', name: 'Valencia', nameFa: 'والنسیا', nameEs: 'Valencia', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 39.4699, lng: -0.3763, timezone: 'Europe/Madrid' },
  { id: 'seville', name: 'Seville', nameFa: 'سویا', nameEs: 'Sevilla', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 37.3891, lng: -5.9845, timezone: 'Europe/Madrid' },
  { id: 'granada', name: 'Granada', nameFa: 'گرانادا (غرناطه)', nameEs: 'Granada', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 37.1773, lng: -3.5986, timezone: 'Europe/Madrid' },
  { id: 'cordoba', name: 'Cordoba', nameFa: 'کوردوبا (قرطبه)', nameEs: 'Córdoba', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 37.8882, lng: -4.7794, timezone: 'Europe/Madrid' },
  { id: 'malaga', name: 'Malaga', nameFa: 'مالاگا', nameEs: 'Málaga', country: 'Spain', countryFa: 'اسپانیا', countryEs: 'España', countryCode: 'ES', region: 'europe', lat: 36.7213, lng: -4.4214, timezone: 'Europe/Madrid' },
  { id: 'london', name: 'London', nameFa: 'لندن', nameEs: 'Londres', country: 'United Kingdom', countryFa: 'بریتانیا', countryEs: 'Reino Unido', countryCode: 'GB', region: 'europe', lat: 51.5074, lng: -0.1278, timezone: 'Europe/London' },
  { id: 'manchester', name: 'Manchester', nameFa: 'منچستر', nameEs: 'Mánchester', country: 'United Kingdom', countryFa: 'بریتانیا', countryEs: 'Reino Unido', countryCode: 'GB', region: 'europe', lat: 53.4808, lng: -2.2426, timezone: 'Europe/London' },
  { id: 'birmingham', name: 'Birmingham', nameFa: 'بیرمنگام', nameEs: 'Birmingham', country: 'United Kingdom', countryFa: 'بریتانیا', countryEs: 'Reino Unido', countryCode: 'GB', region: 'europe', lat: 52.4862, lng: -1.8904, timezone: 'Europe/London' },
  { id: 'berlin', name: 'Berlin', nameFa: 'برلین', nameEs: 'Berlín', country: 'Germany', countryFa: 'آلمان', countryEs: 'Alemania', countryCode: 'DE', region: 'europe', lat: 52.5200, lng: 13.4050, timezone: 'Europe/Berlin' },
  { id: 'munich', name: 'Munich', nameFa: 'مونیخ', nameEs: 'Múnich', country: 'Germany', countryFa: 'آلمان', countryEs: 'Alemania', countryCode: 'DE', region: 'europe', lat: 48.1351, lng: 11.5820, timezone: 'Europe/Berlin' },
  { id: 'frankfurt', name: 'Frankfurt', nameFa: 'فرانکفورت', nameEs: 'Fráncfort', country: 'Germany', countryFa: 'آلمان', countryEs: 'Alemania', countryCode: 'DE', region: 'europe', lat: 50.1109, lng: 8.6821, timezone: 'Europe/Berlin' },
  { id: 'hamburg', name: 'Hamburg', nameFa: 'هامبورگ', nameEs: 'Hamburgo', country: 'Germany', countryFa: 'آلمان', countryEs: 'Alemania', countryCode: 'DE', region: 'europe', lat: 53.5511, lng: 9.9937, timezone: 'Europe/Berlin' },
  { id: 'cologne', name: 'Cologne', nameFa: 'کلن', nameEs: 'Colonia', country: 'Germany', countryFa: 'آلمان', countryEs: 'Alemania', countryCode: 'DE', region: 'europe', lat: 50.9375, lng: 6.9603, timezone: 'Europe/Berlin' },
  { id: 'paris', name: 'Paris', nameFa: 'پاریس', nameEs: 'París', country: 'France', countryFa: 'فرانسه', countryEs: 'Francia', countryCode: 'FR', region: 'europe', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris' },
  { id: 'marseille', name: 'Marseille', nameFa: 'مارسی', nameEs: 'Marsella', country: 'France', countryFa: 'فرانسه', countryEs: 'Francia', countryCode: 'FR', region: 'europe', lat: 43.2965, lng: 5.3698, timezone: 'Europe/Paris' },
  { id: 'lyon', name: 'Lyon', nameFa: 'لیون', nameEs: 'Lyon', country: 'France', countryFa: 'فرانسه', countryEs: 'Francia', countryCode: 'FR', region: 'europe', lat: 45.7640, lng: 4.8357, timezone: 'Europe/Paris' },
  { id: 'amsterdam', name: 'Amsterdam', nameFa: 'آمستردام', nameEs: 'Ámsterdam', country: 'Netherlands', countryFa: 'هلند', countryEs: 'Países Bajos', countryCode: 'NL', region: 'europe', lat: 52.3676, lng: 4.9041, timezone: 'Europe/Amsterdam' },
  { id: 'brussels', name: 'Brussels', nameFa: 'بروکسل', nameEs: 'Bruselas', country: 'Belgium', countryFa: 'بلژیک', countryEs: 'Bélgica', countryCode: 'BE', region: 'europe', lat: 50.8503, lng: 4.3517, timezone: 'Europe/Brussels' },
  { id: 'vienna', name: 'Vienna', nameFa: 'وین', nameEs: 'Viena', country: 'Austria', countryFa: 'اتریش', countryEs: 'Austria', countryCode: 'AT', region: 'europe', lat: 48.2082, lng: 16.3738, timezone: 'Europe/Vienna' },
  { id: 'zurich', name: 'Zurich', nameFa: 'زوریخ', nameEs: 'Zúrich', country: 'Switzerland', countryFa: 'سوئیس', countryEs: 'Suiza', countryCode: 'CH', region: 'europe', lat: 47.3769, lng: 8.5417, timezone: 'Europe/Zurich' },
  { id: 'rome', name: 'Rome', nameFa: 'رم', nameEs: 'Roma', country: 'Italy', countryFa: 'ایتالیا', countryEs: 'Italia', countryCode: 'IT', region: 'europe', lat: 41.9028, lng: 12.4964, timezone: 'Europe/Rome' },
  { id: 'milan', name: 'Milan', nameFa: 'میلان', nameEs: 'Milán', country: 'Italy', countryFa: 'ایتالیا', countryEs: 'Italia', countryCode: 'IT', region: 'europe', lat: 45.4642, lng: 9.1900, timezone: 'Europe/Rome' },
  { id: 'lisbon', name: 'Lisbon', nameFa: 'لیسبون', nameEs: 'Lisboa', country: 'Portugal', countryFa: 'پرتغال', countryEs: 'Portugal', countryCode: 'PT', region: 'europe', lat: 38.7223, lng: -9.1393, timezone: 'Europe/Lisbon' },
  { id: 'stockholm', name: 'Stockholm', nameFa: 'استکهلم', nameEs: 'Estocolmo', country: 'Sweden', countryFa: 'سوئد', countryEs: 'Suecia', countryCode: 'SE', region: 'europe', lat: 59.3293, lng: 18.0686, timezone: 'Europe/Stockholm' },
  { id: 'oslo', name: 'Oslo', nameFa: 'اسلو', nameEs: 'Oslo', country: 'Norway', countryFa: 'نروژ', countryEs: 'Noruega', countryCode: 'NO', region: 'europe', lat: 59.9139, lng: 10.7522, timezone: 'Europe/Oslo' },
  { id: 'copenhagen', name: 'Copenhagen', nameFa: 'کپنهاگ', nameEs: 'Copenhague', country: 'Denmark', countryFa: 'دانمارک', countryEs: 'Dinamarca', countryCode: 'DK', region: 'europe', lat: 55.6761, lng: 12.5683, timezone: 'Europe/Copenhagen' },
  { id: 'moscow', name: 'Moscow', nameFa: 'مسکو', nameEs: 'Moscú', country: 'Russia', countryFa: 'روسیه', countryEs: 'Rusia', countryCode: 'RU', region: 'europe', lat: 55.7558, lng: 37.6173, timezone: 'Europe/Moscow' },

  // === آمریکای شمالی (آمریکا و کانادا) ===
  { id: 'new_york', name: 'New York', nameFa: 'نیویورک', nameEs: 'Nueva York', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 40.7128, lng: -74.0060, timezone: 'America/New_York' },
  { id: 'los_angeles', name: 'Los Angeles', nameFa: 'لس‌آنجلس', nameEs: 'Los Ángeles', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 34.0522, lng: -118.2437, timezone: 'America/Los_Angeles' },
  { id: 'dearborn', name: 'Dearborn (Detroit)', nameFa: 'دیربورن (دیترویت)', nameEs: 'Dearborn (Detroit)', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 42.3223, lng: -83.1763, timezone: 'America/Detroit' },
  { id: 'chicago', name: 'Chicago', nameFa: 'شیکاگو', nameEs: 'Chicago', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 41.8781, lng: -87.6298, timezone: 'America/Chicago' },
  { id: 'houston', name: 'Houston', nameFa: 'هیوستون', nameEs: 'Houston', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 29.7604, lng: -95.3698, timezone: 'America/Chicago' },
  { id: 'washington_dc', name: 'Washington, D.C.', nameFa: 'واشنگتن دی‌سی', nameEs: 'Washington D. C.', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 38.9072, lng: -77.0369, timezone: 'America/New_York' },
  { id: 'san_francisco', name: 'San Francisco', nameFa: 'سانفرانسیسکو', nameEs: 'San Francisco', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 37.7749, lng: -122.4194, timezone: 'America/Los_Angeles' },
  { id: 'miami', name: 'Miami', nameFa: 'میامی', nameEs: 'Miami', country: 'United States', countryFa: 'آمریکا', countryEs: 'Estados Unidos', countryCode: 'US', region: 'north_america', lat: 25.7617, lng: -80.1918, timezone: 'America/New_York' },
  { id: 'toronto', name: 'Toronto', nameFa: 'تورنتو', nameEs: 'Toronto', country: 'Canada', countryFa: 'کانادا', countryEs: 'Canadá', countryCode: 'CA', region: 'north_america', lat: 43.6532, lng: -79.3832, timezone: 'America/Toronto' },
  { id: 'montreal', name: 'Montreal', nameFa: 'مونترال', nameEs: 'Montreal', country: 'Canada', countryFa: 'کانادا', countryEs: 'Canadá', countryCode: 'CA', region: 'north_america', lat: 45.5017, lng: -73.5673, timezone: 'America/Toronto' },
  { id: 'vancouver', name: 'Vancouver', nameFa: 'ونکوور', nameEs: 'Vancouver', country: 'Canada', countryFa: 'کانادا', countryEs: 'Canadá', countryCode: 'CA', region: 'north_america', lat: 49.2827, lng: -123.1207, timezone: 'America/Vancouver' },
  { id: 'ottawa', name: 'Ottawa', nameFa: 'اتاوا', nameEs: 'Ottawa', country: 'Canada', countryFa: 'کانادا', countryEs: 'Canadá', countryCode: 'CA', region: 'north_america', lat: 45.4215, lng: -75.6972, timezone: 'America/Toronto' },

  // === آمریکای لاتین (اسپانیایی‌زبان و برزیل) ===
  { id: 'mexico_city', name: 'Mexico City', nameFa: 'مکزیکوسیتی', nameEs: 'Ciudad de México', country: 'Mexico', countryFa: 'مکزیک', countryEs: 'México', countryCode: 'MX', region: 'latin_america', lat: 19.4326, lng: -99.1332, timezone: 'America/Mexico_City' },
  { id: 'guadalajara', name: 'Guadalajara', nameFa: 'گوادالاخارا', nameEs: 'Guadalajara', country: 'Mexico', countryFa: 'مکزیک', countryEs: 'México', countryCode: 'MX', region: 'latin_america', lat: 20.6597, lng: -103.3496, timezone: 'America/Mexico_City' },
  { id: 'buenos_aires', name: 'Buenos Aires', nameFa: 'بوئنوس‌آیرس', nameEs: 'Buenos Aires', country: 'Argentina', countryFa: 'آرژانتین', countryEs: 'Argentina', countryCode: 'AR', region: 'latin_america', lat: -34.6037, lng: -58.3816, timezone: 'America/Argentina/Buenos_Aires' },
  { id: 'bogota', name: 'Bogota', nameFa: 'بوگوتا', nameEs: 'Bogotá', country: 'Colombia', countryFa: 'کلمبیا', countryEs: 'Colombia', countryCode: 'CO', region: 'latin_america', lat: 4.7110, lng: -74.0721, timezone: 'America/Bogota' },
  { id: 'lima', name: 'Lima', nameFa: 'لیما', nameEs: 'Lima', country: 'Peru', countryFa: 'پرو', countryEs: 'Perú', countryCode: 'PE', region: 'latin_america', lat: -12.0464, lng: -77.0428, timezone: 'America/Lima' },
  { id: 'santiago', name: 'Santiago', nameFa: 'سانتیاگو', nameEs: 'Santiago', country: 'Chile', countryFa: 'شیلی', countryEs: 'Chile', countryCode: 'CL', region: 'latin_america', lat: -33.4489, lng: -70.6693, timezone: 'America/Santiago' },
  { id: 'caracas', name: 'Caracas', nameFa: 'کاراکاس', nameEs: 'Caracas', country: 'Venezuela', countryFa: 'ونزوئلا', countryEs: 'Venezuela', countryCode: 'VE', region: 'latin_america', lat: 10.4806, lng: -66.9036, timezone: 'America/Caracas' },
  { id: 'quito', name: 'Quito', nameFa: 'کیتو', nameEs: 'Quito', country: 'Ecuador', countryFa: 'اکوادور', countryEs: 'Ecuador', countryCode: 'EC', region: 'latin_america', lat: -0.1807, lng: -78.4678, timezone: 'America/Guayaquil' },
  { id: 'sao_paulo', name: 'Sao Paulo', nameFa: 'سائوپائولو', nameEs: 'São Paulo', country: 'Brazil', countryFa: 'برزیل', countryEs: 'Brasil', countryCode: 'BR', region: 'latin_america', lat: -23.5505, lng: -46.6333, timezone: 'America/Sao_Paulo' },

  // === آسیا و اقیانوسیه ===
  { id: 'kabul', name: 'Kabul', nameFa: 'کابل', nameEs: 'Kabul', country: 'Afghanistan', countryFa: 'افغانستان', countryEs: 'Afganistán', countryCode: 'AF', region: 'asia_oceania', lat: 34.5553, lng: 69.2075, timezone: 'Asia/Kabul' },
  { id: 'dushanbe', name: 'Dushanbe', nameFa: 'دوشنبه', nameEs: 'Dusambé', country: 'Tajikistan', countryFa: 'تاجیکستان', countryEs: 'Tayikistán', countryCode: 'TJ', region: 'asia_oceania', lat: 38.5598, lng: 68.7870, timezone: 'Asia/Dushanbe' },
  { id: 'karachi', name: 'Karachi', nameFa: 'کراچی', nameEs: 'Karachi', country: 'Pakistan', countryFa: 'پاکستان', countryEs: 'Pakistán', countryCode: 'PK', region: 'asia_oceania', lat: 24.8607, lng: 67.0011, timezone: 'Asia/Karachi' },
  { id: 'lahore', name: 'Lahore', nameFa: 'لاهور', nameEs: 'Lahore', country: 'Pakistan', countryFa: 'پاکستان', countryEs: 'Pakistán', countryCode: 'PK', region: 'asia_oceania', lat: 31.5204, lng: 74.3587, timezone: 'Asia/Karachi' },
  { id: 'islamabad', name: 'Islamabad', nameFa: 'اسلام‌آباد', nameEs: 'Islamabad', country: 'Pakistan', countryFa: 'پاکستان', countryEs: 'Pakistán', countryCode: 'PK', region: 'asia_oceania', lat: 33.6844, lng: 73.0479, timezone: 'Asia/Karachi' },
  { id: 'new_delhi', name: 'New Delhi', nameFa: 'دهلی نو', nameEs: 'Nueva Delhi', country: 'India', countryFa: 'هند', countryEs: 'India', countryCode: 'IN', region: 'asia_oceania', lat: 28.6139, lng: 77.2090, timezone: 'Asia/Kolkata' },
  { id: 'mumbai', name: 'Mumbai', nameFa: 'بمبئی', nameEs: 'Bombay', country: 'India', countryFa: 'هند', countryEs: 'India', countryCode: 'IN', region: 'asia_oceania', lat: 19.0760, lng: 72.8777, timezone: 'Asia/Kolkata' },
  { id: 'kuala_lumpur', name: 'Kuala Lumpur', nameFa: 'کوالالامپور', nameEs: 'Kuala Lumpur', country: 'Malaysia', countryFa: 'مالزی', countryEs: 'Malasia', countryCode: 'MY', region: 'asia_oceania', lat: 3.1390, lng: 101.6869, timezone: 'Asia/Kuala_Lumpur' },
  { id: 'jakarta', name: 'Jakarta', nameFa: 'جاکارتا', nameEs: 'Yakarta', country: 'Indonesia', countryFa: 'اندونزی', countryEs: 'Indonesia', countryCode: 'ID', region: 'asia_oceania', lat: -6.2088, lng: 106.8456, timezone: 'Asia/Jakarta' },
  { id: 'singapore', name: 'Singapore', nameFa: 'سنگاپور', nameEs: 'Singapur', country: 'Singapore', countryFa: 'سنگاپور', countryEs: 'Singapur', countryCode: 'SG', region: 'asia_oceania', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore' },
  { id: 'tokyo', name: 'Tokyo', nameFa: 'توکیو', nameEs: 'Tokio', country: 'Japan', countryFa: 'ژاپن', countryEs: 'Japón', countryCode: 'JP', region: 'asia_oceania', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo' },
  { id: 'seoul', name: 'Seoul', nameFa: 'سئول', nameEs: 'Seúl', country: 'South Korea', countryFa: 'کره جنوبی', countryEs: 'Corea del Sur', countryCode: 'KR', region: 'asia_oceania', lat: 37.5665, lng: 126.9780, timezone: 'Asia/Seoul' },
  { id: 'sydney', name: 'Sydney', nameFa: 'سیدنی', nameEs: 'Sídney', country: 'Australia', countryFa: 'استرالیا', countryEs: 'Australia', countryCode: 'AU', region: 'asia_oceania', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney' },
  { id: 'melbourne', name: 'Melbourne', nameFa: 'ملبورن', nameEs: 'Melbourne', country: 'Australia', countryFa: 'استرالیا', countryEs: 'Australia', countryCode: 'AU', region: 'asia_oceania', lat: -37.8136, lng: 144.9631, timezone: 'Australia/Melbourne' },

  // === آفریقا ===
  { id: 'cairo', name: 'Cairo', nameFa: 'قاهره', nameEs: 'El Cairo', country: 'Egypt', countryFa: 'مصر', countryEs: 'Egipto', countryCode: 'EG', region: 'africa', lat: 30.0444, lng: 31.2357, timezone: 'Africa/Cairo' },
  { id: 'casablanca', name: 'Casablanca', nameFa: 'کازابلانکا', nameEs: 'Casablanca', country: 'Morocco', countryFa: 'مراکش', countryEs: 'Marruecos', countryCode: 'MA', region: 'africa', lat: 33.5731, lng: -7.5898, timezone: 'Africa/Casablanca' },
  { id: 'algiers', name: 'Algiers', nameFa: 'الجزیره', nameEs: 'Argel', country: 'Algeria', countryFa: 'الجزایر', countryEs: 'Argelia', countryCode: 'DZ', region: 'africa', lat: 36.7538, lng: 3.0588, timezone: 'Africa/Algiers' },
  { id: 'tunis', name: 'Tunis', nameFa: 'تونس', nameEs: 'Túnez', country: 'Tunisia', countryFa: 'تونس', countryEs: 'Túnez', countryCode: 'TN', region: 'africa', lat: 36.8065, lng: 10.1815, timezone: 'Africa/Tunis' },
  { id: 'lagos', name: 'Lagos', nameFa: 'لاگوس', nameEs: 'Lagos', country: 'Nigeria', countryFa: 'نیجریه', countryEs: 'Nigeria', countryCode: 'NG', region: 'africa', lat: 6.5244, lng: 3.3792, timezone: 'Africa/Lagos' },
  { id: 'johannesburg', name: 'Johannesburg', nameFa: 'ژوهانسبورگ', nameEs: 'Johannesburgo', country: 'South Africa', countryFa: 'آفریقای جنوبی', countryEs: 'Sudáfrica', countryCode: 'ZA', region: 'africa', lat: -26.2041, lng: 28.0473, timezone: 'Africa/Johannesburg' },
];

const GUEST_CITY_KEY = 'noor_guest_city_id';

export function getCityDisplayName(city: City, lang: 'fa' | 'en' | 'es' = 'fa'): string {
  if (lang === 'en') return city.name;
  if (lang === 'es') return city.nameEs || city.name;
  return city.nameFa;
}

export function getCountryDisplayName(city: City, lang: 'fa' | 'en' | 'es' = 'fa'): string {
  if (lang === 'en') return city.country;
  if (lang === 'es') return city.countryEs || city.country;
  return city.countryFa;
}

export function getCityById(id: string | null | undefined): City {
  if (!id) return CITIES[0];
  return CITIES.find((c) => c.id === id) ?? CITIES[0];
}

export function getGuestCityId(): string {
  try {
    return localStorage.getItem(GUEST_CITY_KEY) || 'tehran';
  } catch {
    return 'tehran';
  }
}

export function setGuestCityId(id: string): void {
  try {
    localStorage.setItem(GUEST_CITY_KEY, id);
  } catch {
    // ignore
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestCity(lat: number, lng: number): { city: City; distanceKm: number } {
  let best = CITIES[0];
  let bestDist = Infinity;
  for (const c of CITIES) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { city: best, distanceKm: Math.round(bestDist) };
}

const CUSTOM_GPS_KEY = 'noor_exact_gps_coords_v1';

export function saveCustomGpsCoords(lat: number, lng: number, labelFa?: string): void {
  try {
    localStorage.setItem(CUSTOM_GPS_KEY, JSON.stringify({ lat, lng, labelFa: labelFa || '' }));
  } catch {}
}

export function getCustomGpsCoords(): { lat: number; lng: number; labelFa: string } | null {
  try {
    const raw = localStorage.getItem(CUSTOM_GPS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') return parsed;
    return null;
  } catch {
    return null;
  }
}

export function clearCustomGpsCoords(): void {
  try { localStorage.removeItem(CUSTOM_GPS_KEY); } catch {}
}

export function normalizeCitySearchText(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/مشکین/g, 'مشگین')
    .replace(/[\u200c\s\-_]+/g, '');
}