import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Download,
  FileBadge2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { CvSectionItem, SpecialtyTrack } from '../../types';

interface CareerScreenProps {
  specialties: SpecialtyTrack[];
  cvSections: CvSectionItem[];
  onToggleMilestone: (trackId: string, milestoneId: string) => void;
  onToggleCvSection: (sectionId: string) => void;
}

const CV_TEMPLATES = ['نموذج ERAS', 'الزمالة البريطانية', 'ملف الامتياز'];

export const CareerScreen: React.FC<CareerScreenProps> = ({
  specialties,
  cvSections,
  onToggleMilestone,
  onToggleCvSection,
}) => {
  const [expandedTrackId, setExpandedTrackId] = useState<string>('usmle');
  const [showCvModal, setShowCvModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(CV_TEMPLATES[0]);
  const [exportedToast, setExportedToast] = useState(false);

  const enabledCvCount = cvSections.filter((s) => s.enabled).length;
  const cvReadiness = Math.min(68 + enabledCvCount * 6, 98);

  const handleExportCv = () => {
    setExportedToast(true);
    setTimeout(() => setExportedToast(false), 2600);
  };

  return (
    <div className="relative h-full">
      <div className="phone-scroll h-full overflow-y-auto px-4 pt-2 pb-28">
        {/* Institutional Header */}
        <header className="flex items-center justify-between mb-3.5">
          <div>
            <span className="text-[10px] font-latin tracking-[0.18em] uppercase text-[#E5C158]/80">
              CAREER &amp; EXECUTIVE CV
            </span>
            <h1 className="text-[17px] font-bold text-slate-50 tracking-tight">
              المستقبل المهني والزمالات
            </h1>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-[#09162D] border border-[#D4AF37]/30 px-2.5 py-1 text-[10px] text-[#F5E2A8]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E5C158]" strokeWidth={1.5} />
            <span>موثق</span>
          </span>
        </header>

        {/* Hero 3D Glass Briefcase & Gold Graduation Cap Pedestal Card */}
        <section className="glass-card-gold relative overflow-hidden rounded-[26px] p-4 mb-3.5">
          <div className="pointer-events-none absolute -top-12 -left-10 h-32 w-32 rounded-full bg-[#D4AF37]/16 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-[#14B8A6]/14 blur-2xl" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37]/14 border border-[#D4AF37]/35 px-2.5 py-0.5 text-[9.5px] font-medium text-[#F5E2A8] mb-2">
                <Award className="h-3 w-3" strokeWidth={1.5} />
                <span>ملف مؤسسي راقٍ</span>
              </div>

              <h2 className="text-[14px] font-semibold text-slate-50 leading-snug">
                جاهزية التقديم للزمالات الدولية
              </h2>
              <p className="mt-1 text-[10.5px] text-slate-300/85 leading-relaxed">
                سيرتك الذاتية ومساراتك الأكاديمية مصممة وفق معايير المستشفيات العالمية.
              </p>

              <div className="mt-3 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${cvReadiness}%` }}
                    transition={{ duration: 0.7 }}
                    className="h-full rounded-full bg-gradient-to-l from-[#F5E2A8] via-[#E5C158] to-[#14B8A6]"
                  />
                </div>
                <span className="font-latin tabular-nums-ar text-[11px] font-bold gold-text-gradient">
                  {cvReadiness}%
                </span>
              </div>
            </div>

            {/* 3D Rendered Glass Briefcase & Brushed Gold Graduation Cap */}
            <div className="relative h-28 w-28 shrink-0 flex items-center justify-center">
              <div className="pointer-events-none absolute inset-1 rounded-full bg-[#D4AF37]/12 blur-xl" />
              <img
                src="./images/3d-graduation-briefcase.png"
                alt="حقيبة عمل زجاجية وقبعة تخرج ذهبية ثلاثية الأبعاد"
                className="animate-float-3d relative h-28 w-28 object-contain blend-3d-render drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
              />
            </div>
          </div>
        </section>

        {/* Executive CV Builder Card */}
        <section className="glass-card relative overflow-hidden rounded-[24px] p-4 mb-4 border border-white/[0.09]">
          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D4AF37]/20 to-[#0B1B36] border border-[#D4AF37]/35 text-[#F5E2A8]">
                <FileBadge2 className="h-5 w-5" strokeWidth={1.35} />
              </div>
              <div>
                <h3 className="text-[13.5px] font-semibold text-slate-50">
                  بناء السيرة الذاتية الطبية
                </h3>
                <p className="font-latin text-[10px] tracking-wider text-[#5EEAD4]/85">
                  MEDICAL CV BUILDER • ATS READY
                </p>
              </div>
            </div>

            <span className="rounded-lg bg-white/[0.05] px-2 py-0.5 font-latin text-[9.5px] text-slate-300">
              {enabledCvCount}/5 أقسام
            </span>
          </div>

          {/* Template selector pills */}
          <div className="flex items-center gap-1.5 mb-3">
            {CV_TEMPLATES.map((tpl) => {
              const active = selectedTemplate === tpl;
              return (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setSelectedTemplate(tpl)}
                  className={`flex-1 rounded-xl py-1.5 text-[10px] transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37]/16 border border-[#E5C158]/45 font-semibold text-[#F5E2A8]'
                      : 'bg-[#050E20]/70 border border-white/[0.06] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tpl}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCvModal(true)}
            className="w-full rounded-2xl bg-gradient-to-l from-[#E8C96D] via-[#D4AF37] to-[#B68C24] py-2.5 text-[11.5px] font-bold text-[#070B14] shadow-[0_10px_24px_rgba(212,175,55,0.28)] hover:brightness-105 transition-all cursor-pointer"
          >
            تخصيص ومعاينة السيرة الذاتية ({selectedTemplate})
          </button>
        </section>

        {/* Specialty Pathways Section (USMLE, MRCP, SMLE) */}
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <div className="flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-[#2DD4BF]" strokeWidth={1.4} />
            <h2 className="text-[13px] font-semibold text-slate-100">
              مسارات التخصص والزمالات
            </h2>
          </div>
          <span className="font-latin text-[10px] text-slate-400">
            USMLE • MRCP • SMLE
          </span>
        </div>

        <div className="space-y-2.5">
          {specialties.map((track) => {
            const doneCount = track.milestones.filter((m) => m.done).length;
            const percent = Math.round((doneCount / track.milestones.length) * 100);
            const isExpanded = expandedTrackId === track.id;

            const accentBadge =
              track.accent === 'gold'
                ? 'bg-[#D4AF37]/15 border-[#E5C158]/40 text-[#F5E2A8]'
                : track.accent === 'teal'
                ? 'bg-[#14B8A6]/15 border-[#2DD4BF]/40 text-[#5EEAD4]'
                : 'bg-sky-400/15 border-sky-300/35 text-sky-200';

            const accentBar =
              track.accent === 'gold'
                ? 'from-[#F5E2A8] to-[#C29527]'
                : track.accent === 'teal'
                ? 'from-[#5EEAD4] to-[#0E9F9E]'
                : 'from-sky-300 to-[#14B8A6]';

            return (
              <div
                key={track.id}
                className={`rounded-[22px] transition-all overflow-hidden ${
                  track.accent === 'gold' ? 'glass-card-gold' : 'glass-card-teal'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTrackId((prev) => (prev === track.id ? '' : track.id))
                  }
                  className="w-full p-3.5 text-right cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-lg border px-2 py-0.5 font-latin text-[10px] font-bold tracking-wider ${accentBadge}`}
                        >
                          {track.code}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {track.nextExam}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-[13px] font-semibold text-slate-50">
                        {track.title}
                      </h3>
                      <p className="font-latin text-[10px] text-slate-400 mt-0.5">
                        {track.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="font-latin tabular-nums-ar text-sm font-bold text-slate-100">
                        {percent}%
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${
                          isExpanded ? 'rotate-180 text-[#F5E2A8]' : ''
                        }`}
                        strokeWidth={1.5}
                      />
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <motion.div
                      animate={{ width: `${percent}%` }}
                      transition={{ duration: 0.45 }}
                      className={`h-full rounded-full bg-gradient-to-l ${accentBar}`}
                    />
                  </div>
                </button>

                {/* Interactive Milestones Checklist */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-white/[0.07] bg-[#040B1A]/55 px-3.5 py-2.5 space-y-1.5">
                        {track.milestones.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onToggleMilestone(track.id, m.id)}
                            className="flex w-full items-center gap-2 rounded-xl py-1 text-right hover:bg-white/[0.03] px-1.5 transition-colors cursor-pointer"
                          >
                            {m.done ? (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-[#2DD4BF]"
                                strokeWidth={1.6}
                              />
                            ) : (
                              <Circle
                                className="h-4 w-4 shrink-0 text-slate-500"
                                strokeWidth={1.4}
                              />
                            )}
                            <span
                              className={`text-[11px] leading-snug ${
                                m.done
                                  ? 'text-slate-300 line-through decoration-[#2DD4BF]/45'
                                  : 'text-slate-100'
                              }`}
                            >
                              {m.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>

      {/* Luxury Medical CV Builder & Preview Modal */}
      <AnimatePresence>
        {showCvModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCvModal(false)}
            className="absolute inset-0 z-40 flex items-end bg-[#030712]/84 backdrop-blur-md p-3 pb-5"
          >
            <motion.div
              initial={{ y: 70, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 70, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-gold w-full rounded-[28px] p-4"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] text-[#E5C158]">
                    <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                    {selectedTemplate} • تنسيق دولي فاخر
                  </span>
                  <h3 className="text-sm font-bold text-slate-50 mt-0.5">
                    أقسام السيرة الذاتية — د. سارة المنصور
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCvModal(false)}
                  className="rounded-full bg-white/[0.06] p-1.5 text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-2 mb-3.5 max-h-[260px] overflow-y-auto phone-scroll">
                {cvSections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => onToggleCvSection(sec.id)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-right border transition-all cursor-pointer ${
                      sec.enabled
                        ? 'bg-[#08152C] border-[#2DD4BF]/35'
                        : 'bg-[#050C1B]/70 border-white/[0.06] opacity-65'
                    }`}
                  >
                    <div>
                      <p className="text-[11.5px] font-semibold text-slate-100">
                        {sec.title}
                      </p>
                      <p className="text-[10px] text-[#E5C158]/85 mt-0.5">
                        {sec.countLabel}
                      </p>
                    </div>
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        sec.enabled
                          ? 'bg-[#14B8A6] border-[#5EEAD4] text-[#040A17]'
                          : 'border-slate-600 text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3" strokeWidth={2.5} />
                    </div>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportCv}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#E8C96D] via-[#D4AF37] to-[#14B8A6] py-2.5 text-xs font-bold text-[#040A17] shadow-[0_10px_24px_rgba(212,175,55,0.3)] cursor-pointer"
              >
                {exportedToast ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2.2} />
                    <span>تم تصدير السيرة بصيغة PDF عالية الدقة</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" strokeWidth={2} />
                    <span>تصدير السيرة الذاتية (PDF فاخر)</span>
                  </>
                )}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
