import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookmarkCheck,
  CheckCircle2,
  CloudDownload,
  FileText,
  Plus,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { LectureFile } from '../../types';

interface LibraryScreenProps {
  lectures: LectureFile[];
  offlineMode: boolean;
  onToggleOfflineMode: () => void;
  onToggleLectureOffline: (id: string) => void;
  onAddLecture: (lecture: LectureFile) => void;
}

const CATEGORIES = ['الكل', 'الباطنة', 'الجراحة', 'USMLE', 'الأشعة'] as const;

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  lectures,
  offlineMode,
  onToggleOfflineMode,
  onToggleLectureOffline,
  onAddLecture,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('الكل');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeLecture, setActiveLecture] = useState<LectureFile | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);

  // Add new PDF form state
  const [newTitle, setNewTitle] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState<LectureFile['category']>('الباطنة');
  const [newOffline, setNewOffline] = useState(true);

  const offlineCount = useMemo(
    () => lectures.filter((l) => l.offlineReady).length,
    [lectures]
  );

  const filteredLectures = useMemo(() => {
    return lectures.filter((lec) => {
      if (offlineMode && !lec.offlineReady) return false;
      if (selectedCategory !== 'الكل' && lec.category !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          lec.title.toLowerCase().includes(q) ||
          lec.subtitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lectures, offlineMode, selectedCategory, searchQuery]);

  const handleCreateLecture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created: LectureFile = {
      id: `lec-${Date.now()}`,
      title: newTitle.trim(),
      subtitle: newSubtitle.trim() || 'ملف مضاف حديثاً • مكتبتك الشخصية',
      category: newCategory,
      pages: Math.floor(Math.random() * 60) + 24,
      size: `${(Math.random() * 5 + 2.1).toFixed(1)} MB`,
      progress: 10,
      offlineReady: newOffline,
      lastOpened: 'الآن',
      highlights: [
        'ملخص سريري جاهز للمراجعة السريعة أثناء المناوبات',
        'تمت فهرسة النقاط الذهبية عالية الأهمية للاختبارات',
      ],
    };
    onAddLecture(created);
    setNewTitle('');
    setNewSubtitle('');
    setShowAddSheet(false);
  };

  return (
    <div className="relative h-full">
      <div className="phone-scroll h-full overflow-y-auto px-4 pt-2 pb-28">
        {/* Top Header */}
        <header className="flex items-center justify-between mb-3.5">
          <div>
            <span className="text-[10px] font-latin tracking-[0.18em] uppercase text-[#E5C158]/80">
              EDUCATION & LIBRARY
            </span>
            <h1 className="text-[17px] font-bold text-slate-50 tracking-tight">
              المكتبة الطبية الذكية
            </h1>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-[#09162D] border border-[#D4AF37]/25 px-2.5 py-1">
            <span className="font-latin tabular-nums-ar text-[11px] font-semibold text-[#F5E2A8]">
              {lectures.length}
            </span>
            <span className="text-[10px] text-slate-400">ملف PDF</span>
          </div>
        </header>

        {/* Hero 3D Stethoscope & Medical Book + Offline Mode Showcase Card */}
        <section
          className={`relative overflow-hidden rounded-[26px] p-4 mb-3.5 transition-all duration-300 ${
            offlineMode ? 'glass-card-teal' : 'glass-card-gold'
          }`}
        >
          <div className="pointer-events-none absolute -top-10 -left-10 h-28 w-28 rounded-full bg-[#14B8A6]/18 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -right-8 h-28 w-28 rounded-full bg-[#D4AF37]/16 blur-2xl" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0E9F9E]/20 border border-[#2DD4BF]/35 px-2.5 py-0.5 text-[10px] font-medium text-[#5EEAD4] mb-2">
                <WifiOff className="h-3 w-3" strokeWidth={1.5} />
                <span>العمل دون إنترنت</span>
              </div>

              <h2 className="text-[14px] font-semibold text-slate-50 leading-snug">
                مراجعك معك في كل مناوبة
              </h2>
              <p className="mt-1 text-[10.5px] leading-relaxed text-slate-300/85">
                {offlineCount} محاضرات محفوظة محلياً بتشفير فائق لتصفح فوري داخل المستشفى دون اتصال.
              </p>

              {/* Interactive Offline Toggle Switch */}
              <button
                type="button"
                onClick={onToggleOfflineMode}
                className="mt-3 flex items-center gap-2.5 rounded-full bg-[#050E20]/80 border border-white/[0.08] px-3 py-1.5 cursor-pointer hover:border-[#2DD4BF]/40 transition-colors"
              >
                <div
                  className={`relative h-4 w-7 rounded-full transition-colors duration-300 ${
                    offlineMode ? 'bg-[#14B8A6]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all duration-300 ${
                      offlineMode ? 'left-0.5' : 'right-0.5'
                    }`}
                  />
                </div>
                <span className="text-[10.5px] font-medium text-slate-100">
                  {offlineMode ? 'عرض الملفات المحلية فقط' : 'تفعيل وضع عدم الاتصال'}
                </span>
              </button>
            </div>

            {/* 3D Rendered Medical Book & Stethoscope */}
            <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
              <div className="pointer-events-none absolute inset-2 rounded-full bg-[#14B8A6]/15 blur-xl" />
              <img
                src="./images/3d-stethoscope-book.png"
                alt="كتاب طبي وسماعة ثلاثية الأبعاد"
                className="animate-float-3d relative h-28 w-28 object-contain blend-3d-render drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
              />
            </div>
          </div>
        </section>

        {/* Minimal Search Bar */}
        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
            strokeWidth={1.4}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث في المحاضرات، ECG، الجراحة..."
            className="w-full rounded-2xl bg-[#09152B]/80 border border-white/[0.08] pr-9 pl-3 py-2 text-[11.5px] text-slate-100 placeholder:text-slate-500 focus:border-[#14B8A6]/45 focus:outline-none transition-colors"
          />
        </div>

        {/* Category Pills */}
        <div className="phone-scroll flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[10.5px] transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-l from-[#14B8A6]/25 to-[#D4AF37]/20 border border-[#E5C158]/45 font-semibold text-[#F5E2A8] shadow-[0_4px_14px_rgba(212,175,55,0.12)]'
                    : 'bg-[#09162D]/70 border border-white/[0.06] text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Floating PDF Lecture Cards with Delicate Gold Borders */}
        <div className="space-y-3 mt-1">
          {filteredLectures.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 text-center">
              <p className="text-xs text-slate-300">لا توجد ملفات مطابقة للفلتر الحالي</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('الكل');
                  setSearchQuery('');
                  if (offlineMode) onToggleOfflineMode();
                }}
                className="mt-2 text-[11px] font-medium text-[#5EEAD4] cursor-pointer"
              >
                إعادة عرض جميع المحاضرات
              </button>
            </div>
          ) : (
            filteredLectures.map((lecture, idx) => (
              <motion.div
                key={lecture.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.35 }}
                onClick={() => setActiveLecture(lecture)}
                className="glass-card-gold group relative rounded-[22px] p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#E8C96D]/45 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  {/* Refined Thin-Outline PDF Icon */}
                  <div className="relative flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F2342] to-[#060F22] border border-[#D4AF37]/30">
                    <FileText className="h-[18px] w-[18px] text-[#E8C96D]" strokeWidth={1.3} />
                    <span className="font-latin text-[7.5px] font-bold tracking-wider text-[#5EEAD4] mt-0.5">
                      PDF
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[12.5px] font-semibold text-slate-100 leading-snug group-hover:text-[#F5E2A8] transition-colors">
                        {lecture.title}
                      </h3>
                    </div>

                    <p className="mt-0.5 truncate text-[10.5px] text-slate-400">
                      {lecture.subtitle}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[9.5px] text-slate-400">
                        <span className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[#F5E2A8]/90">
                          {lecture.category}
                        </span>
                        <span className="font-latin tabular-nums-ar">{lecture.size}</span>
                        <span>•</span>
                        <span>{lecture.pages} صفحة</span>
                      </div>

                      {/* Offline Save Toggle Pill */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLectureOffline(lecture.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] transition-all cursor-pointer ${
                          lecture.offlineReady
                            ? 'bg-[#14B8A6]/15 border border-[#14B8A6]/35 text-[#5EEAD4]'
                            : 'bg-white/[0.05] border border-white/[0.08] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lecture.offlineReady ? (
                          <>
                            <CheckCircle2 className="h-2.5 w-2.5" strokeWidth={1.6} />
                            <span>محلي</span>
                          </>
                        ) : (
                          <>
                            <CloudDownload className="h-2.5 w-2.5" strokeWidth={1.5} />
                            <span>حفظ</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Subtle reading progress bar */}
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          style={{ width: `${lecture.progress}%` }}
                          className="h-full rounded-full bg-gradient-to-l from-[#2DD4BF] to-[#E5C158]"
                        />
                      </div>
                      <span className="font-latin tabular-nums-ar text-[9.5px] text-slate-400">
                        {lecture.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>

      {/* Royal Teal Floating Action Button (FAB) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setShowAddSheet(true)}
        aria-label="إضافة ملف PDF جديد"
        className="absolute left-5 bottom-24 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-[#0B7F80] via-[#14B8A6] to-[#2DD4BF] text-[#04101F] border border-[#99F6E4]/45 shadow-[0_12px_30px_-4px_rgba(20,184,166,0.65)] cursor-pointer"
      >
        <Plus className="h-5 w-5" strokeWidth={2.2} />
      </motion.button>

      {/* In-Phone PDF Summary Preview Modal */}
      <AnimatePresence>
        {activeLecture && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-end bg-[#030712]/80 backdrop-blur-md p-3 pb-5"
            onClick={() => setActiveLecture(null)}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-gold w-full rounded-[28px] p-4"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#5EEAD4]">
                    <BookmarkCheck className="h-3 w-3" strokeWidth={1.5} />
                    معاينة ذكية • {activeLecture.offlineReady ? 'جاهز دون إنترنت' : 'سحابي'}
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-50">
                    {activeLecture.title}
                  </h3>
                  <p className="text-[11px] text-slate-400">{activeLecture.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveLecture(null)}
                  className="rounded-full bg-white/[0.06] p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="rounded-2xl bg-[#050D1E]/85 border border-[#D4AF37]/20 p-3 space-y-2 mb-3.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#F5E2A8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#E5C158]" strokeWidth={1.5} />
                  <span>أبرز النقاط السريرية المظللة</span>
                </div>
                {activeLecture.highlights.map((item, i) => (
                  <div key={i} className="flex items-start gap-2 text-[11px] text-slate-300 leading-relaxed">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2DD4BF]" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveLecture(null)}
                  className="flex-1 rounded-2xl bg-gradient-to-l from-[#14B8A6] to-[#0E9F9E] py-2.5 text-xs font-semibold text-[#04101F] shadow-[0_8px_20px_rgba(20,184,166,0.3)] cursor-pointer"
                >
                  متابعة القراءة (صفحة {Math.round((activeLecture.progress / 100) * activeLecture.pages)})
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Phone Add New PDF Bottom Sheet */}
      <AnimatePresence>
        {showAddSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex items-end bg-[#030712]/80 backdrop-blur-md p-3 pb-5"
            onClick={() => setShowAddSheet(false)}
          >
            <motion.form
              onSubmit={handleCreateLecture}
              initial={{ y: 70, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 70, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-teal w-full rounded-[28px] p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-50">إضافة ملف محاضرة PDF</h3>
                  <p className="text-[10.5px] text-slate-400">
                    أضف مراجعك لمزامنتها والعمل دون إنترنت
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSheet(false)}
                  className="rounded-full bg-white/[0.06] p-1.5 text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10.5px] text-slate-300 mb-1">عنوان المحاضرة أو المرجع</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="مثال: ملخص أمراض الغدد الصماء السريرية"
                    className="w-full rounded-xl bg-[#050E20] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2DD4BF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10.5px] text-slate-300 mb-1">الوصف / القسم</label>
                  <input
                    type="text"
                    value={newSubtitle}
                    onChange={(e) => setNewSubtitle(e.target.value)}
                    placeholder="مثال: السنة السادسة • د. ريم الشهري"
                    className="w-full rounded-xl bg-[#050E20] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#2DD4BF] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  {(['الباطنة', 'الجراحة', 'USMLE', 'الأشعة'] as LectureFile['category'][]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewCategory(cat)}
                      className={`flex-1 rounded-xl py-1.5 text-[10.5px] border transition-colors cursor-pointer ${
                        newCategory === cat
                          ? 'bg-[#14B8A6]/20 border-[#2DD4BF]/50 text-[#5EEAD4] font-semibold'
                          : 'bg-[#050E20] border-white/[0.07] text-slate-400'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between rounded-xl bg-[#050E20]/80 border border-white/[0.07] px-3 py-2 cursor-pointer">
                  <span className="text-[11px] text-slate-200 flex items-center gap-1.5">
                    <WifiOff className="h-3.5 w-3.5 text-[#2DD4BF]" strokeWidth={1.5} />
                    حفظ تلقائي للعمل دون إنترنت
                  </span>
                  <input
                    type="checkbox"
                    checked={newOffline}
                    onChange={(e) => setNewOffline(e.target.checked)}
                    className="accent-[#14B8A6] h-3.5 w-3.5"
                  />
                </label>

                <button
                  type="submit"
                  className="mt-1 w-full rounded-2xl bg-gradient-to-l from-[#14B8A6] via-[#0E9F9E] to-[#D4AF37] py-2.5 text-xs font-bold text-[#040A17] shadow-[0_10px_24px_rgba(20,184,166,0.3)] cursor-pointer"
                >
                  حفظ وإضافة للمكتبة
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
