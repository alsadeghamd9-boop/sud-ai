import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, BriefcaseMedical, LayoutGrid, Wallet } from 'lucide-react';
import { TabId } from '../types';

interface BottomNavProps {
  activeTab: TabId;
  onChange: (tab: TabId) => void;
  instanceId?: string;
}

const NAV_ITEMS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'dashboard', label: 'الرئيسية', icon: LayoutGrid },
  { id: 'library', label: 'المكتبة', icon: BookOpen },
  { id: 'finance', label: 'المالية', icon: Wallet },
  { id: 'career', label: 'المسار', icon: BriefcaseMedical },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChange,
  instanceId = 'primary',
}) => {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-4 pb-3.5 pt-6 bg-gradient-to-t from-[#040A16] via-[#040A16]/85 to-transparent">
      <nav
        aria-label="التنقل الرئيسي"
        className="pointer-events-auto glass-bottom-nav relative mx-auto flex items-center justify-between rounded-[24px] px-2 py-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className="relative flex flex-1 flex-col items-center justify-center gap-1 rounded-[18px] py-2 transition-colors duration-200 focus:outline-none cursor-pointer"
            >
              {isActive && (
                <motion.div
                  layoutId={`rabalk-nav-pill-${instanceId}`}
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-[18px] bg-gradient-to-b from-[#14B8A6]/18 via-[#0E9F9E]/10 to-[#D4AF37]/10 border border-[#14B8A6]/30 shadow-[0_0_18px_-4px_rgba(20,184,166,0.38)]"
                />
              )}

              <div className="relative z-10 flex items-center justify-center">
                <Icon
                  strokeWidth={isActive ? 1.55 : 1.25}
                  className={`h-[19px] w-[19px] transition-all duration-300 ${
                    isActive
                      ? 'text-[#5EEAD4] drop-shadow-[0_0_8px_rgba(45,212,191,0.55)]'
                      : 'text-slate-400/80 hover:text-slate-200'
                  }`}
                />
              </div>
              <span
                className={`relative z-10 text-[10px] tracking-wide transition-colors duration-200 ${
                  isActive
                    ? 'font-semibold text-[#F5E2A8]'
                    : 'font-normal text-slate-400/75'
                }`}
              >
                {item.label}
              </span>

              {isActive && (
                <span className="relative z-10 -mt-0.5 h-[2px] w-3.5 rounded-full bg-gradient-to-l from-[#14B8A6] to-[#E5C158]" />
              )}
            </button>
          );
        })}
      </nav>
      {/* iOS Home Indicator */}
      <div className="mx-auto mt-2.5 h-[4px] w-28 rounded-full bg-white/25" />
    </div>
  );
};
