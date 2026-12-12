import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  BriefcaseMedical,
  Layers,
  LayoutGrid,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  INITIAL_CV_SECTIONS,
  INITIAL_EXPENSES,
  INITIAL_LECTURES,
  INITIAL_SPECIALTIES,
} from './data/mockData';
import { CvSectionItem, ExpenseSlice, LectureFile, SpecialtyTrack, TabId } from './types';
import { PhoneMockup } from './components/PhoneMockup';
import { BottomNav } from './components/BottomNav';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { LibraryScreen } from './components/screens/LibraryScreen';
import { FinanceScreen } from './components/screens/FinanceScreen';
import { CareerScreen } from './components/screens/CareerScreen';

type ViewMode = 'interactive' | 'showcase';

interface ScreenMeta {
  id: TabId;
  num: string;
  title: string;
  enTitle: string;
  summary: string;
  badge: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const SCREENS_META: ScreenMeta[] = [
  {
    id: 'dashboard',
    num: '01',
    title: 'الشاشة الرئيسية',
    enTitle: 'Smart Dashboard',
    summary: 'حلقة إنجاز ذهبية وفيروزية، بطاقة المكتبة الزجاجية، وملخص الميزانية ونقاط راحة بالك.',
    badge: 'ملخص ذكي',
    icon: LayoutGrid,
  },
  {
    id: 'library',
    num: '02',
    title: 'التعليم والمكتبة',
    enTitle: 'Education & Library',
    summary: 'أيقونة 3D لكتاب وسماعة طبية، بطاقات PDF عائمة بحواف ذهبية، زر FAB فيروزي والعمل دون إنترنت.',
    badge: 'العمل دون إنترنت',
    icon: BookOpen,
  },
  {
    id: 'finance',
    num: '03',
    title: 'المال والتوفير',
    enTitle: 'Finance & RABALK Points',
    summary: 'بطاقة Matte Black & Gold الفاخرة لنقاط راحة بالك، مع رسم Donut Chart تفاعلي بتدرجات الفيروزي والذهبي.',
    badge: 'نقاط راحة بالك',
    icon: Wallet,
  },
  {
    id: 'career',
    num: '04',
    title: 'المستقبل المهني',
    enTitle: 'Career & Executive CV',
    summary: 'رسم 3D لحقيبة زجاجية وقبعة تخرج ذهبية، منشئ سيرة ذاتية طبية، ومسارات USMLE وMRCP.',
    badge: 'USMLE • MRCP',
    icon: BriefcaseMedical,
  },
];

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('interactive');
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  // Shared live interactive app state across all 4 screens
  const [lectures, setLectures] = useState<LectureFile[]>(INITIAL_LECTURES);
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [expenses, setExpenses] = useState<ExpenseSlice[]>(INITIAL_EXPENSES);
  const [pointsBalance, setPointsBalance] = useState<number>(12450);
  const [specialties, setSpecialties] = useState<SpecialtyTrack[]>(INITIAL_SPECIALTIES);
  const [cvSections, setCvSections] = useState<CvSectionItem[]>(INITIAL_CV_SECTIONS);

  const monthlyBudget = 5000;

  const totalSpent = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const offlineLecturesCount = useMemo(
    () => lectures.filter((l) => l.offlineReady).length,
    [lectures]
  );

  const handleToggleLectureOffline = (id: string) => {
    setLectures((prev) =>
      prev.map((lec) =>
        lec.id === id ? { ...lec, offlineReady: !lec.offlineReady } : lec
      )
    );
  };

  const handleAddLecture = (lecture: LectureFile) => {
    setLectures((prev) => [lecture, ...prev]);
    setPointsBalance((prev) => prev + 50);
  };

  const handleAddExpense = (categoryId: string, amount: number) => {
    setExpenses((prev) =>
      prev.map((item) =>
        item.id === categoryId ? { ...item, amount: item.amount + amount } : item
      )
    );
  };

  const handleRedeemPoints = (cost: number) => {
    setPointsBalance((prev) => Math.max(prev - cost, 0));
  };

  const handleToggleMilestone = (trackId: string, milestoneId: string) => {
    setSpecialties((prev) =>
      prev.map((track) => {
        if (track.id !== trackId) return track;
        return {
          ...track,
          milestones: track.milestones.map((m) =>
            m.id === milestoneId ? { ...m, done: !m.done } : m
          ),
        };
      })
    );
  };

  const handleToggleCvSection = (sectionId: string) => {
    setCvSections((prev) =>
      prev.map((sec) =>
        sec.id === sectionId ? { ...sec, enabled: !sec.enabled } : sec
      )
    );
  };

  const renderScreenContent = (tab: TabId, prefix: string, compact = false) => {
    switch (tab) {
      case 'dashboard':
        return (
          <DashboardScreen
            onNavigate={(next) => {
              setActiveTab(next);
              if (viewMode === 'showcase') setViewMode('interactive');
            }}
            totalSpent={totalSpent}
            monthlyBudget={monthlyBudget}
            pointsBalance={pointsBalance}
            offlineMode={offlineMode}
            lecturesCount={lectures.length}
            offlineLecturesCount={offlineLecturesCount}
            compact={compact}
          />
        );
      case 'library':
        return (
          <LibraryScreen
            lectures={lectures}
            offlineMode={offlineMode}
            onToggleOfflineMode={() => setOfflineMode((prev) => !prev)}
            onToggleLectureOffline={handleToggleLectureOffline}
            onAddLecture={handleAddLecture}
          />
        );
      case 'finance':
        return (
          <FinanceScreen
            expenses={expenses}
            monthlyBudget={monthlyBudget}
            pointsBalance={pointsBalance}
            onAddExpense={handleAddExpense}
            onRedeemPoints={handleRedeemPoints}
            chartIdPrefix={prefix}
          />
        );
      case 'career':
        return (
          <CareerScreen
            specialties={specialties}
            cvSections={cvSections}
            onToggleMilestone={handleToggleMilestone}
            onToggleCvSection={handleToggleCvSection}
          />
        );
    }
  };

  return (
    <div className="studio-backdrop relative min-h-screen w-full overflow-x-hidden flex flex-col">
      {/* Subtle Ambient Volumetric Studio Lights */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 right-[12%] h-[420px] w-[420px] rounded-full bg-[#0E9F9E]/10 blur-[130px]" />
        <div className="absolute -bottom-32 left-[10%] h-[420px] w-[420px] rounded-full bg-[#D4AF37]/8 blur-[130px]" />
      </div>

      {/* Minimalist Top Behance Studio Bar */}
      <header className="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-5 sm:px-8 pt-5 pb-3">
        <div className="flex items-center gap-3">
          <div className="relative h-11 w-11 rounded-2xl glass-card-gold p-1.5 flex items-center justify-center">
            <img
              src="./images/3d-gold-emblem.png"
              alt="RABALK Emblem"
              className="h-full w-full object-contain blend-3d-render scale-110"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-latin text-base font-bold tracking-[0.22em] gold-text-gradient">
                RABALK
              </span>
              <span className="h-3.5 w-[1px] bg-[#D4AF37]/30" />
              <span className="text-sm font-semibold text-slate-100">
                راحة بالك
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              منصة الرفاه الأكاديمي والمهني للطلاب والخريجين في المجال الطبي
            </p>
          </div>
        </div>

        {/* Interactive vs 4-Screen Behance Gallery Switcher */}
        <div className="flex items-center gap-1 rounded-full glass-card p-1">
          <button
            type="button"
            onClick={() => setViewMode('interactive')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all cursor-pointer ${
              viewMode === 'interactive'
                ? 'bg-gradient-to-l from-[#14B8A6]/30 to-[#D4AF37]/25 border border-[#E5C158]/40 font-semibold text-[#F5E2A8] shadow-sm'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>المعاينة التفاعلية</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('showcase')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-all cursor-pointer ${
              viewMode === 'showcase'
                ? 'bg-gradient-to-l from-[#14B8A6]/30 to-[#D4AF37]/25 border border-[#E5C158]/40 font-semibold text-[#F5E2A8] shadow-sm'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>معرض الشاشات الـ 4</span>
          </button>
        </div>
      </header>

      {/* Main Studio Canvas */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 sm:px-8 py-4 sm:py-6">
        <AnimatePresence mode="wait">
          {viewMode === 'interactive' ? (
            <motion.div
              key="interactive-stage"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.4 }}
              className="grid w-full grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12"
            >
              {/* Right Editorial Studio Navigator (Visible on Desktop, clean compact tabs on mobile) */}
              <div className="lg:col-span-5 xl:col-span-5 order-2 lg:order-1 space-y-5">
                <div className="hidden lg:block">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0E9F9E]/12 border border-[#2DD4BF]/30 px-3 py-1 text-[11px] font-medium text-[#5EEAD4] mb-3">
                    <Sparkles className="h-3.5 w-3.5 text-[#E5C158]" strokeWidth={1.5} />
                    <span>تجرِبة مستخدم فاخرة • الوضع الداكن RTL</span>
                  </div>
                  <h2 className="text-3xl xl:text-[34px] font-bold leading-snug text-slate-50">
                    تصميم استثنائي لرحلتك{' '}
                    <span className="gold-text-gradient">الطبية والمهنية</span>
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300/80">
                    تصفّح الشاشات الأربع مباشرة من داخل الهاتف أو اختر أي شاشة أدناه لتجربة التفاعلات الحية — وضع عدم الاتصال، إضافة محاضرات PDF، بطاقة نقاط راحة بالك، ومسارات USMLE وMRCP.
                  </p>
                </div>

                {/* Screen Selector Luxury Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5">
                  {SCREENS_META.map((screen) => {
                    const Icon = screen.icon;
                    const isActive = activeTab === screen.id;
                    return (
                      <button
                        key={screen.id}
                        type="button"
                        onClick={() => setActiveTab(screen.id)}
                        className={`group relative rounded-[20px] p-3.5 text-right transition-all duration-300 cursor-pointer ${
                          isActive
                            ? 'glass-card-gold border-[#E5C158]/45 -translate-y-0.5'
                            : 'glass-card opacity-75 hover:opacity-100 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border transition-colors ${
                              isActive
                                ? 'bg-gradient-to-br from-[#14B8A6]/25 to-[#D4AF37]/20 border-[#E5C158]/45 text-[#F5E2A8]'
                                : 'bg-[#071328] border-white/[0.08] text-slate-400 group-hover:text-slate-200'
                            }`}
                          >
                            <Icon className="h-[18px] w-[18px]" strokeWidth={1.35} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-latin text-[10px] font-bold text-[#E5C158]/80">
                                  {screen.num}
                                </span>
                                <h3
                                  className={`text-xs sm:text-[13.5px] font-semibold ${
                                    isActive ? 'text-slate-50' : 'text-slate-200'
                                  }`}
                                >
                                  {screen.title}
                                </h3>
                              </div>
                              <span className="hidden sm:inline-block rounded-full bg-white/[0.05] px-2 py-0.5 text-[9.5px] text-[#5EEAD4]">
                                {screen.badge}
                              </span>
                            </div>
                            <p className="hidden lg:block mt-1 text-[11.5px] leading-relaxed text-slate-400">
                              {screen.summary}
                            </p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Luxury Brand Identity Palette Strip (Desktop) */}
                <div className="hidden lg:flex items-center justify-between rounded-2xl glass-card px-4 py-3">
                  <span className="text-[11px] font-medium text-slate-400">
                    لوحة الهوية البصرية
                  </span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-full bg-[#061023] ring-1 ring-white/25" />
                      <span className="font-latin text-[10px] text-slate-300">Deep Navy</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-full bg-[#14B8A6] shadow-[0_0_8px_rgba(20,184,166,0.6)]" />
                      <span className="font-latin text-[10px] text-slate-300">Royal Teal</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-3.5 w-3.5 rounded-full bg-[#E5C158] shadow-[0_0_8px_rgba(229,193,88,0.6)]" />
                      <span className="font-latin text-[10px] text-slate-300">Elegant Gold</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hero Photorealistic Interactive iPhone Stage */}
              <div className="lg:col-span-7 xl:col-span-7 order-1 lg:order-2 flex justify-center">
                <PhoneMockup offlineMode={offlineMode} isHighlighted>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, x: -14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 14 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full w-full"
                    >
                      {renderScreenContent(activeTab, 'interactive')}
                    </motion.div>
                  </AnimatePresence>

                  <BottomNav
                    activeTab={activeTab}
                    onChange={setActiveTab}
                    instanceId="main-phone"
                  />
                </PhoneMockup>
              </div>
            </motion.div>
          ) : (
            /* Behance / Dribbble 8K 4-Screen Full Studio Gallery Mode */
            <motion.div
              key="showcase-stage"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.45 }}
              className="w-full py-2"
            >
              <div className="text-center max-w-2xl mx-auto mb-8">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D4AF37]/12 border border-[#E5C158]/30 px-3 py-1 font-latin text-[10.5px] tracking-[0.2em] uppercase text-[#F5E2A8] mb-2.5">
                  BEHANCE &amp; DRIBBBLE STUDIO PRESENTATION
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-50">
                  المنظومة الكاملة لتطبيق{' '}
                  <span className="gold-text-gradient">RABALK — راحة بالك</span>
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-400">
                  استعراض متكامل للشاشات الأربع بتصميم الوضع الداكن الفاخر وتأثير الزجاج — اضغط على أي شاشة للانتقال فوراً للمعاينة التفاعلية المكبرة.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-8 xl:gap-6 items-start justify-items-center">
                {SCREENS_META.map((screen, index) => (
                  <motion.div
                    key={screen.id}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08, duration: 0.45 }}
                    className={index % 2 === 1 ? '2xl:mt-10' : ''}
                  >
                    <PhoneMockup
                      compact
                      offlineMode={screen.id === 'library' ? true : offlineMode}
                      label={`${screen.num} • ${screen.title}`}
                      sublabel={screen.enTitle}
                      isHighlighted={activeTab === screen.id}
                      onSelect={() => {
                        setActiveTab(screen.id);
                        setViewMode('interactive');
                      }}
                    >
                      <div
                        className="h-full w-full pointer-events-none"
                        aria-hidden="true"
                      >
                        {renderScreenContent(screen.id, `gallery-${screen.id}`, true)}
                      </div>
                      <div className="pointer-events-none">
                        <BottomNav
                          activeTab={screen.id}
                          onChange={() => {}}
                          instanceId={`gallery-${screen.id}`}
                        />
                      </div>
                    </PhoneMockup>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
