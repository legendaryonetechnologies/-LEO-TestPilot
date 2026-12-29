import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Play,
  Archive,
  RotateCcw,
  CheckCircle2,
  ClipboardCheck,
  CalendarPlus,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { filterByProject } from '../domain/metrics';
import { canPerform } from '../domain/permissions';
import { formatDate, formatDateTime, pct } from '../utils/cn';
import type { DefectRecord, ResultOutcome, StepResult, TestRun, TestRunItem } from '../types/domain';

export const TestRunsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [itemFilter, setItemFilter] = useState<'ALL' | 'PENDING' | 'FAILED'>('ALL');
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [releaseModalOpen, setReleaseModalOpen] = useState(false);
  const [recordTarget, setRecordTarget] = useState<{ run: TestRun; item: TestRunItem } | null>(null);

  const activeRole = useTestPilotStore((s) => s.activeRole);
  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const projects = useTestPilotStore((s) => s.projects);
  const releases = useTestPilotStore((s) => s.releases);
  const testCases = useTestPilotStore((s) => s.testCases);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const staff = useTestPilotStore((s) => s.staff);
  const settings = useTestPilotStore((s) => s.settings);
  const addTestRun = useTestPilotStore((s) => s.addTestRun);
  const addRelease = useTestPilotStore((s) => s.addRelease);
  const updateTestRunStatus = useTestPilotStore((s) => s.updateTestRunStatus);
  const assignRunItemTester = useTestPilotStore((s) => s.assignRunItemTester);
  const archiveTestRun = useTestPilotStore((s) => s.archiveTestRun);
  const recordResult = useTestPilotStore((s) => s.recordResult);
  const addToast = useTestPilotStore((s) => s.addToast);

  const canCreateRun = canPerform(activeRole, 'create_run');
  const canRecordResult = canPerform(activeRole, 'record_result');
  const canArchive = canPerform(activeRole, 'archive');

  const scopedRuns = useMemo(() => filterByProject(testRuns, projectFilter).filter((r) => !r.archived), [testRuns, projectFilter]);

  useEffect(() => {
    const focus = searchParams.get('focus');
    if (focus) {
      setSelectedRunId(focus);
      setSearchParams({}, { replace: true });
    } else if (!selectedRunId && scopedRuns.length > 0) {
      setSelectedRunId(scopedRuns[0].id);
    }
  }, [searchParams, setSearchParams, scopedRuns, selectedRunId]);

  const filteredRuns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedRuns.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (q && !(r.refCode.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.buildLabel.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scopedRuns, statusFilter, search]);

  const selectedRun = testRuns.find((r) => r.id === selectedRunId) ?? filteredRuns[0] ?? null;
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const releaseMap = useMemo(() => new Map(releases.map((r) => [r.id, r])), [releases]);

  // Create run form
  const [fProjectId, setFProjectId] = useState(projects[0]?.id ?? '');
  const [fReleaseId, setFReleaseId] = useState(releases[0]?.id ?? '');
  const [fTitle, setFTitle] = useState('');
  const [fBuild, setFBuild] = useState('build-250.08-rc2');
  const [fEnv, setFEnv] = useState(settings.environments[0] ?? 'Staging-Chennai-01');
  const [fSuite, setFSuite] = useState(settings.suites[0] ?? 'Smoke Suite');
  const [fTesterId, setFTesterId] = useState(staff[1]?.id ?? staff[0]?.id ?? '');
  const [fPlannedDate, setFPlannedDate] = useState(new Date().toISOString().slice(0, 10));
  const [fNotes, setFNotes] = useState('');
  const [fCaseIds, setFCaseIds] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  // Create release form
  const [rCode, setRCode] = useState('');
  const [rVersion, setRVersion] = useState('');
  const [rTitle, setRTitle] = useState('');
  const [rTarget, setRTarget] = useState(new Date().toISOString().slice(0, 10));

  // Record result modal state
  const [resOutcome, setResOutcome] = useState<Exclude<ResultOutcome, 'Untested'>>('Pass');
  const [resActual, setResActual] = useState('');
  const [resEvidence, setResEvidence] = useState('');
  const [resDuration, setResDuration] = useState(5);
  const [resCreateDefect, setResCreateDefect] = useState(true);
  const [resSeverity, setResSeverity] = useState<DefectRecord['severity']>('Major');
  const [resStepResults, setResStepResults] = useState<StepResult[]>([]);

  const openCreateRun = () => {
    const defProj = projectFilter !== 'ALL' ? projectFilter : projects[0]?.id ?? '';
    setFProjectId(defProj);
    const matchingRel = releases.find((r) => r.projectId === defProj);
    setFReleaseId(matchingRel?.id ?? releases[0]?.id ?? '');
    setFTitle('');
    setFBuild(matchingRel?.buildLabel ?? 'build-demo-01');
    setFEnv(settings.environments[0] ?? 'Staging-Chennai-01');
    setFSuite(settings.suites[0] ?? 'Smoke Suite');
    setFTesterId(staff.find((u) => u.role === 'tester')?.id ?? staff[0]?.id ?? '');
    setFPlannedDate(new Date().toISOString().slice(0, 10));
    setFNotes('');
    setFCaseIds([]);
    setFormError('');
    setCreateOpen(true);
  };

  const handleSaveRun = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addTestRun({
      projectId: fProjectId,
      releaseId: fReleaseId,
      title: fTitle,
      buildLabel: fBuild,
      environmentLabel: fEnv,
      suiteLabel: fSuite,
      assignedTesterId: fTesterId,
      plannedDate: fPlannedDate,
      notes: fNotes,
      selectedCaseIds: fCaseIds,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create run.');
      return;
    }
    setSelectedRunId(res.id ?? null);
    setCreateOpen(false);
    addToast('Test run created', 'success', `Snapshotted ${fCaseIds.length} test cases into ordered matrix.`);
  };

  const openRecordModal = (run: TestRun, item: TestRunItem) => {
    setRecordTarget({ run, item });
    setResOutcome('Pass');
    setResActual('');
    setResEvidence('');
    setResDuration(5);
    setResCreateDefect(true);
    setResSeverity('Major');
    setResStepResults(
      item.snapshot.steps.map((s) => ({
        stepOrder: s.order,
        action: s.action,
        expectedResult: s.expectedResult,
        actualNote: '',
        outcome: 'Pass',
      }))
    );
  };

  const handleCommitResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordTarget) return;
    const res = recordResult({
      runId: recordTarget.run.id,
      runItemId: recordTarget.item.id,
      outcome: resOutcome,
      actualResultNote: resActual,
      evidenceNote: resEvidence,
      durationMinutes: resDuration,
      stepResults: resStepResults,
      createDefectIfFailed: resOutcome === 'Fail' && resCreateDefect,
      defectSeverity: resSeverity,
    });
    if (!res.ok) {
      addToast(res.error ?? 'Failed to record result', 'error');
      return;
    }
    setRecordTarget(null);
    addToast(
      `Recorded ${resOutcome}`,
      resOutcome === 'Pass' ? 'success' : resOutcome === 'Fail' ? 'warning' : 'info',
      res.defectId ? 'A linked defect was also created in Defect Tracker.' : 'Run progress and coverage updated.'
    );
  };

  const handleCreateRelease = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addRelease({
      projectId: projectFilter !== 'ALL' ? projectFilter : projects[0]?.id ?? '',
      code: rCode,
      version: rVersion,
      title: rTitle || `${rVersion} Release`,
      targetDate: rTarget,
      buildLabel: `build-${rVersion.replace(/[^a-zA-Z0-9]/g, '')}-rc1`,
      environmentLabel: settings.environments[0] ?? 'Staging-Chennai-01',
      status: 'Planning',
      requiredSuiteNames: ['Smoke Suite'],
    });
    if (!res.ok) {
      addToast(res.error ?? 'Failed to add release', 'error');
      return;
    }
    addToast('Release created', 'success', `${rCode.toUpperCase()} (${rVersion}) added.`);
    setRCode('');
    setRVersion('');
    setRTitle('');
    setReleaseModalOpen(false);
  };

  const availableCasesForProject = testCases.filter((c) => !c.archived && c.projectId === fProjectId);
  const projectReleases = releases.filter((r) => r.projectId === fProjectId);

  const visibleItems = useMemo(() => {
    if (!selectedRun) return [];
    if (itemFilter === 'PENDING') return selectedRun.items.filter((i) => i.latestOutcome === 'Untested');
    if (itemFilter === 'FAILED') return selectedRun.items.filter((i) => i.latestOutcome === 'Fail' || i.latestOutcome === 'Blocked');
    return selectedRun.items;
  }, [selectedRun, itemFilter]);

  return (
    <div>
      <PageHeader
        title="Test Plans & Execution Runs"
        description="Ordered run matrices with frozen test case version snapshots. Record manual local outcomes directly from each row."
        actions={
          <>
            {canCreateRun && (
              <button
                type="button"
                onClick={() => setReleaseModalOpen(true)}
                className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> New Release
              </button>
            )}
            {canCreateRun && (
              <button
                type="button"
                onClick={openCreateRun}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" /> New Execution Run
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Run List */}
        <div className="space-y-3 xl:col-span-4">
          <div className="surface-card space-y-2 rounded-xl p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search runs or builds..."
                className="surface-input w-full rounded-lg py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-1.5 text-xs">
              <option value="ALL">All Run Statuses</option>
              {['Planned', 'In Progress', 'Completed', 'Blocked', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="space-y-2">
            {filteredRuns.length === 0 ? (
              <EmptyState title="No runs match" description="Create a new execution run to snapshot test cases." />
            ) : (
              filteredRuns.map((run) => {
                const executed = run.items.filter((i) => i.latestOutcome !== 'Untested').length;
                const passed = run.items.filter((i) => i.latestOutcome === 'Pass').length;
                const progress = pct(executed, run.items.length);
                const active = selectedRun?.id === run.id;
                const rel = releaseMap.get(run.releaseId);

                return (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => setSelectedRunId(run.id)}
                    className={`surface-card w-full rounded-xl p-3.5 text-left transition ${
                      active ? 'ring-1 ring-cyan-400 bg-cyan-500/[0.06]' : 'hover:border-cyan-500/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-cyan-400">{run.refCode}</span>
                      <StatusBadge label={run.status} />
                    </div>
                    <div className="mt-1 text-xs font-semibold">{run.title}</div>
                    <div className="mt-1 flex flex-wrap gap-x-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      <span>{rel?.version ?? '—'}</span>
                      <span>·</span>
                      <span className="font-mono">{run.buildLabel}</span>
                    </div>
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        <span>{executed}/{run.items.length} executed ({passed} passed)</span>
                        <span>{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Run Matrix */}
        <div className="xl:col-span-8">
          {!selectedRun ? (
            <EmptyState title="Select a test run" description="Choose an execution run on the left to inspect its frozen case matrix." />
          ) : (
            <div className="surface-card overflow-hidden rounded-xl">
              <div className="border-b p-4" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-400">{selectedRun.refCode}</span>
                      <StatusBadge label={selectedRun.status} />
                      <span className="rounded border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300">
                        {selectedRun.suiteLabel}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-base font-bold">{selectedRun.title}</h2>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span>Release: <strong style={{ color: 'var(--text-primary)' }}>{releaseMap.get(selectedRun.releaseId)?.version ?? '—'}</strong></span>
                      <span>Env: <strong style={{ color: 'var(--text-primary)' }}>{selectedRun.environmentLabel}</strong></span>
                      <span>Planned: <strong style={{ color: 'var(--text-primary)' }}>{formatDate(selectedRun.plannedDate)}</strong></span>
                      <span>Started: <strong style={{ color: 'var(--text-primary)' }}>{formatDateTime(selectedRun.startedAt)}</strong></span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canCreateRun && selectedRun.status === 'Planned' && (
                      <button
                        type="button"
                        onClick={() => updateTestRunStatus(selectedRun.id, 'In Progress')}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/30"
                      >
                        <Play className="h-3.5 w-3.5" /> Start Run
                      </button>
                    )}
                    {canCreateRun && selectedRun.status === 'In Progress' && (
                      <button
                        type="button"
                        onClick={() => updateTestRunStatus(selectedRun.id, 'Completed')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                    )}
                    {canArchive && (
                      <button
                        type="button"
                        onClick={() => {
                          archiveTestRun(selectedRun.id, !selectedRun.archived);
                          addToast('Run archived', 'info', selectedRun.refCode);
                        }}
                        className="surface-input rounded-lg p-1.5"
                        title="Archive run"
                      >
                        {selectedRun.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Matrix filter chips */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg p-0.5 text-[11px]" style={{ backgroundColor: 'var(--bg-input)' }}>
                    {(['ALL', 'PENDING', 'FAILED'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setItemFilter(f)}
                        className={`rounded-md px-2.5 py-1 font-medium ${itemFilter === f ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
                      >
                        {f === 'ALL' ? `All Cases (${selectedRun.items.length})` : f === 'PENDING' ? 'Pending / Untested' : 'Failed / Blocked'}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Frozen case snapshots preserve historical accuracy
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      <th className="w-10 px-4 py-2.5">#</th>
                      <th className="px-4 py-2.5">Frozen Case</th>
                      <th className="px-4 py-2.5">Priority</th>
                      <th className="px-4 py-2.5">Assigned Tester</th>
                      <th className="px-4 py-2.5">Outcome</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {visibleItems.map((item) => (
                      <tr key={item.id} className="hover:bg-white/[0.03]">
                        <td className="px-4 py-3 font-mono text-cyan-400">{item.order}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-semibold text-cyan-400">{item.snapshot.caseId}</span>
                            <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-mono text-[10px] text-violet-300">
                              v{item.snapshot.version}
                            </span>
                          </div>
                          <div className="mt-0.5 font-medium">{item.snapshot.title}</div>
                          <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {item.snapshot.steps.length} steps · {item.snapshot.testType}
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge label={item.snapshot.priority} /></td>
                        <td className="px-4 py-3">
                          {canCreateRun ? (
                            <select
                              value={item.assignedTesterId ?? ''}
                              onChange={(e) => assignRunItemTester(selectedRun.id, item.id, e.target.value)}
                              className="surface-input rounded px-2 py-1 text-[11px]"
                            >
                              {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                          ) : (
                            <span>{staffMap.get(item.assignedTesterId ?? '')?.name ?? 'Unassigned'}</span>
                          )}
                        </td>
                        <td className="px-4 py-3"><StatusBadge label={item.latestOutcome} /></td>
                        <td className="px-4 py-3 text-right">
                          {canRecordResult ? (
                            <button
                              type="button"
                              onClick={() => openRecordModal(selectedRun, item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" /> Record Result
                            </button>
                          ) : (
                            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Read-only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Run Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Test Execution Run"
        subtitle="Selected test cases are snapshotted at their current version. Duplicate entries are automatically prevented."
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="run-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">
              Create Run ({fCaseIds.length} Cases)
            </button>
          </>
        }
      >
        <form id="run-form" onSubmit={handleSaveRun} className="space-y-3 text-xs">
          {formError && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">{formError}</div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Project *</label>
              <select
                value={fProjectId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setFProjectId(pid);
                  setFCaseIds([]);
                  const firstRel = releases.find((r) => r.projectId === pid);
                  setFReleaseId(firstRel?.id ?? '');
                }}
                className="surface-input w-full rounded-lg px-2.5 py-2"
              >
                {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Target Release *</label>
              <select value={fReleaseId} onChange={(e) => setFReleaseId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {projectReleases.map((r) => <option key={r.id} value={r.id}>{r.version} — {r.title}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium">Run Title *</label>
              <input value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="e.g. v2.5.0-rc2 Pre-Release Smoke" className="surface-input w-full rounded-lg px-2.5 py-2" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Build Label</label>
              <input value={fBuild} onChange={(e) => setFBuild(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2 font-mono" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Environment</label>
              <select value={fEnv} onChange={(e) => setFEnv(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {settings.environments.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Suite Label</label>
              <select value={fSuite} onChange={(e) => setFSuite(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {settings.suites.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Lead Tester</label>
              <select value={fTesterId} onChange={(e) => setFTesterId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Planned Date</label>
              <input type="date" value={fPlannedDate} onChange={(e) => setFPlannedDate(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-medium">Select Cases to Snapshot ({fCaseIds.length} selected)</label>
              <button
                type="button"
                onClick={() => setFCaseIds(availableCasesForProject.filter((c) => c.status === 'Active').map((c) => c.id))}
                className="text-[11px] text-cyan-400 hover:underline"
              >
                Select all active
              </button>
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
              {availableCasesForProject.map((tc) => {
                const checked = fCaseIds.includes(tc.id);
                return (
                  <label key={tc.id} className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 hover:bg-white/5">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setFCaseIds((prev) => (checked ? prev.filter((id) => id !== tc.id) : [...prev, tc.id]))}
                      />
                      <span className="font-mono font-semibold text-cyan-400">{tc.caseId}</span>
                      <span className="text-[10px] text-violet-300">v{tc.version}</span>
                      <span className="truncate">{tc.title}</span>
                    </div>
                    <StatusBadge label={tc.suite} />
                  </label>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      {/* Record Result Modal */}
      <Modal
        open={Boolean(recordTarget)}
        onClose={() => setRecordTarget(null)}
        title={recordTarget ? `Record Manual Result — ${recordTarget.item.snapshot.caseId} (v${recordTarget.item.snapshot.version})` : ''}
        subtitle="Manual local QA entry only. No automated external test execution is performed."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setRecordTarget(null)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="res-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">
              Save Result
            </button>
          </>
        }
      >
        {recordTarget && (
          <form id="res-form" onSubmit={handleCommitResult} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Outcome *</label>
                <select value={resOutcome} onChange={(e) => setResOutcome(e.target.value as Exclude<ResultOutcome, 'Untested'>)} className="surface-input w-full rounded-lg px-2.5 py-2">
                  {['Pass', 'Fail', 'Blocked', 'Skipped'].map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium">Duration (minutes)</label>
                <input type="number" min={0} max={999} value={resDuration} onChange={(e) => setResDuration(Number(e.target.value))} className="surface-input w-full rounded-lg px-2.5 py-2" />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium">Actual Result Note *</label>
              <textarea value={resActual} onChange={(e) => setResActual(e.target.value)} rows={2} placeholder="Describe what was observed locally..." className="surface-input w-full rounded-lg px-2.5 py-2" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Local Evidence Note</label>
              <input value={resEvidence} onChange={(e) => setResEvidence(e.target.value)} placeholder="e.g. Manual screenshot ref, CSV sample name..." className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>

            {resOutcome === 'Fail' && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-rose-300">
                  <input type="checkbox" checked={resCreateDefect} onChange={(e) => setResCreateDefect(e.target.checked)} />
                  Automatically log a linked Defect in Defect Tracker
                </label>
                {resCreateDefect && (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[11px]">Severity:</span>
                    <select value={resSeverity} onChange={(e) => setResSeverity(e.target.value as DefectRecord['severity'])} className="surface-input rounded px-2 py-1 text-[11px]">
                      {['Blocker', 'Critical', 'Major', 'Minor', 'Trivial'].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <div className="mb-1.5 font-medium">Step-by-step Check ({resStepResults.length})</div>
              <div className="space-y-1.5">
                {resStepResults.map((sr, i) => (
                  <div key={sr.stepOrder} className="grid grid-cols-12 items-center gap-2 rounded border p-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                    <div className="col-span-1 font-mono text-cyan-400">#{sr.stepOrder}</div>
                    <div className="col-span-7 truncate" title={sr.action}>{sr.action}</div>
                    <select
                      value={sr.outcome}
                      onChange={(e) => setResStepResults((prev) => prev.map((x, idx) => (idx === i ? { ...x, outcome: e.target.value as Exclude<ResultOutcome, 'Untested'> } : x)))}
                      className="surface-input col-span-4 rounded px-2 py-1 text-[11px]"
                    >
                      {['Pass', 'Fail', 'Blocked', 'Skipped'].map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* New Release Modal */}
      <Modal
        open={releaseModalOpen}
        onClose={() => setReleaseModalOpen(false)}
        title="Schedule New Release"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setReleaseModalOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="rel-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">Create Release</button>
          </>
        }
      >
        <form id="rel-form" onSubmit={handleCreateRelease} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-medium">Release Code *</label>
              <input value={rCode} onChange={(e) => setRCode(e.target.value)} placeholder="REL-KVP-260" className="surface-input w-full rounded-lg px-2.5 py-2 font-mono uppercase" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Version *</label>
              <input value={rVersion} onChange={(e) => setRVersion(e.target.value)} placeholder="v2.6.0-rc1" className="surface-input w-full rounded-lg px-2.5 py-2 font-mono" required />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Release Title</label>
            <input value={rTitle} onChange={(e) => setRTitle(e.target.value)} placeholder="KaveriPay v2.6.0 — Q1 Pack" className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Target Date</label>
            <input type="date" value={rTarget} onChange={(e) => setRTarget(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
