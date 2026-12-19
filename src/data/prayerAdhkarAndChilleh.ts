export type PrayerSlotKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerTimingPhase = 'before' | 'after';
export type CredibilityTier = 'quran' | 'hadith' | 'scholars' | 'mujarrab';

export interface PrayerAdhkarItem {
  id: string;
  dhikrId?: string;
  phase: PrayerTimingPhase;
  titleFa: string;
  arabic: string;
  translationFa: string;
  count: number;
  sourceFa: string;
  credibility: CredibilityTier;
  noteFa?: string;
}

export interface PrayerAdhkarGroup {
  key: PrayerSlotKey;
  titleFa: string;
  shortFa: string;
  subtitleFa: string;
  iconEmoji: string;
  accentHex: string;
  gradientCss: string;
  items: PrayerAdhkarItem[];
}

export interface ChillehProgramStep {
  id: string;
  dhikrId?: string;
  surahNumber?: number;
  titleFa: string;
  arabic: string;
  translationFa: string;
  count: number;
  timingFa: string;
  sourceFa: string;
  credibility: CredibilityTier;
}

export interface ChillehProgram {
  id: string;
  titleFa: string;
  badgeFa: string;
  descriptionFa: string;
  daysTotal: number;
  accentHex: string;
  steps: ChillehProgramStep[];
}

export const CREDIBILITY_META: Record<
  CredibilityTier,
  { labelFa: string; bg: string; border: string; color: string }
> = {
  quran: {
    labelFa: '📖 نص قرآن کریم',
    bg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(52, 211, 153, 0.45)',
    color: '#A7F3D0',
  },
  hadith: {
    labelFa: '📜 حدیث معتبر روایی',
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.42)',
    color: '#FEF08A',
  },
  scholars: {
    labelFa: '🕌 توصیه علما و مجتهدان',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.42)',
    color: '#BAE6FD',
  },
  mujarrab: {
    labelFa: '✨ برنامه و تجربه مجرب',
    bg: 'rgba(192, 132, 252, 0.14)',
    border: 'rgba(192, 132, 252, 0.42)',
    color: '#E9D5FF',
  },
};

const SHARED_BEFORE_PRAYER: PrayerAdhkarItem[] = [
  {
    id: 'pre_ya_muhsin',
    phase: 'before',
    titleFa: 'دعای ورود به نماز (آرامش و حضور قلب)',
    arabic: 'يَا مُحْسِنُ قَدْ أَتَاكَ الْمُسِيءُ وَقَدْ أَمَرْتَ الْمُحْسِنَ أَنْ يَتَجَاوَزَ عَنِ الْمُسِيءِ، أَنْتَ الْمُحْسِنُ وَأَنَا الْمُسِيءُ، بِحَقِّ مُحَمَّدٍ وَآلِ مُحَمَّدٍ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَتَجَاوَزْ عَنْ قَبِيحِ مَا تَعْلَمُ مِنِّي',
    translationFa: 'ای نیکوکار! بنده گناهکار به درگاهت آمده و خود فرمان داده‌ای نیکوکار از بدکار درگذرد؛ تو نیکوکاری و من بدکار؛ به حق محمد و آل محمد بر آنان درود فرست و از زشتی‌هایی که از من می‌دانی درگذر.',
    count: 1,
    sourceFa: 'مفاتیح‌الجنان · مستحبات آغاز نماز (سفارش امام صادق ع)',
    credibility: 'hadith',
    noteFa: 'پیش از تکبیرةالاحرام و پس از اقامه خوانده شود.',
  },
  {
    id: 'pre_wajjahtu',
    phase: 'before',
    titleFa: 'دعای توجّه و تکبیرات افتتاحیه',
    arabic: 'وَجَّهْتُ وَجْهِيَ لِلَّذِي فَطَرَ السَّمَاوَاتِ وَالْأَرْضَ حَنِيفاً مُسْلِماً وَمَا أَنَا مِنَ الْمُشْرِكِينَ',
    translationFa: 'روی دل خود را یکسره به سوی کسی کردم که آسمان‌ها و زمین را آفرید در حالی که حق‌گرا و تسلیم اویم و از مشرکان نیستم.',
    count: 1,
    sourceFa: 'قرآن کریم (انعام ۷۹) و کتب فقهی شیعه (مستحب پس از تکبیر)',
    credibility: 'quran',
    noteFa: 'مستحب است پیش از نماز، ۷ تکبیر افتتاحیه و نافله وقت نیز اقامه شود.',
  },
];

const SHARED_TASBIHAT_ZAHRA: PrayerAdhkarItem = {
  id: 'post_shared_tasbihat',
  dhikrId: 'tasbih_zahra',
  phase: 'after',
  titleFa: 'تسبیحات حضرت فاطمه زهرا (س)',
  arabic: 'اللَّهُ أَكْبَرُ (۳۴) · الْحَمْدُ لِلَّهِ (۳۳) · سُبْحَانَ اللَّهِ (۳۳)',
  translationFa: 'خداوند بزرگ‌تر از هر وصفی است · ستایش ویژه خداست · منزه است پروردگار.',
  count: 100,
  sourceFa: 'اصول کافی و مفاتیح‌الجنان (برترین تعقیب مشترک هر ۵ نماز)',
  credibility: 'hadith',
  noteFa: 'به فرموده امام صادق (ع) نزد ما محبوب‌تر از هزار رکعت نماز مستحبی در هر روز است.',
};

export const PRAYER_ADHKAR_GROUPS: PrayerAdhkarGroup[] = [
  {
    key: 'fajr',
    titleFa: 'نماز صبح',
    shortFa: 'صبح',
    subtitleFa: 'سپیده‌دم · سپر ایمنی و برکت روز',
    iconEmoji: '🌅',
    accentHex: '#38BDF8',
    gradientCss: 'linear-gradient(135deg, rgba(14, 116, 144, 0.34) 0%, rgba(7, 34, 46, 0.85) 100%)',
    items: [
      {
        id: 'fajr_pre_nafila',
        phase: 'before',
        titleFa: 'ذکر میان نافله صبح و نماز صبح',
        arabic: 'يَا حَيُّ يَا قَيُّومُ لَا إِلَٰهَ إِلَّا أَنْتَ بِرَحْمَتِكَ أَسْتَغِيثُ',
        translationFa: 'ای زنده پاینده! معبودی جز تو نیست؛ به رحمت تو پناه و یاری می‌جویم.',
        count: 3,
        sourceFa: 'مفاتیح‌الجنان · آداب نافله صبح',
        credibility: 'hadith',
        noteFa: 'بین دو رکعت نافله صبح و فریضه صبح برای نورانیت دل و نشاط سحرگاهی.',
      },
      ...SHARED_BEFORE_PRAYER,
      SHARED_TASBIHAT_ZAHRA,
      {
        id: 'fajr_post_hawqalah_7',
        dhikrId: 'hawqalah_7_morning_night',
        phase: 'after',
        titleFa: '۷ مرتبه حوقله (دفع ۷۰ نوع بلا و غم)',
        arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
        translationFa: 'هیچ توان و نیرویی جز به یاری خداوند بلندمرتبه و باعظمت نیست.',
        count: 7,
        sourceFa: 'مفاتیح‌الجنان و تعقیبات نماز صبح (روایت معتبر)',
        credibility: 'hadith',
      },
      {
        id: 'fajr_post_makhzun_3',
        dhikrId: 'dua_makhzun_shield_morning_night',
        phase: 'after',
        titleFa: '۳ مرتبه دعای مخزون (سپر ایمنی صبح)',
        arabic: 'اللَّهُمَّ اجْعَلْنِي فِي دِرْعِكَ الْحَصِينَةِ الَّتِي تَجْعَلُ فِيهَا مَنْ تُرِيدُ',
        translationFa: 'خدایا مرا در زره استوار خود قرار ده؛ همان زره‌ای که هر کس را بخواهی در آن جای می‌دهی.',
        count: 3,
        sourceFa: 'اصول کافی، ج ۲، ص ۵۳۴ (امام صادق ع از امام باقر ع)',
        credibility: 'hadith',
        noteFa: '۳ مرتبه صبح و ۳ مرتبه شب برای حفاظت کامل در پناه الهی.',
      },
      {
        id: 'fajr_post_ihdini',
        phase: 'after',
        titleFa: 'تعقیب اختصاصی نماز صبح (هدایت به حق)',
        arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَاهْدِنِي لِمَا اخْتُلِفَ فِيهِ مِنَ الْحَقِّ بِإِذْنِكَ، إِنَّكَ تَهْدِي مَنْ تَشَاءُ إِلَىٰ صِرَاطٍ مُسْتَقِيمٍ',
        translationFa: 'خدایا بر محمد و آل محمد درود فرست و مرا به اذن خود به سوی حقی که در آن اختلاف شده هدایت فرما؛ همانا تو هر که را بخواهی به راه راست هدایت می‌کنی.',
        count: 1,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات اختصاصی نماز صبح',
        credibility: 'hadith',
      },
    ],
  },
  {
    key: 'dhuhr',
    titleFa: 'نماز ظهر',
    shortFa: 'ظهر',
    subtitleFa: 'نیمروز · گشایش رزق و آرامش کار',
    iconEmoji: '☀️',
    accentHex: '#FBBF24',
    gradientCss: 'linear-gradient(135deg, rgba(180, 83, 9, 0.34) 0%, rgba(45, 22, 8, 0.85) 100%)',
    items: [
      {
        id: 'dhuhr_pre_salawat',
        dhikrId: 'salawat',
        phase: 'before',
        titleFa: 'صلوات و حضور قلب پیش از نماز ظهر',
        arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ',
        translationFa: 'خدایا بر محمد و آل محمد درود فرست و در فرج ایشان تعجیل نما.',
        count: 10,
        sourceFa: 'سیره علما و مفاتیح‌الجنان (آداب میان اذان و اقامه ظهر)',
        credibility: 'scholars',
        noteFa: 'در روزهای ماه شعبان، صلوات شعبانیه هنگام ظهر فضیلت ویژه دارد.',
      },
      ...SHARED_BEFORE_PRAYER,
      SHARED_TASBIHAT_ZAHRA,
      {
        id: 'dhuhr_post_azim_halim',
        phase: 'after',
        titleFa: 'تعقیب اختصاصی نماز ظهر (توحید و فرج از غم)',
        arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَٰهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْكَرِيمِ، الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        translationFa: 'معبودی جز خدای بزرگ و بردبار نیست؛ معبودی جز پروردگار عرش کریم نیست؛ ستایش ویژه پروردگار جهانیان است.',
        count: 1,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات نماز ظهر (امام صادق ع)',
        credibility: 'hadith',
      },
      {
        id: 'dhuhr_post_aghni',
        dhikrId: 'aghni_bihalalika_40',
        phase: 'after',
        titleFa: 'ذکر بی‌نیازی و روزی حلال',
        arabic: 'اللَّهُمَّ أَغْنِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَبِفَضْلِكَ عَمَّنْ سِوَاكَ',
        translationFa: 'خدایا مرا با روزی حلالت از حرام بی‌نیاز گردان و با فضل و بخششت از غیر خودت مستغنی ساز.',
        count: 7,
        sourceFa: 'بحارالانوار (سفارش پیامبر ص به امیرالمؤمنین ع) و توصیه آیت‌الله بهجت',
        credibility: 'hadith',
      },
    ],
  },
  {
    key: 'asr',
    titleFa: 'نماز عصر',
    shortFa: 'عصر',
    subtitleFa: 'استغفار عصرگاهی و برکت عمر',
    iconEmoji: '🌤️',
    accentHex: '#FB923C',
    gradientCss: 'linear-gradient(135deg, rgba(194, 65, 12, 0.32) 0%, rgba(42, 18, 10, 0.85) 100%)',
    items: [
      ...SHARED_BEFORE_PRAYER,
      SHARED_TASBIHAT_ZAHRA,
      {
        id: 'asr_post_istighfar_70',
        dhikrId: 'asr_istighfar_70',
        phase: 'after',
        titleFa: '۷۰ مرتبه استغفار عصرگاهی (آمرزش گناهان)',
        arabic: 'أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ الرَّحْمَٰنُ الرَّحِيمُ ذُو الْجَلَالِ وَالْإِكْرَامِ وَأَتُوبُ إِلَيْهِ',
        translationFa: 'آمرزش می‌طلبم از خدایی که جز او معبودی نیست، زنده و پاینده، بخشنده و مهربان، صاحب جلال و کرامت، و به سوی او بازمی‌گردم.',
        count: 70,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات اختصاصی نماز عصر',
        credibility: 'hadith',
      },
      {
        id: 'asr_post_qadr_10',
        phase: 'after',
        titleFa: '۱۰ مرتبه قرائت سوره مبارکه قدر',
        arabic: 'إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ ... سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ',
        translationFa: 'ما قرآن را در شب قدر نازل کردیم... شبی است سرشار از سلامت و برکت تا طلوع سپیده.',
        count: 10,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات نماز عصر (در عصر جمعه صلوات ضراب نیز توصیه شده است)',
        credibility: 'hadith',
      },
    ],
  },
  {
    key: 'maghrib',
    titleFa: 'نماز مغرب',
    shortFa: 'مغرب',
    subtitleFa: 'شامگاه · ایمنی شب و سپاس الهی',
    iconEmoji: '🌇',
    accentHex: '#F472B6',
    gradientCss: 'linear-gradient(135deg, rgba(157, 23, 77, 0.34) 0%, rgba(36, 12, 28, 0.88) 100%)',
    items: [
      {
        id: 'maghrib_pre_ya_wali',
        phase: 'before',
        titleFa: 'ذکر هنگام غروب و آغاز شب',
        arabic: 'يَا وَلِيَّ الْعَافِيَةِ أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ',
        translationFa: 'ای سرپرست تندرستی و ایمنی! از تو عافیت در دنیا و آخرت را خواستارم.',
        count: 3,
        sourceFa: 'مفاتیح‌الجنان · اذکار هنگام غروب آفتاب',
        credibility: 'hadith',
      },
      ...SHARED_BEFORE_PRAYER,
      SHARED_TASBIHAT_ZAHRA,
      {
        id: 'maghrib_post_bismillah_hawqalah_7',
        dhikrId: 'hawqalah_7_morning_night',
        phase: 'after',
        titleFa: '۷ مرتبه بسم‌الله و حوقله (تعقیب ویژه مغرب)',
        arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
        translationFa: 'به نام خداوند بخشنده مهربان؛ و هیچ توان و نیرویی جز به یاری خداوند بلندمرتبه و باعظمت نیست.',
        count: 7,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات نماز مغرب (پیش از سخن گفتن با دیگران)',
        credibility: 'hadith',
      },
      {
        id: 'maghrib_post_hamd_3',
        phase: 'after',
        titleFa: '۳ مرتبه تحمید ویژه نماز مغرب',
        arabic: 'الْحَمْدُ لِلَّهِ الَّذِي يَفْعَلُ مَا يَشَاءُ وَلَا يَفْعَلُ مَا يَشَاءُ غَيْرُهُ',
        translationFa: 'ستایش ویژه خدایی است که هر چه بخواهد انجام می‌دهد و غیر از او کسی نمی‌تواند هر چه بخواهد انجام دهد.',
        count: 3,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات نماز مغرب (امام صادق ع)',
        credibility: 'hadith',
        noteFa: 'خواندن دو رکعت نماز غفیله میان مغرب و عشاء برای برآورده شدن حاجت‌ها بسیار سفارش شده است.',
      },
    ],
  },
  {
    key: 'isha',
    titleFa: 'نماز عشاء',
    shortFa: 'عشاء',
    subtitleFa: 'شبانگاه · آرامش خواب، واقعه و سپر شب',
    iconEmoji: '🌙',
    accentHex: '#A78BFA',
    gradientCss: 'linear-gradient(135deg, rgba(76, 29, 149, 0.38) 0%, rgba(17, 12, 38, 0.9) 100%)',
    items: [
      ...SHARED_BEFORE_PRAYER,
      SHARED_TASBIHAT_ZAHRA,
      {
        id: 'isha_post_rizq_dua',
        phase: 'after',
        titleFa: 'تعقیب اختصاصی نماز عشاء (گشایش روزی)',
        arabic: 'اللَّهُمَّ إِنَّهُ لَيْسَ لِي عِلْمٌ بِمَوْضِعِ رِزْقِي، وَإِنَّمَا أَطْلُبُهُ بِخَطَرَاتٍ تَخْطُرُ عَلَى قَلْبِي، فَأَجُولُ فِي طَلَبِهِ الْبُلْدَانَ... فَصَلِّ عَلَى مُحَمَّدٍ وَآلِهِ وَاجْعَلْ رِزْقَكَ لِي وَاسِعاً وَمَطْلَبَهُ سَهْلاً',
        translationFa: 'خدایا من از جایگاه روزی خود آگاه نیستم و تنها با گمان‌هایی که به دلم می‌گذرد در پی آن می‌گردم؛ پس بر محمد و آلش درود فرست و روزی‌ات را بر من گسترده و به دست آوردنش را آسان گردان.',
        count: 1,
        sourceFa: 'مفاتیح‌الجنان · تعقیبات نماز عشاء (مأثور از امام صادق ع)',
        credibility: 'hadith',
      },
      {
        id: 'isha_post_makhzun_night_3',
        dhikrId: 'dua_makhzun_shield_morning_night',
        phase: 'after',
        titleFa: '۳ مرتبه دعای مخزون (سپر ایمنی شبانه)',
        arabic: 'اللَّهُمَّ اجْعَلْنِي فِي دِرْعِكَ الْحَصِينَةِ الَّتِي تَجْعَلُ فِيهَا مَنْ تُرِيدُ',
        translationFa: 'خدایا مرا در زره استوار خود قرار ده؛ همان زره‌ای که هر کس را بخواهی در آن جای می‌دهی.',
        count: 3,
        sourceFa: 'اصول کافی، ج ۲، ص ۵۳۴ (۳ بار صبح و ۳ بار شب)',
        credibility: 'hadith',
      },
      {
        id: 'isha_post_qadr_7',
        phase: 'after',
        titleFa: '۷ مرتبه سوره قدر و سوره واقعه شبانه',
        arabic: 'إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ · و قرائت سوره مبارکه واقعه در شب',
        translationFa: 'به‌فرموده روایات، خواندن ۷ بار سوره قدر پس از عشاء و قرائت سوره واقعه هر شب مایه ایمنی و بی‌نیازی است.',
        count: 7,
        sourceFa: 'مفاتیح‌الجنان و ثواب‌الاعمال (امام صادق ع)',
        credibility: 'hadith',
      },
    ],
  },
];

export const CHILLEH_40_PROGRAMS: ChillehProgram[] = [
  {
    id: 'chilleh_marriage_and_opening',
    titleFa: 'برنامه ۴۰روزه ازدواج، همسر صالح و گشایش امور',
    badgeFa: '💍 چله ازدواج و گشایش',
    descriptionFa: 'مجموعه منظم آیه قرآن، استغفار و اذکار توصیه‌شده علمای شیعه (از جمله آیت‌الله بهجت ره) با شفافیت کامل در منبع و اعتبار.',
    daysTotal: 40,
    accentHex: '#F472B6',
    steps: [
      {
        id: 'cm_furqan74',
        dhikrId: 'quran_furqan_74',
        titleFa: 'آیه ۷۴ سوره فرقان (طلب همسر و فرزند صالح)',
        arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
        translationFa: 'پروردگارا! از همسران و فرزندانمان مایه روشنی چشم به ما عطا فرما و ما را پیشوای پرهیزگاران قرار ده.',
        count: 7,
        timingFa: 'در قنوت نمازها و پس از نمازهای واجب',
        sourceFa: 'قرآن کریم (فرقان ۷۴) + سفارش مؤکد آیت‌الله بهجت (ره)',
        credibility: 'quran',
      },
      {
        id: 'cm_istighfar40',
        dhikrId: 'istighfar_rabbi_40_marriage',
        titleFa: '۴۰ مرتبه استغفار روزانه (گشایش گره‌ها)',
        arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
        translationFa: 'از خداوند پروردگارم آمرزش می‌طلبم و به سوی او بازمی‌گردم.',
        count: 40,
        timingFa: 'هر روز با حضور قلب (پس از نماز صبح یا شب)',
        sourceFa: 'توصیه محوری آیت‌الله بهجت (ره) · عدد ۴۰: نظم روزانه چله',
        credibility: 'scholars',
      },
      {
        id: 'cm_aghni40',
        dhikrId: 'aghni_bihalalika_40',
        titleFa: '۴۰ مرتبه دعای بی‌نیازی به حلال',
        arabic: 'اللَّهُمَّ أَغْنِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَبِفَضْلِكَ عَمَّنْ سِوَاكَ',
        translationFa: 'خدایا مرا با روزی حلالت از حرام بی‌نیاز گردان و با فضل و بخششت از غیر خودت مستغنی ساز.',
        count: 40,
        timingFa: 'هر روز یک نوبت منظم',
        sourceFa: 'اصل متن: روایت نبوی در بحارالانوار · عدد ۴۰: برنامه مجرب',
        credibility: 'hadith',
      },
      {
        id: 'cm_qadi40',
        dhikrId: 'ya_qadi_al_hajat_40',
        titleFa: '۴۰ مرتبه یا قاضی الحاجات',
        arabic: 'يَا قَاضِيَ الْحَاجَاتِ',
        translationFa: 'ای برآورنده حاجت‌ها.',
        count: 40,
        timingFa: 'هر روز (به‌ویژه دوشنبه‌ها)',
        sourceFa: 'عبارت مأثور ادعیه · عدد ۴۰: توصیه مجرب غیرقطعی برای استمرار',
        credibility: 'mujarrab',
      },
    ],
  },
  {
    id: 'chilleh_nightly_shield_rizq',
    titleFa: 'برنامه ۴۰روزه شبانه، سپر ایمنی و برکت رزق',
    badgeFa: '🌙 روتین شبانه و صبح/شام',
    descriptionFa: 'ترکیب سوره‌های واقعه، شمس و لیل (و سوره جمعه در شب جمعه) همراه با سپر ایمنی صبح و شب و ۷ حوقله.',
    daysTotal: 40,
    accentHex: '#10B981',
    steps: [
      {
        id: 'cn_makhzun',
        dhikrId: 'dua_makhzun_shield_morning_night',
        titleFa: '۳ مرتبه دعای مخزون (صبح و شب)',
        arabic: 'اللَّهُمَّ اجْعَلْنِي فِي دِرْعِكَ الْحَصِينَةِ الَّتِي تَجْعَلُ فِيهَا مَنْ تُرِيدُ',
        translationFa: 'خدایا مرا در زره استوار خود قرار ده؛ همان زره‌ای که هر کس را بخواهی در آن جای می‌دهی.',
        count: 3,
        timingFa: '۳ بار صبح و ۳ بار شب',
        sourceFa: 'اصول کافی، ج ۲، ص ۵۳۴ (روایت امام صادق ع)',
        credibility: 'hadith',
      },
      {
        id: 'cn_hawqalah',
        dhikrId: 'hawqalah_7_morning_night',
        titleFa: '۷ مرتبه حوقله (صبح و شب)',
        arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
        translationFa: 'هیچ توان و نیرویی جز به یاری خداوند بلندمرتبه و باعظمت نیست.',
        count: 7,
        timingFa: 'پس از نماز صبح و شبانه همراه سوره واقعه',
        sourceFa: 'روایت معتبر در کتب اربعه و مفاتیح‌الجنان',
        credibility: 'hadith',
      },
      {
        id: 'cn_waqiah_shams_layl',
        surahNumber: 56,
        titleFa: 'تلاوت شبانه سوره واقعه + زوج شمس و لیل (شب جمعه: سوره جمعه)',
        arabic: 'سوره مبارکه واقعه (۵۶) · شمس (۹۱) و لیل (۹۲) · شب جمعه: سوره جمعه (۶۲)',
        translationFa: 'برنامه شبانه بی‌نیازی، گشایش رزق و آرامش دل؛ قابل کوک چرخشی خودکار در تب پلی‌لیست.',
        count: 1,
        timingFa: 'هر شب پس از نماز عشاء (شب جمعه: سوره جمعه)',
        sourceFa: 'ثواب‌الاعمال شیخ صدوق و مفاتیح‌الجنان',
        credibility: 'hadith',
      },
    ],
  },
  {
    id: 'chilleh_hashr_hajat',
    titleFa: 'چله ۴۰روزه سوره حشر و سوره نوح (حاجات بزرگ)',
    badgeFa: '📖 چله قرآنی ۴۰روزه',
    descriptionFa: 'مداومت چهل‌روزه بر تلاوت سوره مبارکه حشر و سوره نوح همراه با صلوات برای گشایش حاجات مهم.',
    daysTotal: 40,
    accentHex: '#FBBF24',
    steps: [
      {
        id: 'ch_hashr',
        surahNumber: 59,
        titleFa: 'قرائت روزانه سوره مبارکه حشر (۲۴ آیه)',
        arabic: 'سَبَّحَ لِلَّهِ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ وَهُوَ الْعَزِيزُ الْحَكِيمُ',
        translationFa: 'ختم چهل‌روزه مشهور برای برآورده شدن حاجات مهم و انس با اسماء حسنای الهی.',
        count: 1,
        timingFa: 'هر روز یک مرتبه با طهارت و حضور قلب',
        sourceFa: 'ختم مجرب نقل‌شده از علمای اخلاق شیعه',
        credibility: 'mujarrab',
      },
      {
        id: 'ch_nuh',
        surahNumber: 71,
        titleFa: 'قرائت سوره مبارکه نوح (۲۸ آیه)',
        arabic: 'إِنَّا أَرْسَلْنَا نُوحاً إِلَىٰ قَوْمِهِ أَنْ أَنذِرْ قَوْمَكَ',
        translationFa: 'آیات استغفار، نزول برکت و آسان شدن حاجت‌ها.',
        count: 1,
        timingFa: 'صبح‌ها یا همراه با سوره حشر',
        sourceFa: 'ثواب‌الاعمال (روایت از امام صادق ع)',
        credibility: 'hadith',
      },
    ],
  },
];

const CHILLEH_PROGRESS_KEY = 'noor_chilleh_40_progress_v1';

export interface ChillehProgressRecord {
  completedDates: string[]; // YYYY-MM-DD
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadChillehProgressMap(): Record<string, ChillehProgressRecord> {
  try {
    const raw = localStorage.getItem(CHILLEH_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, ChillehProgressRecord>) : {};
  } catch {
    return {};
  }
}

export function toggleChillehTodayDone(programId: string, date: Date = new Date()): Record<string, ChillehProgressRecord> {
  const map = loadChillehProgressMap();
  const todayKey = getLocalDateKey(date);
  const current = Array.isArray(map[programId]?.completedDates) ? map[programId].completedDates : [];
  const exists = current.includes(todayKey);
  const nextDates = exists ? current.filter((d) => d !== todayKey) : [...current, todayKey].slice(-40);
  const updated: Record<string, ChillehProgressRecord> = {
    ...map,
    [programId]: { completedDates: nextDates },
  };
  try {
    localStorage.setItem(CHILLEH_PROGRESS_KEY, JSON.stringify(updated));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('noor-chilleh-progress-changed'));
  } catch {}
  return updated;
}