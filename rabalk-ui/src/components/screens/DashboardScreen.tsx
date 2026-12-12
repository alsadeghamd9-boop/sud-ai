import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  BookOpen,
  ChevronLeft,
  Clock,
  Crown,
  Flame,
  Sparkles,
  Stethoscope,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { STUDY_PERIOD_STATS } from '../../data/mockData';
import { TabId } from '../../types';

interface DashboardScreenProps {
  onNavigate: (tab: TabId) => void;
  totalSpent: number;
  monthlyBudget: number;
  pointsBalance: number;
  offlineMode: boolean;
  lecturesCount: number;
  offlineLecturesCount: number;
  compact?: boolean;
}

type PeriodKey = keyof typeof STUDY_PERIOD_STATS;

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onNavigate,
  totalSpent,
  monthlyBudget,
  pointsBalance,
  offlineMode,
  lecturesCount,
  offlineLecturesCount,
  compact = false,
}) => {
  const [period, setPeriod] = useState<PeriodKey>('week');
  const [showNotif, setShowNotif] = useState(false);

  const stats = STUDY_PERIOD_STATS[period];
  const remainingBudget = Math.max(monthlyBudget - totalSpent, 0);
  const spentPercent = Math.min(Math.round((totalSpent / monthlyBudget) * 100), 100);

  // SVG Ring calculations
  const size = compact ? 136 : 154;
  const strokeWidth = 9.5;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (stats.percent / 100) * circumference;

  const gradId = compact ? 'studyRingGradCompact' : 'studyRingGradMain';

  return (
    <div className="phone-scroll relative h-full overflow-y-auto px-4 pt-2 pb-28">
      {/* Top Luxury Greeting Bar */}
      <header className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="relative h-10 w-10 rounded-2xl glass-card-gold flex items-center justify-center overflow-hidden p-1">
            <img
              src="./images/3d-gold-emblem.png"
              alt="شعار راحة بالك"
              className="h-full w-full object-contain blend-3d-render scale-110"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-[11px] text-slate-400">مساء الخير،</p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/30 px-1.5 py-[1px] text-[9px] font-medium text-[#F5E2A8]">
                <Crown className="h-2.5 w-2.5" strokeWidth={1.5} />
                نخبة
              </span>
            </div>
            <h1 className="text-[15px] font-semibold tracking-tight text-slate-50">
              د. سارة المنصور
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {offlineMode && (
            <div
              title="وضع عدم الاتصال مفعل"
              className="flex items-center gap-1 rounded-full bg-[#14B8A6]/15 border border-[#14B8A6]/35 px-2 py-1 text-[10px] text-[#5EEAD4]"
            >
              <WifiOff className="h-3 w-3" strokeWidth={1.5} />
              <span>محلي</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowNotif((prev) => !prev)}
            aria-label="الإشعارات"
            className="relative flex h-9 w-9 items-center justify-center rounded-2xl glass-card text-slate-200 hover:border-[#E5C158]/35 transition-colors cursor-pointer"
          >
            <Bell className="h-[17px] w-[17px]" strokeWidth={1.35} />
            <span className="absolute top-2 right-2.5 h-1.5 w-1.5 rounded-full bg-[#2DD4BF] shadow-[0_0_8px_#2DD4BF]" />
          </button>
        </div>
      </header>

      {/* Whisper-quiet Notification Popover */}
      <AnimatePresence>
        {showNotif && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            className="mb-3.5 rounded-2xl glass-card-gold p-3 text-xs"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-semibold text-[#F5E2A8] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#E5C158]" strokeWidth={1.5} />
                تنبيهاتك الذكية
              </span>
              <button
                type="button"
                onClick={() => setShowNotif(false)}
                className="text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-300">
              تم مزامنة <span className="text-[#5EEAD4] font-medium">{offlineLecturesCount} ملفات PDF</span> للعمل دون إنترنت بنجاح، واكتسبت <span className="text-[#F5E2A8] font-medium">+120 نقطة</span> لالتزامك الأسبوعي.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Study Achievement Ring Card */}
      <section className="glass-card-teal relative overflow-hidden rounded-[26px] p-4 mb-3.5">
        {/* Subtle atmospheric corner glow */}
        <div className="pointer-events-none absolute -top-12 -left-10 h-32 w-32 rounded-full bg-[#14B8A6]/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-14 -right-10 h-32 w-32 rounded-full bg-[#D4AF37]/14 blur-2xl" />

        <div className="relative z-10 flex items-center justify-between mb-3">
          <div>
            <span className="text-[10px] font-latin tracking-[0.18em] uppercase text-[#5EEAD4]/80">
              STUDY PROGRESS
            </span>
            <h2 className="text-[13.5px] font-semibold text-slate-50">
              مؤشر إنجاز الدراسة
            </h2>
          </div>

          {/* Period Pills */}
          <div className="flex items-center gap-1 rounded-full bg-[#050D1E]/75 border border-white/[0.07] p-0.5">
            {(['week', 'month', 'term'] as PeriodKey[]).map((key) => {
              const active = period === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`rounded-full px-2.5 py-1 text-[10px] transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-l from-[#0E9F9E]/80 to-[#D4AF37]/75 font-semibold text-[#040A17] shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {STUDY_PERIOD_STATS[key].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Circular Dual-Tone Gold & Royal Teal Progress Ring */}
        <div className="relative z-10 flex flex-col items-center justify-center py-1">
          <div className="relative flex items-center justify-center">
            <svg width={size} height={size} className="-rotate-90 drop-shadow-[0_0_16px_rgba(20,184,166,0.25)]">
              <defs>
                <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#2DD4BF" />
                  <stop offset="52%" stopColor="#0E9F9E" />
                  <stop offset="100%" stopColor="#E8C96D" />
                </linearGradient>
              </defs>

              {/* Concentric decorative tick ring */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius - 11}
                fill="none"
                stroke="rgba(232, 201, 109, 0.16)"
                strokeWidth="1"
                strokeDasharray="2 5"
              />

              {/* Track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="rgba(148, 163, 184, 0.12)"
                strokeWidth={strokeWidth}
              />

              {/* Animated Progress Arc */}
              <motion.circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>

            {/* Center Numeric Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <motion.span
                key={stats.percent}
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35 }}
                className="font-latin tabular-nums-ar text-[30px] font-bold leading-none gold-text-gradient"
              >
                {stats.percent}%
              </motion.span>
              <span className="mt-1 text-[10px] text-slate-300/85">
                إنجاز الخطة الطبية
              </span>
            </div>
          </div>

          <p className="mt-1.5 text-[10.5px] text-[#5EEAD4]/90 text-center">
            {stats.note}
          </p>

          {/* Compact Telemetry Row */}
          <div className="mt-3 grid w-full grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#050E20]/65 border border-white/[0.06] px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[#5EEAD4]">
                <Clock className="h-3 w-3" strokeWidth={1.4} />
                <span className="font-latin tabular-nums-ar text-xs font-semibold text-slate-100">
                  {stats.hours}
                </span>
              </div>
              <span className="text-[9.5px] text-slate-400">ساعة دراسة</span>
            </div>
            <div className="rounded-2xl bg-[#050E20]/65 border border-white/[0.06] px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[#E5C158]">
                <BookOpen className="h-3 w-3" strokeWidth={1.4} />
                <span className="font-latin tabular-nums-ar text-xs font-semibold text-slate-100">
                  {stats.modulesDone}/{stats.modulesTotal}
                </span>
              </div>
              <span className="text-[9.5px] text-slate-400">وحدة منجزة</span>
            </div>
            <div className="rounded-2xl bg-[#050E20]/65 border border-white/[0.06] px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[#F5E2A8]">
                <Flame className="h-3 w-3" strokeWidth={1.4} />
                <span className="font-latin tabular-nums-ar text-xs font-semibold text-slate-100">
                  {stats.streak} يوم
                </span>
              </div>
              <span className="text-[9.5px] text-slate-400">سلسلة التزام</span>
            </div>
          </div>
        </div>
      </section>

      {/* Personal Library Glass Card */}
      <motion.button
        type="button"
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => onNavigate('library')}
        className="glass-card-gold group relative w-full rounded-[24px] p-3.5 mb-3 text-right transition-all cursor-pointer overflow-hidden"
      >
        <div className="flex items-center gap-3">
          {/* Floating 3D Medical Book Thumbnail */}
          <div className="relative h-16 w-16 shrink-0 rounded-2xl bg-[#040B1A] border border-[#D4AF37]/25 overflow-hidden flex items-center justify-center">
            <img
              src="./images/3d-stethoscope-book.png"
              alt="المكتبة الطبية"
              className="h-[115%] w-[115%] object-cover blend-3d-render group-hover:scale-105 transition-transform duration-500"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium text-[#E8C96D]">
                المكتبة الشخصية
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#14B8A6]/15 border border-[#14B8A6]/30 px-2 py-0.5 text-[9px] text-[#5EEAD4]">
                {offlineLecturesCount} دون إنترنت
              </span>
            </div>
            <h3 className="mt-0.5 truncate text-[13px] font-semibold text-slate-100">
              تخطيط القلب السريري المتقدم — ECG
            </h3>
            <p className="text-[10.5px] text-slate-400">
              {lecturesCount} مراجع ومحاضرات PDF • آخر مراجعة منذ ساعتين
            </p>

            {/* Progress hairline */}
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                <div className="h-full w-[82%] rounded-full bg-gradient-to-l from-[#2DD4BF] to-[#E5C158]" />
              </div>
              <span className="font-latin tabular-nums-ar text-[10px] text-[#5EEAD4]">
                82%
              </span>
            </div>
          </div>

          <ChevronLeft
            className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#F5E2A8] group-hover:-translate-x-0.5 transition-all"
            strokeWidth={1.5}
          />
        </div>
      </motion.button>

      {/* Financial Budget Glass Card */}
      <motion.button
        type="button"
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.985 }}
        onClick={() => onNavigate('finance')}
        className="glass-card group relative w-full rounded-[24px] p-3.5 mb-3 text-right transition-all cursor-pointer hover:border-[#E5C158]/30"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#D4AF37]/20 to-[#0E9F9E]/15 border border-[#D4AF37]/30 text-[#F5E2A8]">
              <Wallet className="h-4 w-4" strokeWidth={1.4} />
            </div>
            <div>
              <p className="text-[10.5px] text-slate-400">الميزانية الشهرية المتبقية</p>
              <div className="flex items-baseline gap-1">
                <span className="font-latin tabular-nums-ar text-[17px] font-bold text-slate-50">
                  {remainingBudget.toLocaleString('en-US')}
                </span>
                <span className="text-[10.5px] text-[#E5C158]">ر.س</span>
              </div>
            </div>
          </div>

          <div className="text-left">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#090B10] border border-[#D4AF37]/40 px-2.5 py-1 text-[10px] font-medium text-[#F5E2A8] shadow-[0_4px_14px_rgba(212,175,55,0.16)]">
              <Sparkles className="h-2.5 w-2.5 text-[#E5C158]" strokeWidth={1.5} />
              <span className="font-latin tabular-nums-ar">
                {pointsBalance.toLocaleString('en-US')}
              </span>
              <span>نقطة</span>
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400 mb-1.5">
          <span>
            المصروف حتى الآن:{' '}
            <strong className="font-latin tabular-nums-ar text-slate-200 font-medium">
              {totalSpent.toLocaleString('en-US')} ر.س
            </strong>
          </span>
          <span className="font-latin tabular-nums-ar text-[#5EEAD4]">
            {spentPercent}% من الحد
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            style={{ width: `${spentPercent}%` }}
            className="h-full rounded-full bg-gradient-to-l from-[#E5C158] via-[#14B8A6] to-[#0E9F9E] transition-all duration-500"
          />
        </div>
      </motion.button>

      {/* Clinical Shift Minimalist Pill */}
      <div className="flex items-center justify-between rounded-2xl bg-[#0A162D]/60 border border-white/[0.06] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Stethoscope className="h-4 w-4 text-[#2DD4BF]" strokeWidth={1.35} />
          <div>
            <p className="text-[11px] font-medium text-slate-200">
              مناوبة الباطنة السريرية — جناح 4B
            </p>
            <p className="text-[10px] text-slate-400">
              غداً • 07:30 صباحاً • المستشفى الجامعي
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('career')}
          className="text-[10px] font-medium text-[#E5C158] hover:text-[#F5E2A8] transition-colors cursor-pointer"
        >
          مساري
        </button>
      </div>
    </div>
  );
};
