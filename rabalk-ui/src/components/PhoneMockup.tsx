import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';

interface PhoneMockupProps {
  children: React.ReactNode;
  offlineMode?: boolean;
  compact?: boolean;
  label?: string;
  sublabel?: string;
  onSelect?: () => void;
  isHighlighted?: boolean;
}

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  children,
  offlineMode = false,
  compact = false,
  label,
  sublabel,
  onSelect,
  isHighlighted = false,
}) => {
  return (
    <div className="flex flex-col items-center">
      <div
        onClick={onSelect}
        className={`relative select-none transition-all duration-500 ${
          onSelect ? 'cursor-pointer group' : ''
        } ${
          compact
            ? 'w-[310px] sm:w-[320px] hover:-translate-y-2'
            : 'w-[356px] sm:w-[378px]'
        }`}
      >
        {/* Soft studio halo beneath & behind device */}
        <div
          className={`pointer-events-none absolute -inset-4 rounded-[62px] blur-3xl transition-opacity duration-500 ${
            isHighlighted
              ? 'opacity-70 bg-gradient-to-tr from-[#D4AF37]/20 via-[#0E9F9E]/20 to-transparent'
              : 'opacity-45 bg-gradient-to-tr from-[#0E9F9E]/16 via-transparent to-[#D4AF37]/14 group-hover:opacity-70'
          }`}
        />

        {/* Metallic Side Hardware Buttons */}
        <div className="pointer-events-none absolute -left-[3px] top-[118px] h-7 w-[3px] rounded-l-sm bg-gradient-to-b from-[#334155] via-[#E5C158]/40 to-[#1E293B]" />
        <div className="pointer-events-none absolute -left-[3px] top-[160px] h-12 w-[3px] rounded-l-sm bg-gradient-to-b from-[#334155] via-[#94A3B8]/40 to-[#1E293B]" />
        <div className="pointer-events-none absolute -left-[3px] top-[218px] h-12 w-[3px] rounded-l-sm bg-gradient-to-b from-[#334155] via-[#94A3B8]/40 to-[#1E293B]" />
        <div className="pointer-events-none absolute -right-[3px] top-[178px] h-16 w-[3px] rounded-r-sm bg-gradient-to-b from-[#334155] via-[#E5C158]/45 to-[#1E293B]" />

        {/* Titanium Obsidian Chassis */}
        <div
          className={`iphone-chassis relative rounded-[54px] p-[10px] ${
            isHighlighted ? 'ring-1 ring-[#E5C158]/45' : ''
          }`}
        >
          {/* Inner Bezel */}
          <div
            className={`iphone-inner-screen relative overflow-hidden rounded-[44px] border border-white/[0.06] flex flex-col ${
              compact ? 'h-[660px]' : 'h-[760px] sm:h-[780px]'
            }`}
          >
            {/* Subtle Glass Top Screen Glint */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-24 bg-gradient-to-b from-white/[0.035] to-transparent" />

            {/* iOS Status Bar + Dynamic Island */}
            <div className="relative z-40 flex items-center justify-between px-6 pt-3 pb-2 shrink-0" dir="ltr">
              {/* Time */}
              <span className="font-latin text-[12px] font-semibold tracking-tight text-slate-100/95">
                9:41
              </span>

              {/* Dynamic Island */}
              <div className="absolute left-1/2 top-2.5 -translate-x-1/2 flex items-center justify-end px-2.5 h-[24px] w-[96px] rounded-full bg-[#02050B] border border-white/[0.06] shadow-inner">
                <div className="h-2.5 w-2.5 rounded-full bg-[#0B1730] ring-1 ring-cyan-400/20 flex items-center justify-center">
                  <div className="h-1 w-1 rounded-full bg-cyan-300/40" />
                </div>
              </div>

              {/* Status Icons */}
              <div className="flex items-center gap-1.5 text-slate-100/90">
                {/* Signal bars */}
                <div className="flex items-end gap-[1.5px] h-2.5">
                  <span className="w-[2px] h-1 rounded-full bg-slate-200/90" />
                  <span className="w-[2px] h-1.5 rounded-full bg-slate-200/90" />
                  <span className="w-[2px] h-2 rounded-full bg-slate-200/90" />
                  <span className="w-[2px] h-2.5 rounded-full bg-slate-200/90" />
                </div>

                {offlineMode ? (
                  <WifiOff className="h-3 w-3 text-[#2DD4BF]" strokeWidth={1.8} />
                ) : (
                  <Wifi className="h-3 w-3 text-slate-200/90" strokeWidth={1.8} />
                )}

                {/* Battery */}
                <div className="flex items-center gap-[1.5px]">
                  <div className="h-[10px] w-[19px] rounded-[3px] border border-slate-200/60 p-[1.5px] flex items-center">
                    <div className="h-full w-[82%] rounded-[1.5px] bg-gradient-to-r from-[#14B8A6] to-[#E5C158]" />
                  </div>
                  <div className="h-1 w-[1.5px] rounded-r-sm bg-slate-200/60" />
                </div>
              </div>
            </div>

            {/* Active Mobile App Content Area */}
            <div className="relative flex-1 overflow-hidden" dir="rtl">
              {children}
            </div>
          </div>
        </div>
      </div>

      {/* Optional Studio Caption under each phone in Behance Gallery Mode */}
      {label && (
        <div className="mt-5 text-center">
          <p className="text-sm font-semibold text-slate-100 tracking-wide">
            {label}
          </p>
          {sublabel && (
            <p className="mt-0.5 text-[11px] font-latin tracking-wider text-[#E5C158]/80 uppercase">
              {sublabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
