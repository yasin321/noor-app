import { getRamadanDailyDuaAssetId, getRamadanDailyDuaAudioUrl } from '@/lib/ramadanDuaAudioVault';
import { getJalaliParts, toFaDigits } from '@/lib/jalali';
import { getHijriOffsetDays, getHijriParts } from '@/lib/hijriCalendar';

export type OccasionCategory = 'holiday' | 'birth' | 'martyrdom' | 'national' | 'spiritual';

export interface CalendarOccasionItem {
  title: string;
  badge: string;
  category: OccasionCategory;
  isOfficialHoliday?: boolean;
  heroDesignId?: string;
  recommendedDuaId?: string;
}

export interface DailyDuaEntry {
  id: string;
  titleFa: string;
  subtitleFa: string;
  arabic: string;
  persian: string;
  audioTrackId: string;
  audioUrl: string;
  badgeFa: string;
}

export const JALALI_IRAN_OCCASIONS: Record<string, CalendarOccasionItem[]> = {
  '1-1': [{ title: 'آغاز سال نو خورشیدی و عید باستانی نوروز (دعای تحویل سال)', badge: '🎉 عید نوروز · تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_iran_nowruz' }],
  '1-2': [{ title: 'عید نوروز — صله رحم و دید و بازدید خانواده', badge: '🌿 عید نوروز · تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_iran_nowruz' }],
  '1-3': [{ title: 'سوم فروردین — ایام نوروز', badge: '🌿 عید نوروز · تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_iran_nowruz' }],
  '1-4': [{ title: 'چهارم فروردین — ایام نوروز', badge: '🌿 عید نوروز · تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_iran_nowruz' }],
  '1-6': [{ title: 'روز امید و روز شادباش‌نویسی', badge: '✨ آیین ایرانی', category: 'national' }],
  '1-12': [{ title: 'روز جمهوری اسلامی ایران', badge: '🇮🇷 تعطیل رسمی', category: 'holiday', isOfficialHoliday: true }],
  '1-13': [{ title: 'جشن سیزده‌به‌در و روز طبیعت', badge: '🌱 روز طبیعت · تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_iran_sizdah_bedar' }],
  '1-19': [{ title: 'جشن فروردینگان', badge: '✨ آیین ایرانی', category: 'national' }],
  '1-25': [{ title: 'روز بزرگداشت عطار نیشابوری', badge: '📚 فرهنگ و ادب', category: 'national' }],
  '2-1': [{ title: 'روز بزرگداشت سعدی شیرازی', badge: '📜 فرهنگ و ادب', category: 'national' }],
  '2-2': [{ title: 'جشن اردیبهشتگان و روز زمین پاک', badge: '🌸 آیین ایرانی', category: 'national' }],
  '2-3': [{ title: 'روز بزرگداشت شیخ بهایی', badge: '🕌 علم و عرفان', category: 'national' }],
  '2-10': [{ title: 'روز ملی خلیج فارس', badge: '🌊 مناسبت ملی', category: 'national' }],
  '2-12': [{ title: 'روز معلم و بزرگداشت استاد شهید مطهری', badge: '🎓 فرهنگ و دانش', category: 'national' }],
  '2-25': [{ title: 'روز پاسداشت زبان فارسی و بزرگداشت حکیم فردوسی', badge: '📜 فرهنگ و ادب', category: 'national' }],
  '2-28': [{ title: 'روز بزرگداشت حکیم عمر خیام', badge: '🌟 علم و ادب', category: 'national' }],
  '3-3': [{ title: 'سالروز آزادسازی خرمشهر', badge: '🇮🇷 مناسبت ملی', category: 'national' }],
  '3-4': [{ title: 'جشن خردادگان', badge: '💧 آیین ایرانی', category: 'national' }],
  '3-14': [{ title: 'رحلت امام خمینی (ره)', badge: '🕯️ تعطیل رسمی', category: 'holiday', isOfficialHoliday: true }],
  '3-15': [{ title: 'قیام خونین ۱۵ خرداد', badge: '🇮🇷 تعطیل رسمی', category: 'holiday', isOfficialHoliday: true }],
  '4-1': [{ title: 'آغاز تابستان و جشن آب‌پاشونک', badge: '☀️ آیین ایرانی', category: 'national' }],
  '4-13': [{ title: 'جشن تیرگان و روز کمانگیر آرش', badge: '🏹 آیین باستانی', category: 'national' }],
  '4-14': [{ title: 'روز قلم و اهل ادب', badge: '✒️ فرهنگ و ادب', category: 'national' }],
  '5-7': [{ title: 'جشن امردادگان', badge: '🌿 آیین ایرانی', category: 'national' }],
  '5-14': [{ title: 'سالروز صدور فرمان مشروطیت', badge: '📜 تاریخ ایران', category: 'national' }],
  '6-1': [{ title: 'روز پزشک و بزرگداشت حکیم ابوعلی سینا', badge: '🩺 علم و دانش', category: 'national' }],
  '6-4': [{ title: 'جشن شهریورگان و روز کارمند', badge: '✨ آیین ایرانی', category: 'national' }],
  '6-13': [{ title: 'روز بزرگداشت ابوریحان بیرونی', badge: '🔭 علم و نجوم', category: 'national' }],
  '6-27': [{ title: 'روز شعر و ادب پارسی و بزرگداشت استاد شهریار', badge: '📖 فرهنگ و ادب', category: 'national' }],
  '7-1': [{ title: 'آغاز پاییز و بازگشایی مدارس', badge: '🍁 آغاز مهر', category: 'national' }],
  '7-8': [{ title: 'روز بزرگداشت مولوی', badge: '🕯️ عرفان و ادب', category: 'national' }],
  '7-16': [{ title: 'جشن باستانی مهرگان', badge: '🌾 آیین باستانی', category: 'national' }],
  '7-20': [{ title: 'روز بزرگداشت حافظ شیرازی (لسان‌الغیب)', badge: '📖 فرهنگ و ادب', category: 'national' }],
  '8-7': [{ title: 'روز بزرگداشت کوروش بزرگ و میراث باستانی ایران', badge: '🏛️ تاریخ و فرهنگ', category: 'national' }],
  '8-10': [{ title: 'جشن آبانگان', badge: '💧 آیین باستانی', category: 'national' }],
  '8-13': [{ title: 'روز دانش‌آموز', badge: '🎓 مناسبت ملی', category: 'national' }],
  '8-24': [{ title: 'روز کتاب و کتاب‌خوانی و بزرگداشت علامه طباطبایی', badge: '📚 علم و معرفت', category: 'national' }],
  '9-9': [{ title: 'جشن آذرگان', badge: '🔥 آیین باستانی', category: 'national' }],
  '9-16': [{ title: 'روز دانشجو', badge: '🎓 مناسبت ملی', category: 'national' }],
  '9-25': [{ title: 'روز پژوهش و فناوری', badge: '🔬 علم و دانش', category: 'national' }],
  '9-30': [{ title: 'شب یلدا (شب چله — بلندترین شب سال و صله رحم)', badge: '🍉 آیین یلدا', category: 'national', heroDesignId: 'occ_iran_yalda' }],
  '10-1': [{ title: 'آغاز زمستان و جشن دیگان (خورروز)', badge: '❄️ آیین ایرانی', category: 'national' }],
  '10-5': [{ title: 'روز ملی ایمنی در برابر زلزله', badge: '🛡️ مناسبت ملی', category: 'national' }],
  '11-2': [{ title: 'جشن بهمنگان', badge: '❄️ آیین ایرانی', category: 'national' }],
  '11-10': [{ title: 'جشن باستانی سده', badge: '🔥 آیین باستانی', category: 'national' }],
  '11-22': [{ title: 'سالروز پیروزی انقلاب اسلامی ایران', badge: '🇮🇷 تعطیل رسمی', category: 'holiday', isOfficialHoliday: true }],
  '12-5': [{ title: 'جشن اسفندگان و روز مهندس (خواجه نصیرالدین طوسی)', badge: '🌿 آیین ایرانی و علمی', category: 'national' }],
  '12-15': [{ title: 'روز درختکاری و منابع طبیعی', badge: '🌳 مناسبت ملی', category: 'national' }],
  '12-29': [{ title: 'روز ملی شدن صنعت نفت ایران', badge: '🇮🇷 تعطیل رسمی', category: 'holiday', isOfficialHoliday: true }],
};

export const HIJRI_SHIA_OCCASIONS: Record<string, CalendarOccasionItem[]> = {
  // محرم
  '1-1': [{ title: 'آغاز سال نو هجری قمری و دهه اول محرم', badge: '🖤 آغاز محرم الحرام', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag', recommendedDuaId: 'ziyarat_ashura' }],
  '1-9': [{ title: 'تاسوعای حسینی و بزرگداشت حضرت ابوالفضل العباس (ع)', badge: '🏴 تاسوعا · تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'muharram_golden_dome_flag', recommendedDuaId: 'ziyarat_ashura' }],
  '1-10': [{ title: 'عاشورای حسینی — شهادت سیدالشهدا امام حسین (ع) و یاران باوفایش', badge: '🏴 عاشورا · تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'muharram_ashura_candles', recommendedDuaId: 'ziyarat_ashura' }],
  '1-12': [{ title: 'شهادت امام زین‌العابدین (ع) (به روایتی)', badge: '🖤 ایام محرم', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  '1-25': [{ title: 'شهادت حضرت امام سجاد زین‌العابدین (ع)', badge: '🖤 شهادت امام سجاد (ع)', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  // صفر
  '2-7': [{ title: 'ولادت باسعادت امام موسی کاظم (ع)', badge: '🌸 ولادت امام کاظم (ع)', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  '2-20': [{ title: 'اربعین حسینی — قرائت زیارت اربعین', badge: '🏴 اربعین · تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'safar_arbaeen_walk', recommendedDuaId: 'ziyarat_ashura' }],
  '2-28': [{ title: 'رحلت پیامبر اکرم (ص) و شهادت امام حسن مجتبی (ع)', badge: '🖤 تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'shrine_madinah_prophet' }],
  '2-29': [{ title: 'ایام شهادت حضرت علی بن موسی الرضا (ع)', badge: '🖤 شهادت امام رضا (ع)', category: 'martyrdom', heroDesignId: 'shrine_mashhad_reza' }],
  '2-30': [{ title: 'شهادت حضرت علی بن موسی الرضا (ع)', badge: '🖤 تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'shrine_mashhad_reza' }],
  // ربیع‌الاول
  '3-8': [{ title: 'شهادت امام حسن عسکری (ع)', badge: '🖤 تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'muharram_golden_dome_flag' }],
  '3-9': [{ title: 'آغاز امامت و ولایت حضرت ولی‌عصر امام زمان (عج)', badge: '🌸 عید ولایت امام عصر (عج)', category: 'birth', heroDesignId: 'occ_friday_mahdi' }],
  '3-17': [{ title: 'میلاد مسعود پیامبر اکرم (ص) و امام جعفر صادق (ع)', badge: '🌺 عید میلاد · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'shrine_madinah_prophet' }],
  // ربیع‌الثانی
  '4-8': [{ title: 'ولادت باسعادت امام حسن عسکری (ع)', badge: '🌸 ولادت امام عسکری (ع)', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  '4-10': [{ title: 'وفات حضرت فاطمه معصومه (س)', badge: '🖤 وفات حضرت معصومه (س)', category: 'martyrdom', heroDesignId: 'shrine_qom_jamkaran' }],
  // جمادی‌الاول
  '5-5': [{ title: 'ولادت باسعادت حضرت زینب کبری (س) و روز پرستار', badge: '🌸 ولادت حضرت زینب (س)', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  '5-13': [{ title: 'شهادت حضرت فاطمه زهرا (س) — فاطمیه اول', badge: '🖤 ایام فاطمیه', category: 'martyrdom', heroDesignId: 'muharram_ashura_candles' }],
  // جمادی‌الثانی
  '6-3': [{ title: 'شهادت حضرت فاطمه زهرا (س) — فاطمیه دوم', badge: '🖤 فاطمیه · تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'muharram_ashura_candles' }],
  '6-20': [{ title: 'ولادت باسعادت حضرت فاطمه زهرا (س) و روز مادر', badge: '🌺 ولادت حضرت زهرا (س)', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  // رجب
  '7-1': [{ title: 'آغاز ماه پرفضیلت رجب و ولادت امام محمد باقر (ع)', badge: '🌙 آغاز رجب · فصل نور', category: 'birth', heroDesignId: 'occ_rajab_raghaib', recommendedDuaId: 'rajab_post_prayer' }],
  '7-3': [{ title: 'شهادت امام علی النقی الهادی (ع)', badge: '🖤 شهادت امام هادی (ع)', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  '7-10': [{ title: 'ولادت باسعادت امام محمد تقی جوادالائمه (ع)', badge: '🌸 ولادت امام جواد (ع)', category: 'birth', heroDesignId: 'occ_rajab_raghaib' }],
  '7-13': [{ title: 'ولادت امیرالمؤمنین حضرت علی (ع) در کعبه و روز پدر · آغاز ایام البیض', badge: '👑 ولادت امام علی (ع) · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'shrine_najaf_ali' }],
  '7-15': [{ title: 'وفات حضرت زینب کبری (س) و اعمال ام‌داوود نیمه رجب', badge: '🕯️ نیمه رجب', category: 'martyrdom', heroDesignId: 'occ_rajab_raghaib' }],
  '7-25': [{ title: 'شهادت حضرت امام موسی کاظم (ع)', badge: '🖤 شهادت امام کاظم (ع)', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  '7-27': [{ title: 'عید بزرگ مبعث حضرت رسول اکرم (ص)', badge: '✨ عید مبعث · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'occ_eid_ghadir_shaban' }],
  // شعبان
  '8-1': [{ title: 'آغاز ماه پربرکت شعبان — قرائت صلوات و مناجات شعبانیه', badge: '🌙 آغاز شعبان · فصل نور', category: 'spiritual', heroDesignId: 'occ_shaban_celebration', recommendedDuaId: 'shaban_salawat' }],
  '8-3': [{ title: 'ولادت باسعادت سیدالشهدا امام حسین (ع) و روز پاسدار', badge: '🌺 اعیاد شعبانیه', category: 'birth', heroDesignId: 'occ_shaban_celebration', recommendedDuaId: 'shaban_salawat' }],
  '8-4': [{ title: 'ولادت حضرت ابوالفضل العباس (ع) و روز جانباز', badge: '🌺 اعیاد شعبانیه', category: 'birth', heroDesignId: 'occ_shaban_celebration', recommendedDuaId: 'shaban_salawat' }],
  '8-5': [{ title: 'ولادت باسعادت امام زین‌العابدین سجاد (ع)', badge: '🌺 اعیاد شعبانیه', category: 'birth', heroDesignId: 'occ_shaban_celebration', recommendedDuaId: 'shaban_salawat' }],
  '8-11': [{ title: 'ولادت حضرت علی اکبر (ع) و روز جوان', badge: '🌸 اعیاد شعبانیه', category: 'birth', heroDesignId: 'occ_shaban_celebration', recommendedDuaId: 'shaban_salawat' }],
  '8-15': [{ title: 'عید بزرگ نیمه شعبان — ولادت حضرت مهدی موعود (عج)', badge: '👑 نیمه شعبان · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'occ_friday_mahdi', recommendedDuaId: 'shaban_salawat' }],
  // رمضان
  '9-1': [{ title: 'آغاز ماه مبارک رمضان — ماه ضیافت الهی و نزول قرآن', badge: '🌙 اول رمضان المبارک', category: 'spiritual', heroDesignId: 'occ_ramadan_crescent' }],
  '9-10': [{ title: 'وفات حضرت خدیجه کبری (س)', badge: '🕯️ وفات حضرت خدیجه (س)', category: 'martyrdom', heroDesignId: 'occ_ramadan_lanterns' }],
  '9-15': [{ title: 'ولادت باسعادت کریم اهل‌بیت امام حسن مجتبی (ع)', badge: '🌺 میلاد امام حسن (ع)', category: 'birth', heroDesignId: 'occ_ramadan_lanterns' }],
  '9-19': [{ title: 'شب اول قدر و ضربت خوردن امیرالمؤمنین حضرت علی (ع)', badge: '🌌 لیالی قدر', category: 'martyrdom', heroDesignId: 'occ_laylat_al_qadr', recommendedDuaId: 'qadr_dua' }],
  '9-21': [{ title: 'شهادت امیرالمؤمنین حضرت علی (ع) و شب بیست‌ویکم قدر', badge: '🖤 شهادت امام علی (ع) · تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'occ_laylat_al_qadr', recommendedDuaId: 'qadr_dua' }],
  '9-23': [{ title: 'شب بیست‌وسوم ماه مبارک رمضان (محتمل‌ترین شب قدر)', badge: '🌌 شب قدر', category: 'spiritual', heroDesignId: 'occ_laylat_al_qadr', recommendedDuaId: 'qadr_dua' }],
  // شوال
  '10-1': [{ title: 'عید سعید فطر — نماز عید و پرداخت زکات فطره', badge: '🎉 عید فطر · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'occ_eid_ghadir_shaban' }],
  '10-2': [{ title: 'تعطیلات عید سعید فطر', badge: '🎉 تعطیل رسمی', category: 'holiday', isOfficialHoliday: true, heroDesignId: 'occ_eid_ghadir_shaban' }],
  '10-25': [{ title: 'شهادت حضرت امام جعفر صادق (ع)', badge: '🖤 تعطیل رسمی', category: 'martyrdom', isOfficialHoliday: true, heroDesignId: 'muharram_golden_dome_flag' }],
  // ذی‌القعده
  '11-1': [{ title: 'ولادت باسعادت حضرت فاطمه معصومه (س) و آغاز دهه کرامت', badge: '🌸 دهه کرامت', category: 'birth', heroDesignId: 'shrine_qom_jamkaran' }],
  '11-11': [{ title: 'ولادت باسعادت حضرت علی بن موسی الرضا (ع)', badge: '👑 میلاد امام رضا (ع)', category: 'birth', heroDesignId: 'shrine_mashhad_reza' }],
  '11-29': [{ title: 'شهادت امام محمد تقی جوادالائمه (ع)', badge: '🖤 شهادت امام جواد (ع)', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  // ذی‌الحجه
  '12-1': [{ title: 'سالروز ازدواج نورانی حضرت علی (ع) و حضرت فاطمه زهرا (س)', badge: '💍 پیوند آسمانی', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  '12-7': [{ title: 'شهادت حضرت امام محمد باقر (ع)', badge: '🖤 شهادت امام باقر (ع)', category: 'martyrdom', heroDesignId: 'muharram_golden_dome_flag' }],
  '12-9': [{ title: 'روز پرفضیلت عرفه — قرائت دعای امام حسین (ع) در صحرای عرفات', badge: '🤲 روز عرفه', category: 'spiritual', heroDesignId: 'shrine_makkah_kaaba', recommendedDuaId: 'arafah_dua' }],
  '12-10': [{ title: 'عید سعید قربان (عید الاضحی)', badge: '🎉 عید قربان · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'shrine_makkah_kaaba' }],
  '12-15': [{ title: 'ولادت امام علی النقی الهادی (ع)', badge: '🌸 ولادت امام هادی (ع)', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
  '12-18': [{ title: 'عیدالله الاکبر؛ عید سعید غدیر خم', badge: '👑 عید غدیر · تعطیل رسمی', category: 'birth', isOfficialHoliday: true, heroDesignId: 'occ_eid_ghadir_shaban' }],
  '12-24': [{ title: 'روز مباهله پیامبر اکرم (ص) و نزول آیه تطهیر', badge: '✨ روز مباهله', category: 'birth', heroDesignId: 'occ_eid_ghadir_shaban' }],
};

// ۳۰ دعای کامل روزهای ماه مبارک رمضان (متن عربی + ترجمه فارسی · ۱۰۰٪ آفلاین)
export const RAMADAN_30_DAILY_DUAS: Array<{ day: number; arabic: string; persian: string }> = [
  { day: 1, arabic: 'اللَّهُمَّ اجْعَلْ صِيَامِي فِيهِ صِيَامَ الصَّائِمِينَ وَ قِيَامِي فِيهِ قِيَامَ الْقَائِمِينَ وَ نَبِّهْنِي فِيهِ عَنْ نَوْمَةِ الْغَافِلِينَ وَ هَبْ لِي جُرْمِي فِيهِ يَا إِلَهَ الْعَالَمِينَ وَ اعْفُ عَنِّي يَا عَافِياً عَنِ الْمُجْرِمِينَ', persian: 'خدایا روزه‌ام را در این ماه روزه روزه‌داران حقیقی و شب‌زنده‌داری‌ام را شب‌زنده‌داری عابدان قرار ده و مرا از خواب غافلان بیدار کن و گناهم را ببخش ای معبود جهانیان.' },
  { day: 2, arabic: 'اللَّهُمَّ قَرِّبْنِي فِيهِ إِلَى مَرْضَاتِكَ وَ جَنِّبْنِي فِيهِ مِنْ سَخَطِكَ وَ نَقِمَاتِكَ وَ وَفِّقْنِي فِيهِ لِقِرَاءَةِ آيَاتِكَ بِرَحْمَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ', persian: 'خدایا مرا در این روز به خشنودی‌ات نزدیک کن و از خشم و انتقامت دور بدار و مرا برای خواندن آیاتت توفیق ده به رحمتت ای مهربان‌ترین مهربانان.' },
  { day: 3, arabic: 'اللَّهُمَّ ارْزُقْنِي فِيهِ الذِّهْنَ وَ التَّنْبِيهَ وَ بَاعِدْنِي فِيهِ مِنَ السَّفَاهَةِ وَ التَّمْوِيهِ وَ اجْعَلْ لِي نَصِيباً مِنْ كُلِّ خَيْرٍ تُنْزِلُ فِيهِ بِجُودِكَ يَا أَجْوَدَ الْأَجْوَدِينَ', persian: 'خدایا در این روز هوشیاری و بیداری نصیبم کن و مرا از نادانی و فریب دور ساز و از هر خیری که در آن نازل می‌کنی بهره‌ای برایم قرار ده.' },
  { day: 4, arabic: 'اللَّهُمَّ قَوِّنِي فِيهِ عَلَى إِقَامَةِ أَمْرِكَ وَ أَذِقْنِي فِيهِ حَلاوَةَ ذِكْرِكَ وَ أَوْزِعْنِي فِيهِ لِأَدَاءِ شُكْرِكَ بِكَرَمِكَ وَ احْفَظْنِي فِيهِ بِحِفْظِكَ وَ سِتْرِكَ يَا أَبْصَرَ النَّاظِرِينَ', persian: 'خدایا مرا در این روز بر برپاداشتن فرمانت نیرومند کن و شیرینی یادت را به من بچشان و شکرگزاری‌ات را الهامم فرما و با پوشش خود حفظَم کن.' },
  { day: 5, arabic: 'اللَّهُمَّ اجْعَلْنِي فِيهِ مِنَ الْمُسْتَغْفِرِينَ وَ اجْعَلْنِي فِيهِ مِنْ عِبَادِكَ الصَّالِحِينَ الْقَانِتِينَ وَ اجْعَلْنِي فِيهِ مِنْ أَوْلِيَائِكَ الْمُقَرَّبِينَ بِرَأْفَتِكَ يَا أَرْحَمَ الرَّاحِمِينَ', persian: 'خدایا مرا در این روز از استغفارکنندگان، بندگان صالح و فرمانبردار و از اولیای مقرب درگاهت قرار ده به مهربانی‌ات ای مهربان‌ترین مهربانان.' },
  { day: 6, arabic: 'اللَّهُمَّ لا تَخْذُلْنِي فِيهِ لِتَعَرُّضِ مَعْصِيَتِكَ وَ لا تَضْرِبْنِي بِسِيَاطِ نَقِمَتِكَ وَ زَحْزِحْنِي فِيهِ مِنْ مُوجِبَاتِ سَخَطِكَ بِمَنِّكَ وَ أَيَادِيكَ يَا مُنْتَهَى رَغْبَةِ الرَّاغِبِينَ', persian: 'خدایا در این روز به سبب نافرمانی‌ات مرا وامگذار و به تازیانه کیفرت مزن و از موجبات خشمت دورم بدار ای نهایت آرزوی مشتاقان.' },
  { day: 7, arabic: 'اللَّهُمَّ أَعِنِّي فِيهِ عَلَى صِيَامِهِ وَ قِيَامِهِ وَ جَنِّبْنِي فِيهِ مِنْ هَفَوَاتِهِ وَ آثَامِهِ وَ ارْزُقْنِي فِيهِ ذِكْرَكَ بِدَوَامِهِ بِتَوْفِيقِكَ يَا هَادِيَ الْمُضِلِّينَ', persian: 'خدایا مرا در این روز بر روزه‌داری و شب‌زنده‌داری‌اش یاری ده و از لغزش‌ها و گناهانش دورم بدار و پیوسته یادت را روزی‌ام فرما.' },
  { day: 8, arabic: 'اللَّهُمَّ ارْزُقْنِي فِيهِ رَحْمَةَ الْأَيْتَامِ وَ إِطْعَامَ الطَّعَامِ وَ إِفْشَاءَ السَّلامِ وَ صُحْبَةَ الْكِرَامِ بِطَوْلِكَ يَا مَلْجَأَ الْآمِلِينَ', persian: 'خدایا در این روز مهربانی به یتیمان، اطعام نیازمندان، آشکارکردن سلام و همنشینی با کریمان را روزی‌ام گردان ای پناه آرزومندان.' },
  { day: 9, arabic: 'اللَّهُمَّ اجْعَلْ لِي فِيهِ نَصِيباً مِنْ رَحْمَتِكَ الْوَاسِعَةِ وَ اهْدِنِي فِيهِ لِبَرَاهِينِكَ السَّاطِعَةِ وَ خُذْ بِنَاصِيَتِي إِلَى مَرْضَاتِكَ الْجَامِعَةِ بِمَحَبَّتِكَ يَا أَمَلَ الْمُشْتَاقِينَ', persian: 'خدایا در این روز بهره‌ای از رحمت گسترده‌ات برایم قرار ده و به برهان‌های روشنت هدایتم کن و به سوی خشنودی جامع خویش رهنمونم ساز.' },
  { day: 10, arabic: 'اللَّهُمَّ اجْعَلْنِي فِيهِ مِنَ الْمُتَوَكِّلِينَ عَلَيْكَ وَ اجْعَلْنِي فِيهِ مِنَ الْفَائِزِينَ لَدَيْكَ وَ اجْعَلْنِي فِيهِ مِنَ الْمُقَرَّبِينَ إِلَيْكَ بِإِحْسَانِكَ يَا غَايَةَ الطَّالِبِينَ', persian: 'خدایا مرا در این روز از توکل‌کنندگان بر خود، رستگاران نزد خود و مقربان درگاهت قرار ده به احسانت ای هدف نهایی جویندگان.' },
  { day: 11, arabic: 'اللَّهُمَّ حَبِّبْ إِلَيَّ فِيهِ الْإِحْسَانَ وَ كَرِّهْ إِلَيَّ فِيهِ الْفُسُوقَ وَ الْعِصْيَانَ وَ حَرِّمْ عَلَيَّ فِيهِ السَّخَطَ وَ النِّيرَانَ بِعَوْنِكَ يَا غِيَاثَ الْمُسْتَغِيثِينَ', persian: 'خدایا نیکی را در این روز محبوب من ساز و گناه و نافرمانی را برایم ناخوشایند کن و خشم و آتش را بر من حرام فرما ای فریادرس دادخواهان.' },
  { day: 12, arabic: 'اللَّهُمَّ زَيِّنِّي فِيهِ بِالسِّتْرِ وَ الْعَفَافِ وَ اسْتُرْنِي فِيهِ بِلِبَاسِ الْقُنُوعِ وَ الْكَفَافِ وَ احْمِلْنِي فِيهِ عَلَى الْعَدْلِ وَ الْإِنْصَافِ وَ آمِنِّي فِيهِ مِنْ كُلِّ مَا أَخَافُ بِعِصْمَتِكَ يَا عِصْمَةَ الْخَائِفِينَ', persian: 'خدایا مرا در این روز به پوشش و پاکدامنی بیارای و لباس قناعت و بی‌نیازی بر تنم کن و به عدل و انصاف وادارم ساز و از هرچه می‌ترسم ایمنم بدار.' },
  { day: 13, arabic: 'اللَّهُمَّ طَهِّرْنِي فِيهِ مِنَ الدَّنَسِ وَ الْأَقْذَارِ وَ صَبِّرْنِي فِيهِ عَلَى كَائِنَاتِ الْأَقْدَارِ وَ وَفِّقْنِي فِيهِ لِلتُّقَى وَ صُحْبَةِ الْأَبْرَارِ بِعَوْنِكَ يَا قُرَّةَ عَيْنِ الْمَسَاكِينِ', persian: 'خدایا مرا در این روز از آلودگی‌ها پاک کن، بر پیشامدهای تقدیر شکیبا ساز و به پرهیزکاری و همنشینی نیکان توفیقم ده.' },
  { day: 14, arabic: 'اللَّهُمَّ لا تُؤَاخِذْنِي فِيهِ بِالْعَثَرَاتِ وَ أَقِلْنِي فِيهِ مِنَ الْخَطَايَا وَ الْهَفَوَاتِ وَ لا تَجْعَلْنِي فِيهِ غَرَضاً لِلْبَلايَا وَ الْآفَاتِ بِعِزَّتِكَ يَا عِزَّ الْمُسْلِمِينَ', persian: 'خدایا مرا در این روز به لغزش‌ها مؤاخذه مکن و از خطاها و اشتباهاتم درگذر و هدف بلاها و آفت‌ها قرارم مده به عزتت ای عزت مسلمانان.' },
  { day: 15, arabic: 'اللَّهُمَّ ارْزُقْنِي فِيهِ طَاعَةَ الْخَاشِعِينَ وَ اشْرَحْ فِيهِ صَدْرِي بِإِنَابَةِ الْمُخْبِتِينَ بِأَمَانِكَ يَا أَمَانَ الْخَائِفِينَ', persian: 'خدایا در این روز طاعت خاشعان را روزی‌ام کن و سینه‌ام را به بازگشت فروتنان گشاده فرما به امان‌بخشی‌ات ای امان ترسانان.' },
  { day: 16, arabic: 'اللَّهُمَّ وَفِّقْنِي فِيهِ لِمُوَافَقَةِ الْأَبْرَارِ وَ جَنِّبْنِي فِيهِ مُرَافَقَةَ الْأَشْرَارِ وَ آوِنِي فِيهِ بِرَحْمَتِكَ إِلَى دَارِ الْقَرَارِ بِإِلَهِيَّتِكَ يَا إِلَهَ الْعَالَمِينَ', persian: 'خدایا مرا در این روز به همراهی با نیکان توفیق ده و از همنشینی با بدان دورم بدار و به رحمتت در سرای آرامش جایم ده.' },
  { day: 17, arabic: 'اللَّهُمَّ اهْدِنِي فِيهِ لِصَالِحِ الْأَعْمَالِ وَ اقْضِ لِي فِيهِ الْحَوَائِجَ وَ الْآمَالَ يَا مَنْ لا يَحْتَاجُ إِلَى التَّفْسِيرِ وَ السُّؤَالِ يَا عَالِماً بِمَا فِي صُدُورِ الْعَالَمِينَ', persian: 'خدایا در این روز مرا به کارهای شایسته هدایت کن و حاجت‌ها و آرزوهایم را برآورده ساز ای آن‌که نیاز به توضیح و پرسش نداری و بر راز دل‌ها آگاهی.' },
  { day: 18, arabic: 'اللَّهُمَّ نَبِّهْنِي فِيهِ لِبَرَكَاتِ أَسْحَارِهِ وَ نَوِّرْ فِيهِ قَلْبِي بِضِيَاءِ أَنْوَارِهِ وَ خُذْ بِكُلِّ أَعْضَائِي إِلَى اتِّبَاعِ آثَارِهِ بِنُورِكَ يَا مُنَوِّرَ قُلُوبِ الْعَارِفِينَ', persian: 'خدایا مرا در این روز به برکت‌های سحرهایش آگاه کن و دلم را به روشنایی انوارش منور گردان و تمام اعضایم را به پیروی از آثارش بکشان.' },
  { day: 19, arabic: 'اللَّهُمَّ وَفِّرْ فِيهِ حَظِّي مِنْ بَرَكَاتِهِ وَ سَهِّلْ سَبِيلِي إِلَى خَيْرَاتِهِ وَ لا تَحْرِمْنِي قَبُولَ حَسَنَاتِهِ يَا هَادِياً إِلَى الْحَقِّ الْمُبِينِ', persian: 'خدایا در این روز بهره‌ام را از برکاتش فراوان کن و راهم را به سوی خیراتش هموار ساز و از پذیرش نیکی‌هایش محرومم مکن.' },
  { day: 20, arabic: 'اللَّهُمَّ افْتَحْ لِي فِيهِ أَبْوَابَ الْجِنَانِ وَ أَغْلِقْ عَنِّي فِيهِ أَبْوَابَ النِّيرَانِ وَ وَفِّقْنِي فِيهِ لِتِلاوَةِ الْقُرْآنِ يَا مُنْزِلَ السَّكِينَةِ فِي قُلُوبِ الْمُؤْمِنِينَ', persian: 'خدایا در این روز درهای بهشت را به رویم بگشا و درهای دوزخ را بر من ببند و توفیق تلاوت قرآن را نصیبم فرما ای فرودآورنده آرامش بر دل مؤمنان.' },
  { day: 21, arabic: 'اللَّهُمَّ اجْعَلْ لِي فِيهِ إِلَى مَرْضَاتِكَ دَلِيلاً وَ لا تَجْعَلْ لِلشَّيْطَانِ فِيهِ عَلَيَّ سَبِيلاً وَ اجْعَلِ الْجَنَّةَ لِي مَنْزِلاً وَ مَقِيلاً يَا قَاضِيَ حَوَائِجِ الطَّالِبِينَ', persian: 'خدایا در این روز برایم راهنمایی به سوی خشنودی‌ات قرار ده و برای شیطان راهی بر من مگذار و بهشت را منزلگاه و آرامگاهم گردان.' },
  { day: 22, arabic: 'اللَّهُمَّ افْتَحْ لِي فِيهِ أَبْوَابَ فَضْلِكَ وَ أَنْزِلْ عَلَيَّ فِيهِ بَرَكَاتِكَ وَ وَفِّقْنِي فِيهِ لِمُوجِبَاتِ مَرْضَاتِكَ وَ أَسْكِنِّي فِيهِ بُحْبُوحَاتِ جَنَّاتِكَ يَا مُجِيبَ دَعْوَةِ الْمُضْطَرِّينَ', persian: 'خدایا درهای فضلت را در این روز به رویم بگشا و برکاتت را بر من نازل فرما و به موجبات خشنودی‌ات توفیقم ده ای اجابت‌کننده دعای درماندگان.' },
  { day: 23, arabic: 'اللَّهُمَّ اغْسِلْنِي فِيهِ مِنَ الذُّنُوبِ وَ طَهِّرْنِي فِيهِ مِنَ الْعُيُوبِ وَ امْتَحِنْ قَلْبِي فِيهِ بِتَقْوَى الْقُلُوبِ يَا مُقِيلَ عَثَرَاتِ الْمُذْنِبِينَ', persian: 'خدایا مرا در این روز از گناهان شست‌وشو ده و از عیب‌ها پاک گردان و دلم را به تقوای دل‌ها بیارای ای درگذرنده از لغزش گناهکاران.' },
  { day: 24, arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ فِيهِ مَا يُرْضِيكَ وَ أَعُوذُ بِكَ مِمَّا يُؤْذِيكَ وَ أَسْأَلُكَ التَّوْفِيقَ فِيهِ لِأَنْ أُطِيعَكَ وَ لا أَعْصِيَكَ يَا جَوَادَ السَّائِلِينَ', persian: 'خدایا در این روز آنچه تو را خشنود می‌کند از تو می‌خواهم و از آنچه ناخشنودت می‌سازد به تو پناه می‌برم و توفیق اطاعتت را درخواست می‌کنم.' },
  { day: 25, arabic: 'اللَّهُمَّ اجْعَلْنِي فِيهِ مُحِبّاً لِأَوْلِيَائِكَ وَ مُعَادِياً لِأَعْدَائِكَ مُسْتَنّاً بِسُنَّةِ خَاتَمِ أَنْبِيَائِكَ يَا عَاصِمَ قُلُوبِ النَّبِيِّينَ', persian: 'خدایا مرا در این روز دوستدار اولیایت، بیزار از دشمنانت و پیرو سنت خاتم پیامبرانت قرار ده ای نگهدارنده دل‌های پیامبران.' },
  { day: 26, arabic: 'اللَّهُمَّ اجْعَلْ سَعْيِي فِيهِ مَشْكُوراً وَ ذَنْبِي فِيهِ مَغْفُوراً وَ عَمَلِي فِيهِ مَقْبُولاً وَ عَيْبِي فِيهِ مَسْتُوراً يَا أَسْمَعَ السَّامِعِينَ', persian: 'خدایا تلاشم را در این روز پذیرفته، گناهم را آمرزیده، عملم را مقبول و عیبم را پوشیده گردان ای شنواترین شنوندگان.' },
  { day: 27, arabic: 'اللَّهُمَّ ارْزُقْنِي فِيهِ فَضْلَ لَيْلَةِ الْقَدْرِ وَ صَيِّرْ أُمُورِي فِيهِ مِنَ الْعُسْرِ إِلَى الْيُسْرِ وَ اقْبَلْ مَعَاذِيرِي وَ حُطَّ عَنِّي الذَّنْبَ وَ الْوِزْرَ يَا رَءُوفاً بِعِبَادِهِ الصَّالِحِينَ', persian: 'خدایا فضیلت شب قدر را در این روز روزی‌ام کن، کارهایم را از دشواری به آسانی برگردان و عذرهایم را بپذیر و بار گناهانم را فرو ریز.' },
  { day: 28, arabic: 'اللَّهُمَّ وَفِّرْ حَظِّي فِيهِ مِنَ النَّوَافِلِ وَ أَكْرِمْنِي فِيهِ بِإِحْضَارِ الْمَسَائِلِ وَ قَرِّبْ فِيهِ وَسِيلَتِي إِلَيْكَ مِنْ بَيْنِ الْوَسَائِلِ يَا مَنْ لا يَشْغَلُهُ إِلْحَاحُ الْمُلِحِّينَ', persian: 'خدایا بهره‌ام را از مستحبات در این روز فراوان کن و با برآوردن حاجاتم گرامی‌ام دار و وسیله تقربم به سوی خویش را نزدیک فرما.' },
  { day: 29, arabic: 'اللَّهُمَّ غَشِّنِي فِيهِ بِالرَّحْمَةِ وَ ارْزُقْنِي فِيهِ التَّوْفِيقَ وَ الْعِصْمَةَ وَ طَهِّرْ قَلْبِي مِنْ غَيَاهِبِ التُّهَمَةِ يَا رَحِيماً بِعِبَادِهِ الْمُؤْمِنِينَ', persian: 'خدایا مرا در این روز با رحمتت فراگیر و توفیق و پاکدامنی نصیبم کن و دلم را از تیرگی‌های بدگمانی پاک گردان ای مهربان بر بندگان مؤمن.' },
  { day: 30, arabic: 'اللَّهُمَّ اجْعَلْ صِيَامِي فِيهِ بِالشُّكْرِ وَ الْقَبُولِ عَلَى مَا تَرْضَاهُ وَ يَرْضَاهُ الرَّسُولُ مُحْكَمَةً فُرُوعُهُ بِالْأُصُولِ بِحَقِّ سَيِّدِنَا مُحَمَّدٍ وَ آلِهِ الطَّاهِرِينَ وَ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', persian: 'خدایا روزه‌ام را در این ماه با سپاس و پذیرش بر آنچه تو و پیامبرت می‌پسندید قرار ده و فرع آن را به اصولش استوار گردان به حق محمد و آل پاکش.' },
];

export const RAJAB_POST_PRAYER_DUA: DailyDuaEntry = {
  id: 'rajab_post_prayer',
  titleFa: 'دعای بعد از نماز ماه رجب (یا مَنْ أَرْجُوهُ)',
  subtitleFa: 'مأثور از امام صادق (ع) پس از هر نماز واجب در ماه رجب',
  arabic:
    'يَا مَنْ أَرْجُوهُ لِكُلِّ خَيْرٍ وَ آمَنُ سَخَطَهُ عِنْدَ كُلِّ شَرٍّ، يَا مَنْ يُعْطِي الْكَثِيرَ بِالْقَلِيلِ، يَا مَنْ يُعْطِي مَنْ سَأَلَهُ، يَا مَنْ يُعْطِي مَنْ لَمْ يَسْأَلْهُ وَ مَنْ لَمْ يَعْرِفْهُ تَحَنُّناً مِنْهُ وَ رَحْمَةً، أَعْطِنِي بِمَسْأَلَتِي إِيَّاكَ جَمِيعَ خَيْرِ الدُّنْيَا وَ جَمِيعَ خَيْرِ الْآخِرَةِ، وَ اصْرِفْ عَنِّي بِمَسْأَلَتِي إِيَّاكَ جَمِيعَ شَرِّ الدُّنْيَا وَ شَرِّ الْآخِرَةِ، فَإِنَّهُ غَيْرُ مَنْقُوصٍ مَا أَعْطَيْتَ، وَ زِدْنِي مِنْ فَضْلِكَ يَا كَرِيمُ',
  persian:
    'ای آن‌که برای هر خیری به او امید دارم و از خشمش در هر شری ایمنی می‌جویم؛ ای آن‌که در برابر اندک، بسیار عطا می‌کند و هم به درخواست‌کننده و هم به بی‌خبر از خود از سر مهر و رحمت می‌بخشد؛ به درخواست من، تمام خیر دنیا و آخرت را عطا کن و تمام شر دنیا و آخرت را از من دور گردان و از فضلت بر من بیفزای ای کریم.',
  audioTrackId: 'dua_rajab_mousavi',
  audioUrl: '/adhans/dua_rajab_mousavi.mp3',
  badgeFa: '🌙 دعای ماه رجب (استاد موسوی)',
};

export const SHABAN_SALAWAT_DUA: DailyDuaEntry = {
  id: 'shaban_salawat',
  titleFa: 'صلوات شعبانیه (دعای هر روز ماه شعبان)',
  subtitleFa: 'مأثور از امام سجاد (ع) هنگام ظهر هر روز در ماه شعبان',
  arabic:
    'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَ آلِ مُحَمَّدٍ، شَجَرَةِ النُّبُوَّةِ وَ مَوْضِعِ الرِّسَالَةِ وَ مُخْتَلَفِ الْمَلائِكَةِ وَ مَعْدِنِ الْعِلْمِ وَ أَهْلِ بَيْتِ الْوَحْيِ. اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَ آلِ مُحَمَّدٍ، الْفُلْكِ الْجَارِيَةِ فِي اللُّجَجِ الْغَامِرَةِ، يَأْمَنُ مَنْ رَكِبَهَا وَ يَغْرَقُ مَنْ تَرَكَهَا، الْمُتَقَدِّمُ لَهُمْ مَارِقٌ وَ الْمُتَأَخِّرُ عَنْهُمْ زَاهِقٌ وَ اللَّازِمُ لَهُمْ لاحِقٌ',
  persian:
    'خدایا بر محمد و آل محمد درود فرست؛ درخت نبوت، جایگاه رسالت، رفت‌وآمدگاه فرشتگان، معدن علم و خاندان وحی. خدایا بر محمد و آل محمد درود فرست؛ کشتی روان در موج‌های ژرف که هر کس بر آن سوار شود ایمن گردد و هر کس رهایش کند غرق شود.',
  audioTrackId: 'dua_shaban_salawat',
  audioUrl: '/adhans/dua_shaban_salawat.mp3',
  badgeFa: '🌺 صلوات شعبانیه (حاج مهدی سماواتی)',
};

const SPECIAL_DUAS_MAP: Record<string, DailyDuaEntry> = {
  ziyarat_ashura: {
    id: 'ziyarat_ashura',
    titleFa: 'سلام و زیارت عاشورا',
    subtitleFa: 'عمل ویژه ایام محرم، عاشورا و اربعین حسینی',
    arabic: 'السَّلامُ عَلَيْكَ يَا أَبَا عَبْدِ اللَّهِ، السَّلامُ عَلَيْكَ يَا ابْنَ رَسُولِ اللَّهِ، السَّلامُ عَلَيْكَ وَ عَلَى الْأَرْوَاحِ الَّتِي حَلَّتْ بِفِنَائِكَ، عَلَيْكَ مِنِّي سَلامُ اللَّهِ أَبَداً مَا بَقِيتُ وَ بَقِيَ اللَّيْلُ وَ النَّهَارُ',
    persian: 'سلام بر تو ای اباعبدالله، سلام بر تو ای فرزند رسول خدا، سلام بر تو و بر ارواحی که در آستانت فرود آمدند؛ از من بر تو سلام خدا باد تا زمانی که شب و روز برقرار است.',
    audioTrackId: '',
    audioUrl: '',
    badgeFa: '🏴 زیارت عاشورا',
  },
  qadr_dua: {
    id: 'qadr_dua',
    titleFa: 'دعای پرفضیلت شب قدر',
    subtitleFa: 'استغفار، جوشن کبیر و توسل شب‌های ۱۹، ۲۱ و ۲۳ رمضان',
    arabic: 'اللَّهُمَّ إِنِّي أَمْسَيْتُ لَكَ عَبْداً دَاخِراً لا أَمْلِكُ لِنَفْسِي نَفْعاً وَ لا ضَرّاً، يَا غِيَاثَ الْمُسْتَغِيثِينَ أَغِثْنِي، أَسْتَغْفِرُ اللَّهَ رَبِّي وَ أَتُوبُ إِلَيْهِ',
    persian: 'خدایا شب را در حالی آغاز کردم که بنده‌ای فروتن در برابر توأم و مالک سود و زیان خویش نیستم؛ ای فریادرس دادخواهان به فریادم رس.',
    audioTrackId: '',
    audioUrl: '',
    badgeFa: '🌌 اعمال شب قدر',
  },
  arafah_dua: {
    id: 'arafah_dua',
    titleFa: 'فرازی از دعای عرفه امام حسین (ع)',
    subtitleFa: 'عمل ویژه نهم ذی‌الحجه (روز عرفه)',
    arabic: 'مَاذَا وَجَدَ مَنْ فَقَدَكَ وَ مَا الَّذِي فَقَدَ مَنْ وَجَدَكَ، لَقَدْ خَابَ مَنْ رَضِيَ دُونَكَ بَدَلاً وَ لَقَدْ خَسِرَ مَنْ بَغَى عَنْكَ مُتَحَوِّلاً',
    persian: 'چه یافته است آن‌که تو را گم کرده؟ و چه گم کرده است آن‌که تو را یافته؟ به راستی نومید شد کسی که به جای تو به دیگری خشنود گشت.',
    audioTrackId: '',
    audioUrl: '',
    badgeFa: '🤲 دعای عرفه',
  },
  rajab_post_prayer: RAJAB_POST_PRAYER_DUA,
  shaban_salawat: SHABAN_SALAWAT_DUA,
};

export function getRamadanDailyDua(day: number): DailyDuaEntry {
  const safeDay = Math.max(1, Math.min(30, Math.floor(day)));
  const found = RAMADAN_30_DAILY_DUAS[safeDay - 1] ?? RAMADAN_30_DAILY_DUAS[0];
  return {
    id: `ramadan_day_${String(safeDay).padStart(2, '0')}`,
    titleFa: `دعای روز ${toFaDigits(safeDay)} ماه مبارک رمضان`,
    subtitleFa: 'متن کامل عربی و ترجمه فارسی · قابل پخش خودکار بعد از اذان',
    arabic: found.arabic,
    persian: found.persian,
    audioTrackId: getRamadanDailyDuaAssetId(safeDay),
    audioUrl: getRamadanDailyDuaAudioUrl(safeDay),
    badgeFa: `🌙 روز ${toFaDigits(safeDay)} رمضان`,
  };
}

export function getHijriOccasionsByTuple(hm: number, hd: number): CalendarOccasionItem[] {
  const list: CalendarOccasionItem[] = [];
  const exact = HIJRI_SHIA_OCCASIONS[`${hm}-${hd}`];
  if (exact) list.push(...exact);

  if (hd === 1 && !exact?.some((x) => x.title.includes('آغاز ماه'))) {
    list.push({
      title: 'آغاز ماه قمری — استحباب صدقه اول ماه و دعای رؤیت هلال',
      badge: '🌙 اول ماه قمری',
      category: 'spiritual',
    });
  }
  if (hd === 13 || hd === 14 || hd === 15) {
    list.push({
      title: 'ایام البیض (روزهای ۱۳، ۱۴ و ۱۵ ماه قمری — فضیلت روزه و دعای مجیر)',
      badge: '🌕 ایام البیض',
      category: 'spiritual',
    });
  }
  return list;
}

export function getDayOccasions(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): CalendarOccasionItem[] {
  const jp = getJalaliParts(date);
  const hp = getHijriParts(date, offsetDays);
  const jalaliItems = JALALI_IRAN_OCCASIONS[`${jp.jm}-${jp.jd}`] ?? [];
  const hijriItems = getHijriOccasionsByTuple(hp.hm, hp.hd);
  return [...hijriItems, ...jalaliItems];
}

export function isMourningOccasionDay(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): boolean {
  const hp = getHijriParts(date, offsetDays);
  // First 12 days of Muharram & exact martyrdom days
  if (hp.hm === 1 && hp.hd <= 12) return true;
  const occs = getHijriOccasionsByTuple(hp.hm, hp.hd);
  return occs.some((o) => o.category === 'martyrdom');
}

export function isCelebrationOccasionDay(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): boolean {
  const occs = getDayOccasions(date, offsetDays);
  return occs.some((o) => o.category === 'birth' || (o.category === 'holiday' && !isMourningOccasionDay(date, offsetDays)));
}

export function getDailyRecommendedDua(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): DailyDuaEntry {
  const hp = getHijriParts(date, offsetDays);
  const occs = getHijriOccasionsByTuple(hp.hm, hp.hd);

  // 1. Priority: Ramadan exact daily Dua (except Qadr nights get Qadr highlight or daily Dua)
  if (hp.isRamadan) {
    return getRamadanDailyDua(hp.hd);
  }
  // 2. Priority: Special occasion Dua (Ashura, Arafah, etc.)
  const specialKey = occs.find((o) => o.recommendedDuaId)?.recommendedDuaId;
  if (specialKey && SPECIAL_DUAS_MAP[specialKey]) {
    return SPECIAL_DUAS_MAP[specialKey];
  }
  // 3. Priority: Rajab & Shaban monthly Duas
  if (hp.isRajab) return RAJAB_POST_PRAYER_DUA;
  if (hp.isShaban) return SHABAN_SALAWAT_DUA;

  // 4. Priority: Day-of-week spiritual Dua
  const dow = date.getDay();
  if (dow === 5) {
    return {
      id: 'friday_salawat_zarrab',
      titleFa: 'صلوات و دعای عصر جمعه (سمات و ضراب اصفهانی)',
      subtitleFa: 'عمل ویژه روز جمعه و تجدید عهد با امام زمان (عج)',
      arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَ آلِ مُحَمَّدٍ وَ عَجِّلْ فَرَجَهُمْ، اللَّهُمَّ كُنْ لِوَلِيِّكَ الْحُجَّةِ بْنِ الْحَسَنِ صَلَوَاتُكَ عَلَيْهِ وَ عَلَى آبَائِهِ فِي هَذِهِ السَّاعَةِ وَ فِي كُلِّ سَاعَةٍ وَلِيّاً وَ حَافِظاً',
      persian: 'خدایا بر محمد و آل محمد درود فرست و در فرجشان تعجیل فرما؛ خدایا برای ولیّت حجت بن الحسن در این ساعت و در هر ساعت سرپرست و نگهدار باش.',
      audioTrackId: 'post_zarrab_esfahani',
      audioUrl: '/adhans/post_zarrab_esfahani.mp3',
      badgeFa: '🌿 آداب روز جمعه',
    };
  }
  if (dow === 4) {
    return {
      id: 'thursday_kumayl',
      titleFa: 'فراز شب جمعه (دعای کمیل و استغفار)',
      subtitleFa: 'شب رحمت، مغفرت و یاد درگذشتگان',
      arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ بِرَحْمَتِكَ الَّتِي وَسِعَتْ كُلَّ شَيْءٍ، اللَّهُمَّ اغْفِرْ لِيَ الذُّنُوبَ الَّتِي تَهْتِكُ الْعِصَمَ وَ اغْفِرْ لِيَ الذُّنُوبَ الَّتِي تُنْزِلُ النِّقَمَ',
      persian: 'خدایا به رحمتت که همه چیز را فرا گرفته از تو می‌خواهم؛ گناهانی را که پرده عصمت می‌درد و بلاها را فرود می‌آورد بر من ببخش.',
      audioTrackId: 'chant_istighfar',
      audioUrl: '/adhans/chant_istighfar.mp3',
      badgeFa: '✨ شب جمعه',
    };
  }
  if (dow === 2) {
    return {
      id: 'tuesday_tawassul',
      titleFa: 'دعای توسل به چهارده معصوم (ع)',
      subtitleFa: 'آداب ویژه شب‌های چهارشنبه (سه‌شنبه‌شب)',
      arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ وَ أَتَوَجَّهُ إِلَيْكَ بِنَبِيِّكَ نَبِيِّ الرَّحْمَةِ مُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَ آلِهِ، يَا وَجِيهاً عِنْدَ اللَّهِ اشْفَعْ لَنَا عِنْدَ اللَّهِ',
      persian: 'خدایا از تو می‌خواهم و به سوی تو روی می‌آورم به واسطه پیامبر رحمتت حضرت محمد (ص)؛ ای آبرومند نزد خدا، برای ما شفاعت کن.',
      audioTrackId: 'chant_salawat',
      audioUrl: '/adhans/chant_salawat.mp3',
      badgeFa: '🤲 شب توسل',
    };
  }

  return {
    id: 'daily_faraj_peace',
    titleFa: 'دعای آرامش، روزی و سلامتی امام زمان (عج)',
    subtitleFa: 'ذکر کوتاه آغاز روز و پس از نماز',
    arabic: 'اللَّهُمَّ كُنْ لِوَلِيِّكَ الْحُجَّةِ بْنِ الْحَسَنِ صَلَوَاتُكَ عَلَيْهِ وَ عَلَى آبَائِهِ فِي هَذِهِ السَّاعَةِ وَ فِي كُلِّ سَاعَةٍ وَلِيّاً وَ حَافِظاً وَ قَائِداً وَ نَاصِراً وَ دَلِيلاً وَ عَيْناً',
    persian: 'خدایا برای ولیّت حجت بن الحسن در این ساعت و هر ساعت سرپرست، نگهدار، رهبر، یاور، راهنما و نگهبان باش.',
    audioTrackId: '',
    audioUrl: '',
    badgeFa: '✨ دعای امروز',
  };
}

export function getLunarPhaseEmoji(hijriDay: number): string {
  if (hijriDay <= 2 || hijriDay >= 29) return '🌙';
  if (hijriDay <= 6) return '🌒';
  if (hijriDay <= 10) return '🌓';
  if (hijriDay <= 13) return '🌔';
  if (hijriDay <= 16) return '🌕';
  if (hijriDay <= 20) return '🌖';
  if (hijriDay <= 24) return '🌗';
  return '🌘';
}

export interface FaslNoorJourneyStatus {
  mode: 'rajab_shaban' | 'ramadan' | 'muharram_safar' | 'regular';
  moonEmoji: string;
  titleFa: string;
  badgeFa: string;
  progressPercent: number;
  milestones: [string, string, string];
  highlightColor: string;
  hijriFormattedFa: string;
  daysUntilRamadan?: number;
  isMourning: boolean;
}

export function getFaslNoorJourneyStatus(
  date: Date = new Date(),
  offsetDays: number = getHijriOffsetDays()
): FaslNoorJourneyStatus {
  const hp = getHijriParts(date, offsetDays);
  const moonEmoji = getLunarPhaseEmoji(hp.hd);
  const isMourning = isMourningOccasionDay(date, offsetDays);

  if (hp.hm === 7 || hp.hm === 8) {
    const elapsed = (hp.hm === 7 ? hp.hd : 30 + hp.hd);
    const daysLeft = Math.max(1, 60 - elapsed);
    const pct = Math.min(98, Math.max(4, Math.round((elapsed / 60) * 100)));
    return {
      mode: 'rajab_shaban',
      moonEmoji,
      titleFa: hp.hm === 7 ? `ماه رجب · روز ${toFaDigits(hp.hd)}` : `ماه شعبان · روز ${toFaDigits(hp.hd)}`,
      badgeFa: `${toFaDigits(daysLeft)} روز تا رمضان`,
      progressPercent: pct,
      milestones: ['رجب', 'شعبان', 'رمضان'],
      highlightColor: '#FBBF24',
      hijriFormattedFa: hp.formattedFa,
      daysUntilRamadan: daysLeft,
      isMourning,
    };
  }

  if (hp.hm === 9) {
    const pct = Math.min(100, Math.max(3, Math.round((hp.hd / 30) * 100)));
    return {
      mode: 'ramadan',
      moonEmoji,
      titleFa: `ماه مبارک رمضان · روز ${toFaDigits(hp.hd)} از ۳۰`,
      badgeFa: hp.hd === 19 || hp.hd === 21 || hp.hd === 23 ? '🌌 شب قدر' : `دعای روز ${toFaDigits(hp.hd)}`,
      progressPercent: pct,
      milestones: ['آغاز رمضان', 'لیالی قدر', 'عید فطر'],
      highlightColor: '#FDE047',
      hijriFormattedFa: hp.formattedFa,
      daysUntilRamadan: 0,
      isMourning,
    };
  }

  if (hp.hm === 1 || (hp.hm === 2 && hp.hd <= 22)) {
    const elapsed = hp.hm === 1 ? hp.hd : 30 + hp.hd;
    const pct = Math.min(100, Math.max(4, Math.round((elapsed / 50) * 100)));
    return {
      mode: 'muharram_safar',
      moonEmoji,
      titleFa: hp.hm === 1 ? `محرم · روز ${toFaDigits(hp.hd)}` : `صفر · روز ${toFaDigits(hp.hd)}`,
      badgeFa: hp.hm === 1 && hp.hd <= 10 ? 'عاشورای حسینی' : 'مسیر اربعین',
      progressPercent: pct,
      milestones: ['محرم', 'عاشورا', 'اربعین'],
      highlightColor: '#F87171',
      hijriFormattedFa: hp.formattedFa,
      isMourning: true,
    };
  }

  const todayOccs = getDayOccasions(date, offsetDays);
  const topOcc = todayOccs[0];
  return {
    mode: 'regular',
    moonEmoji,
    titleFa: topOcc ? topOcc.badge : hp.formattedFa,
    badgeFa: topOcc ? 'اعمال امروز' : 'دعای امروز',
    progressPercent: Math.round((hp.hd / 30) * 100),
    milestones: ['هلال اول', 'نیمه ماه', 'پایان ماه'],
    highlightColor: isMourning ? '#F87171' : '#34D399',
    hijriFormattedFa: hp.formattedFa,
    isMourning,
  };
}