import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div
    className="flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center"
    style={{ borderColor: 'var(--border-strong)' }}
  >
    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/10 text-cyan-400">
      <Inbox className="h-5 w-5" />
    </div>
    <h3 className="text-sm font-semibold">{title}</h3>
    <p className="mt-1 max-w-sm text-xs" style={{ color: 'var(--text-secondary)' }}>
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
