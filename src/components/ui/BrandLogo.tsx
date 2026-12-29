import React, { useState } from 'react';
import { cn } from '../../utils/cn';

export const BrandLogo: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {!failed ? (
        <img
          src="/logo.png"
          alt="Legendary One logo"
          onError={() => setFailed(true)}
          className="h-8 w-8 shrink-0 rounded-lg object-contain bg-white/95 p-0.5"
        />
      ) : (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-violet-500 text-xs font-bold text-slate-950">
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="font-display truncate text-sm font-bold tracking-tight text-white">
            LEO TestPilot
          </div>
          <div className="truncate text-[10px] font-medium tracking-wide text-cyan-300/80">
            QA &amp; Release Suite
          </div>
        </div>
      )}
    </div>
  );
};
