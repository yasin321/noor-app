export type MoodId =
  | 'anxious'
  | 'sad'
  | 'tired'
  | 'grateful'
  | 'rizq'
  | 'repentance'
  | 'clarity'
  | 'healing'
  | 'sleep';

export interface MoodGuidanceCard {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahNameFa: string;
  surahNameEn: string;
  reflectionFa: string;
  reflectionEn: string;
  duaFa: string;
  duaEn: string;
  dhikrArabic: string;
  dhikrLabelFa: string;
  dhikrLabelEn: string;
  dhikrTarget: number;
  preferredDhikrId: string;
  microStepFa: string;
  microStepEn: string;
}

export interface MoodEntry {
  id: MoodId;
  emoji: string;
  labelFa: string;
  labelEn: string;
  shortTagFa: string;
  shortTagEn: string;
  accentHex: string;
  glowHex: string;
  breathInFa: string;
  breathOutFa: string;
  breathInEn: string;
  breathOutEn: string;
  cards: readonly MoodGuidanceCard[];
}

export interface MoodCheckInRecord {
  moodId: MoodId;
  timestampIso: string;
  dateKey: string;
}

const MOOD_HISTORY_KEY = 'noor_mood_pulse_history_v1';
const MOOD_CURSOR_KEY = 'noor_mood_card_cursor_v1';
const MAX_HISTORY_ITEMS = 28;

export const MOOD_GUIDANCE_CATALOG: readonly MoodEntry[] = [
  {
    id: 'anxious',
    emoji: '🌊',
    labelFa: 'مضطرب و نگران',
    labelEn: 'Anxious',
    shortTagFa: 'آرام‌سازی فوری',
    shortTagEn: 'Instant Calm',
    accentHex: '#38BDF8',
    glowHex: 'rgba(56, 189, 248, 0.24)',
    breathInFa: 'نفس عمیق… دل را به خدا بسپار',
    breathOutFa: 'بازدم آرام… نگرانی را رها کن',
    breathInEn: 'Inhale slowly… trust His care',
    breathOutEn: 'Exhale gently… release the worry',
    cards: [
      {
        id: 'anxious-1',
        surahNumber: 13,
        ayahNumber: 28,
        surahNameFa: 'سوره رعد',
        surahNameEn: "Surah Ar-Ra'd",
        reflectionFa: 'وقتی ذهن از هیاهوی فردا شلوغ می‌شود، یاد خدا مثل لنگری است که طوفان درون را آرام می‌کند و به دل ثبات می‌دهد.',
        reflectionEn: 'When tomorrow feels loud and overwhelming, turning back to remembrance anchors the restless heart in quiet steadiness.',
        duaFa: 'خدایا، اضطراب سینه‌ام را به آرامش یقین بدل کن و کارهایم را با لطفت سامان بده.',
        duaEn: 'O Allah, replace the tightness in my chest with quiet certainty and arrange my affairs with Your mercy.',
        dhikrArabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
        dhikrLabelFa: 'حسبنا الله و نعم الوکیل',
        dhikrLabelEn: 'Allah is sufficient for us',
        dhikrTarget: 33,
        preferredDhikrId: 'hasbunallah',
        microStepFa: '۳ نفس عمیق بکش و فقط کارِ همین ۱۰ دقیقهٔ پیش رو را در نظر بگیر.',
        microStepEn: 'Take 3 slow breaths and focus only on the next 10 minutes.',
      },
      {
        id: 'anxious-2',
        surahNumber: 94,
        ayahNumber: 5,
        surahNameFa: 'سوره شرح',
        surahNameEn: 'Surah Ash-Sharh',
        reflectionFa: 'هیچ تنگنایی همیشگی نیست؛ درست کنار هر دشواری، دریچه‌ای از آسانی و گشایش هم‌زمان در حال باز شدن است.',
        reflectionEn: 'No hardship stands alone; alongside every difficult stretch, ease and opening are already unfolding.',
        duaFa: 'پروردگارا، سینه‌ام را گشاده کن و باری که بر دوشم سنگینی می‌کند سبک گردان.',
        duaEn: 'My Lord, expand my chest and lift the heaviness resting on my shoulders.',
        dhikrArabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        dhikrLabelFa: 'لا حول ولا قوة الا بالله',
        dhikrLabelEn: 'There is no power except with Allah',
        dhikrTarget: 33,
        preferredDhikrId: 'hawqalah_7_morning_night',
        microStepFa: 'فکرت را از نتیجهٔ نامعلوم بردار و روی یک قدم کوچک و قابل انجام تمرکز کن.',
        microStepEn: 'Step back from uncertain outcomes and take one small step you control.',
      },
      {
        id: 'anxious-3',
        surahNumber: 2,
        ayahNumber: 286,
        surahNameFa: 'سوره بقره',
        surahNameEn: 'Surah Al-Baqarah',
        reflectionFa: 'تکلیف و آزمون امروز از توان واقعی تو فراتر نیست؛ نیرویی که برای عبور از این لحظه لازم داری در وجودت گذاشته شده است.',
        reflectionEn: "Today's challenge does not exceed your true capacity; the strength you need to walk through it is already within reach.",
        duaFa: 'خدایا، مرا در این لحظه به خود وامگذار و قوتی از رحمتت به دلم ببخش.',
        duaEn: 'O Allah, do not leave me to myself for even a blink, and grant my heart steadiness.',
        dhikrArabic: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ',
        dhikrLabelFa: 'یا حی یا قیوم برحمتک استغیث',
        dhikrLabelEn: 'O Ever-Living, in Your mercy I seek relief',
        dhikrTarget: 33,
        preferredDhikrId: 'ya_hayyu',
        microStepFa: 'یک لیوان آب بنوش و شانه‌هایت را کاملاً رها کن.',
        microStepEn: 'Drink a glass of water and consciously drop your shoulders.',
      },
    ],
  },
  {
    id: 'sad',
    emoji: '🌧️',
    labelFa: 'دلتنگ و غمگین',
    labelEn: 'Sad & Heavy',
    shortTagFa: 'مرهم دل',
    shortTagEn: 'Heart Soother',
    accentHex: '#A78BFA',
    glowHex: 'rgba(167, 139, 250, 0.24)',
    breathInFa: 'نفس آرام… تو تنها نیستی',
    breathOutFa: 'بازدم… غصه را به مهربان‌ترین بسپار',
    breathInEn: 'Breathe in… you are never alone',
    breathOutEn: 'Breathe out… hand your grief to the Most Merciful',
    cards: [
      {
        id: 'sad-1',
        surahNumber: 93,
        ayahNumber: 3,
        surahNameFa: 'سوره ضحی',
        surahNameEn: 'Surah Ad-Duha',
        reflectionFa: 'سکوت و سنگینی امروز نشانهٔ فراموش شدن تو نیست؛ خدایی که تا اینجا همراهت بوده هرگز رهایت نکرده و روزهای روشن‌تر پیش روست.',
        reflectionEn: 'A quiet, heavy season does not mean you are forgotten; the One who carried you here has never abandoned you.',
        duaFa: 'خدایا، دلم گرفته است؛ به رحمت بی‌پایانت نور امید را دوباره به جانم بتابان.',
        duaEn: 'O Allah, my heart feels heavy; shine Your gentle hope back into my soul.',
        dhikrArabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
        dhikrLabelFa: 'سبحان الله و بحمده',
        dhikrLabelEn: 'Glory and praise be to Allah',
        dhikrTarget: 33,
        preferredDhikrId: 'subhanallah',
        microStepFa: 'به خودت اجازه بده چند دقیقه آرام باشی؛ لازم نیست همین الان همه‌چیز را حل کنی.',
        microStepEn: 'Give yourself a few gentle minutes; you do not have to solve everything tonight.',
      },
      {
        id: 'sad-2',
        surahNumber: 12,
        ayahNumber: 86,
        surahNameFa: 'سوره یوسف',
        surahNameEn: 'Surah Yusuf',
        reflectionFa: 'حتی پیامبران هم غصه‌هایشان را بی‌پرده با خدا در میان گذاشتند؛ گفت‌وگوی ساده و بی‌تکلف با او سبک‌ترین مرهم دلتنگی است.',
        reflectionEn: 'Even the prophets poured out their sorrow directly to God; speaking honestly to Him is the lightest refuge for grief.',
        duaFa: 'پروردگارا، اندوه و پریشانی‌ام را تنها نزد تو می‌آورم؛ دلم را به لطف خود شادمان کن.',
        duaEn: 'My Lord, I bring my grief and ache solely to You; comfort my heart with Your kindness.',
        dhikrArabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
        dhikrLabelFa: 'ذکر یونسیه',
        dhikrLabelEn: 'Supplication of Yunus (AS)',
        dhikrTarget: 33,
        preferredDhikrId: 'bahjat_yunusiyyah',
        microStepFa: 'دو دقیقه بدون عجله با زبان خودت هرچه در دل داری با خدا حرف بزن.',
        microStepEn: 'Spend two unhurried minutes speaking to Allah in your own simple words.',
      },
      {
        id: 'sad-3',
        surahNumber: 39,
        ayahNumber: 53,
        surahNameFa: 'سوره زمر',
        surahNameEn: 'Surah Az-Zumar',
        reflectionFa: 'درِ رحمت همیشه باز است و هیچ گذشته‌ای آن‌قدر تاریک نیست که نور مهربانی خدا نتواند آن را تازه کند.',
        reflectionEn: 'The door of mercy stays open wide; no chapter is too dark for divine compassion to renew.',
        duaFa: 'مهربانِ من، امیدم را زنده نگه دار و غم را از خانهٔ دلم دور کن.',
        duaEn: 'Most Merciful, keep my hope alive and gently clear the sorrow from my heart.',
        dhikrArabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ',
        dhikrLabelFa: 'صلوات بر محمد و آل محمد',
        dhikrLabelEn: 'Salawat upon the Prophet & his family',
        dhikrTarget: 33,
        preferredDhikrId: 'salawat',
        microStepFa: 'به یک عزیز پیام کوتاهی بفرست یا چند دقیقه کنار پنجره هوای تازه بخور.',
        microStepEn: 'Send a short message to someone you care about or step near fresh air.',
      },
    ],
  },
  {
    id: 'tired',
    emoji: '🔋',
    labelFa: 'خسته و بی‌انرژی',
    labelEn: 'Exhausted',
    shortTagFa: 'تجدید قوا',
    shortTagEn: 'Recharge',
    accentHex: '#FB923C',
    glowHex: 'rgba(251, 146, 60, 0.24)',
    breathInFa: 'نفس عمیق… انرژی تازه بگیر',
    breathOutFa: 'بازدم… خستگی تن و ذهن را رها کن',
    breathInEn: 'Inhale… welcome quiet renewal',
    breathOutEn: 'Exhale… let the exhaustion melt away',
    cards: [
      {
        id: 'tired-1',
        surahNumber: 20,
        ayahNumber: 2,
        surahNameFa: 'سوره طه',
        surahNameEn: 'Surah Ta-Ha',
        reflectionFa: 'مسیر بندگی و زندگی برای فرسوده کردن تو ساخته نشده است؛ استراحتِ به‌موقع و مهربانی با جسم، بخشی از امانت‌داری است.',
        reflectionEn: 'Faith and daily life were never meant to crush you; timely rest and caring for your body are part of your trust.',
        duaFa: 'خدایا، به جسم و جان خسته‌ام توان تازه و برکت در وقت عطا فرما.',
        duaEn: 'O Allah, restore strength to my tired mind and body and place barakah in my time.',
        dhikrArabic: 'سُبْحَانَ اللَّهِ · الْحَمْدُ لِلَّهِ · اللَّهُ أَكْبَرُ',
        dhikrLabelFa: 'تسبیحات حضرت زهرا (س)',
        dhikrLabelEn: 'Tasbih of Fatimah (SA)',
        dhikrTarget: 34,
        preferredDhikrId: 'tasbih_zahra',
        microStepFa: 'گوشی را ۵ دقیقه زمین بگذار، چشمانت را ببند و بدون فکر به کارها استراحت کن.',
        microStepEn: 'Put your phone down for 5 minutes, close your eyes, and rest without guilt.',
      },
      {
        id: 'tired-2',
        surahNumber: 3,
        ayahNumber: 200,
        surahNameFa: 'سوره آل عمران',
        surahNameEn: 'Surah Al-Imran',
        reflectionFa: 'قدم‌های پیوسته اما آرام خیلی ماندگارتر از دویدن‌های فرساینده‌اند؛ همین تلاشی که امروز کردی ارزشمند و دیده‌شده است.',
        reflectionEn: 'Steady, gentle steps outlast frantic sprints; the quiet effort you already gave today matters and is seen.',
        duaFa: 'پروردگارا، در کارهایم آسانی بگذار و خستگی‌ام را به آرامش و رضایت ختم کن.',
        duaEn: 'My Lord, place ease in my work and turn my fatigue into quiet contentment.',
        dhikrArabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        dhikrLabelFa: 'لا حول ولا قوة الا بالله',
        dhikrLabelEn: 'Strength comes only from Allah',
        dhikrTarget: 33,
        preferredDhikrId: 'hawqalah_7_morning_night',
        microStepFa: 'فقط مهم‌ترین کار امروز را انتخاب کن و بقیه را با خیال راحت به فردا بسپار.',
        microStepEn: 'Pick just one essential task today and gently move the rest to tomorrow.',
      },
    ],
  },
  {
    id: 'grateful',
    emoji: '✨',
    labelFa: 'شکرگزار و خوشحال',
    labelEn: 'Grateful',
    shortTagFa: 'برکت نعمت',
    shortTagEn: 'Multiply Joy',
    accentHex: '#34D399',
    glowHex: 'rgba(52, 211, 153, 0.26)',
    breathInFa: 'نفس عمیق… زیبایی این لحظه را حس کن',
    breathOutFa: 'بازدم… با لبخند شکرگزار باش',
    breathInEn: 'Inhale… savor this bright moment',
    breathOutEn: 'Exhale… let gratitude overflow',
    cards: [
      {
        id: 'grateful-1',
        surahNumber: 14,
        ayahNumber: 7,
        surahNameFa: 'سوره ابراهیم',
        surahNameEn: 'Surah Ibrahim',
        reflectionFa: 'سپاسگزاری، شادی امروز را ماندگار و درِ نعمت‌های تازه را باز می‌کند؛ حتی یک نعمت کوچک وقتی دیده می‌شود، بزرگ و پرنور می‌گردد.',
        reflectionEn: "Gratitude anchors today's joy and opens the door to more; even a small blessing expands when truly noticed.",
        duaFa: 'خدایا، برای تمام نعمت‌های آشکار و پنهانت شکر؛ دل مرا همیشه قدردان نگه دار.',
        duaEn: 'O Allah, thank You for every blessing seen and unseen; keep my heart forever grateful.',
        dhikrArabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        dhikrLabelFa: 'الحمدلله رب العالمین',
        dhikrLabelEn: 'All praise is for Allah',
        dhikrTarget: 33,
        preferredDhikrId: 'alhamdulillah',
        microStepFa: 'سه نعمت سادهٔ امروز را در ذهن مرور کن و شادی‌ات را با یک نفر شریک شو.',
        microStepEn: 'Name three simple blessings from today and share a kind word with someone.',
      },
      {
        id: 'grateful-2',
        surahNumber: 55,
        ayahNumber: 13,
        surahNameFa: 'سوره رحمن',
        surahNameEn: 'Surah Ar-Rahman',
        reflectionFa: 'هر نفس آرام، سلامتی و همراهی عزیزان هدیه‌ای بی‌بدیل است؛ شکر قلبی، این آرامش را به برکت پایدار در زندگی تبدیل می‌کند.',
        reflectionEn: 'Every calm breath, moment of health, and loving companion is a priceless gift worth pausing to celebrate.',
        duaFa: 'پروردگارا، این خوشی را مبارک گردان و ما را شاکر واقعی نعمت‌هایت قرار ده.',
        duaEn: 'My Lord, bless this joy and make us among those who express gratitude in word and deed.',
        dhikrArabic: 'الْحَمْدُ لِلَّهِ عَلَى كُلِّ حَالٍ',
        dhikrLabelFa: 'الحمدلله علی کل حال',
        dhikrLabelEn: 'Praise be to Allah in every state',
        dhikrTarget: 33,
        preferredDhikrId: 'alhamdulillah',
        microStepFa: 'یک صدقهٔ کوچک یا کار خیر بی‌منت به شکرانهٔ حال خوب امروز انجام بده.',
        microStepEn: "Offer a small act of kindness or charity in gratitude for today's light.",
      },
    ],
  },
  {
    id: 'rizq',
    emoji: '🌱',
    labelFa: 'محتاج گشایش و رزق',
    labelEn: 'Seeking Relief',
    shortTagFa: 'برکت و گشایش',
    shortTagEn: 'Provision & Ease',
    accentHex: '#FBBF24',
    glowHex: 'rgba(251, 191, 36, 0.26)',
    breathInFa: 'نفس عمیق… روزی‌رسانِ تو کریم است',
    breathOutFa: 'بازدم… ترس از کمبود را رها کن',
    breathInEn: 'Inhale… the Provider is infinitely generous',
    breathOutEn: 'Exhale… release the fear of scarcity',
    cards: [
      {
        id: 'rizq-1',
        surahNumber: 65,
        ayahNumber: 3,
        surahNameFa: 'سوره طلاق',
        surahNameEn: 'Surah At-Talaq',
        reflectionFa: 'گشایش و روزی همیشه از همان مسیری نمی‌آید که ما حساب می‌کنیم؛ توکل همراه با تلاش صادقانه درهایی را باز می‌کند که پیش‌بینی‌اش را نمی‌کردی.',
        reflectionEn: 'Relief rarely arrives only from paths we can calculate; sincere effort paired with trust opens unexpected doors.',
        duaFa: 'خدایا، روزی حلال، فراوان و پربرکت نصیبم کن و مرا بی‌نیاز از غیر خودت بگردان.',
        duaEn: 'O Allah, grant me pure, abundant provision with barakah and make me independent of all besides You.',
        dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
        dhikrLabelFa: 'استغفرالله ربی و اتوب الیه',
        dhikrLabelEn: "I seek Allah's forgiveness and turn to Him",
        dhikrTarget: 70,
        preferredDhikrId: 'astaghfirullah',
        microStepFa: 'یک قدم عملی برای کار یا مهارتت بردار و نتیجه را با آرامش به خدا بسپار.',
        microStepEn: 'Take one practical action toward your livelihood and leave the outcome with Allah.',
      },
      {
        id: 'rizq-2',
        surahNumber: 56,
        ayahNumber: 1,
        surahNameFa: 'سوره واقعه',
        surahNameEn: "Surah Al-Waqi'ah",
        reflectionFa: 'برکت فقط در عدد و مقدار نیست؛ در آرامشِ خرج کردن، سلامت خانواده و باز شدن گره‌های ناگهانی است.',
        reflectionEn: 'True barakah is not only in numbers; it lives in peace of mind, family well-being, and knots untying gently.',
        duaFa: 'یا رزاق، درهای خیر و آسانی را به رویم بگشا و در مال و وقتم برکت بگذار.',
        duaEn: 'O Provider, open doors of goodness and ease before me and bless my work and time.',
        dhikrArabic: 'يَا فَتَّاحُ يَا رَزَّاقُ',
        dhikrLabelFa: 'یا فتاح یا رزاق',
        dhikrLabelEn: 'O Opener, O Provider',
        dhikrTarget: 33,
        preferredDhikrId: 'salawat',
        microStepFa: 'امشب خواندن چند آیه از سوره واقعه را در برنامهٔ آرام شبانه‌ات بگذار.',
        microStepEn: "Read a peaceful portion of Surah Al-Waqi'ah tonight.",
      },
    ],
  },
  {
    id: 'repentance',
    emoji: '🕊️',
    labelFa: 'نیازمند توبه و شروع تازه',
    labelEn: 'Fresh Start',
    shortTagFa: 'آشتی با دل',
    shortTagEn: 'Forgiveness',
    accentHex: '#2DD4BF',
    glowHex: 'rgba(45, 212, 191, 0.24)',
    breathInFa: 'نفس عمیق… آغوش رحمت باز است',
    breathOutFa: 'بازدم… سنگینی گذشته را ببخش و رها کن',
    breathInEn: 'Inhale… mercy welcomes you home',
    breathOutEn: 'Exhale… let go of past weight',
    cards: [
      {
        id: 'repentance-1',
        surahNumber: 25,
        ayahNumber: 70,
        surahNameFa: 'سوره فرقان',
        surahNameEn: 'Surah Al-Furqan',
        reflectionFa: 'زیبایی بازگشت صادقانه این است که نه تنها خطا پاک می‌شود، بلکه نقطهٔ سقوط می‌تواند به سرآغاز رشد و نیکی‌های بزرگ تبدیل شود.',
        reflectionEn: 'The beauty of sincere return is that mistakes are not only erased—they can become the turning point toward lasting good.',
        duaFa: 'خدایا، لغزش‌هایم را به بزرگواریت ببخش و امروز را آغاز صفحه‌ای روشن در زندگی‌ام قرار بده.',
        duaEn: 'O Allah, forgive my slips by Your generosity and make today the start of a bright new page.',
        dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
        dhikrLabelFa: 'استغفار و بازگشت',
        dhikrLabelEn: 'Seeking forgiveness',
        dhikrTarget: 33,
        preferredDhikrId: 'astaghfirullah',
        microStepFa: 'به جای سرزنش مداوم خودت، یک نیکی کوچک و فوری جایگزین خطای گذشته کن.',
        microStepEn: 'Replace self-blame with one immediate, sincere act of goodness.',
      },
      {
        id: 'repentance-2',
        surahNumber: 66,
        ayahNumber: 8,
        surahNameFa: 'سوره تحریم',
        surahNameEn: 'Surah At-Tahrim',
        reflectionFa: 'هر بار که بعد از لغزش دوباره برمی‌گردی، نشانهٔ زنده بودن دل توست؛ مسیر پاکی از تصمیم همین لحظه شروع می‌شود.',
        reflectionEn: 'Returning again after stumbling proves your heart is alive; renewal begins with the choice you make right now.',
        duaFa: 'پروردگارا، دلم را پاک کن و گام‌هایم را در مسیر خیر استوار بگردان.',
        duaEn: 'My Lord, purify my heart and keep my steps steady on the path of goodness.',
        dhikrArabic: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ',
        dhikrLabelFa: 'رب اغفر لی و تب علیّ',
        dhikrLabelEn: 'My Lord, forgive me and accept my return',
        dhikrTarget: 33,
        preferredDhikrId: 'astaghfirullah',
        microStepFa: 'دو رکعت نماز آرام یا یک ذکر کوتاه با حضور قلب بخوان و با آرامش ادامه بده.',
        microStepEn: 'Offer two quiet units of prayer or a focused dhikr and walk forward lightly.',
      },
    ],
  },
  {
    id: 'clarity',
    emoji: '🧭',
    labelFa: 'سردرگم در تصمیم',
    labelEn: 'Need Clarity',
    shortTagFa: 'نور هدایت',
    shortTagEn: 'Guidance',
    accentHex: '#60A5FA',
    glowHex: 'rgba(96, 165, 250, 0.24)',
    breathInFa: 'نفس عمیق… طلب بصیرت و روشنی',
    breathOutFa: 'بازدم… عجله و تردید را کنار بگذار',
    breathInEn: 'Inhale… ask for clarity and wisdom',
    breathOutEn: 'Exhale… let go of rush and confusion',
    cards: [
      {
        id: 'clarity-1',
        surahNumber: 18,
        ayahNumber: 10,
        surahNameFa: 'سوره کهف',
        surahNameEn: 'Surah Al-Kahf',
        reflectionFa: 'در دوراهی‌های مهم، آرامش ذهن و طلب هدایت از خدا بهتر از شتاب‌زدگی است؛ وقتی نیتت خیر باشد، مسیر درست کم‌کم روشن می‌شود.',
        reflectionEn: 'At major crossroads, calm reflection and asking for guidance beat rushing; when your intention is sincere, clarity emerges.',
        duaFa: 'خدایا، از رحمتت بر ما ببخش و در این تصمیم، راه درست و پرخیر را برایمان روشن ساز.',
        duaEn: 'O Allah, grant us mercy from Yourself and illuminate the wisest path in this decision.',
        dhikrArabic: 'يَا هَادِيَ الْمُضِلِّينَ اهْدِنِي',
        dhikrLabelFa: 'یا هادی اهدنی',
        dhikrLabelEn: 'O Guide, guide my heart',
        dhikrTarget: 33,
        preferredDhikrId: 'salawat',
        microStepFa: 'دو گزینهٔ اصلی را روی کاغذ بنویس و با یک فرد امین و باتجربه مشورت کن.',
        microStepEn: 'Write down your top two options and consult one trustworthy, wise person.',
      },
      {
        id: 'clarity-2',
        surahNumber: 2,
        ayahNumber: 216,
        surahNameFa: 'سوره بقره',
        surahNameEn: 'Surah Al-Baqarah',
        reflectionFa: 'بسیاری از خیرها در چیزهایی نهفته است که در نگاه اول ساده به نظر می‌رسند؛ از خدا بخواه آن‌چه عاقبتش نیکوتر است نصیبت شود.',
        reflectionEn: 'Hidden good often lives in outcomes we cannot fully see yet; ask for what brings lasting peace in the long run.',
        duaFa: 'پروردگارا، خیر را برایم رقم بزن و دلم را به انتخاب درست راضی و مطمئن کن.',
        duaEn: 'My Lord, decree what is best for me and make my heart content with the right choice.',
        dhikrArabic: 'اللَّهُمَّ خِرْ لِي وَاخْتَرْ لِي',
        dhikrLabelFa: 'اللهم خر لی و اختر لی',
        dhikrLabelEn: 'O Allah, choose what is best for me',
        dhikrTarget: 33,
        preferredDhikrId: 'salawat',
        microStepFa: 'اگر عجلهٔ واقعی نداری، تصمیم نهایی را تا پس از یک خواب آرام به تعویق بینداز.',
        microStepEn: 'If it is not urgent, sleep on the decision and revisit it with fresh eyes.',
      },
    ],
  },
  {
    id: 'healing',
    emoji: '🤍',
    labelFa: 'شفا و صبر',
    labelEn: 'Healing',
    shortTagFa: 'دعای تندرستی',
    shortTagEn: 'Well-being',
    accentHex: '#F472B6',
    glowHex: 'rgba(244, 114, 182, 0.24)',
    breathInFa: 'نفس آرام… یاد شفا‌بخش مهربان',
    breathOutFa: 'بازدم… درد و تنش را آرام کن',
    breathInEn: 'Inhale gently… remember the Healer',
    breathOutEn: 'Exhale… soften the tension inside',
    cards: [
      {
        id: 'healing-1',
        surahNumber: 26,
        ayahNumber: 80,
        surahNameFa: 'سوره شعرا',
        surahNameEn: "Surah Ash-Shu'ara",
        reflectionFa: 'در کنار درمان و مراقبت پزشکی، امید به شفای الهی به جسم و روان نیرویی می‌دهد که روند بهبود را هموارتر می‌کند.',
        reflectionEn: 'Alongside proper medical care, hope in divine healing gives body and spirit quiet resilience on the road to recovery.',
        duaFa: 'خدایا، به نام شفا‌بخشت، تندرستی کامل و آرامش را به من و عزیزانم برگردان.',
        duaEn: 'O Allah, by Your healing mercy, restore complete health and comfort to me and my loved ones.',
        dhikrArabic: 'يَا مَنِ اسْمُهُ دَوَاءٌ وَذِكْرُهُ شِفَاءٌ',
        dhikrLabelFa: 'یا من اسمه دواء و ذکره شفاء',
        dhikrLabelEn: 'O He whose remembrance is healing',
        dhikrTarget: 33,
        preferredDhikrId: 'salawat',
        microStepFa: 'سوره حمد را با آرامش و نیت شفا برای خودت یا عزیز بیمارت بخوان.',
        microStepEn: 'Recite Surah Al-Fatihah slowly with a calm intention for healing.',
      },
    ],
  },
  {
    id: 'sleep',
    emoji: '🌙',
    labelFa: 'آرامش خواب',
    labelEn: 'Peaceful Sleep',
    shortTagFa: 'سکون شبانه',
    shortTagEn: 'Night Calm',
    accentHex: '#818CF8',
    glowHex: 'rgba(129, 140, 248, 0.24)',
    breathInFa: 'نفس خیلی آرام… روز به پایان رسید',
    breathOutFa: 'بازدم کشیده… ذهن را خاموش کن',
    breathInEn: 'Slow inhale… the day is complete',
    breathOutEn: 'Long exhale… quiet the mind for sleep',
    cards: [
      {
        id: 'sleep-1',
        surahNumber: 113,
        ayahNumber: 1,
        surahNameFa: 'سوره فلق',
        surahNameEn: 'Surah Al-Falaq',
        reflectionFa: 'شب برای رها کردن حساب‌وکتاب‌های ناتمام است؛ خودت و خانواده‌ات را به پناه خدا بسپار و با دلی سبک به خواب برو.',
        reflectionEn: "Night is made for setting down unfinished worries; place yourself and your loved ones in God's care and rest lightly.",
        duaFa: 'خدایا، به نام تو سر بر بالین می‌گذارم؛ شبم را آرام و فردایم را پربرکت کن.',
        duaEn: 'O Allah, in Your name I lay down to rest; grant me peaceful sleep and a blessed morning.',
        dhikrArabic: 'سُبْحَانَ اللَّهِ · الْحَمْدُ لِلَّهِ · اللَّهُ أَكْبَرُ',
        dhikrLabelFa: 'تسبیحات قبل از خواب',
        dhikrLabelEn: 'Bedtime Tasbih',
        dhikrTarget: 33,
        preferredDhikrId: 'tasbih_zahra',
        microStepFa: 'نور صفحه را کم کن، سه بار سوره توحید یا معوذتین بخوان و گوشی را کنار بگذار.',
        microStepEn: 'Dim your screen, recite the short protecting surahs, and place your phone aside.',
      },
      {
        id: 'sleep-2',
        surahNumber: 2,
        ayahNumber: 255,
        surahNameFa: 'آیة‌الکرسی · بقره',
        surahNameEn: 'Ayat al-Kursi · Al-Baqarah',
        reflectionFa: 'وقتی بدانی نگهبانی بیدار و مهربان مراقب تو و خانه‌ات است، ذهن می‌تواند با خیال آسوده استراحت کند.',
        reflectionEn: 'Knowing the Ever-Watchful One guards you and your home allows your mind to finally let go and rest.',
        duaFa: 'پروردگارا، دل آشفته‌ام را آرام کن و خوابی عمیق و بی‌اضطراب نصیبم بگردان.',
        duaEn: 'My Lord, quiet my racing thoughts and bless me with deep, restful sleep.',
        dhikrArabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
        dhikrLabelFa: 'دعای خواب',
        dhikrLabelEn: 'Bedtime remembrance',
        dhikrTarget: 10,
        preferredDhikrId: 'subhanallah',
        microStepFa: '۳۰ ثانیه تمرین تنفس همین صفحه را اجرا کن تا ضربان قلبت آرام شود.',
        microStepEn: 'Run the 30-second breathing guide right here to gently slow your heart rate.',
      },
    ],
  },
] as const;

export function getMoodById(id: MoodId): MoodEntry {
  return MOOD_GUIDANCE_CATALOG.find((m) => m.id === id) ?? MOOD_GUIDANCE_CATALOG[0];
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRecentMoodHistory(): MoodCheckInRecord[] {
  try {
    const raw = localStorage.getItem(MOOD_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is MoodCheckInRecord =>
        Boolean(x && typeof x.moodId === 'string' && typeof x.dateKey === 'string')
    );
  } catch {
    return [];
  }
}

export function recordMoodCheckIn(moodId: MoodId, now: Date = new Date()): MoodCheckInRecord[] {
  const entry: MoodCheckInRecord = {
    moodId,
    timestampIso: now.toISOString(),
    dateKey: getLocalDateKey(now),
  };
  const prev = getRecentMoodHistory();
  const filtered = prev.filter((x) => !(x.dateKey === entry.dateKey && x.moodId === moodId));
  const next = [entry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(MOOD_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota
  }
  return next;
}

export function getSavedCardIndexForMood(moodId: MoodId): number {
  const mood = getMoodById(moodId);
  try {
    const raw = localStorage.getItem(MOOD_CURSOR_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    const val = Number(map?.[moodId] ?? 0);
    if (!Number.isFinite(val) || val < 0) return 0;
    return val % Math.max(1, mood.cards.length);
  } catch {
    return 0;
  }
}

export function advanceCardIndexForMood(moodId: MoodId, currentIndex: number): number {
  const mood = getMoodById(moodId);
  const next = (currentIndex + 1) % Math.max(1, mood.cards.length);
  try {
    const raw = localStorage.getItem(MOOD_CURSOR_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[moodId] = next;
    localStorage.setItem(MOOD_CURSOR_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return next;
}