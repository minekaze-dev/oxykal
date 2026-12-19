import React from 'react';

interface OxygenLogoProps {
  compact?: boolean;
  subtitle?: string;
}

export const OxygenLogo: React.FC<OxygenLogoProps> = ({
  compact = false,
  subtitle = 'E-REGISTRATION',
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`flex items-center justify-center rounded-lg bg-[#F36B21] text-white shrink-0 ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none">
          <circle cx="16" cy="16" r="9.5" stroke="currentColor" strokeWidth="3.5" />
          <circle cx="16" cy="16" r="3" fill="#269B63" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      </div>
      <div className="leading-none">
        <div className="flex items-baseline gap-1.5">
          <span className="text-base font-bold tracking-tight text-[#202124]">
            OXYGEN<span className="text-[#F36B21]">.ID</span>
          </span>
        </div>
        {subtitle && (
          <div className="text-[10px] font-semibold tracking-wider text-[#269B63] mt-0.5">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
