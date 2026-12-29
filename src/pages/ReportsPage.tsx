import React, { useMemo, useState } from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { useTestPilotStore } from '../store/useTestPilotStore';
import {
  computeDefectSummary,
  computeExecutionSummary,
  computeRequirementCoverage,
  filterByProject,
} from '../domain/metrics';
import { downloadCSV, downloadXLSX } from '../utils/export';
import { daysBetween, formatDateTime, pct } from '../utils/cn';

export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState<'coverage' | 'execution' | 'defects'>('coverage');
  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const requirements = useTestPilotStore((s) => s.requirements);
  const testCases = useTestPilotStore((s) => s.testCases);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const defects = useTestPilotStore((s) => s.defects);
  const staff = useTestPilotStore((s) => s.staff);
  const settings = useTestPilotStore((s) => s.settings);
  const addToast = useTestPilotStore((s) => s.addToast);

  const scopedReqs = useMemo(() => filterByProject(requirements, projectFilter).filter((r) => !r.archived), [requirements, projectFilter]);
  const scopedCases = useMemo(() => filterByProject(testCases, projectFilter).filter((c) => !c.archived), [testCases, projectFilter]);
  const scopedRuns = useMemo(() => filterByProject(testRuns, projectFilter).filter((r) => !r.archived), [testRuns, projectFilter]);
  const scopedDefects = useMemo(() => filterByProject(defects, projectFilter).filter((d) => !d.archived), [defects, projectFilter]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const coverageRows = useMemo(
    () => computeRequirementCoverage(scopedReqs, scopedCases, scopedRuns, scopedDefects),
    [scopedReqs, scopedCases, scopedRuns, scopedDefects]
  );
  const execSummary = useMemo(() => computeExecutionSummary(scopedRuns), [scopedRuns]);
  const defSummary = useMemo(() => computeDefectSummary(scopedDefects), [scopedDefects]);

  const getExportData = () => {
    if (reportType === 'coverage') {
      return {
        name: 'coverage-report',
        sheet: 'Coverage',
        headers: ['Requirement ID', 'Area', 'Title', 'Status', 'Linked Cases', 'Latest Outcome', 'Open Defects'],
        rows: coverageRows.map((c) => [
          c.requirement.requirementId,
          c.requirement.productArea,
          c.requirement.title,
          c.requirement.status,
          c.linkedCases.length,
          c.latestRunOutcome,
          c.openDefects,
        ]),
      };
    }
    if (reportType === 'execution') {
      return {
        name: 'execution-summary',
        sheet: 'Execution Runs',
        headers: ['Run Ref', 'Title', 'Build', 'Environment', 'Suite', 'Status', 'Total Cases', 'Passed', 'Failed', 'Blocked'],
        rows: scopedRuns.map((r) => [
          r.refCode,
          r.title,
          r.buildLabel,
          r.environmentLabel,
          r.suiteLabel,
          r.status,
          r.items.length,
          r.items.filter((i) => i.latestOutcome === 'Pass').length,
          r.items.filter((i) => i.latestOutcome === 'Fail').length,
          r.items.filter((i) => i.latestOutcome === 'Blocked').length,
        ]),
      };
    }
    return {
      name: 'defect-ageing-report',
      sheet: 'Defects',
      headers: ['Defect Key', 'Title', 'Severity', 'Stage', 'Owner', 'Reopens', 'Age (Days)', 'Retest'],
      rows: scopedDefects.map((d) => [
        d.defectKey,
        d.title,
        d.severity,
        d.stage,
        staffMap.get(d.ownerId)?.name ?? '—',
        d.reopenCount,
        daysBetween(d.createdAt),
        d.retestResult,
      ]),
    };
  };

  const handleCsv = () => {
    const d = getExportData();
    downloadCSV(`leo-testpilot-${d.name}.csv`, d.headers, d.rows);
    addToast('CSV report exported', 'success', `${d.rows.length} rows downloaded.`);
  };

  const handleXlsx = () => {
    const d = getExportData();
    downloadXLSX(`leo-testpilot-${d.name}.xlsx`, d.sheet, d.headers, d.rows);
    addToast('Excel (.xlsx) report exported', 'success', `${d.rows.length} rows generated locally.`);
  };

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        description="Deterministic QA summaries computed from active store records. Export to CSV, Excel (.xlsx), or printable PDF."
        actions={
          <>
            <button type="button" onClick={handleCsv} className="no-print surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button type="button" onClick={handleXlsx} className="no-print surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" /> Excel
            </button>
            <button type="button" onClick={() => window.print()} className="no-print inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950">
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
          </>
        }
      />

      {/* Print Header */}
      <div className="print-only mb-4 border-b border-slate-300 pb-3">
        <div className="flex justify-between">
          <div>
            <h2 className="text-lg font-bold">{settings.companyName}</h2>
            <p className="text-xs text-slate-600">{settings.branchLabel} · {settings.address}</p>
          </div>
          <div className="text-right text-[10px] text-slate-500">
            LEO TestPilot · Powered by Legendary One<br />{formatDateTime(new Date().toISOString())}
          </div>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="surface-card rounded-xl p-4">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Requirement Coverage</div>
          <div className="mt-1 font-display text-2xl font-bold text-cyan-400 tabular-nums">
            {pct(coverageRows.filter((c) => c.covered).length, coverageRows.length)}%
          </div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Denominator: {coverageRows.length} active requirements
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Execution Pass Rate</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">{execSummary.passRatePct}%</div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {execSummary.passCount} passed / {execSummary.executedItems} executed
          </div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Open Defects</div>
          <div className="mt-1 font-display text-2xl font-bold text-amber-400 tabular-nums">{defSummary.openCount}</div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Avg age: {defSummary.avgAgeDays} days</div>
        </div>
        <div className="surface-card rounded-xl p-4">
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Defect Reopen Rate</div>
          <div className="mt-1 font-display text-2xl font-bold text-violet-300 tabular-nums">{defSummary.reopenRatePct}%</div>
          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {defSummary.reopenedCount} reopened / {defSummary.total} total
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print mb-4 inline-flex rounded-xl border p-1" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        {([
          { id: 'coverage', label: 'Coverage Matrix' },
          { id: 'execution', label: 'Execution Summary' },
          { id: 'defects', label: 'Defect Ageing' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setReportType(t.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              reportType === t.id ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="surface-card overflow-hidden rounded-xl">
        <div className="overflow-x-auto">
          {reportType === 'coverage' && (
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Req ID</th>
                  <th className="px-4 py-3">Area</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Linked Cases</th>
                  <th className="px-4 py-3">Latest Outcome</th>
                  <th className="px-4 py-3">Open Defects</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {coverageRows.map((c) => (
                  <tr key={c.requirement.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-cyan-400">{c.requirement.requirementId}</td>
                    <td className="px-4 py-2.5">{c.requirement.productArea}</td>
                    <td className="px-4 py-2.5">{c.requirement.title}</td>
                    <td className="px-4 py-2.5 tabular-nums">{c.linkedCases.length}</td>
                    <td className="px-4 py-2.5"><StatusBadge label={c.latestRunOutcome} /></td>
                    <td className="px-4 py-2.5 tabular-nums">{c.openDefects}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'execution' && (
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Run</th>
                  <th className="px-4 py-3">Title / Build</th>
                  <th className="px-4 py-3">Environment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Pass</th>
                  <th className="px-4 py-3">Fail</th>
                  <th className="px-4 py-3">Blocked</th>
                  <th className="px-4 py-3">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {scopedRuns.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-cyan-400">{r.refCode}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{r.title}</div>
                      <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{r.buildLabel}</div>
                    </td>
                    <td className="px-4 py-2.5">{r.environmentLabel}</td>
                    <td className="px-4 py-2.5"><StatusBadge label={r.status} /></td>
                    <td className="px-4 py-2.5 text-emerald-400 tabular-nums">{r.items.filter((i) => i.latestOutcome === 'Pass').length}</td>
                    <td className="px-4 py-2.5 text-rose-400 tabular-nums">{r.items.filter((i) => i.latestOutcome === 'Fail').length}</td>
                    <td className="px-4 py-2.5 text-amber-400 tabular-nums">{r.items.filter((i) => i.latestOutcome === 'Blocked').length}</td>
                    <td className="px-4 py-2.5 tabular-nums">{r.items.filter((i) => i.latestOutcome === 'Untested').length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'defects' && (
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Defect Key</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Reopens</th>
                  <th className="px-4 py-3">Age (d)</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {scopedDefects.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-cyan-400">{d.defectKey}</td>
                    <td className="px-4 py-2.5">{d.title}</td>
                    <td className="px-4 py-2.5"><StatusBadge label={d.severity} /></td>
                    <td className="px-4 py-2.5"><StatusBadge label={d.stage} /></td>
                    <td className="px-4 py-2.5">{staffMap.get(d.ownerId)?.name ?? '—'}</td>
                    <td className="px-4 py-2.5 tabular-nums">{d.reopenCount}</td>
                    <td className="px-4 py-2.5 tabular-nums">{daysBetween(d.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="print-only mt-6 border-t border-slate-300 pt-2 text-[10px] text-slate-500">
        {settings.printFooterNote}
      </div>
    </div>
  );
};
