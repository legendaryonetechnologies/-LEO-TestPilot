import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Kanban,
  List,
  Download,
  MessageSquarePlus,
  ArrowRight,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { ALLOWED_DEFECT_TRANSITIONS } from '../domain/validation';
import { filterByProject } from '../domain/metrics';
import { canPerform } from '../domain/permissions';
import { downloadCSV } from '../utils/export';
import { daysBetween, formatDate, formatDateTime } from '../utils/cn';
import type { DefectRecord, DefectSeverity, DefectStage } from '../types/domain';

const BOARD_STAGES: DefectStage[] = [
  'New',
  'Triaged',
  'In Fix',
  'Ready for Retest',
  'Reopened',
  'Verified',
  'Closed',
];

export const DefectsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [commentText, setCommentText] = useState('');

  const activeRole = useTestPilotStore((s) => s.activeRole);
  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const projects = useTestPilotStore((s) => s.projects);
  const releases = useTestPilotStore((s) => s.releases);
  const testCases = useTestPilotStore((s) => s.testCases);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const defects = useTestPilotStore((s) => s.defects);
  const staff = useTestPilotStore((s) => s.staff);
  const addDefect = useTestPilotStore((s) => s.addDefect);
  const transitionDefectStage = useTestPilotStore((s) => s.transitionDefectStage);
  const addDefectComment = useTestPilotStore((s) => s.addDefectComment);
  const archiveDefect = useTestPilotStore((s) => s.archiveDefect);
  const addToast = useTestPilotStore((s) => s.addToast);

  const canCreate = canPerform(activeRole, 'create');
  const canTriage = canPerform(activeRole, 'triage_defect');
  const canVerify = canPerform(activeRole, 'verify_defect');
  const canArchive = canPerform(activeRole, 'archive');

  useEffect(() => {
    const focus = searchParams.get('focus');
    if (focus) {
      setDetailId(focus);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Create form state
  const [fProjectId, setFProjectId] = useState(projects[0]?.id ?? '');
  const [fReleaseId, setFReleaseId] = useState(releases[0]?.id ?? '');
  const [fCaseId, setFCaseId] = useState('');
  const [fRunId, setFRunId] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fRepro, setFRepro] = useState('');
  const [fObserved, setFObserved] = useState('');
  const [fExpected, setFExpected] = useState('');
  const [fSeverity, setFSeverity] = useState<DefectSeverity>('Major');
  const [fOwnerId, setFOwnerId] = useState(staff.find((u) => u.role === 'developer_demo')?.id ?? staff[0]?.id ?? '');

  const scoped = useMemo(() => filterByProject(defects, projectFilter), [defects, projectFilter]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const caseMap = useMemo(() => new Map(testCases.map((c) => [c.id, c])), [testCases]);
  const runMap = useMemo(() => new Map(testRuns.map((r) => [r.id, r])), [testRuns]);
  const releaseMap = useMemo(() => new Map(releases.map((r) => [r.id, r])), [releases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((d) => {
      if (!showArchived && d.archived) return false;
      if (severityFilter !== 'ALL' && d.severity !== severityFilter) return false;
      if (stageFilter !== 'ALL' && d.stage !== stageFilter) return false;
      if (q && !(d.defectKey.toLowerCase().includes(q) || d.title.toLowerCase().includes(q) || d.refCode.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scoped, showArchived, severityFilter, stageFilter, search]);

  const detail = detailId ? defects.find((d) => d.id === detailId) : null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addDefect({
      projectId: fProjectId,
      releaseId: fReleaseId,
      linkedCaseRecordId: fCaseId || null,
      linkedRunId: fRunId || null,
      linkedResultId: null,
      title: fTitle,
      reproductionNote: fRepro,
      observedResult: fObserved,
      expectedResult: fExpected,
      severity: fSeverity,
      ownerId: fOwnerId,
    });
    if (!res.ok) {
      addToast(res.error ?? 'Failed to log defect', 'error');
      return;
    }
    setCreateOpen(false);
    setFTitle('');
    setFRepro('');
    setFObserved('');
    setFExpected('');
    addToast('Defect logged', 'success', 'Added to New column for triage.');
  };

  const handleStageTransition = (d: DefectRecord, nextStage: DefectStage) => {
    const isVerifyOrReopen = nextStage === 'Verified' || nextStage === 'Reopened';
    if (isVerifyOrReopen && !canVerify) {
      addToast('Permission restricted', 'warning', 'Switch to QA Lead or Tester role to verify or reopen defects.');
      return;
    }
    if (!isVerifyOrReopen && !canTriage && !canVerify) {
      addToast('Permission restricted', 'warning', 'Current demo role cannot transition defect stage.');
      return;
    }
    const res = transitionDefectStage(d.id, nextStage, transitionNote);
    if (res.ok) {
      setTransitionNote('');
      addToast(`${d.defectKey} → ${nextStage}`, 'success', nextStage === 'Reopened' ? 'Reopen counter incremented.' : undefined);
    }
  };

  const handleExport = () => {
    downloadCSV(
      'leo-testpilot-defects.csv',
      ['Defect Key', 'Ref', 'Title', 'Severity', 'Stage', 'Release', 'Linked Case', 'Owner', 'Reopens', 'Age (Days)', 'Retest', 'Updated'],
      filtered.map((d) => [
        d.defectKey,
        d.refCode,
        d.title,
        d.severity,
        d.stage,
        releaseMap.get(d.releaseId)?.version ?? '—',
        d.linkedCaseRecordId ? caseMap.get(d.linkedCaseRecordId)?.caseId ?? '—' : '—',
        staffMap.get(d.ownerId)?.name ?? '—',
        d.reopenCount,
        daysBetween(d.createdAt),
        d.retestResult,
        formatDate(d.updatedAt),
      ])
    );
    addToast('Defects CSV exported', 'success', `${filtered.length} defects exported.`);
  };

  return (
    <div>
      <PageHeader
        title="Defect Tracker & Retest"
        description="Triage, fix, reopen, and verify defects with linked case evidence. Zero exploit instructions in demo records."
        actions={
          <>
            <button type="button" onClick={handleExport} className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  const p = projectFilter !== 'ALL' ? projectFilter : projects[0]?.id ?? '';
                  setFProjectId(p);
                  setFReleaseId(releases.find((r) => r.projectId === p)?.id ?? releases[0]?.id ?? '');
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" /> Log Defect
              </button>
            )}
          </>
        }
      />

      {/* Toolbar */}
      <div className="surface-card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-input)' }}>
            <button
              type="button"
              onClick={() => setView('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${view === 'board' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              <Kanban className="h-3.5 w-3.5" /> Defect Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${view === 'table' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              <List className="h-3.5 w-3.5" /> Table View
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search defect key or title..." className="surface-input rounded-lg py-1.5 pl-8 pr-3 text-xs" />
          </div>
          <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
            <option value="ALL">All Severities</option>
            {['Blocker', 'Critical', 'Major', 'Minor', 'Trivial'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
            <option value="ALL">All Stages</option>
            {[...BOARD_STAGES, 'Deferred'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
      </div>

      {/* Board View */}
      {view === 'board' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {BOARD_STAGES.map((stage) => {
            const col = filtered.filter((d) => d.stage === stage);
            return (
              <div
                key={stage}
                className="flex w-72 shrink-0 flex-col rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold">{stage}</span>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {col.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2">
                  {col.length === 0 ? (
                    <div className="rounded-lg border border-dashed px-3 py-6 text-center text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                      Empty
                    </div>
                  ) : (
                    col.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setTransitionNote('');
                          setDetailId(d.id);
                        }}
                        className="w-full rounded-lg border p-3 text-left transition hover:border-cyan-400/60"
                        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-semibold text-cyan-400">{d.defectKey}</span>
                          <StatusBadge label={d.severity} />
                        </div>
                        <div className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug">{d.title}</div>
                        <div className="mt-2 flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          <span>{releaseMap.get(d.releaseId)?.version ?? '—'}</span>
                          <span>{daysBetween(d.createdAt)}d old{d.reopenCount > 0 ? ` · ${d.reopenCount}x reopened` : ''}</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No defects found" description="Adjust filters or log a new defect." />
      ) : (
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Defect</th>
                  <th className="px-4 py-3">Title &amp; Observed</th>
                  <th className="px-4 py-3">Linked Case / Run</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Retest</th>
                  <th className="px-4 py-3">Age</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filtered.map((d) => (
                  <tr key={d.id} onClick={() => { setTransitionNote(''); setDetailId(d.id); }} className="cursor-pointer hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-400">
                      <div>{d.defectKey}</div>
                      <div className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}>{d.refCode}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-medium">{d.title}</div>
                      <div className="line-clamp-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>{d.observedResult}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {d.linkedCaseRecordId ? caseMap.get(d.linkedCaseRecordId)?.caseId ?? '—' : '—'}
                      {d.linkedRunId && <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{runMap.get(d.linkedRunId)?.refCode ?? ''}</div>}
                    </td>
                    <td className="px-4 py-3"><StatusBadge label={d.severity} /></td>
                    <td className="px-4 py-3"><StatusBadge label={d.stage} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">{staffMap.get(d.ownerId)?.name ?? '—'}</td>
                    <td className="px-4 py-3"><StatusBadge label={d.retestResult} /></td>
                    <td className="px-4 py-3 tabular-nums" style={{ color: 'var(--text-secondary)' }}>{daysBetween(d.createdAt)}d</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail & Retest Workflow Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail ? `${detail.defectKey} — ${detail.title}` : ''}
        subtitle={detail ? `${detail.refCode} · Logged ${formatDateTime(detail.createdAt)} · ${daysBetween(detail.createdAt)} days old · Reopened ${detail.reopenCount}x` : ''}
        size="xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge label={detail.severity} />
                <StatusBadge label={detail.stage} />
                <StatusBadge label={`Retest: ${detail.retestResult}`} />
                <span style={{ color: 'var(--text-secondary)' }}>Owner: {staffMap.get(detail.ownerId)?.name ?? '—'}</span>
              </div>
              {canArchive && (
                <button
                  type="button"
                  onClick={() => {
                    archiveDefect(detail.id, !detail.archived);
                    setDetailId(null);
                    addToast(detail.archived ? 'Defect restored' : 'Defect archived', 'info', detail.defectKey);
                  }}
                  className="surface-input inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]"
                >
                  {detail.archived ? <RotateCcw className="h-3 w-3" /> : <Archive className="h-3 w-3" />}
                  {detail.archived ? 'Restore' : 'Archive'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Observed Result</div>
                <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.observedResult}</p>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Expected Result</div>
                <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.expectedResult}</p>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Reproduction Note</div>
              <pre className="whitespace-pre-wrap rounded-lg border p-2.5 font-sans" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                {detail.reproductionNote || 'None provided.'}
              </pre>
            </div>

            {(detail.resolutionNote || detail.retestEvidenceNote) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {detail.resolutionNote && (
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Resolution Note</div>
                    <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.resolutionNote}</p>
                  </div>
                )}
                {detail.retestEvidenceNote && (
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Retest Evidence</div>
                    <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>{detail.retestEvidenceNote}</p>
                  </div>
                )}
              </div>
            )}

            {/* Stage Transition Controls */}
            <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/[0.04] p-3">
              <div className="mb-2 font-semibold">Transition Stage &amp; Retest Evidence</div>
              <input
                type="text"
                value={transitionNote}
                onChange={(e) => setTransitionNote(e.target.value)}
                placeholder="Optional resolution or retest evidence note..."
                className="surface-input mb-2.5 w-full rounded-lg px-2.5 py-1.5 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                {ALLOWED_DEFECT_TRANSITIONS[detail.stage].map((next) => (
                  <button
                    key={next}
                    type="button"
                    onClick={() => handleStageTransition(detail, next)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                  >
                    <ArrowRight className="h-3 w-3" /> Move to {next}
                  </button>
                ))}
              </div>
            </div>

            {/* Comments */}
            <div>
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Discussion &amp; Audit Notes ({detail.comments.length})
              </div>
              <div className="mb-2 space-y-1.5">
                {detail.comments.map((c) => (
                  <div key={c.id} className="rounded-lg border p-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                    <div className="flex justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      <span className="font-semibold text-cyan-400">{staffMap.get(c.authorId)?.name ?? 'User'}</span>
                      <span>{formatDateTime(c.createdAt)}</span>
                    </div>
                    <div className="mt-1">{c.text}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add comment..."
                  className="surface-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!commentText.trim()) return;
                    addDefectComment(detail.id, commentText);
                    setCommentText('');
                    addToast('Comment added', 'success');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-violet-500/20 px-3 py-1.5 text-xs font-medium text-violet-300 hover:bg-violet-500/30"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Post
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Log Defect Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Log New Defect"
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="def-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">Create Defect</button>
          </>
        }
      >
        <form id="def-form" onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Project</label>
              <select value={fProjectId} onChange={(e) => setFProjectId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Release</label>
              <select value={fReleaseId} onChange={(e) => setFReleaseId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {releases.filter((r) => r.projectId === fProjectId).map((r) => <option key={r.id} value={r.id}>{r.version}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Linked Test Case (Optional)</label>
              <select value={fCaseId} onChange={(e) => setFCaseId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                <option value="">None</option>
                {testCases.filter((c) => c.projectId === fProjectId).map((c) => <option key={c.id} value={c.id}>{c.caseId} — {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Linked Run (Optional)</label>
              <select value={fRunId} onChange={(e) => setFRunId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                <option value="">None</option>
                {testRuns.filter((r) => r.projectId === fProjectId).map((r) => <option key={r.id} value={r.id}>{r.refCode} — {r.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Severity</label>
              <select value={fSeverity} onChange={(e) => setFSeverity(e.target.value as DefectSeverity)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {['Blocker', 'Critical', 'Major', 'Minor', 'Trivial'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Owner</label>
              <select value={fOwnerId} onChange={(e) => setFOwnerId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Defect Title *</label>
            <input value={fTitle} onChange={(e) => setFTitle(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" required />
          </div>
          <div>
            <label className="mb-1 block font-medium">Reproduction Note</label>
            <textarea value={fRepro} onChange={(e) => setFRepro(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Observed Result</label>
              <textarea value={fObserved} onChange={(e) => setFObserved(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Expected Result</label>
              <textarea value={fExpected} onChange={(e) => setFExpected(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
