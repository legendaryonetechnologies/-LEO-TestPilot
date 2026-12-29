import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  PlayCircle,
  Bug,
  ShieldCheck,
  FileCheck2,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { useTestPilotStore } from '../store/useTestPilotStore';
import {
  computeDefectSummary,
  computeExecutionSummary,
  computeRequirementCoverage,
  evaluateReleaseReadiness,
  filterByProject,
} from '../domain/metrics';
import { formatDateTime, pct } from '../utils/cn';

const OUTCOME_COLORS: Record<string, string> = {
  Pass: '#34d399',
  Fail: '#fb7185',
  Blocked: '#fbbf24',
  Skipped: '#94a3b8',
  Untested: '#334155',
};

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const state = useTestPilotStore();
  const { activeProjectFilter, requirements, testCases, testRuns, defects, releases, releaseReviews, activities } = state;

  const scopedReqs = useMemo(() => filterByProject(requirements, activeProjectFilter).filter((r) => !r.archived && r.status !== 'Deferred'), [requirements, activeProjectFilter]);
  const scopedCases = useMemo(() => filterByProject(testCases, activeProjectFilter).filter((c) => !c.archived), [testCases, activeProjectFilter]);
  const scopedRuns = useMemo(() => filterByProject(testRuns, activeProjectFilter).filter((r) => !r.archived), [testRuns, activeProjectFilter]);
  const scopedDefects = useMemo(() => filterByProject(defects, activeProjectFilter).filter((d) => !d.archived), [defects, activeProjectFilter]);
  const scopedReleases = useMemo(() => filterByProject(releases, activeProjectFilter), [releases, activeProjectFilter]);

  const coverageRows = useMemo(
    () => computeRequirementCoverage(scopedReqs, scopedCases, scopedRuns, scopedDefects),
    [scopedReqs, scopedCases, scopedRuns, scopedDefects]
  );
  const exec = useMemo(() => computeExecutionSummary(scopedRuns), [scopedRuns]);
  const defSummary = useMemo(() => computeDefectSummary(scopedDefects), [scopedDefects]);

  const coveredReqs = coverageRows.filter((c) => c.covered).length;
  const coveragePct = pct(coveredReqs, scopedReqs.length);

  const outcomeData = [
    { name: 'Pass', value: exec.passCount },
    { name: 'Fail', value: exec.failCount },
    { name: 'Blocked', value: exec.blockedCount },
    { name: 'Skipped', value: exec.skippedCount },
    { name: 'Untested', value: exec.untestedItems },
  ].filter((d) => d.value > 0);

  const severityData = [
    { name: 'Blocker', count: defSummary.unresolvedBySeverity.Blocker, fill: '#fb7185' },
    { name: 'Critical', count: defSummary.unresolvedBySeverity.Critical, fill: '#fb923c' },
    { name: 'Major', count: defSummary.unresolvedBySeverity.Major, fill: '#fbbf24' },
    { name: 'Minor', count: defSummary.unresolvedBySeverity.Minor, fill: '#38bdf8' },
    { name: 'Trivial', count: defSummary.unresolvedBySeverity.Trivial, fill: '#94a3b8' },
  ];

  const releaseCards = useMemo(() => {
    return scopedReleases.slice(0, 3).map((rel) => {
      const rv = releaseReviews.find((x) => !x.archived && x.releaseId === rel.id);
      const evalRes = evaluateReleaseReadiness(
        rel,
        rv ?? {
          minCoveragePct: state.settings.defaultThresholds.minCoveragePct,
          minPassRatePct: state.settings.defaultThresholds.minPassRatePct,
          maxBlockerCount: state.settings.defaultThresholds.maxBlockerCount,
          maxCriticalCount: state.settings.defaultThresholds.maxCriticalCount,
          requiredSuitesChecked: {},
        },
        state
      );
      return { rel, rv, evalRes };
    });
  }, [scopedReleases, releaseReviews, state]);

  const activeRuns = scopedRuns.filter((r) => r.status === 'In Progress' || r.status === 'Blocked' || r.status === 'Planned').slice(0, 4);

  return (
    <div>
      <PageHeader
        title="QA Operations Dashboard"
        description="Live quality metrics computed deterministically from persisted requirements, runs, results, and defects."
        actions={
          <>
            <Link
              to="/test-cases"
              className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
            >
              + New Test Case
            </Link>
            <Link
              to="/test-runs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Open Run Matrix <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {/* Primary KPI Row */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <button type="button" onClick={() => navigate('/test-cases')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Test Cases</span>
            <ClipboardList className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums">{scopedCases.length}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {scopedCases.filter((c) => c.status === 'Active').length} active versioned
          </div>
        </button>

        <button type="button" onClick={() => navigate('/requirements')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Req Coverage</span>
            <FileCheck2 className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-violet-300">{coveragePct}%</div>
          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {coveredReqs}/{scopedReqs.length} requirements
          </div>
        </button>

        <button type="button" onClick={() => navigate('/test-runs')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Pass Rate</span>
            <PlayCircle className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-400">{exec.passRatePct}%</div>
          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {exec.passCount}/{exec.executedItems} executed
          </div>
        </button>

        <button type="button" onClick={() => navigate('/results')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Fail / Blocked</span>
            <PlayCircle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-rose-400">
            {exec.failCount} <span className="text-base text-amber-400">/ {exec.blockedCount}</span>
          </div>
          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {exec.untestedItems} still pending
          </div>
        </button>

        <button type="button" onClick={() => navigate('/defects')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Open Defects</span>
            <Bug className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums">{defSummary.openCount}</div>
          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Avg age {defSummary.avgAgeDays}d
          </div>
        </button>

        <button type="button" onClick={() => navigate('/defects')} className="surface-card rounded-xl p-4 text-left transition hover:border-cyan-400/60">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            <span>Reopen Rate</span>
            <RotateCcw className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums">{defSummary.reopenRatePct}%</div>
          <div className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {defSummary.reopenedCount}/{defSummary.total} defects
          </div>
        </button>
      </div>

      {/* Charts + Release Readiness */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="surface-card rounded-xl p-4 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Run Outcomes</h2>
            <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {exec.totalPlannedItems} items
            </span>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={outcomeData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2}>
                  {outcomeData.map((entry) => (
                    <Cell key={entry.name} fill={OUTCOME_COLORS[entry.name] ?? '#64748b'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap justify-center gap-3 text-[11px]">
            {outcomeData.map((d) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: OUTCOME_COLORS[d.name] }} />
                {d.name}: <strong className="tabular-nums">{d.value}</strong>
              </span>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-xl p-4 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Unresolved Defects by Severity</h2>
            <Link to="/defects" className="text-[11px] text-cyan-400 hover:underline">Board</Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-card rounded-xl p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Defect Ageing (Open)</h2>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Days since logged</span>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defSummary.ageingBuckets} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Working Queue + Release Checks + Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="surface-card rounded-xl p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Active Execution Queue</h2>
            <Link to="/test-runs" className="text-[11px] text-cyan-400 hover:underline">View all</Link>
          </div>
          <div className="space-y-2.5">
            {activeRuns.length === 0 ? (
              <p className="py-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>All scheduled test runs are completed.</p>
            ) : (
              activeRuns.map((run) => {
                const done = run.items.filter((i) => i.latestOutcome !== 'Untested').length;
                const progress = pct(done, run.items.length);
                return (
                  <Link
                    key={run.id}
                    to={`/test-runs?focus=${run.id}`}
                    className="block rounded-lg border p-3 transition hover:border-cyan-400/50"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-cyan-400">{run.refCode}</span>
                      <StatusBadge label={run.status} />
                    </div>
                    <div className="mt-1 text-xs font-medium">{run.title}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {done}/{run.items.length}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        <div className="surface-card rounded-xl p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Release Readiness Checks</h2>
            <Link to="/releases" className="text-[11px] text-cyan-400 hover:underline">Review</Link>
          </div>
          <div className="space-y-2.5">
            {releaseCards.map(({ rel, rv, evalRes }) => (
              <Link
                key={rel.id}
                to={`/releases?release=${rel.id}`}
                className="block rounded-lg border p-3 transition hover:border-cyan-400/50"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-cyan-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> {rel.version}
                  </span>
                  <StatusBadge label={rv?.decision ?? (evalRes.ruleReady ? 'Approved' : 'Pending Review')} />
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  <div>Cov: <strong style={{ color: 'var(--text-primary)' }}>{evalRes.coveragePct}%</strong></div>
                  <div>Pass: <strong style={{ color: 'var(--text-primary)' }}>{evalRes.passRatePct}%</strong></div>
                  <div>Blk: <strong className={evalRes.unresolvedBlockers > 0 ? 'text-rose-400' : 'text-emerald-400'}>{evalRes.unresolvedBlockers}</strong></div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-xl p-4 lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold">Recent Activity</h2>
          <div className="space-y-2.5">
            {activities.slice(0, 5).map((a) => (
              <div key={a.id} className="border-l-2 border-cyan-500/40 pl-2.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-cyan-400">{a.entityRef}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{formatDateTime(a.timestamp).split(',')[0]}</span>
                </div>
                <div className="mt-0.5 font-medium">{a.action}</div>
                <div className="line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{a.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
