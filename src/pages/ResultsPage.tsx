import React, { useMemo, useState } from 'react';
import { Search, Download, Eye } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { filterByProject } from '../domain/metrics';
import { downloadCSV } from '../utils/export';
import { formatDateTime } from '../utils/cn';
import type { ResultRecord } from '../types/domain';

export const ResultsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [testerFilter, setTesterFilter] = useState('ALL');
  const [detail, setDetail] = useState<ResultRecord | null>(null);

  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const results = useTestPilotStore((s) => s.results);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const staff = useTestPilotStore((s) => s.staff);
  const addToast = useTestPilotStore((s) => s.addToast);

  const scoped = useMemo(() => filterByProject(results, projectFilter).filter((r) => !r.archived), [results, projectFilter]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const runMap = useMemo(() => new Map(testRuns.map((r) => [r.id, r])), [testRuns]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((r) => {
      if (outcomeFilter !== 'ALL' && r.outcome !== outcomeFilter) return false;
      if (testerFilter !== 'ALL' && r.testerId !== testerFilter) return false;
      if (q && !(r.refCode.toLowerCase().includes(q) || r.caseId.toLowerCase().includes(q) || r.actualResultNote.toLowerCase().includes(q) || r.evidenceNote.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scoped, outcomeFilter, testerFilter, search]);

  const counts = useMemo(() => {
    const c = { Pass: 0, Fail: 0, Blocked: 0, Skipped: 0 };
    for (const r of filtered) c[r.outcome]++;
    return c;
  }, [filtered]);

  const handleExport = () => {
    downloadCSV(
      'leo-testpilot-results.csv',
      ['Result Ref', 'Run', 'Case ID', 'Version', 'Outcome', 'Actual Note', 'Evidence Note', 'Tester', 'Minutes', 'Recorded At'],
      filtered.map((r) => [
        r.refCode,
        runMap.get(r.runId)?.refCode ?? r.runId,
        r.caseId,
        `v${r.caseVersion}`,
        r.outcome,
        r.actualResultNote,
        r.evidenceNote,
        staffMap.get(r.testerId)?.name ?? r.testerId,
        r.durationMinutes,
        formatDateTime(r.recordedAt),
      ])
    );
    addToast('Results CSV exported', 'success', `${filtered.length} local evidence records exported.`);
  };

  return (
    <div>
      <PageHeader
        title="Result Records & Evidence"
        description="Manually logged local execution outcomes and evidence notes. No external CI runner claims are made."
        actions={
          <button
            type="button"
            onClick={handleExport}
            className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          { label: 'Pass', value: counts.Pass, color: 'text-emerald-400' },
          { label: 'Fail', value: counts.Fail, color: 'text-rose-400' },
          { label: 'Blocked', value: counts.Blocked, color: 'text-amber-400' },
          { label: 'Skipped', value: counts.Skipped, color: 'text-slate-300' },
        ]).map((kpi) => (
          <div key={kpi.label} className="surface-card rounded-xl p-3.5">
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{kpi.label} (Filtered)</div>
            <div className={`mt-1 font-display text-2xl font-bold tabular-nums ${kpi.color}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="surface-card mb-4 flex flex-wrap items-center gap-2 rounded-xl p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search results or evidence..."
            className="surface-input rounded-lg py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        <select value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
          <option value="ALL">All Outcomes</option>
          {['Pass', 'Fail', 'Blocked', 'Skipped'].map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <select value={testerFilter} onChange={(e) => setTesterFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
          <option value="ALL">All Testers</option>
          {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No result records found" description="Record results inside Test Plans & Runs to populate evidence logs." />
      ) : (
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Run / Case Snapshot</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Actual Result &amp; Evidence</th>
                  <th className="px-4 py-3">Tester</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Recorded At</th>
                  <th className="px-4 py-3 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-400">{r.refCode}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px]">{runMap.get(r.runId)?.refCode ?? r.runId}</span>
                        <span style={{ color: 'var(--text-muted)' }}>·</span>
                        <span className="font-mono font-semibold text-violet-300">{r.caseId} v{r.caseVersion}</span>
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{r.caseTitle}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge label={r.outcome} /></td>
                    <td className="max-w-xs px-4 py-3">
                      <div className="line-clamp-1">{r.actualResultNote}</div>
                      <div className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {r.evidenceNote || 'No evidence note'}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{staffMap.get(r.testerId)?.name ?? '—'}</td>
                    <td className="px-4 py-3 tabular-nums">{r.durationMinutes}m</td>
                    <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{formatDateTime(r.recordedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setDetail(r)} className="rounded p-1.5 hover:bg-white/10" title="View step evidence">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail ? `${detail.refCode} — ${detail.caseId} (v${detail.caseVersion})` : ''}
        subtitle={detail ? `Recorded ${formatDateTime(detail.recordedAt)} · Duration ${detail.durationMinutes} min` : ''}
        size="lg"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <StatusBadge label={detail.outcome} />
              <span style={{ color: 'var(--text-secondary)' }}>Tester: {staffMap.get(detail.testerId)?.name ?? '—'}</span>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Actual Result Note</div>
              <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.actualResultNote}</p>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Local Evidence Note</div>
              <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.evidenceNote || 'None recorded.'}</p>
            </div>
            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Step Outcomes ({detail.stepResults.length})</div>
              <div className="space-y-1.5">
                {detail.stepResults.map((s) => (
                  <div key={s.stepOrder} className="flex items-start justify-between gap-3 rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                    <div>
                      <div className="font-medium"><span className="font-mono text-cyan-400">#{s.stepOrder}</span> {s.action}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{s.actualNote || s.expectedResult}</div>
                    </div>
                    <StatusBadge label={s.outcome} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
