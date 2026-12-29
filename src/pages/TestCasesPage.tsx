import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Copy,
  Archive,
  RotateCcw,
  Edit3,
  Eye,
  History,
  Trash2,
  Download,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { filterByProject } from '../domain/metrics';
import { canPerform } from '../domain/permissions';
import { downloadCSV } from '../utils/export';
import { formatDate, formatDateTime, generateId } from '../utils/cn';
import type { Priority, TestCase, TestCaseStatus, TestStep, TestType } from '../types/domain';

export const TestCasesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [suiteFilter, setSuiteFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TestCase | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const activeRole = useTestPilotStore((s) => s.activeRole);
  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const projects = useTestPilotStore((s) => s.projects);
  const requirements = useTestPilotStore((s) => s.requirements);
  const testCases = useTestPilotStore((s) => s.testCases);
  const staff = useTestPilotStore((s) => s.staff);
  const settings = useTestPilotStore((s) => s.settings);
  const addTestCase = useTestPilotStore((s) => s.addTestCase);
  const updateTestCase = useTestPilotStore((s) => s.updateTestCase);
  const duplicateTestCase = useTestPilotStore((s) => s.duplicateTestCase);
  const archiveTestCase = useTestPilotStore((s) => s.archiveTestCase);
  const addToast = useTestPilotStore((s) => s.addToast);

  const canCreate = canPerform(activeRole, 'create');
  const canUpdate = canPerform(activeRole, 'update');
  const canArchive = canPerform(activeRole, 'archive');

  useEffect(() => {
    const focus = searchParams.get('focus');
    if (focus) {
      setDetailId(focus);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Form state
  const [fCaseId, setFCaseId] = useState('');
  const [fProjectId, setFProjectId] = useState(projects[0]?.id ?? '');
  const [fSuite, setFSuite] = useState(settings.suites[0] ?? 'Smoke Suite');
  const [fTitle, setFTitle] = useState('');
  const [fPreconditions, setFPreconditions] = useState('');
  const [fExpected, setFExpected] = useState('');
  const [fType, setFType] = useState<TestType>('Functional');
  const [fPriority, setFPriority] = useState<Priority>('High');
  const [fStatus, setFStatus] = useState<TestCaseStatus>('Active');
  const [fLinkedReqs, setFLinkedReqs] = useState<string[]>([]);
  const [fSteps, setFSteps] = useState<TestStep[]>([]);
  const [fChangeNote, setFChangeNote] = useState('');
  const [formError, setFormError] = useState('');

  const scopedCases = useMemo(() => filterByProject(testCases, projectFilter), [testCases, projectFilter]);
  const reqMap = useMemo(() => new Map(requirements.map((r) => [r.id, r])), [requirements]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const suites = useMemo(() => Array.from(new Set([...settings.suites, ...testCases.map((c) => c.suite)])), [settings.suites, testCases]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedCases.filter((tc) => {
      if (!showArchived && tc.archived) return false;
      if (suiteFilter !== 'ALL' && tc.suite !== suiteFilter) return false;
      if (statusFilter !== 'ALL' && tc.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && tc.testType !== typeFilter) return false;
      if (q && !(tc.caseId.toLowerCase().includes(q) || tc.title.toLowerCase().includes(q) || tc.suite.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scopedCases, showArchived, suiteFilter, statusFilter, typeFilter, search]);

  const detailCase = detailId ? testCases.find((c) => c.id === detailId) : null;

  const openCreate = () => {
    setEditing(null);
    const defaultProj = projectFilter !== 'ALL' ? projectFilter : projects[0]?.id ?? '';
    setFProjectId(defaultProj);
    setFCaseId(`TC-DEMO-${testCases.length + 101}`);
    setFSuite(suites[0] ?? 'Smoke Suite');
    setFTitle('');
    setFPreconditions('');
    setFExpected('');
    setFType('Functional');
    setFPriority('High');
    setFStatus('Active');
    setFLinkedReqs([]);
    setFSteps([{ id: generateId('stp'), order: 1, action: '', expectedResult: '' }]);
    setFChangeNote('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (tc: TestCase) => {
    setEditing(tc);
    setFProjectId(tc.projectId);
    setFCaseId(tc.caseId);
    setFSuite(tc.suite);
    setFTitle(tc.title);
    setFPreconditions(tc.preconditions);
    setFExpected(tc.expectedResult);
    setFType(tc.testType);
    setFPriority(tc.priority);
    setFStatus(tc.status);
    setFLinkedReqs([...tc.linkedRequirementIds]);
    setFSteps(tc.steps.map((s) => ({ ...s })));
    setFChangeNote('');
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fCaseId.trim() || !fTitle.trim()) {
      setFormError('Case ID and Title are required.');
      return;
    }
    const cleanSteps = fSteps
      .filter((s) => s.action.trim().length > 0)
      .map((s, idx) => ({ ...s, order: idx + 1 }));

    if (cleanSteps.length === 0) {
      setFormError('Add at least one test step with an action description.');
      return;
    }

    if (editing) {
      const res = updateTestCase(
        editing.id,
        {
          suite: fSuite,
          title: fTitle.trim(),
          preconditions: fPreconditions.trim(),
          expectedResult: fExpected.trim(),
          testType: fType,
          priority: fPriority,
          status: fStatus,
          linkedRequirementIds: fLinkedReqs,
          steps: cleanSteps,
        },
        fChangeNote.trim() || `Revised steps and expected outcome (v${editing.version + 1}).`,
        true
      );
      if (!res.ok) {
        setFormError(res.error ?? 'Update failed.');
        return;
      }
      addToast('Test case versioned', 'success', `${editing.caseId} bumped to v${editing.version + 1}. Existing run snapshots preserved.`);
    } else {
      const res = addTestCase({
        caseId: fCaseId.trim().toUpperCase(),
        projectId: fProjectId,
        linkedRequirementIds: fLinkedReqs,
        suite: fSuite,
        title: fTitle.trim(),
        preconditions: fPreconditions.trim(),
        steps: cleanSteps,
        expectedResult: fExpected.trim() || cleanSteps[cleanSteps.length - 1].expectedResult,
        testType: fType,
        priority: fPriority,
        status: fStatus,
        ownerId: staff[0]?.id ?? 'usr_karthik',
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Create failed.');
        return;
      }
      addToast('Test case created', 'success', `${fCaseId} v1 added to ${fSuite}.`);
    }
    setFormOpen(false);
  };

  const toggleReq = (id: string) => {
    setFLinkedReqs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExport = () => {
    downloadCSV(
      'leo-testpilot-cases.csv',
      ['Case ID', 'Version', 'Suite', 'Title', 'Type', 'Priority', 'Status', 'Steps', 'Linked Requirements', 'Updated'],
      filtered.map((c) => [
        c.caseId,
        `v${c.version}`,
        c.suite,
        c.title,
        c.testType,
        c.priority,
        c.status,
        c.steps.length,
        c.linkedRequirementIds.map((rid) => reqMap.get(rid)?.requirementId ?? rid).join('; '),
        formatDate(c.updatedAt),
      ])
    );
    addToast('Test cases CSV exported', 'success', `${filtered.length} cases exported.`);
  };

  const projectReqs = requirements.filter((r) => !r.archived && r.projectId === fProjectId);

  return (
    <div>
      <PageHeader
        title="Test Case Repository"
        description="Versioned test cases with step lists, reusable suites, and requirement links. Executed runs keep frozen snapshots."
        badge={
          <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-300 tabular-nums">
            {scopedCases.filter((c) => !c.archived).length} Active/Draft
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" /> New Test Case
              </button>
            )}
          </>
        }
      />

      <div className="surface-card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case ID, title, suite..."
              className="surface-input rounded-lg py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <select value={suiteFilter} onChange={(e) => setSuiteFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
            <option value="ALL">All Suites</option>
            {suites.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
            <option value="ALL">All Types</option>
            {['Functional', 'Regression', 'Integration', 'Smoke', 'Accessibility', 'Performance', 'Usability'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="surface-input rounded-lg px-2.5 py-1.5 text-xs">
            <option value="ALL">All Statuses</option>
            {['Draft', 'Active', 'Deprecated'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No test cases found" description="Try clearing filters or create a new versioned test case." />
      ) : (
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3 font-semibold">Case ID</th>
                  <th className="px-4 py-3 font-semibold">Suite / Type</th>
                  <th className="px-4 py-3 font-semibold">Title &amp; Preconditions</th>
                  <th className="px-4 py-3 font-semibold">Linked Reqs</th>
                  <th className="px-4 py-3 font-semibold">Steps</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Updated</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filtered.map((tc) => (
                  <tr key={tc.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-400">
                      <div>{tc.caseId}</div>
                      <div className="text-[10px] font-normal text-violet-300">v{tc.version}{tc.revisions.length > 0 ? ` (${tc.revisions.length} prior)` : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{tc.suite}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{tc.testType}</div>
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <button type="button" onClick={() => setDetailId(tc.id)} className="text-left font-medium hover:text-cyan-400">
                        {tc.title}
                      </button>
                      <div className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {tc.preconditions || 'No preconditions listed.'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {tc.linkedRequirementIds.length === 0 ? (
                          <span style={{ color: 'var(--text-muted)' }}>None</span>
                        ) : (
                          tc.linkedRequirementIds.map((rid) => (
                            <span key={rid} className="rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                              {reqMap.get(rid)?.requirementId ?? rid}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{tc.steps.length}</td>
                    <td className="px-4 py-3"><StatusBadge label={tc.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge label={tc.archived ? 'Archived' : tc.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>{formatDate(tc.updatedAt)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setDetailId(tc.id)} className="rounded p-1.5 hover:bg-white/10" title="View case & revisions">
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canUpdate && !tc.archived && (
                          <button type="button" onClick={() => openEdit(tc)} className="rounded p-1.5 hover:bg-white/10" title="Edit & bump version">
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canCreate && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = duplicateTestCase(tc.id);
                              if (res.ok) addToast('Test case duplicated', 'info', `Cloned from ${tc.caseId}.`);
                            }}
                            className="rounded p-1.5 hover:bg-white/10"
                            title="Copy case"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => {
                              archiveTestCase(tc.id, !tc.archived);
                              addToast(tc.archived ? 'Case restored' : 'Case archived', 'info', tc.caseId);
                            }}
                            className="rounded p-1.5 hover:bg-white/10"
                            title={tc.archived ? 'Restore' : 'Archive'}
                          >
                            {tc.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal with Revision History */}
      <Modal
        open={Boolean(detailCase)}
        onClose={() => setDetailId(null)}
        title={detailCase ? `${detailCase.caseId} (v${detailCase.version}) — ${detailCase.title}` : ''}
        subtitle={detailCase ? `${detailCase.suite} · ${detailCase.testType} · Updated ${formatDateTime(detailCase.updatedAt)}` : ''}
        size="xl"
      >
        {detailCase && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={detailCase.priority} />
              <StatusBadge label={detailCase.status} />
              {detailCase.linkedRequirementIds.map((rid) => (
                <span key={rid} className="rounded bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                  {reqMap.get(rid)?.requirementId ?? rid}
                </span>
              ))}
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>Preconditions</div>
              <p className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                {detailCase.preconditions || 'None'}
              </p>
            </div>
            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                Execution Steps ({detailCase.steps.length})
              </div>
              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                      <th className="w-10 px-3 py-2">#</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Expected Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {detailCase.steps.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2 font-mono text-cyan-400">{s.order}</td>
                        <td className="px-3 py-2">{s.action}</td>
                        <td className="px-3 py-2" style={{ color: 'var(--text-secondary)' }}>{s.expectedResult}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                <History className="h-3.5 w-3.5" /> Revision History ({detailCase.revisions.length})
              </div>
              {detailCase.revisions.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No prior revisions yet. Editing creates a new version while preserving executed run snapshots.</p>
              ) : (
                <div className="space-y-2">
                  {detailCase.revisions.map((rev) => (
                    <div key={rev.version} className="rounded-lg border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-violet-300">v{rev.version} — {rev.title}</span>
                        <span style={{ color: 'var(--text-muted)' }}>{formatDateTime(rev.changedAt)}</span>
                      </div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {rev.changeNote} · By {staffMap.get(rev.changedBy)?.name ?? rev.changedBy}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create/Edit Test Case Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.caseId} (Creates v${editing.version + 1})` : 'Create Test Case'}
        subtitle="Existing executed test runs retain their frozen snapshot version."
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="tc-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">
              {editing ? `Save as v${editing.version + 1}` : 'Create Case'}
            </button>
          </>
        }
      >
        <form id="tc-form" onSubmit={handleSave} className="space-y-3 text-xs">
          {formError && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">{formError}</div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Case ID *</label>
              <input value={fCaseId} onChange={(e) => setFCaseId(e.target.value)} disabled={Boolean(editing)} className="surface-input w-full rounded-lg px-2.5 py-2 font-mono disabled:opacity-60" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Project</label>
              <select value={fProjectId} onChange={(e) => setFProjectId(e.target.value)} disabled={Boolean(editing)} className="surface-input w-full rounded-lg px-2.5 py-2 disabled:opacity-60">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Suite</label>
              <select value={fSuite} onChange={(e) => setFSuite(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {suites.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Test Type</label>
              <select value={fType} onChange={(e) => setFType(e.target.value as TestType)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {['Functional', 'Regression', 'Integration', 'Smoke', 'Accessibility', 'Performance', 'Usability'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Priority</label>
              <select value={fPriority} onChange={(e) => setFPriority(e.target.value as Priority)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {['Critical', 'High', 'Medium', 'Low'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Status</label>
              <select value={fStatus} onChange={(e) => setFStatus(e.target.value as TestCaseStatus)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {['Draft', 'Active', 'Deprecated'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Title *</label>
            <input value={fTitle} onChange={(e) => setFTitle(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" required />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Preconditions</label>
              <textarea value={fPreconditions} onChange={(e) => setFPreconditions(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Overall Expected Result</label>
              <textarea value={fExpected} onChange={(e) => setFExpected(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium">Link Requirements ({fLinkedReqs.length} selected)</label>
            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto rounded-lg border p-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
              {projectReqs.length === 0 ? (
                <span style={{ color: 'var(--text-muted)' }}>No requirements in this project yet.</span>
              ) : (
                projectReqs.map((r) => {
                  const selected = fLinkedReqs.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleReq(r.id)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-mono transition ${
                        selected ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300' : 'border-slate-600/40 hover:border-cyan-500/50'
                      }`}
                    >
                      {r.requirementId}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-medium">Test Steps *</label>
              <button
                type="button"
                onClick={() => setFSteps((prev) => [...prev, { id: generateId('stp'), order: prev.length + 1, action: '', expectedResult: '' }])}
                className="text-[11px] font-medium text-cyan-400 hover:underline"
              >
                + Add step
              </button>
            </div>
            <div className="space-y-2">
              {fSteps.map((s, idx) => (
                <div key={s.id} className="grid grid-cols-12 items-start gap-2">
                  <div className="col-span-1 pt-2 text-center font-mono text-cyan-400">{idx + 1}</div>
                  <input
                    value={s.action}
                    onChange={(e) => setFSteps((prev) => prev.map((x) => (x.id === s.id ? { ...x, action: e.target.value } : x)))}
                    placeholder="Action performed..."
                    className="surface-input col-span-5 rounded-lg px-2.5 py-1.5"
                  />
                  <input
                    value={s.expectedResult}
                    onChange={(e) => setFSteps((prev) => prev.map((x) => (x.id === s.id ? { ...x, expectedResult: e.target.value } : x)))}
                    placeholder="Expected result..."
                    className="surface-input col-span-5 rounded-lg px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => setFSteps((prev) => prev.filter((x) => x.id !== s.id))}
                    className="col-span-1 mt-1.5 flex justify-center text-slate-400 hover:text-rose-400"
                    disabled={fSteps.length <= 1}
                    title="Remove step"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {editing && (
            <div>
              <label className="mb-1 block font-medium">Revision Change Note</label>
              <input value={fChangeNote} onChange={(e) => setFChangeNote(e.target.value)} placeholder="Describe why this case version changed..." className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};
