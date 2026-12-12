import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Gift,
  Plus,
  Sparkles,
  TrendingDown,
  Wifi,
  X,
} from 'lucide-react';
import { REWARD_PERKS } from '../../data/mockData';
import { ExpenseSlice } from '../../types';

interface FinanceScreenProps {
  expenses: ExpenseSlice[];
  monthlyBudget: number;
  pointsBalance: number;
  onAddExpense: (categoryId: string, amount: number) => void;
  onRedeemPoints: (pointsCost: number) => void;
  chartIdPrefix?: string;
}

export const FinanceScreen: React.FC<FinanceScreenProps> = ({
  expenses,
  monthlyBudget,
  pointsBalance,
  onAddExpense,
  onRedeemPoints,
  chartIdPrefix = 'main',
}) => {
  const [selectedSliceId, setSelectedSliceId] = useState<string | null>(null);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [redeemedIds, setRedeemedIds] = useState<string[]>([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState<string>(expenses[0]?.id || 'exp-books');
  const [expenseAmount, setExpenseAmount] = useState('120');

  const totalSpent = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );

  const savingsRemaining = Math.max(monthlyBudget - totalSpent, 0);

  const selectedSlice = useMemo(
    () => expenses.find((e) => e.id === selectedSliceId) || null,
    [expenses, selectedSliceId]
  );

  // Build SVG Donut geometry cleanly
  const size = 178;
  const strokeWidth = 17;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const gapPx = 5.5;

  const slicesGeometry = useMemo(() => {
    let accumulatedRatio = 0;
    return expenses.map((slice) => {
      const ratio = totalSpent > 0 ? slice.amount / totalSpent : 0;
      const arcLength = Math.max(ratio * circumference - gapPx, 4);
      const offset = -accumulatedRatio * circumference;
      accumulatedRatio += ratio;
      return {
        ...slice,
        percent: totalSpent > 0 ? Math.round(ratio * 100) : 0,
        arcLength,
        offset,
      };
    });
  }, [expenses, totalSpent, circumference]);

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(expenseAmount);
    if (!Number.isFinite(num) || num <= 0) return;
    onAddExpense(expenseCategory, Math.round(num));
    setExpenseAmount('120');
    setShowAddExpense(false);
  };

  const handleRedeem = (perkId: string, cost: number) => {
    if (pointsBalance < cost || redeemedIds.includes(perkId)) return;
    onRedeemPoints(cost);
    setRedeemedIds((prev) => [...prev, perkId]);
  };

  return (
    <div className="relative h-full">
      <div className="phone-scroll h-full overflow-y-auto px-4 pt-2 pb-28">
        {/* Header */}
        <header className="flex items-center justify-between mb-3.5">
          <div>
            <span className="text-[10px] font-latin tracking-[0.18em] uppercase text-[#E5C158]/80">
              FINANCE &amp; REWARDS
            </span>
            <h1 className="text-[17px] font-bold text-slate-50 tracking-tight">
              المال والتوفير الذكي
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setShowAddExpense(true)}
            className="inline-flex items-center gap-1 rounded-full bg-[#14B8A6]/15 border border-[#2DD4BF]/35 px-3 py-1.5 text-[10.5px] font-medium text-[#5EEAD4] hover:bg-[#14B8A6]/25 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>مصروف</span>
          </button>
        </header>

        {/* Luxury Matte Black & Gold Credit-Style RABALK Points Card */}
        <motion.section
          whileHover={{ y: -2 }}
          transition={{ duration: 0.3 }}
          className="matte-black-gold-card card-sheen relative overflow-hidden rounded-[26px] p-4.5 mb-4"
        >
          {/* Delicate engraved gold micro-grid accent */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, #E5C158 1px, transparent 0)',
              backgroundSize: '18px 18px',
            }}
          />

          {/* Top Row: Brand Wordmark & Tier */}
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-[#05080F] border border-[#D4AF37]/40 p-0.5 flex items-center justify-center">
                <img
                  src="./images/3d-gold-emblem.png"
                  alt="RABALK"
                  className="h-full w-full object-contain blend-3d-render"
                />
              </div>
              <div>
                <p className="font-latin text-[12px] font-bold tracking-[0.22em] gold-text-gradient leading-none">
                  RABALK
                </p>
                <p className="text-[9.5px] text-[#E5C158]/80 mt-0.5">
                  نقاط راحة بالك
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/35 px-2 py-0.5 font-latin text-[8.5px] font-semibold tracking-[0.14em] text-[#F5E2A8]">
                GOLD ELITE
              </span>
              <Wifi className="h-3.5 w-3.5 rotate-90 text-[#E5C158]/70" strokeWidth={1.5} />
            </div>
          </div>

          {/* Middle Row: Brushed Gold EMV Chip + Points Balance */}
          <div className="relative z-10 flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] text-slate-400">الرصيد المتاح للاستبدال</p>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="font-latin tabular-nums-ar text-[28px] font-bold tracking-tight gold-text-gradient leading-none">
                  {pointsBalance.toLocaleString('en-US')}
                </span>
                <span className="text-[11px] font-medium text-[#F5E2A8]/90">
                  نقطة
                </span>
              </div>
            </div>

            {/* Brushed Gold EMV Metallic Chip */}
            <div className="relative h-8 w-11 rounded-lg bg-gradient-to-br from-[#F7E5A8] via-[#CFA43A] to-[#8C6818] p-[1px] shadow-[0_4px_14px_rgba(212,175,55,0.28)]">
              <div className="h-full w-full rounded-[7px] bg-gradient-to-tr from-[#B68923] via-[#E8C96D] to-[#F8EBB8] relative overflow-hidden">
                <div className="absolute inset-x-0 top-1/2 h-[0.75px] bg-[#5C410B]/55" />
                <div className="absolute inset-y-0 left-1/3 w-[0.75px] bg-[#5C410B]/55" />
                <div className="absolute inset-y-0 right-1/3 w-[0.75px] bg-[#5C410B]/55" />
                <div className="absolute left-1/3 right-1/3 top-1.5 bottom-1.5 border border-[#5C410B]/45 rounded-[2px]" />
              </div>
            </div>
          </div>

          {/* Bottom Row: Masked Number & Redeem CTA */}
          <div className="relative z-10 flex items-center justify-between pt-2.5 border-t border-[#D4AF37]/15">
            <div dir="ltr" className="text-left">
              <p className="font-latin text-[10px] tracking-[0.2em] text-slate-300/80">
                •••• •••• •••• 8492
              </p>
              <p className="font-latin text-[8.5px] tracking-[0.14em] text-[#E5C158]/70 uppercase mt-0.5">
                DR. SARA AL-MANSOUR
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowRedeemModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-[#E8C96D] to-[#C29527] px-3 py-1.5 text-[10.5px] font-bold text-[#090B10] shadow-[0_6px_18px_rgba(212,175,55,0.35)] hover:brightness-110 transition-all cursor-pointer"
            >
              <Gift className="h-3 w-3" strokeWidth={2} />
              <span>استبدال</span>
            </button>
          </div>
        </motion.section>

        {/* Budget Overview Mini Bar */}
        <div className="grid grid-cols-2 gap-2.5 mb-3.5">
          <div className="glass-card rounded-2xl p-3">
            <span className="text-[10px] text-slate-400">المتبقي من الميزانية</span>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-latin tabular-nums-ar text-[16px] font-bold text-[#5EEAD4]">
                {savingsRemaining.toLocaleString('en-US')}
              </span>
              <span className="text-[10px] text-slate-400">ر.س</span>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400">التوفير الذكي</span>
              <TrendingDown className="h-3.5 w-3.5 text-[#E5C158]" strokeWidth={1.5} />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-latin tabular-nums-ar text-[16px] font-bold text-[#F5E2A8]">
                +18%
              </span>
              <span className="text-[9.5px] text-slate-400">عن الشهر الماضي</span>
            </div>
          </div>
        </div>

        {/* Royal Teal & Gold Donut Chart Card */}
        <section className="glass-card-gold rounded-[26px] p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-[13.5px] font-semibold text-slate-50">
                تحليل مصروفات الطالب
              </h2>
              <p className="text-[10px] text-slate-400">
                اضغط على أي قطاع لاستعراض التفاصيل
              </p>
            </div>
            {selectedSlice && (
              <button
                type="button"
                onClick={() => setSelectedSliceId(null)}
                className="text-[10px] text-[#5EEAD4] hover:underline cursor-pointer"
              >
                عرض الكل
              </button>
            )}
          </div>

          {/* Interactive SVG Donut Chart */}
          <div className="relative flex items-center justify-center my-2">
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="-rotate-90 drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)]"
            >
              <defs>
                {slicesGeometry.map((s) => (
                  <linearGradient
                    key={s.id}
                    id={`donut-${chartIdPrefix}-${s.id}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={s.colorStart} />
                    <stop offset="100%" stopColor={s.colorEnd} />
                  </linearGradient>
                ))}
              </defs>

              {/* Ambient base track */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.05)"
                strokeWidth={strokeWidth}
              />

              {/* Concentric thin champagne gold inner guide */}
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius - 16}
                fill="none"
                stroke="rgba(212, 175, 55, 0.14)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />

              {/* Segments */}
              {slicesGeometry.map((slice) => {
                const isSelected = selectedSliceId === slice.id;
                const dimmed = selectedSliceId !== null && !isSelected;
                return (
                  <motion.circle
                    key={slice.id}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={`url(#donut-${chartIdPrefix}-${slice.id})`}
                    strokeWidth={isSelected ? strokeWidth + 3.5 : strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={`${slice.arcLength} ${circumference}`}
                    strokeDashoffset={slice.offset}
                    opacity={dimmed ? 0.35 : 1}
                    onClick={() =>
                      setSelectedSliceId((prev) => (prev === slice.id ? null : slice.id))
                    }
                    className="cursor-pointer transition-all duration-300"
                  />
                );
              })}
            </svg>

            {/* Center Donut Metric */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[9.5px] text-slate-400 truncate max-w-[100px]">
                {selectedSlice ? selectedSlice.label : 'إجمالي المصروف'}
              </span>
              <span className="mt-0.5 font-latin tabular-nums-ar text-[22px] font-bold text-slate-50 leading-none">
                {(selectedSlice ? selectedSlice.amount : totalSpent).toLocaleString('en-US')}
              </span>
              <span className="mt-1 text-[10px] font-medium text-[#E5C158]">
                {selectedSlice
                  ? `${Math.round((selectedSlice.amount / totalSpent) * 100)}% • ر.س`
                  : 'ريال سعودي'}
              </span>
            </div>
          </div>

          {/* Interactive Legend Breakdown */}
          <div className="mt-3 space-y-2">
            {slicesGeometry.map((slice) => {
              const isSelected = selectedSliceId === slice.id;
              return (
                <button
                  key={slice.id}
                  type="button"
                  onClick={() =>
                    setSelectedSliceId((prev) => (prev === slice.id ? null : slice.id))
                  }
                  className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.08] border border-[#E5C158]/35'
                      : 'bg-[#050E20]/55 border border-white/[0.04] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: slice.dotColor }}
                      className="h-2.5 w-2.5 rounded-full shadow-[0_0_8px_currentColor]"
                    />
                    <span className="text-[11px] font-medium text-slate-200">
                      {slice.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="font-latin tabular-nums-ar text-[11px] font-semibold text-slate-100">
                      {slice.amount} ر.س
                    </span>
                    <span className="w-8 text-left font-latin tabular-nums-ar text-[10px] text-[#5EEAD4]">
                      {slice.percent}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Rewards Redemption Modal */}
      <AnimatePresence>
        {showRedeemModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowRedeemModal(false)}
            className="absolute inset-0 z-40 flex items-end bg-[#030712]/82 backdrop-blur-md p-3 pb-5"
          >
            <motion.div
              initial={{ y: 65, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 65, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-gold w-full rounded-[28px] p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[10px] text-[#E5C158] flex items-center gap-1">
                    <Sparkles className="h-3 w-3" strokeWidth={1.5} />
                    مزايا نخبة راحة بالك
                  </span>
                  <h3 className="text-sm font-bold text-slate-50">
                    استبدال نقاطك الطبية
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRedeemModal(false)}
                  className="rounded-full bg-white/[0.06] p-1.5 text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-2.5 mb-2">
                {REWARD_PERKS.map((perk) => {
                  const isRedeemed = redeemedIds.includes(perk.id);
                  const canAfford = pointsBalance >= perk.points;
                  return (
                    <div
                      key={perk.id}
                      className="rounded-2xl bg-[#050E20]/85 border border-white/[0.07] p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="inline-block rounded-full bg-[#D4AF37]/15 px-2 py-0.5 text-[9px] text-[#F5E2A8] mb-1">
                          {perk.tag}
                        </span>
                        <p className="text-[11.5px] font-semibold text-slate-100 leading-snug">
                          {perk.title}
                        </p>
                        <p className="text-[10px] text-slate-400">{perk.partner}</p>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford || isRedeemed}
                        onClick={() => handleRedeem(perk.id, perk.points)}
                        className={`shrink-0 rounded-xl px-2.5 py-2 text-[10px] font-bold transition-all cursor-pointer ${
                          isRedeemed
                            ? 'bg-[#14B8A6]/20 border border-[#2DD4BF]/40 text-[#5EEAD4]'
                            : canAfford
                            ? 'bg-gradient-to-l from-[#E8C96D] to-[#C29527] text-[#090B10]'
                            : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isRedeemed ? (
                          <span className="flex items-center gap-1">
                            <Check className="h-3 w-3" /> تم
                          </span>
                        ) : (
                          <span className="font-latin tabular-nums-ar">
                            {perk.points.toLocaleString('en-US')} نقطة
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Add Expense Sheet */}
      <AnimatePresence>
        {showAddExpense && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddExpense(false)}
            className="absolute inset-0 z-40 flex items-end bg-[#030712]/82 backdrop-blur-md p-3 pb-5"
          >
            <motion.form
              onSubmit={handleExpenseSubmit}
              initial={{ y: 65, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 65, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card-teal w-full rounded-[28px] p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-50">تسجيل مصروف جديد</h3>
                <button
                  type="button"
                  onClick={() => setShowAddExpense(false)}
                  className="rounded-full bg-white/[0.06] p-1.5 text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[10.5px] text-slate-300 mb-1">الفئة</label>
                  <select
                    value={expenseCategory}
                    onChange={(e) => setExpenseCategory(e.target.value)}
                    className="w-full rounded-xl bg-[#050E20] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#2DD4BF] focus:outline-none"
                  >
                    {expenses.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10.5px] text-slate-300 mb-1">المبلغ (ريال سعودي)</label>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    required
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    className="w-full rounded-xl bg-[#050E20] border border-white/10 px-3 py-2 text-xs font-latin text-white focus:border-[#2DD4BF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="mt-1 w-full rounded-2xl bg-gradient-to-l from-[#14B8A6] to-[#E5C158] py-2.5 text-xs font-bold text-[#040A17] cursor-pointer"
                >
                  تحديث الميزانية والرسم البياني
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
