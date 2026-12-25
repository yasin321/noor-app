export type DhikrCategory =
  | 'tasbih'
  | 'tahlil'
  | 'takbir'
  | 'istighfar'
  | 'salawat'
  | 'quran'
  | 'scholars'
  | 'mafatih'
  | 'qubur';

export type Dhikr = {
  id: string;
  arabic: string;
  translit: string;
  translation: string;
  virtue: string;
  count: number;
  category: DhikrCategory;
  source?: string;
  recommendedTime?: string;
  defaultReminderTime?: string;
  hadith?: string;
  scholarNote?: string;
  audioUrl?: string;
};

export const dhikrLibrary: Dhikr[] = [
  {
    id: 'ziyarat_ahl_la_ilaha_illallah',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ السَّلَامُ عَلَى أَهْلِ لَا إِلَٰهَ إِلَّا اللَّهُ مِنْ أَهْلِ لَا إِلَٰهَ إِلَّا اللَّهُ، يَا أَهْلِ لَا إِلَٰهَ إِلَّا اللَّهُ بِحَقِّ لَا إِلَٰهَ إِلَّا اللَّهُ كَيْفَ وَجَدْتُمْ قَوْلَ لَا إِلَٰهَ إِلَّا اللَّهُ مِنْ لَا إِلَٰهَ إِلَّا اللَّهُ، يَا لَا إِلَٰهَ إِلَّا اللَّهُ بِحَقِّ لَا إِلَٰهَ إِلَّا اللَّهُ اغْفِرْ لِمَنْ قَالَ لَا إِلَٰهَ إِلَّا اللَّهُ وَاحْشُرْنَا فِي زُمْرَةِ مَنْ قَالَ لَا إِلَٰهَ إِلَّا اللَّهُ، مُحَمَّدٌ رَسُولُ اللَّهِ، عَلِيٌّ وَلِيُّ اللَّهِ',
    translit: 'Bismillahir-Rahmanir-Rahim, As-salamu `ala ahli la ilaha illallah min ahli la ilaha illallah...',
    translation: 'به نام خداوند بخشنده مهربان؛ سلام بر اهل توحید و گویندگان «نیست خدایی جز خدای یگانه» از جانب ما موحدان. ای اهل توحید، به حق «لا إله إلّا الله» چگونه یافتید سخن توحید را نزد خدای یگانه؟ ای خدای یگانه، به حق توحید، بیامرز هر کس را که «لا إله إلّا الله» گفته و ما را در زمره گویندگان آن محشور فرما؛ محمد (ص) فرستاده خدا و علی (ع) ولی خداست.',
    virtue: '📜 روایت حضرت امیرالمؤمنین علی (ع): هر که هنگام ورود به آرامستان این زیارت را بخواند، خداوند ثواب ۵۰ سال عبادت برای او بنویسد و گناه ۵۰ ساله را از پدر و مادرش محو گرداند.',
    count: 1,
    category: 'qubur',
    source: 'مفاتیح‌الجنان و مستدرک‌الوسائل، ج ۲، ص ۳۶۹ (زیارت اهل قبور از حضرت امیرالمؤمنین ع)',
    recommendedTime: 'هنگام ورود به آرامستان و کنار مزار پدر، مادر و درگذشتگان',
    scholarNote: 'توصیهٔ مؤکد بزرگان (استاد عالی و آیت‌الله مجتهدی تهرانی): در ادامه ۷ مرتبه سوره مبارکه قدر (إِنَّا أَنْزَلْنَاهُ) قرائت و به روح اهل قبور هدیه شود.',
  },
  {
    id: 'ziyarat_ahl_al_diyar_salam',
    arabic: 'السَّلَامُ عَلَى أَهْلِ الدِّيَارِ مِنَ الْمُؤْمِنِينَ وَالْمُسْلِمِينَ، أَنْتُمْ لَنَا فَرَطٌ وَنَحْنُ إِنْ شَاءَ اللَّهُ بِكُمْ لَاحِقُونَ',
    translit: 'As-salamu `ala ahlid-diyari minal-mu`minina wal-muslimin, antum lana faratun wa nahnu in sha`Allahu bikum lahiqun',
    translation: 'سلام بر شما اهل این دیار (عالم برزخ) از مؤمنان و مسلمانان؛ شما بر ما سبقت گرفتید و ما هم به خواست خداوند به شما ملحق خواهیم شد.',
    virtue: '📜 سلام مأثور ورود به قبرستان: یادآوری آخرت، ادای احترام به مؤمنان خفته در خاک و آرامش دل زائر.',
    count: 1,
    category: 'qubur',
    source: 'مفاتیح‌الجنان (آداب زیارت اهل قبور)',
    recommendedTime: 'لحظهٔ ورود به آرامستان یا ایستادن بر سر مزار',
  },
  {
    id: 'qubur_qadr_7_times',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ ۝ وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ ۝ لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ ۝ تَنَزَّلُ الْمَلَائِكَةُ وَالرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍ ۝ سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ',
    translit: 'Inna anzalnahu fi laylatil-qadr... (۷ مرتبه رو به قبله با گذاشتن دست بر مزار)',
    translation: 'به‌راستی ما قرآن را در شب قدر نازل کردیم... آن شب تا طلوع فجر سراسر سلام و آرامش است.',
    virtue: '📜 روایت امام باقر (ع) و امام جواد (ع): هر کس کنار قبر مؤمنی رو به قبله بنشیند، دست بر مزار بگذارد و ۷ مرتبه سوره قدر بخواند، او و صاحب قبر هر دو از هول و ترس قیامت در امان می‌مانند.',
    count: 7,
    category: 'qubur',
    source: 'مفاتیح‌الجنان و کامل‌الزیارات (روایت امام باقر ع و امام جواد ع)',
    recommendedTime: '۷ مرتبه کنار مزار (رو به قبله، با گذاشتن دست روی سنگ مزار)',
    scholarNote: 'استاد عالی در آداب زیارت مزار والدین تأکید می‌کنند: ۷ بار سوره قدر همراه با گذاشتن دست روی مزار و هدیه ثواب آن از مجرب‌ترین و نورانی‌ترین اعمال زیارت اهل قبور است.',
  },
  {
    id: 'qubur_tawhid_11_times',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
    translit: 'Qul Huwallahu Ahad, Allahus-Samad, lam yalid wa lam yulad, wa lam yakun lahu kufuwan ahad',
    translation: 'بگو: اوست خدای یگانه؛ خدای بی‌نیاز؛ نه زاده و نه زاده شده است؛ و هیچ‌کس همتای او نیست.',
    virtue: '📜 روایت پیامبر اکرم (ص): هر کس وارد قبرستان شود و ۱۱ مرتبه سوره توحید بخواند و ثوابش را به اموات هدیه کند، به عدد تمام خفتگان آن آرامستان برای او حسنه نوشته می‌شود.',
    count: 11,
    category: 'qubur',
    source: 'مفاتیح‌الجنان (اعمال زیارت اهل قبور)',
    recommendedTime: '۱۱ مرتبه در آرامستان (به نیت پدر، مادر و همه اموات بی‌وارث)',
  },
  {
    id: 'qubur_dua_jafil_ard',
    arabic: 'اللَّهُمَّ جَافِ الْأَرْضَ عَنْ جُنُوبِهِمْ، وَصَاعِدْ إِلَيْكَ أَرْوَاحَهُمْ، وَلَقِّهِمْ مِنْكَ رِضْوَاناً، وَأَسْكِنْ إِلَيْهِمْ مِنْ رَحْمَتِكَ مَا تَصِلُ بِهِ وَحْدَتَهُمْ وَتُونِسُ بِهِ وَحْشَتَهُمْ، إِنَّكَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    translit: 'Allahumma jafil-arda `an junubihim, wa sa`id ilayka arwahihim, wa laqqihim minka ridwana...',
    translation: 'خدایا زمین را از پهلوهایشان بگشا، ارواحشان را به سوی خود بالا ببر، آنان را به خشنودی خود برسان، و از رحمتت آرامشی بر آنان فرو فرست که تنهایی‌شان را پیوند دهد و وحشتشان را به انس تبدیل کند؛ بی‌گمان تو بر هر کاری توانایی.',
    virtue: '📜 روایت امام صادق (ع) به محمد بن مسلم: «به خدا سوگند اموات از آمدن شما آگاه و شادمان می‌شوند و با شما انس می‌گیرند» و حضرت همین دعا را برای خواندن کنار مزار آموختند.',
    count: 1,
    category: 'qubur',
    source: 'مفاتیح‌الجنان و اصول کافی (آموزش امام صادق ع به محمد بن مسلم)',
    recommendedTime: 'هنگام ایستادن یا نشستن کنار مزار عزیزان (به‌ویژه پنجشنبه‌ها)',
  },
  {
    id: 'qubur_parents_quran_dua',
    arabic: 'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا ۝ رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ',
    translit: 'Rabbir-hamhuma kama rabbayani saghira · Rabbanagh-fir li wa li-walidayya wa lil-mu`minina yawma yaqumul-hisab',
    translation: 'پروردگارا! بر پدر و مادرم رحمت آور، آن‌گونه که مرا در کودکی با مهر پروردند. پروردگارا! من و پدر و مادرم و همه مؤمنان را در روز برپایی حساب بیامرز.',
    virtue: '📜 قرآن کریم (اسراء ۲۴ و ابراهیم ۴۱) + روایت امام باقر (ع) در اصول کافی (ج ۲، ص ۱۶۳): با استغفار، صدقه و ادای حق والدین پس از وفات، فرزند در زمره نیکوکاران ثبت می‌شود و عمر و روزی او برکت می‌یابد.',
    count: 7,
    category: 'qubur',
    source: 'قرآن کریم (اسراء ۲۴، ابراهیم ۴۱) · اصول کافی ج ۲ ص ۱۶۳ · توصیه استاد عالی و حجت‌الاسلام قرائتی',
    recommendedTime: 'سر مزار پدر و مادر، شب‌های جمعه و پس از نمازهای یومیه',
    scholarNote: 'توصیه استاد عالی و حجت‌الاسلام قرائتی: دعا کردن و حاجت خواستن کنار مزار والدین (به‌ویژه با نیت هدیه ثواب و صدقه جاریه به نام آنان) از اسباب استجابت دعا و گشایش گره‌های زندگی است.',
  },
  {
    id: 'qubur_salawat_hadieh_parents',
    arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ (هدیه به روح پدر، مادر و جمیع اهل قبور)',
    translit: 'Allahumma salli `ala Muhammadin wa ali Muhammad (هدیه به روح والدین و درگذشتگان)',
    translation: 'خدایا بر محمد و خاندان پاکش درود فرست و در فرج آنان تعجیل فرما — ثوابش هدیه به روح پدر، مادر، عزیزان سفرکرده و اموات بی‌وارث.',
    virtue: '🌹 هدیه نور و شادی برای اهل برزخ: به فرموده بزرگان (آیت‌الله مجتهدی تهرانی و استاد عالی)، زیباترین هدیه‌ای که دست زنده به درگذشتگان می‌رساند، فاتحه، صلوات، قرآن و صدقه به نام آنان است.',
    count: 14,
    category: 'qubur',
    source: 'سیره بزرگان اخلاق (آیت‌الله مجتهدی تهرانی، استاد عالی و حجت‌الاسلام قرائتی)',
    recommendedTime: 'پنجشنبه‌ها، شب جمعه و هر زمان یاد درگذشتگان در دل می‌افتد',
  },
  {
    id: 'dua_makhzun_shield_morning_night',
    arabic: 'اللَّهُمَّ اجْعَلْنِي فِي دِرْعِكَ الْحَصِينَةِ الَّتِي تَجْعَلُ فِيهَا مَنْ تُرِيدُ',
    translit: 'Allahummaj`alni fi dir`ikal-hasinati allati taj`alu fiha man turid',
    translation: 'خدایا مرا در زره استوار و نفوذناپذیر خود قرار ده؛ همان زره‌ای که هر کس را بخواهی در آن جای می‌دهی',
    virtue: '📜 حدیث معتبر روایی (دعای مخزون): ایمنی کامل از بلایا، شرور و آفات روزانه و شبانه.',
    count: 3,
    category: 'mafatih',
    source: 'اصول کافی، ج ۲، ص ۵۳۴ (روایت امام صادق ع از امام باقر ع)',
    recommendedTime: '۳ مرتبه هنگام صبح و ۳ مرتبه هنگام شب',
    defaultReminderTime: '06:30',
  },
  {
    id: 'hawqalah_7_morning_night',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ',
    translit: 'La hawla wa la quwwata illa billahil-`Aliyyil-`Azim',
    translation: 'هیچ توان و نیرویی جز به یاری خداوند بلندمرتبه و باعظمت نیست',
    virtue: '📜 حدیث معتبر روایی: دفع هفتاد نوع بلا و اندوه (که کمترین آن غم و تنگدستی است).',
    count: 7,
    category: 'tasbih',
    source: 'کتب اربعه و مفاتیح‌الجنان (تعقیبات نماز صبح و مغرب و برنامه شبانه)',
    recommendedTime: '۷ مرتبه پس از نماز صبح و ۷ مرتبه شب‌ها (در کنار سوره واقعه)',
    defaultReminderTime: '06:00',
  },
  {
    id: 'aghni_bihalalika_40',
    arabic: 'اللَّهُمَّ أَغْنِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَبِفَضْلِكَ عَمَّنْ سِوَاكَ',
    translit: 'Allahumma aghnini bi-halalika `an haramika wa bi-fadlika `amman siwak',
    translation: 'خدایا مرا با روزی حلالت از حرام بی‌نیاز گردان و با فضل و بخششت از غیر خودت مستغنی ساز',
    virtue: '🕌 اصل متن: روایت معتبر نبوی + توصیه آیت‌الله بهجت (ره) برای گشایش رزق حلال، ازدواج و ادای قرض (عدد ۴۰: نظم روزانه چله).',
    count: 40,
    category: 'scholars',
    source: 'بحارالانوار (سفارش پیامبر ص به حضرت علی ع) · توصیه علما برای برنامه ۴۰روزه',
    recommendedTime: 'هر روز ۴۰ مرتبه پس از نماز یا در برنامه چله گشایش امور',
    defaultReminderTime: '08:00',
  },
  {
    id: 'istighfar_rabbi_40_marriage',
    arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
    translit: 'Astaghfirullaha Rabbi wa atubu ilayh',
    translation: 'از خداوند پروردگارم آمرزش می‌طلبم و به سوی او بازمی‌گردم',
    virtue: '🕌 اصل ذکر قرآنی و روایی + نسخه محوری آیت‌الله بهجت (ره) برای باز شدن گره‌های ازدواج، کار و آرامش دل (عدد ۴۰: چله منظم).',
    count: 40,
    category: 'istighfar',
    source: 'روایات معتبر شیعه و سیره آیت‌الله بهجت (ره)',
    recommendedTime: 'هر روز ۴۰ مرتبه (یا ۷۰ مرتبه با حضور قلب پس از نماز)',
    defaultReminderTime: '21:30',
  },
  {
    id: 'ya_qadi_al_hajat_40',
    arabic: 'يَا قَاضِيَ الْحَاجَاتِ',
    translit: 'Ya Qadiyal-Hajat',
    translation: 'ای برآورنده حاجت‌ها',
    virtue: '✨ عبارت مأثور در ادعیه (ذکر روز دوشنبه) · قرائت ۴۰ مرتبه به‌عنوان برنامه منظم و توصیه مجرب غیرقطعی برای استمرار در دعا.',
    count: 40,
    category: 'mafatih',
    source: 'صحیفه الزهراء و مفاتیح‌الجنان · عدد ۴۰: توصیه مجرب برای نظم روزانه',
    recommendedTime: 'روزانه ۴۰ مرتبه (به‌ویژه دوشنبه‌ها و پس از نماز حاجت)',
    defaultReminderTime: '12:30',
  },

  {
    id: 'sahib_zaman_barik',
    arabic: 'اللَّهُمَّ بَارِكْ لِمَوْلَانَا صَاحِبِ الزَّمَانِ (عج)',
    translit: 'Allahumma barik li-Mawlana Sahib az-Zaman',
    translation: 'خدایا برای مولای ما حضرت صاحب‌الزمان (عج) برکت و گشایش قرار ده',
    virtue: 'فضیلت مستند: جلب عنایت حضرت ولی‌عصر (عج) و یاد امام عصر در آغاز و پایان دعاها.',
    count: 14,
    category: 'mafatih',
    source: 'صحیفه مهدیه و مفاتیح‌الجنان — ادعیه حضرت ولی‌عصر (عج)',
    recommendedTime: 'هر روز پس از نمازهای واجب و پیش از آغاز کارهای روزانه',
    defaultReminderTime: '07:00',
  },
  {
    id: 'quran_furqan_74',
    arabic: 'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    translit: 'Rabbana hab lana min azwajina wa dhurriyyatina qurrata a`yunin',
    translation: 'پروردگارا! از همسران و فرزندانمان مایه روشنی چشم به ما عطا کن و ما را پیشوای پرهیزگاران قرار ده',
    virtue: 'فضیلت مستند قرآنی: دعای عبادالرحمن برای صالح شدن همسر و فرزندان و آرامش کانون خانواده.',
    count: 7,
    category: 'quran',
    source: 'قرآن کریم — سوره مبارکه فرقان، آیه ۷۴',
    recommendedTime: 'در قنوت نمازها و تعقیبات بعد از نماز برای عاقبت‌به‌خیری خانواده و فرزندان',
    defaultReminderTime: '13:15',
    audioUrl: 'https://everyayah.com/data/Parhizgar_48kbps/025074.mp3',
  },
  {
    id: 'ilahi_amanna_bifadlika',
    arabic: 'إِلَٰهِي آمَنَّا بِفَضْلِكَ فَلَا تَأْخُذْنَا بِعَدْلِكَ يَا كَرِيمُ',
    translit: 'Ilahi amanna bi-fadlika fala ta`khudhna bi-`adlika Ya Karim',
    translation: 'معبودا! به فضل و بخشش تو ایمان آوردیم، پس ما را به عدل و حساب دقیق خود مؤاخذه مفرما ای کریم',
    virtue: 'فضیلت مستند: اقرار به بندگی و درخواست معامله با فضل و رحمت الهی به جای حسابرسی سختگیرانه.',
    count: 10,
    category: 'mafatih',
    source: 'مناجات‌های مأثوره و ادعیه سحرگاهی — مفاتیح‌الجنان',
    recommendedTime: 'در سجده آخر نماز و مناجات شبانه و سحرگاهی',
    defaultReminderTime: '22:15',
  },
  {
    id: 'quran_al_imran_8',
    arabic: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً ۚ إِنَّكَ أَنْتَ الْوَهَّابُ',
    translit: 'Rabbana la tuzigh qulubana ba`da idh hadaytana',
    translation: 'پروردگارا! دل‌های ما را پس از آنکه هدایتمان فرمودی منحرف مساز و از سوی خود رحمتی به ما ببخش که تو بسیار بخشنده‌ای',
    virtue: 'فضیلت مستند قرآنی: حفظ ایمان، ثبات قدم در هدایت و عاقبت‌به‌خیری در فتنه‌ها.',
    count: 7,
    category: 'quran',
    source: 'قرآن کریم — سوره مبارکه آل‌عمران، آیه ۸ (راسخان در علم)',
    recommendedTime: 'در قنوت نمازهای یومیه، نماز شب و پس از نماز صبح',
    defaultReminderTime: '05:50',
    audioUrl: 'https://everyayah.com/data/Parhizgar_48kbps/003008.mp3',
  },
  {
    id: 'kumayl_man_li_ghayruk',
    arabic: 'إِلَٰهِي وَرَبِّي مَنْ لِي غَيْرُكَ أَسْأَلُهُ كَشْفَ ضُرِّي وَالنَّظَرَ فِي أَمْرِي',
    translit: 'Ilahi wa Rabbi man li ghayruka as`aluhu kashfa durri',
    translation: 'ای معبود من و ای پروردگار من! من جز تو که را دارم که برطرف ساختن رنج و نظر لطف در کارم را از او بخواهم؟',
    virtue: 'فضیلت مستند: اوج انقطاع الی الله و توکل محض بر پروردگار برای رفع گرفتاری‌ها.',
    count: 7,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — دعای شریف کمیل (تعلیم امیرالمؤمنین ع به کمیل بن زیاد)',
    recommendedTime: 'شب‌های جمعه و هنگام مناجات و خلوت با پروردگار',
    defaultReminderTime: '21:15',
  },
  {
    id: 'quran_anbiya_87_88_full',
    arabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ ۝ فَاسْتَجَبْنَا لَهُ وَنَجَّيْنَاهُ مِنَ الْغَمِّ ۚ وَكَذَٰلِكَ نُنْجِي الْمُؤْمِنِينَ',
    translit: 'La ilaha illa Anta Subhanaka inni kuntu min az-zalimin, fastajabna lahu...',
    translation: 'معبودی جز تو نیست، منزهی تو، من از ستمکاران بر خویش بودم؛ پس دعایش را اجابت کردیم و او را از اندوه رهانیدیم و این‌گونه مؤمنان را نجات می‌دهیم',
    virtue: 'فضیلت مستند قرآنی: ذکر یونسیه به همراه آیه وعده حتمی الهی برای نجات مؤمنان از غم و اندوه.',
    count: 40,
    category: 'quran',
    source: 'قرآن کریم — سوره مبارکه انبیاء، آیات ۸۷ و ۸۸',
    recommendedTime: 'در سجده پس از نماز عشاء، نماز شب و هنگام شدت اندوه',
    defaultReminderTime: '21:30',
    audioUrl: 'https://everyayah.com/data/Parhizgar_48kbps/021087.mp3',
  },
  {
    id: 'ya_jawadu_ya_karim',
    arabic: 'يَا جَوَادُ يَا كَرِيمُ',
    translit: 'Ya Jawadu Ya Karim',
    translation: 'ای بسیار بخشنده و ای بزرگوار',
    virtue: 'فضیلت مستند: خواندن خداوند به دو اسم عظیم جود و کرم و توسل به حضرت جوادالائمه (ع) برای گشایش امور.',
    count: 14,
    category: 'scholars',
    source: 'مفاتیح‌الجنان — ادعیه توسل و تعقیبات',
    recommendedTime: 'پس از نمازهای روزانه و هنگام طلب روزی و گشایش در کارها',
    defaultReminderTime: '10:30',
  },
  {
    id: 'ya_fatima_100',
    arabic: 'يَا مَوْلَاتِي يَا فَاطِمَةُ أَغِيثِينِي (۱۰۰ مرتبه در سجده)',
    translit: 'Ya Mawlati Ya Fatimatu Aghithini',
    translation: 'ای بانوی من ای فاطمه زهرا (س) به فریادم برس و دستم را بگیر',
    virtue: 'توسل بسیار مجرب در سجده پس از نماز صبح برای برآورده شدن حاجات دشوار و گشایش فوری امور',
    count: 100,
    category: 'mafatih',
    source: 'بحارالأنوار ج ۹۹ ص ۲۵۴ — مفاتیح‌الجنان (نماز و استغاثه به حضرت زهرا س)',
    recommendedTime: 'در سجده بعد از نماز صبح (۱۰ بار در سجده، ۱۰ بار گونه راست، ۱۰ بار سجده، ۱۰ بار گونه چپ یا ۱۰۰ بار یکجا در سجده)',
    defaultReminderTime: '05:30',
    hadith: 'امام صادق (ع): هرگاه حاجت مهمی به تو رو آورد و سینه‌ات از آن تنگ شد، دو رکعت نماز بخوان و در سجده صد مرتبه بگو: يَا مَوْلَاتِي يَا فَاطِمَةُ أَغِيثِينِي.',
  },
  {
    id: 'ya_qadi_al_hajat_40',
    arabic: 'يَا قَاضِيَ الْحَاجَاتِ',
    translit: 'Ya Qadi al-Hajat',
    translation: 'ای برآورندهٔ حاجت‌ها و نیازها',
    virtue: 'گشایش گره‌های بسته، روا شدن حاجات روزانه و اجابت دعا',
    count: 40,
    category: 'scholars',
    source: 'مفاتیح‌الجنان و توصیه علمای اخلاق',
    recommendedTime: 'روزانه ۴۰ مرتبه با توجه قلبی (به‌ویژه روزهای دوشنبه و بعد از نماز صبح)',
    defaultReminderTime: '08:15',
    scholarNote: 'مداومت روزانه بر ۴۰ مرتبه ذکر «يَا قَاضِيَ الْحَاجَاتِ» پس از صلوات، از مجربات بزرگان برای گشایش امور است.',
  },
  {
    id: 'bahjat_aghnini_halalika',
    arabic: 'اللَّهُمَّ أَغْنِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَبِفَضْلِكَ عَمَّنْ سِوَاكَ',
    translit: 'Allahumma aghnini bi-halalika an haramika wa bi-fadlika amman siwak',
    translation: 'خدایا مرا به وسیله روزی حلالت از حرام خود بی‌نیاز کن، و به فضل و بخششت از هر کس جز خودت بی‌نیاز گردان',
    virtue: 'ذکر بسیار مجرب برای وسعت رزق حلال، ادای قرض و بی‌نیازی از غیر خدا',
    count: 70,
    category: 'scholars',
    source: 'اصول کافی ج ۲ ص ۵۵۱ — توصیه مؤکد مرحوم آیت‌الله بهجت (ره)',
    recommendedTime: 'پس از نمازهای واجب، بین الطلوعین و در طول روز (۷۰ مرتبه یا زیاد در شبانه‌روز)',
    defaultReminderTime: '12:45',
    scholarNote: 'مرحوم آیت‌الله بهجت (ره) برای وسعت رزق و برطرف شدن مشکلات مالی و قرض، مداومت فراوان بر این ذکر شریف نبوی را سفارش می‌فرمودند.',
  },
  {
    id: 'farahzad_work_tasbih',
    arabic: '۳۳ سُبْحَانَ اللَّهِ ❀ ۳۳ الْحَمْدُ لِلَّهِ ❀ ۳۴ اللَّهُ أَكْبَرُ (تسبیحات شروع کسب‌وکار)',
    translit: '33 Subhanallah, 33 Alhamdulillah, 34 Allahu Akbar',
    translation: 'تسبیحات حضرت زهرا (س) به ترتیب ویژه آغاز کار: ابتدا ۳۳ سبحان‌الله، سپس ۳۳ الحمدلله و در پایان ۳۴ الله‌اکبر',
    virtue: 'برکت فوق‌العاده در کسب‌وکار، افزایش مشتری و خیر در معامله و کار روزانه',
    count: 100,
    category: 'scholars',
    source: 'مستدرک الوسائل — بیان حجت‌الاسلام فرحزاد (آداب کسب‌وکار اسلامی)',
    recommendedTime: 'هر صبح در ابتدای ورود به محل کار و پیش از شروع فعالیت شغلی',
    defaultReminderTime: '07:45',
    scholarNote: 'استاد فرحزاد: در روایات آمده است که پیش از شروع کار و کاسبی، تسبیحات را با این ترتیب (۳۳ سبحان‌الله، ۳۳ الحمدلله و ۳۴ الله‌اکبر) بگویید تا برکت عجیبی در کارتان بیاید.',
  },
  {
    id: 'mojtahedi_work_exit_tawhid',
    arabic: 'بِسْمِ اللَّهِ وَبِاللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ + ۶ مرتبه سوره توحید',
    translit: 'Bismillahi wa billah, tawakkaltu alallah + 6 Surah Ikhlas',
    translation: 'به نام خدا و به یاری خدا، بر خدا توکل کردم و هیچ نیرو و توانی جز به خدای بلندمرتبه بزرگ نیست (همراه با ۶ بار سوره قل هو الله احد)',
    virtue: 'حصار امن الهی از صبح تا شب، حفظ از بلا و تصادف، و جلب روزی پربرکت در محل کار',
    count: 6,
    category: 'scholars',
    source: 'کافی ج ۲ ص ۵۴۲ — توصیه مرحوم آیت‌الله مجتهدی تهرانی (ره)',
    recommendedTime: 'هنگام خروج از منزل به قصد رفتن به سر کار و آغاز روز',
    defaultReminderTime: '07:15',
    scholarNote: 'آیت‌الله مجتهدی تهرانی (ره): وقتی می‌خواهید از خانه بیرون بروید و سر کار بروید، ابتدا این ذکر توکل را بگویید و سپس ۶ مرتبه سوره توحید (قل هو الله احد) را به ۶ طرف بخوانید؛ تا شب در امان خدا و مرزوق خواهید بود.',
  },

  {
    id: 'surah_saffat_friday',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ وَالصَّافَّاتِ صَفًّا ۝ فَالزَّاجِرَاتِ زَجْرًا ۝ فَالتَّالِيَاتِ ذِكْرًا',
    translit: 'Surah As-Saffat (Friday)',
    translation: 'تلاوت سوره مبارکه صافات در روز جمعه برای وسعت روزی، دفع بلا و برکت زندگی',
    virtue: 'ایمنی از آفات، گشایش روزی در دنیا و برآورده شدن حاجات در روز جمعه',
    count: 1,
    category: 'quran',
    source: 'قرآن کریم (سوره ۳۷) — مفاتیح‌الجنان، اعمال روز جمعه',
    recommendedTime: 'صبح و ظهر روز جمعه',
    defaultReminderTime: '09:30',
    audioUrl: 'https://server8.mp3quran.net/afs/037.mp3',
    hadith: 'امام صادق (ع): هر کس در هر روز جمعه سوره صافات را بخواند، همواره در عافیت بوده و در دنیا به او روزی فراوان عطا می‌شود.',
  },
  {
    id: 'salawat_zarrab_isfahani',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ سَيِّدِ الْمُرْسَلِينَ وَخَاتَمِ النَّبِيِّينَ وَحُجَّةِ رَبِّ الْعَالَمِينَ',
    translit: 'Salawat Zarrab Isfahani',
    translation: 'صلوات ضراب اصفهانی؛ برترین عمل عصر جمعه مستقیماً از محضر حضرت ولی‌عصر (عج)',
    virtue: 'تعقیب عصر جمعه، جلب عنایت ویژه امام زمان (عج) و آمرزش گناهان',
    count: 1,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اعمال عصر جمعه (تعلیم حضرت صاحب‌الزمان عج به ابوالحسن ضراب اصفهانی)',
    recommendedTime: 'عصر روز جمعه پس از نماز عصر تا غروب آفتاب',
    defaultReminderTime: '16:00',
    audioUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy/3589.mp3',
    hadith: 'شیخ طوسی در مصباح المتهجد روایت کرده که این صلوات از ناحیه مقدسه حضرت مهدی (عج) در مکه به ابوالحسن ضراب اصفهانی تعلیم داده شده است.',
  },

  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    translit: 'Subhanallah',
    translation: 'منزه است خداوند از هر عیب و نقصی',
    virtue: 'ذکری که تمام گناهان را پاک می‌کند و درختی در بهشت می‌کارد',
    count: 33,
    category: 'tasbih',
    source: 'تسبیحات حضرت زهرا (س) — مفاتیح‌الجنان',
    recommendedTime: 'تعقیبات بعد از هر نماز واجب و پیش از خواب',
    defaultReminderTime: '06:00',
    hadith: 'امام صادق (ع): هر کس پس از نماز واجب تسبیحات حضرت زهرا (س) را بگوید، پیش از آنکه پایش را جابه‌جا کند آمرزیده می‌شود.',
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    translit: 'Alhamdulillah',
    translation: 'همه ستایش‌ها مخصوص خداوند است',
    virtue: 'شکر نعمت‌های الهی و افزون‌کننده روزی و برکت',
    count: 33,
    category: 'tasbih',
    source: 'قرآن کریم و تسبیحات حضرت زهرا (س)',
    recommendedTime: 'بعد از هر نماز و هنگام دیدن هر نعمت',
    defaultReminderTime: '12:30',
    hadith: 'امام رضا (ع): هر کس خدا را بر نعمتی حمد گوید، شکر آن را ادا کرده و نعمتش فزونی می‌یابد.',
  },
  {
    id: 'allahu_akbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    translit: 'Allahu Akbar',
    translation: 'خداوند بزرگ‌تر از آن است که به وصف آید',
    virtue: 'اکبریت خداوند را اعلام می‌کند و تسبیحات را کامل می‌سازد',
    count: 34,
    category: 'takbir',
    source: 'تسبیحات حضرت زهرا (س) — اصول کافی',
    recommendedTime: 'آغاز تسبیحات بعد از هر نماز واجب',
    defaultReminderTime: '12:15',
    hadith: 'پیامبر اکرم (ص) به حضرت فاطمه (س): سی و چهار مرتبه اللَّهُ أَكْبَرُ بگو که از هر خادم و متاع دنیا برای تو بهتر است.',
  },
  {
    id: 'la_ilaha_illallah',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ',
    translit: 'La ilaha illallah',
    translation: 'معبودی به حق جز خدای یکتا نیست',
    virtue: 'بزرگ‌ترین ذکر، کلمه توحید و حصن امن الهی',
    count: 100,
    category: 'tahlil',
    source: 'حدیث سلسله‌الذهب امام رضا (ع) — عیون اخبار الرضا',
    recommendedTime: 'بین الطلوعین و بعد از نماز صبح',
    defaultReminderTime: '05:45',
    hadith: 'حدیث قدسی از زبان امام رضا (ع): کَلِمَةُ لَا إِلَهَ إِلَّا اللَّهُ حِصْنِي فَمَنْ دَخَلَ حِصْنِي أَمِنَ مِنْ عَذَابِي.',
  },
  {
    id: 'astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
    translit: 'Astaghfirullah',
    translation: 'آمرزش می‌خواهم از خدایم و به سوی او بازمی‌گردم',
    virtue: 'استغفار، گشایش درهای روزی و رفع اندوه دل',
    count: 100,
    category: 'istighfar',
    source: 'نهج‌البلاغه و صحیفه سجادیه',
    recommendedTime: 'بعد از نماز عصر و سحرگاهان',
    defaultReminderTime: '16:30',
    scholarNote: 'آیت‌الله بهجت (ره): برای باز شدن گره‌های زندگی و نورانیت دل، بر استغفار با توجه قلبی مداومت کنید.',
  },
  {
    id: 'tasbih_zahra',
    arabic: 'اللَّهُ أَكْبَرُ (۳۴) · الْحَمْدُ لِلَّهِ (۳۳) · سُبْحَانَ اللَّهِ (۳۳)',
    translit: 'تسبیحات حضرت فاطمه زهرا (س)',
    translation: '۳۴ مرتبه الله اکبر، ۳۳ مرتبه الحمدلله و ۳۳ مرتبه سبحان الله',
    virtue: 'تسبیحات نورانی حضرت زهرا (س) پس از هر نماز واجب و پیش از خواب، هم‌سنگ هزار رکعت نماز مستحبی و مایه آرامش و برکت زندگی است.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان · تعقیبات مشترک نمازها',
    recommendedTime: 'پس از هر نماز واجب و پیش از خواب',
  },
  {
    id: 'hasbunallah',
    arabic: 'حَسْبُنَا اللَّهُ وَ نِعْمَ الْوَكِيلُ',
    translit: 'حسبنا الله و نعم الوکیل',
    translation: 'خداوند ما را بس است و او بهترین وکیل و پناه است.',
    virtue: 'ذکر آرامش‌بخش توکل در هنگام نگرانی، فشارهای زندگی و دشواری‌ها (سوره آل‌عمران، آیه ۱۷۳).',
    count: 100,
    category: 'quran',
    source: 'قرآن کریم · سوره آل‌عمران، آیه ۱۷۳',
    recommendedTime: 'هنگام اضطراب و سپردن امور به خدا',
  },
  {
    id: 'ya_hayyu',
    arabic: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ',
    translit: 'یا حی یا قیوم برحمتک استغیث',
    translation: 'ای زنده پاینده و نگهبان هستی، به رحمت تو پناه و یاری می‌جویم.',
    virtue: 'ذکر استغاثه و تجدید نیرو در لحظات خستگی روحی، تنهایی و نیاز به گشایش فوری.',
    count: 40,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان · اذکار استغاثه',
    recommendedTime: 'هنگام خستگی دل و طلب یاری',
  },  {
    id: 'salawat',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ',
    translit: 'Allahumma salli ala Muhammad',
    translation: 'خداوندا بر محمد و خاندان پاکش درود فرست و فرجشان را نزدیک گردان',
    virtue: 'کلید اجابت دعا و نورانیت نامه اعمال',
    count: 100,
    category: 'salawat',
    source: 'مفاتیح‌الجنان — اعمال روز و شب جمعه',
    recommendedTime: 'در تمام اوقات، به‌ویژه عصر پنجشنبه و روز جمعه',
    defaultReminderTime: '17:00',
    hadith: 'امام صادق (ع): هر دعایی تا زمانی که بر محمد و آل محمد صلوات فرستاده نشود در حجاب است.',
  },
  {
    id: 'bismillah',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    translit: 'Bismillahir Rahmanir Rahim',
    translation: 'به نام خداوند بخشنده مهربان',
    virtue: 'بیمه شدن کارها و نزول برکت در آغاز هر عمل',
    count: 19,
    category: 'quran',
    source: 'قرآن کریم — آغاز سوره‌ها',
    recommendedTime: 'آغاز روز، شروع کار و پیش از خواب',
    defaultReminderTime: '07:30',
  },
  {
    id: 'tawakkul',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    translit: "Hasbunallahu wa ni'mal wakeel",
    translation: 'خداوند ما را بس است و چه نیکو کارسازی است',
    virtue: 'آرامش در برابر اضطراب‌ها و کفایت امور توسط پروردگار',
    count: 100,
    category: 'tahlil',
    source: 'قرآن کریم — سوره آل عمران، آیه ۱۷۳',
    recommendedTime: 'هنگام مواجهه با سختی‌ها و بعد از نماز صبح',
    defaultReminderTime: '08:00',
  },
  {
    id: 'radhitu',
    arabic: 'رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا وَبِمُحَمَّدٍ نَبِيًّا وَبِعَلِيٍّ إِمَامًا',
    translit: 'Radhitu billahi rabba',
    translation: 'خرسندم که خدا پروردگار من، اسلام دین من، محمد پیامبر من و علی و فرزندانش امامان من هستند',
    virtue: 'تثبیت ایمان و خشنودی پروردگار در روز قیامت',
    count: 3,
    category: 'tahlil',
    source: 'تعقیبات نماز — مفاتیح‌الجنان',
    recommendedTime: 'هر صبح و شام (۳ مرتبه)',
    defaultReminderTime: '07:00',
  },
  {
    id: 'fateminia_afina',
    arabic: 'اللَّهُمَّ عَافِنَا وَاعْفُ عَنَّا',
    translit: 'Allahumma afina wa-fu anna',
    translation: 'خدایا به ما عافیت عطا فرما و از سر تقصیرات ما درگذر',
    virtue: 'جلب عافیت دنیا و آخرت و دفع بلاها و گرفتاری‌های ناگهانی',
    count: 14,
    category: 'scholars',
    source: 'توصیه مجرب مرحوم آیت‌الله فاطمی‌نیا (ره)',
    recommendedTime: 'در قنوت نمازها، سجده آخر و بعد از نمازهای روزانه',
    defaultReminderTime: '13:00',
    scholarNote: 'استاد فاطمی‌نیا (ره): این ذکر کوتاه اما بسیار عظیم را زیاد بگویید؛ انسان همیشه باید از خدا «عافیت» و «گذشت» بخواهد.',
  },
  {
    id: 'fateminia_sallim',
    arabic: 'اللَّهُمَّ سَلِّمْ وَ تَمِّمْ',
    translit: 'Allahumma sallim wa tammim',
    translation: 'خدایا کار و ایمان ما را به سلامت بدار و به کمال و عاقبت‌به‌خیری برسان',
    virtue: 'حفظ ایمان، سلامت نفس در امتحانات الهی و عاقبت‌به‌خیری',
    count: 14,
    category: 'scholars',
    source: 'یادگار معنوی مرحوم آیت‌الله فاطمی‌نیا (ره)',
    recommendedTime: 'هر روز پس از نماز صبح و هنگام آغاز کارهای مهم',
    defaultReminderTime: '06:30',
    scholarNote: 'مرحوم آیت‌الله فاطمی‌نیا (ره) همواره برای عاقبت‌به‌خیری و تمام شدن نعمت‌های معنوی این دعا را سفارش می‌کردند.',
  },
  {
    id: 'bahjat_yunusiyyah',
    arabic: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    translit: 'La ilaha illa Anta Subhanaka',
    translation: 'معبودی جز تو نیست، منزهی تو، راستی که من از ستمکاران بر خویش بودم',
    virtue: 'ذکر یونسیه؛ نجات از غم و اندوه و گشایش بن‌بست‌های معنوی و مادی',
    count: 40,
    category: 'scholars',
    source: 'سوره انبیاء آیه ۸۷ — توصیه آیت‌الله بهجت (ره)',
    recommendedTime: 'در سجده پس از نماز عشاء یا در خلوت شب',
    defaultReminderTime: '21:30',
    scholarNote: 'پیامبر اکرم (ص): هیچ مسلمان غمدیده‌ای این دعا را نمی‌خواند مگر آنکه خداوند اندوهش را برطرف سازد.',
  },
  {
    id: 'surah_waqiah',
    audioUrl: 'https://server8.mp3quran.net/afs/056.mp3',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ إِذَا وَقَعَتِ الْوَاقِعَةُ (تلاوت سوره واقعه)',
    translit: 'Surah Al-Waqiah',
    translation: 'تلاوت سوره مبارکه واقعه در هر شب برای بی‌نیازی و برکت روزی',
    virtue: 'امان از تنگدستی، گشایش رزق حلال و آرامش معیشت خانواده',
    count: 1,
    category: 'quran',
    source: 'قرآن کریم (سوره ۵۶) — ثواب‌الاعمال و مفاتیح‌الجنان',
    recommendedTime: 'هر شب پس از نماز مغرب و عشاء پیش از خواب',
    defaultReminderTime: '20:30',
    hadith: 'امام صادق (ع): هر کس هر شب پیش از خواب سوره واقعه را بخواند، در حالی خدا را ملاقات کند که چهره‌اش چون ماه شب چهارده می‌درخشد و هرگز محتاج نمی‌شود.',
  },
  {
    id: 'surah_dhariyat',
    audioUrl: 'https://server8.mp3quran.net/afs/051.mp3',
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ وَالذَّارِيَاتِ ذَرْوًا (تلاوت سوره ذاریات)',
    translit: 'Surah Adh-Dhariyat',
    translation: 'تلاوت روزانه سوره مبارکه ذاریات برای اصلاح معاش و روزی فراوان',
    virtue: 'اصلاح امر معاش و روزی به فضل الهی',
    count: 1,
    category: 'quran',
    source: 'قرآن کریم (سوره ۵۱) — مفاتیح‌الجنان',
    recommendedTime: 'هر روز (پس از نماز صبح یا ظهر)',
    defaultReminderTime: '08:30',
    hadith: 'امام صادق (ع): هر کس در روز یا شب سوره ذاریات را بخواند، خداوند معیشت او را اصلاح فرموده و روزی فراوان به او عطا کند.',
  },
  {
    id: 'friday_night_husayn',
    arabic: 'صَلَّى اللَّهُ عَلَيْكَ يَا أَبَا عَبْدِ اللَّهِ الْحُسَيْنِ (ع)',
    translit: 'Sallallahu alayka ya Aba Abdillah',
    translation: 'درود و رحمت خدا بر تو ای اباعبدالله الحسین (ع)',
    virtue: 'بهره‌مندی از ثواب زیارت سیدالشهدا (ع) و ثبت نام در زائران شب جمعه',
    count: 3,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اعمال شب جمعه و کامل‌الزیارات',
    recommendedTime: 'شب‌های جمعه و بعد از هر نماز (زیر آسمان یا رو به قبله)',
    defaultReminderTime: '19:30',
    hadith: 'امام صادق (ع): هر کس از دور یا نزدیک سه بار بگوید صَلَّى اللَّهُ عَلَيْكَ يَا أَبَا عَبْدِ اللَّهِ، سلام او به آن حضرت می‌رسد.',
  },
  {
    id: 'imam_reza_hajat',
    arabic: 'يَا رَءُوفُ يَا رَحِيمُ ❀ اللَّهُمَّ صَلِّ عَلَى عَلِيِّ بْنِ مُوسَى الرِّضَا الْمُرْتَضَى',
    translit: 'Ya Rauf Ya Rahim — Salawat Imam Reza',
    translation: 'ای مهربان‌ترین و بخشنده‌ترین؛ خدایا بر علی بن موسی الرضا (ع) درود فرست',
    virtue: 'توسل مجرب برای حاجت‌روایی، آرامش قلب و شفاعت امام رئوف (ع)',
    count: 8,
    category: 'mafatih',
    source: 'عیون اخبار الرضا (ع) و مفاتیح‌الجنان',
    recommendedTime: 'روزهای چهارشنبه و یکشنبه، و هنگام حاجت‌های مهم',
    defaultReminderTime: '10:00',
    hadith: 'امام رضا (ع): به راستی در هر حاجتی که به ما متوسل شوید و خدا را به حق ما بخوانید، خداوند گره از کارتان می‌گشاید.',
  },
  {
    id: 'ahlul_qubur_fatiha',
    arabic: 'اللَّهُمَّ اغْفِرْ لِلْمُؤْمِنِينَ وَالْمُؤْمِنَاتِ (فاتحه و اخلاص برای والدین و اموات)',
    translit: 'Fatiha & Ikhlas for Parents',
    translation: 'خواندن سوره حمد و ۳ توحید و هدیه به روح پدر، مادر و درگذشتگان',
    virtue: 'شادی روح والدین، نورانیت قبور و بازگشت ده برابر ثواب به خود انسان',
    count: 3,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — آداب زیارت اهل قبور و عصر پنجشنبه',
    recommendedTime: 'عصر پنجشنبه، هنگام حضور بر مزار والدین و بعد از نماز',
    defaultReminderTime: '16:00',
    hadith: 'امام رضا (ع): هر کس به زیارت قبر مؤمنی برود و دست بر قبر نهد و ۷ بار سوره قدر بخواند، از هراس بزرگ ایمن گردد.',
  },
  {
    id: 'faraj_ilahi_azuma',
    arabic: 'إِلَٰهِي عَظُمَ الْبَلَاءُ وَبَرِحَ الْخَفَاءُ وَانْكَشَفَ الْغِطَاءُ',
    translit: 'Dua Faraj — Ilahi Azumal Bala',
    translation: 'خدایا بلا بزرگ شد و پوشیده آشکار گشت؛ فرج مولای ما حضرت مهدی (عج) را برسان',
    virtue: 'گشایش فوری در گرفتاری‌های سخت و جلب عنایت حضرت ولی‌عصر (عج)',
    count: 1,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — دعای فرج در قنوت و تعقیبات',
    recommendedTime: 'عصرهای جمعه، قنوت نماز و هنگام شدت اندوه',
    defaultReminderTime: '17:15',
    scholarNote: 'استاد عالی و دکتر رفیعی: در روزگار سختی، هیچ ذکری مانند دعای الهی عظم البلاء و صلوات بر امام زمان (عج) بن‌بست‌شکن نیست.',
  },
  {
    id: 'sahifa_sajjadiya_afiyah',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِهِ وَأَلْبِسْنِي عَافِيَتَكَ',
    translit: 'Sahifa Sajjadiya — Dua for Health',
    translation: 'خدایا بر محمد و آلش درود فرست و لباس عافیت و تندرستی خود را بر من بپوشان',
    virtue: 'شفای بیماری‌ها، آرامش روان و ایمنی خانواده از بلایا',
    count: 7,
    category: 'mafatih',
    source: 'صحیفه سجادیه — دعای بیست و سوم (طلب عافیت)',
    recommendedTime: 'پس از نماز صبح و هنگام کسالت',
    defaultReminderTime: '07:15',
  },
  {
    id: 'nahjul_balagha_istighfar',
    arabic: 'اللَّهُمَّ اغْفِرْ لِي مَا أَنْتَ أَعْلَمُ بِهِ مِنِّي',
    translit: 'Nahjul Balagha — Duas of Imam Ali (AS)',
    translation: 'خدایا بیامرز برای من آنچه را که تو از خودم به آن داناتری',
    virtue: 'پاک شدن نامه اعمال و نورانیت باطن به کلام امیرالمؤمنین (ع)',
    count: 10,
    category: 'istighfar',
    source: 'نهج‌البلاغه — خطبه ۷۸ (کلام امیرالمؤمنین ع)',
    recommendedTime: 'شب‌ها پیش از خواب برای محاسبه نفس',
    defaultReminderTime: '22:00',
  },
  {
    id: 'day_saturday_dhikr',
    arabic: 'يَا رَبَّ الْعَالَمِينَ',
    translit: 'Ya Rabbal Alamin',
    translation: 'ای پروردگار جهانیان (ذکر مخصوص روز شنبه)',
    virtue: 'ذکر روز شنبه؛ موجب بی‌نیازی، گشایش کارها و آرامش قلب در آغاز هفته.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز شنبه)',
    recommendedTime: 'روز شنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'day_sunday_dhikr',
    arabic: 'يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    translit: 'Ya Dhal-Jalali wal-Ikram',
    translation: 'ای صاحب شکوه و بخشش (ذکر مخصوص روز یکشنبه)',
    virtue: 'ذکر روز یکشنبه؛ موجب فتح و گشایش و جلب عنایت الهی.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز یکشنبه)',
    recommendedTime: 'روز یکشنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'day_monday_dhikr',
    arabic: 'يَا قَاضِيَ الْحَاجَاتِ',
    translit: 'Ya Qadi al-Hajat',
    translation: 'ای برآورنده حاجت‌ها (ذکر مخصوص روز دوشنبه)',
    virtue: 'ذکر روز دوشنبه؛ موجب روا شدن حاجات و افزایش روزی حلال.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز دوشنبه)',
    recommendedTime: 'روز دوشنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'day_tuesday_dhikr',
    arabic: 'يَا أَرْحَمَ الرَّاحِمِينَ',
    translit: 'Ya Arhamar-Rahimin',
    translation: 'ای مهربان‌ترین مهربانان (ذکر مخصوص روز سه‌شنبه)',
    virtue: 'ذکر روز سه‌شنبه؛ موجب نزول رحمت ویژه و رفع گرفتاری‌ها.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز سه‌شنبه)',
    recommendedTime: 'روز سه‌شنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'day_wednesday_dhikr',
    arabic: 'يَا حَيُّ يَا قَيُّومُ',
    translit: 'Ya Hayyu Ya Qayyum',
    translation: 'ای زنده و پاینده (ذکر مخصوص روز چهارشنبه)',
    virtue: 'ذکر روز چهارشنبه؛ موجب عزت، تندرستی و گشایش امور.',
    count: 100,
    category: 'mafatih',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز چهارشنبه)',
    recommendedTime: 'روز چهارشنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'day_thursday_dhikr',
    arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ الْمَلِكُ الْحَقُّ الْمُبِينُ',
    translit: 'La ilaha illallahul-Malikul-Haqqul-Mubin',
    translation: 'معبودی جز خدای یکتا، پادشاه حق و آشکار نیست (ذکر مخصوص روز پنجشنبه)',
    virtue: 'ذکر روز پنجشنبه؛ موجب وسعت رزق و ایمنی از تنگدستی.',
    count: 100,
    category: 'tahlil',
    source: 'مفاتیح‌الجنان — اذکار ایام هفته (روز پنجشنبه)',
    recommendedTime: 'روز پنجشنبه (۱۰۰ مرتبه)',
    defaultReminderTime: '08:00',
  },
  {
    id: 'asr_istighfar_70',
    arabic: 'أَسْتَغْفِرُ اللَّهَ رَبِّي وَأَتُوبُ إِلَيْهِ',
    translit: 'Astaghfirullaha Rabbi wa atubu ilayh',
    translation: 'آمرزش می‌خواهم از پروردگارم و به سوی او بازمی‌گردم (استغفار عصرگاهی)',
    virtue: 'استغفار ۷۰ مرتبه‌ای وقت عصر (به‌ویژه عصر جمعه) برای آمرزش گناهان و گشایش رزق.',
    count: 70,
    category: 'istighfar',
    source: 'مفاتیح‌الجنان — تعقیبات نماز عصر و عصر جمعه',
    recommendedTime: 'عصر هر روز به‌ویژه عصر جمعه (۷۰ مرتبه)',
    defaultReminderTime: '16:30',
  },
  {
    id: 'ayat_al_kursi',
    arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ',
    translit: 'Ayat al-Kursi',
    translation: 'آیت‌الکرسی شریف (تا هُمْ فِيهَا خَالِدُونَ) برای حفظ جان، مال و خانواده',
    virtue: 'حصار امن الهی در سفر، خانه و آرامش خواب شبانه',
    count: 1,
    category: 'quran',
    source: 'قرآن کریم — سوره بقره، آیات ۲۵۵ تا ۲۵۷',
    recommendedTime: 'بعد از هر نماز واجب، هنگام خروج از منزل و پیش از خواب',
    defaultReminderTime: '21:45',
    hadith: 'پیامبر اکرم (ص): در شب معراج دیدم آیت‌الکرسی گنجی از زیر عرش الهی است که هیچ مانعی بین خواننده آن پس از نماز و بهشت نیست.',
  },
];

const CUSTOM_DHIKR_KEY = 'noor_custom_dhikr_v1';

export function getCustomDhikr(): Dhikr[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DHIKR_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Dhikr =>
      !!item && typeof item.id === 'string' &&
      typeof item.arabic === 'string' && typeof item.translation === 'string' &&
      typeof item.translit === 'string' && typeof item.virtue === 'string' &&
      typeof item.count === 'number' && item.count > 0
    );
  } catch {
    return [];
  }
}

export function getAllDhikr(): Dhikr[] {
  return [...dhikrLibrary, ...getCustomDhikr()];
}

export function addCustomDhikr(input: {
  arabic: string;
  translation: string;
  count: number;
  category?: DhikrCategory;
  recommendedTime?: string;
  source?: string;
}): Dhikr {
  const item: Dhikr = {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    arabic: input.arabic.trim(),
    translit: 'یادداشت / ذکر شخصی',
    translation: input.translation.trim() || 'ذکر شخصی ثبت‌شده از سخنرانی یا برنامه فردی',
    virtue: 'ثبت‌شده در دفترچه معنوی شما برای مداومت و عمل',
    count: Math.max(1, Math.floor(input.count)),
    category: input.category || 'tasbih',
    source: input.source?.trim() || 'دفترچه یادداشت معنوی من',
    recommendedTime: input.recommendedTime?.trim() || 'طبق برنامه روزانه شما',
  };
  const next = [...getCustomDhikr(), item];
  try {
    localStorage.setItem(CUSTOM_DHIKR_KEY, JSON.stringify(next));
  } catch {
    throw new Error('ذکر ذخیره نشد؛ فضای ذخیره‌سازی گوشی را بررسی کنید.');
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('noor-dhikr-library-changed'));
  return item;
}

export function getDhikr(id: string | null | undefined): Dhikr | null {
  if (!id) return null;
  return getAllDhikr().find((d) => d.id === id) ?? null;
}

export const dhikrCategories: Record<string, string> = {
  scholars: 'توصیه علما',
  qubur: 'زیارت اهل قبور و والدین',
  mafatih: 'مفاتیح و زیارات',
  quran: 'قرآن و سوره‌ها',
  tasbih: 'تسبیح',
  salawat: 'صلوات',
  istighfar: 'استغفار',
  tahlil: 'تهلیل و توکل',
  takbir: 'تکبیر',
};

const FAVORITE_DHIKRS_KEY = 'noor_favorite_dhikrs_v1';
const CUSTOM_COUNTS_KEY = 'noor_custom_dhikr_counts_v1';

export function getFavoriteDhikrIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_DHIKRS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteDhikr(id: string): string[] {
  const current = getFavoriteDhikrIds();
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  try {
    localStorage.setItem(FAVORITE_DHIKRS_KEY, JSON.stringify(next));
  } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('noor-dhikr-library-changed'));
  return next;
}

export function getCustomDhikrCount(id: string, defaultCount: number): number {
  try {
    const raw = localStorage.getItem(CUSTOM_COUNTS_KEY);
    if (!raw) return defaultCount;
    const map = JSON.parse(raw);
    return typeof map[id] === 'number' && map[id] > 0 ? map[id] : defaultCount;
  } catch {
    return defaultCount;
  }
}

export function setCustomDhikrCount(id: string, count: number): void {
  try {
    const raw = localStorage.getItem(CUSTOM_COUNTS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[id] = Math.max(1, Math.floor(count));
    localStorage.setItem(CUSTOM_COUNTS_KEY, JSON.stringify(map));
  } catch {}
}
