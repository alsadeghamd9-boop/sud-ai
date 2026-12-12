import {
  CvSectionItem,
  ExpenseSlice,
  LectureFile,
  RewardPerk,
  SpecialtyTrack,
} from '../types';

export const STUDY_PERIOD_STATS = {
  week: {
    label: 'الأسبوع',
    percent: 78,
    hours: '34.5',
    modulesDone: 14,
    modulesTotal: 18,
    streak: 12,
    note: 'أداء متميز يتجاوز هدفك بنسبة +14%',
  },
  month: {
    label: 'الشهر',
    percent: 84,
    hours: '142',
    modulesDone: 52,
    modulesTotal: 62,
    streak: 24,
    note: 'معدل التزام ذهبي في الباطنة والجراحة',
  },
  term: {
    label: 'الفصل',
    percent: 69,
    hours: '398',
    modulesDone: 118,
    modulesTotal: 170,
    streak: 38,
    note: 'مسارك نحو مرتبة الشرف يسير بثبات',
  },
} as const;

export const INITIAL_LECTURES: LectureFile[] = [
  {
    id: 'lec-1',
    title: 'تخطيط القلب السريري المتقدم — ECG',
    subtitle: 'أمراض القلب والأوعية • د. خالد العتيبي',
    category: 'الباطنة',
    pages: 64,
    size: '4.8 MB',
    progress: 82,
    offlineReady: true,
    lastOpened: 'منذ ساعتين',
    highlights: [
      'معايير تشخيص احتشاء عضلة القلب الحاد STEMI في القنوات الأمامية',
      'التفريق الدقيق بين تسرّع القلب البطيني وفوق البطيني',
      'خوارزمية التعامل السريع مع الرجفان الأذيني في الطوارئ',
    ],
  },
  {
    id: 'lec-2',
    title: 'أطلس الجراحة العامة وحالات الطوارئ',
    subtitle: 'المناوبات الجراحية • الطبعة التاسعة',
    category: 'الجراحة',
    pages: 112,
    size: '11.2 MB',
    progress: 54,
    offlineReady: true,
    lastOpened: 'أمس',
    highlights: [
      'بروتوكول التقييم الأولي لصدمات البطن الحادة (ATLS)',
      'علامات التشخيص السريري لالتهاب الزائدة الدودية والمرارة',
      'توازن السوائل والشوارد قبل وبعد العمليات الكبرى',
    ],
  },
  {
    id: 'lec-3',
    title: 'ملخصات First Aid — علم الأدوية السريري',
    subtitle: 'تحضير اختبار المعادلة USMLE Step 1',
    category: 'USMLE',
    pages: 88,
    size: '6.4 MB',
    progress: 91,
    offlineReady: true,
    lastOpened: 'منذ 3 أيام',
    highlights: [
      'آليات عمل المضادات الحيوية ومقاومة البكتيريا السريرية',
      'أدوية الجهاز العصبي الذاتي والتداخلات الدوائية الحرجة',
      'خرائط ذهنية لجرعات أدوية القلب وخافضات الضغط',
    ],
  },
  {
    id: 'lec-4',
    title: 'قراءة صور الأشعة الصدرية Chest X-Ray',
    subtitle: 'قسم الأشعة التشخيصية • حالات سريرية',
    category: 'الأشعة',
    pages: 46,
    size: '8.9 MB',
    progress: 35,
    offlineReady: false,
    lastOpened: 'الأسبوع الماضي',
    highlights: [
      'نهج ABCDE المنهجي لقراءة صورة الصدر دون إغفال تفاصيل',
      'علامات الاسترواح الصدري الضاغط والانصباب الجنبي',
      'مقارنة ظلال الوذمة الرئوية القلبية وغير القلبية',
    ],
  },
];

export const INITIAL_EXPENSES: ExpenseSlice[] = [
  {
    id: 'exp-books',
    label: 'المراجع والكتب الطبية',
    amount: 600,
    colorStart: '#2DD4BF',
    colorEnd: '#0D9488',
    dotColor: '#14B8A6',
  },
  {
    id: 'exp-exams',
    label: 'بنوك الأسئلة والاختبارات',
    amount: 430,
    colorStart: '#F5E2A8',
    colorEnd: '#C99E2C',
    dotColor: '#E5C158',
  },
  {
    id: 'exp-shifts',
    label: 'قهوة المناوبات والتنقل',
    amount: 310,
    colorStart: '#38BDF8',
    colorEnd: '#0E7490',
    dotColor: '#22D3EE',
  },
  {
    id: 'exp-tools',
    label: 'المستلزمات والأدوات السريرية',
    amount: 240,
    colorStart: '#E8C96D',
    colorEnd: '#8B6B1E',
    dotColor: '#C9A23A',
  },
];

export const REWARD_PERKS: RewardPerk[] = [
  {
    id: 'perk-1',
    title: 'خصم 25% على اشتراك Amboss الطبي',
    partner: 'AMBOSS Medical',
    points: 3500,
    tag: 'الأكثر طلباً',
  },
  {
    id: 'perk-2',
    title: 'قسيمة قهوة مجانية لمناوبات المستشفى',
    partner: 'محمصة نخب المختصة',
    points: 950,
    tag: 'فوري',
  },
  {
    id: 'perk-3',
    title: 'سماعة Littmann Classic III — خصم خاص',
    partner: 'متجر الأدوات السريرية',
    points: 6200,
    tag: 'نخبة ذهبية',
  },
];

export const INITIAL_SPECIALTIES: SpecialtyTrack[] = [
  {
    id: 'usmle',
    code: 'USMLE',
    title: 'المعادلة الأمريكية للطب',
    subtitle: 'Step 1 • Step 2 CK • OET • ERAS',
    accent: 'teal',
    nextExam: 'Step 2 CK • أكتوبر 2026',
    milestones: [
      { id: 'u1', label: 'اجتياز USMLE Step 1 بنجاح', done: true },
      { id: 'u2', label: 'إتمام 75% من بنك أسئلة UWorld CK', done: true },
      { id: 'u3', label: 'توثيق شهادة OET الطبية', done: true },
      { id: 'u4', label: 'تأمين 3 خطابات توصية سريرية (LoRs)', done: false },
    ],
  },
  {
    id: 'mrcp',
    code: 'MRCP (UK)',
    title: 'الزمالة الملكية البريطانية للباطنة',
    subtitle: 'Part 1 • Part 2 Written • PACES',
    accent: 'gold',
    nextExam: 'Part 1 • يناير 2027',
    milestones: [
      { id: 'm1', label: 'مراجعة منهج PassMedicine الكامل', done: true },
      { id: 'm2', label: 'إنهاء 2000 سؤال سريري في الباطنة', done: true },
      { id: 'm3', label: 'التدريب العملي لمحطات PACES', done: false },
      { id: 'm4', label: 'التسجيل الرسمي في الكلية الملكية', done: false },
    ],
  },
  {
    id: 'smle',
    code: 'SMLE',
    title: 'اختبار الرخصة الطبية السعودية',
    subtitle: 'الهيئة السعودية للتخصصات الصحية',
    accent: 'aqua',
    nextExam: 'تأكيد الدرجة • جاهز 85%',
    milestones: [
      { id: 's1', label: 'ملفات الباطنة والجراحة والأطفال', done: true },
      { id: 's2', label: 'اختبار تجريبي محاكي فوق 84%', done: true },
      { id: 's3', label: 'مراجعة تجميعات النساء والتوليد', done: true },
      { id: 's4', label: 'المراجعة النهائية للأخلاقيات الطبية', done: false },
    ],
  },
];

export const INITIAL_CV_SECTIONS: CvSectionItem[] = [
  { id: 'cv-1', title: 'المؤهلات الأكاديمية والمعدل التراكمي', countLabel: 'مكتمل • 4.88 / 5.0', enabled: true },
  { id: 'cv-2', title: 'الأبحاث المنشورة في PubMed', countLabel: '3 أوراق علمية', enabled: true },
  { id: 'cv-3', title: 'المناوبات والتدريب السريري (Electives)', countLabel: '6 مستشفيات معتمدة', enabled: true },
  { id: 'cv-4', title: 'الشهادات المهنية (BLS / ACLS / ATLS)', countLabel: 'سارية وموثقة', enabled: true },
  { id: 'cv-5', title: 'الأعمال التطوعية الصحية والقيادية', countLabel: '4 مبادرات', enabled: false },
];
