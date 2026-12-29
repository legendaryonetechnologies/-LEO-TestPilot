import React from 'react';
import { cn } from '../../utils/cn';

const VARIANT_CLASSES: Record<string, string> = {
  // Outcomes
  Pass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Passed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Fail: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  Failed: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  Blocked: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Skipped: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  Untested: 'bg-slate-500/10 text-slate-400 border-slate-500/25',
  Pending: 'bg-amber-500/15 text-amber-400 border-amber-500/30',

  // Priorities & Severities
  Blocker: 'bg-rose-600/20 text-rose-300 border-rose-500/40',
  Critical: 'bg-orange-500/15 text-orange-400 border-orange-500/35',
  Major: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  High: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  Medium: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  Minor: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  Low: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  Trivial: 'bg-slate-500/10 text-slate-400 border-slate-500/25',

  // Lifecycle
  Approved: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  'Signed Off': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Active: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  Completed: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Verified: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  Closed: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  'In Progress': 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'In Review': 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'In Fix': 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'Ready for Retest': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  Review: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  'Pending Review': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Planned: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  Planning: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  Draft: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  New: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  Triaged: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  Reopened: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  Rejected: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  Conditional: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Deferred: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
  Deprecated: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
  Archived: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
  Cancelled: 'bg-slate-500/15 text-slate-400 border-slate-500/25',
};

export const StatusBadge: React.FC<{ label: string; className?: string }> = ({
  label,
  className,
}) => {
  const styles =
    VARIANT_CLASSES[label] ??
    'bg-cyan-500/10 text-cyan-300 border-cyan-500/25';

  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide',
        styles,
        className
      )}
    >
      {label}
    </span>
  );
};
