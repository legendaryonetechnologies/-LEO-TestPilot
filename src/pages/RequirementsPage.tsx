import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Plus,
  Upload,
  Download,
  Search,
  CheckCircle2,
  Archive,
  RotateCcw,
  Edit3,
  Eye,
  Grid3X3,
  List,
  FolderPlus,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { computeRequirementCoverage, filterByProject } from '../domain/metrics';
import { canPerform } from '../domain/permissions';
import { validateRequirementImportRows, type ImportedReqRow } from '../domain/validation';
import { downloadCSV, parseCsvText } from '../utils/export';
import { formatDate } from '../utils/cn';
import type { Priority, Requirement, RequirementStatus } from '../types/domain';

export const RequirementsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<'list' | 'matrix'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Requirement | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const activeRole = useTestPilotStore((s) => s.activeRole);
  const projectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const projects = useTestPilotStore((s) => s.projects);
  const staff = useTestPilotStore((s) => s.staff);
  const requirements = useTestPilotStore((s) => s.requirements);
  const testCases = useTestPilotStore((s) => s.testCases);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const defects = useTestPilotStore((s) => s.defects);
  const settings = useTestPilotStore((s) => s.settings);
  const addRequirement = useTestPilotStore((s) => s.addRequirement);
  const updateRequirement = useTestPilotStore((s) => s.updateRequirement);
  const setRequirementStatus = useTestPilotStore((s) => s.setRequirementStatus);
  const archiveRequirement = useTestPilotStore((s) => s.archiveRequirement);
  const bulkImportRequirements = useTestPilotStore((s) => s.bulkImportRequirements);
  const addProject = useTestPilotStore((s) => s.addProject);
  const addToast = useTestPilotStore((s) => s.addToast);

  const canCreate = canPerform(activeRole, 'create');
  const canUpdate = canPerform(activeRole, 'update');
  const canArchive = canPerform(activeRole, 'archive');
  const canApprove = canPerform(activeRole, 'approve_requirement');

  useEffect(() => {
    const focus = searchParams.get('focus');
    if (focus) {
      setDetailId(focus);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Form state
  const [fProjectId, setFProjectId] = useState(projects[0]?.id ?? '');
  const [fArea, setFArea] = useState(settings.productAreas[0] ?? 'Core');
  const [fReqId, setFReqId] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCriteria, setFCriteria] = useState('');
  const [fOwnerId, setFOwnerId] = useState(staff[0]?.id ?? '');
  const [fPriority, setFPriority] = useState<Priority>('High');
  const [fStatus, setFStatus] = useState<RequirementStatus>('Draft');
  const [formError, setFormError] = useState('');

  // Import state
  const [importProjectId, setImportProjectId] = useState(projects[0]?.id ?? '');
  const [importRaw, setImportRaw] = useState(
    'KVP-REQ-210,Bulk Payouts,Validate IFSC code format,Ensure 11-character alphanumeric synthetic IFSC format.,Shows inline error on invalid format.,High\nKVP-REQ-211,Reporting,Date range reset button,Provide one-click reset to current 30-day cycle.,Table restores all records cleanly.,Medium'
  );
  const [previewRows, setPreviewRows] = useState<ImportedReqRow[] | null>(null);

  // Project form state
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pClient, setPClient] = useState('');
  const [pLocation, setPLocation] = useState('Chennai, Tamil Nadu');
  const [pDesc, setPDesc] = useState('');

  const scopedReqs = useMemo(() => filterByProject(requirements, projectFilter), [requirements, projectFilter]);
  const coverageRows = useMemo(
    () => computeRequirementCoverage(scopedReqs, testCases, testRuns, defects),
    [scopedReqs, testCases, testRuns, defects]
  );
  const coverageMap = useMemo(() => new Map(coverageRows.map((r) => [r.requirement.id, r])), [coverageRows]);

  const filteredReqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedReqs.filter((r) => {
      if (!showArchived && r.archived) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (areaFilter !== 'ALL' && r.productArea !== areaFilter) return false;
      if (q && !(r.requirementId.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.description.toLowerCase().includes(q) || r.productArea.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [scopedReqs, showArchived, statusFilter, areaFilter, search]);

  const areas = useMemo(() => Array.from(new Set(requirements.map((r) => r.productArea))), [requirements]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);
  const detailReq = detailId ? requirements.find((r) => r.id === detailId) : null;

  const openCreate = () => {
    setEditing(null);
    setFProjectId(projectFilter !== 'ALL' ? projectFilter : projects[0]?.id ?? '');
    setFArea(settings.productAreas[0] ?? 'Settlements');
    setFReqId(`REQ-DEMO-${requirements.length + 101}`);
    setFTitle('');
    setFDesc('');
    setFCriteria('');
    setFOwnerId(staff[0]?.id ?? '');
    setFPriority('High');
    setFStatus('Draft');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (r: Requirement) => {
    setEditing(r);
    setFProjectId(r.projectId);
    setFArea(r.productArea);
    setFReqId(r.requirementId);
    setFTitle(r.title);
    setFDesc(r.description);
    setFCriteria(r.acceptanceCriteria);
    setFOwnerId(r.ownerId);
    setFPriority(r.priority);
    setFStatus(r.status);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fReqId.trim() || !fTitle.trim()) {
      setFormError('Requirement ID and Title are required.');
      return;
    }
    if (editing) {
      const res = updateRequirement(editing.id, {
        projectId: fProjectId,
        productArea: fArea,
        requirementId: fReqId.trim().toUpperCase(),
        title: fTitle.trim(),
        description: fDesc.trim(),
        acceptanceCriteria: fCriteria.trim(),
        ownerId: fOwnerId,
        priority: fPriority,
        status: fStatus,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to update.');
        return;
      }
      addToast('Requirement updated', 'success', `${fReqId} saved (rev ${editing.revision + 1}).`);
    } else {
      const res = addRequirement({
        projectId: fProjectId,
        productArea: fArea,
        requirementId: fReqId.trim().toUpperCase(),
        title: fTitle.trim(),
        description: fDesc.trim(),
        acceptanceCriteria: fCriteria.trim(),
        ownerId: fOwnerId,
        priority: fPriority,
        status: fStatus,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Failed to create.');
        return;
      }
      addToast('Requirement created', 'success', `${fReqId} added to traceability matrix.`);
    }
    setFormOpen(false);
  };

  const handlePreviewImport = () => {
    const parsed = parseCsvText(importRaw);
    const existingIds = new Set(requirements.map((r) => r.requirementId.toLowerCase()));
    setPreviewRows(validateRequirementImportRows(parsed, existingIds));
  };

  const handleCommitImport = () => {
    if (!previewRows) return;
    const validRows = previewRows.filter((r) => r.valid);
    const res = bulkImportRequirements(importProjectId, validRows);
    if (res.ok) {
      addToast(`Imported ${res.importedCount} requirements`, 'success', 'Invalid rows were skipped cleanly.');
      setImportOpen(false);
      setPreviewRows(null);
    } else {
      addToast(res.error ?? 'Import failed', 'error');
    }
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addProject({
      code: pCode,
      name: pName,
      clientLabel: pClient || 'Synthetic Demo Org',
      location: pLocation,
      description: pDesc,
      leadId: staff[0]?.id ?? 'usr_karthik',
    });
    if (!res.ok) {
      addToast(res.error ?? 'Could not create project', 'error');
      return;
    }
    addToast('Project created', 'success', `${pCode.toUpperCase()} — ${pName}`);
    setPCode('');
    setPName('');
    setPClient('');
    setPDesc('');
    setProjectModalOpen(false);
  };

  const handleExportCsv = () => {
    downloadCSV(
      'leo-testpilot-requirements.csv',
      ['Ref', 'Requirement ID', 'Project', 'Product Area', 'Title', 'Priority', 'Status', 'Linked Cases', 'Latest Outcome', 'Owner', 'Updated'],
      filteredReqs.map((r) => {
        const cov = coverageMap.get(r.id);
        return [
          r.refCode,
          r.requirementId,
          projectMap.get(r.projectId)?.name ?? r.projectId,
          r.productArea,
          r.title,
          r.priority,
          r.status,
          cov?.linkedCases.length ?? 0,
          cov?.latestRunOutcome ?? 'Untested',
          staffMap.get(r.ownerId)?.name ?? r.ownerId,
          formatDate(r.updatedAt),
        ];
      })
    );
    addToast('Requirements CSV exported', 'success', `${filteredReqs.length} rows exported matching active filters.`);
  };

  const coveredCount = coverageRows.filter((c) => c.covered).length;

  return (
    <div>
      <PageHeader
        title="Projects & Requirements"
        description="Manage product requirements, traceability links, and synthetic CSV imports across QA projects."
        badge={
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-400 tabular-nums">
            {coveredCount}/{coverageRows.length} Covered
          </span>
        }
        actions={
          <>
            {canCreate && (
              <button
                type="button"
                onClick={() => setProjectModalOpen(true)}
                className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
              >
                <FolderPlus className="h-3.5 w-3.5" /> New Project
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setPreviewRows(null);
                  setImportOpen(true);
                }}
                className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
              >
                <Upload className="h-3.5 w-3.5" /> Import CSV
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" /> New Requirement
              </button>
            )}
          </>
        }
      />

      {/* Project quick strip */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const pReqs = requirements.filter((r) => !r.archived && r.projectId === p.id);
          const pCases = testCases.filter((c) => !c.archived && c.projectId === p.id);
          return (
            <div key={p.id} className="surface-card rounded-xl p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-semibold text-cyan-400">{p.code}</span>
                  <h3 className="text-sm font-semibold">{p.name}</h3>
                </div>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {pReqs.length} req · {pCases.length} cases
                </span>
              </div>
              <p className="mt-1 line-clamp-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {p.location} — {p.clientLabel}
              </p>
            </div>
          );
        })}
      </div>

      {/* Controls */}
      <div className="surface-card mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-input)' }}>
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${tab === 'list' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              <List className="h-3.5 w-3.5" /> List View
            </button>
            <button
              type="button"
              onClick={() => setTab('matrix')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${tab === 'matrix' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'}`}
            >
              <Grid3X3 className="h-3.5 w-3.5" /> Coverage Matrix
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter requirements..."
              className="surface-input rounded-lg py-1.5 pl-8 pr-3 text-xs"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="surface-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            {['Draft', 'Review', 'Approved', 'Deferred', 'Archived'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="surface-input rounded-lg px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            className="rounded border-slate-500"
          />
          Show archived
        </label>
      </div>

      {/* Table or Matrix */}
      {tab === 'list' ? (
        filteredReqs.length === 0 ? (
          <EmptyState
            title="No requirements match filters"
            description="Adjust your search criteria or add a new requirement to start tracking coverage."
            action={
              canCreate ? (
                <button
                  type="button"
                  onClick={openCreate}
                  className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                >
                  Create Requirement
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="surface-card overflow-hidden rounded-xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <th className="px-4 py-3 font-semibold">Req ID</th>
                    <th className="px-4 py-3 font-semibold">Project / Area</th>
                    <th className="px-4 py-3 font-semibold">Title &amp; Acceptance</th>
                    <th className="px-4 py-3 font-semibold">Owner</th>
                    <th className="px-4 py-3 font-semibold">Priority</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Cases</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {filteredReqs.map((r) => {
                    const cov = coverageMap.get(r.id);
                    const proj = projectMap.get(r.projectId);
                    const owner = staffMap.get(r.ownerId);
                    return (
                      <tr key={r.id} className="transition hover:bg-white/[0.03]">
                        <td className="px-4 py-3 font-mono font-semibold text-cyan-400">
                          <div>{r.requirementId}</div>
                          <div className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}>
                            {r.refCode} · rev {r.revision}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{proj?.code ?? '—'}</div>
                          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{r.productArea}</div>
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetailId(r.id)}
                            className="text-left font-medium hover:text-cyan-400"
                          >
                            {r.title}
                          </button>
                          <div className="mt-0.5 line-clamp-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {r.acceptanceCriteria}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">{owner?.name ?? '—'}</td>
                        <td className="px-4 py-3"><StatusBadge label={r.priority} /></td>
                        <td className="px-4 py-3"><StatusBadge label={r.archived ? 'Archived' : r.status} /></td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {cov ? (
                            <div className="flex items-center gap-1.5">
                              <span>{cov.linkedCases.length}</span>
                              {cov.latestRunOutcome !== 'Untested' && <StatusBadge label={cov.latestRunOutcome} />}
                            </div>
                          ) : '0'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                          {formatDate(r.updatedAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailId(r.id)}
                              className="rounded p-1.5 hover:bg-white/10"
                              title="View details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {canUpdate && !r.archived && (
                              <button
                                type="button"
                                onClick={() => openEdit(r)}
                                className="rounded p-1.5 hover:bg-white/10"
                                title="Edit requirement"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canApprove && !r.archived && r.status !== 'Approved' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRequirementStatus(r.id, 'Approved');
                                  addToast('Requirement approved', 'success', `${r.requirementId} marked Approved.`);
                                }}
                                className="rounded p-1.5 text-emerald-400 hover:bg-emerald-500/10"
                                title="Approve requirement"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canArchive && (
                              <button
                                type="button"
                                onClick={() => {
                                  archiveRequirement(r.id, !r.archived);
                                  addToast(r.archived ? 'Requirement restored' : 'Requirement archived', 'info', r.requirementId);
                                }}
                                className="rounded p-1.5 hover:bg-white/10"
                                title={r.archived ? 'Restore' : 'Archive'}
                              >
                                {r.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        /* Coverage Matrix */
        <div className="surface-card overflow-hidden rounded-xl">
          <div className="border-b px-4 py-3 text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Traceability Matrix — Denominator: active requirements ({coverageRows.length}). Click any requirement or test case to inspect details.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b text-[11px] uppercase tracking-wider" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Area / Status</th>
                  <th className="px-4 py-3">Linked Test Cases</th>
                  <th className="px-4 py-3">Latest Run Outcome</th>
                  <th className="px-4 py-3">Open Defects</th>
                  <th className="px-4 py-3">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {coverageRows.map((row) => (
                  <tr key={row.requirement.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailId(row.requirement.id)}
                        className="font-mono font-semibold text-cyan-400 hover:underline"
                      >
                        {row.requirement.requirementId}
                      </button>
                      <div className="mt-0.5 text-xs">{row.requirement.title}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="mb-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {row.requirement.productArea}
                      </div>
                      <StatusBadge label={row.requirement.status} />
                    </td>
                    <td className="px-4 py-3">
                      {row.linkedCases.length === 0 ? (
                        <Link to="/test-cases" className="text-[11px] text-amber-400 hover:underline">
                          Unlinked — add case
                        </Link>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {row.linkedCases.map((tc) => (
                            <Link
                              key={tc.id}
                              to={`/test-cases?focus=${tc.id}`}
                              className="rounded border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 hover:bg-cyan-500/20"
                            >
                              {tc.caseId} (v{tc.version})
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge label={row.latestRunOutcome} /></td>
                    <td className="px-4 py-3 tabular-nums">
                      {row.openDefects > 0 ? (
                        <span className="font-semibold text-rose-400">{row.openDefects} open</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>0</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={row.covered ? (row.passed ? 'Pass' : 'Active') : 'Blocked'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailReq)}
        onClose={() => setDetailId(null)}
        title={detailReq ? `${detailReq.requirementId} — ${detailReq.title}` : ''}
        subtitle={detailReq ? `${projectMap.get(detailReq.projectId)?.name ?? ''} · ${detailReq.productArea} · Revision ${detailReq.revision}` : ''}
        size="lg"
      >
        {detailReq && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={detailReq.priority} />
              <StatusBadge label={detailReq.status} />
              <span style={{ color: 'var(--text-secondary)' }}>
                Owner: {staffMap.get(detailReq.ownerId)?.name ?? '—'}
              </span>
            </div>
            <div>
              <div className="mb-1 font-semibold uppercase tracking-wide text-[10px]" style={{ color: 'var(--text-muted)' }}>Description</div>
              <p className="rounded-lg border p-3 leading-relaxed" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                {detailReq.description}
              </p>
            </div>
            <div>
              <div className="mb-1 font-semibold uppercase tracking-wide text-[10px]" style={{ color: 'var(--text-muted)' }}>Acceptance Criteria</div>
              <p className="rounded-lg border p-3 leading-relaxed" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                {detailReq.acceptanceCriteria}
              </p>
            </div>
            <div>
              <div className="mb-1.5 font-semibold uppercase tracking-wide text-[10px]" style={{ color: 'var(--text-muted)' }}>
                Linked Test Cases ({coverageMap.get(detailReq.id)?.linkedCases.length ?? 0})
              </div>
              {(coverageMap.get(detailReq.id)?.linkedCases ?? []).length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No test cases linked yet. Visit Test Case Repository to create one.</p>
              ) : (
                <div className="space-y-1.5">
                  {(coverageMap.get(detailReq.id)?.linkedCases ?? []).map((tc) => (
                    <Link
                      key={tc.id}
                      to={`/test-cases?focus=${tc.id}`}
                      className="flex items-center justify-between rounded-lg border px-3 py-2 hover:border-cyan-400"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span>
                        <span className="font-mono font-semibold text-cyan-400">{tc.caseId}</span> — {tc.title}
                      </span>
                      <StatusBadge label={`v${tc.version}`} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create/Edit Requirement Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.requirementId}` : 'Create Requirement'}
        subtitle="Requirements feed directly into the test coverage matrix and release readiness denominator."
        footer={
          <>
            <button type="button" onClick={() => setFormOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">
              Cancel
            </button>
            <button type="submit" form="req-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400">
              {editing ? 'Save Revision' : 'Create Requirement'}
            </button>
          </>
        }
      >
        <form id="req-form" onSubmit={handleSave} className="space-y-3 text-xs">
          {formError && <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">{formError}</div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Project *</label>
              <select value={fProjectId} onChange={(e) => setFProjectId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Product Area *</label>
              <select value={fArea} onChange={(e) => setFArea(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {settings.productAreas.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Requirement ID *</label>
              <input value={fReqId} onChange={(e) => setFReqId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2 font-mono" required />
            </div>
            <div>
              <label className="mb-1 block font-medium">Owner *</label>
              <select value={fOwnerId} onChange={(e) => setFOwnerId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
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
              <select value={fStatus} onChange={(e) => setFStatus(e.target.value as RequirementStatus)} className="surface-input w-full rounded-lg px-2.5 py-2">
                {['Draft', 'Review', 'Approved', 'Deferred'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Title *</label>
            <input value={fTitle} onChange={(e) => setFTitle(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" placeholder="Clear, testable requirement statement" required />
          </div>
          <div>
            <label className="mb-1 block font-medium">Description</label>
            <textarea value={fDesc} onChange={(e) => setFDesc(e.target.value)} rows={3} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Acceptance Criteria</label>
            <textarea value={fCriteria} onChange={(e) => setFCriteria(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Synthetic Requirements (CSV)"
        subtitle="Columns: requirementId, productArea, title, description, acceptanceCriteria, priority"
        size="xl"
        footer={
          <>
            <button type="button" onClick={() => setImportOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="button" onClick={handlePreviewImport} className="surface-input rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400">
              Validate &amp; Preview
            </button>
            {previewRows && previewRows.some((r) => r.valid) && (
              <button type="button" onClick={handleCommitImport} className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">
                Import {previewRows.filter((r) => r.valid).length} Valid Rows
              </button>
            )}
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Target Project</label>
            <select value={importProjectId} onChange={(e) => setImportProjectId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2 sm:w-72">
              {projects.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Paste CSV Rows (No header required)</label>
            <textarea
              rows={5}
              value={importRaw}
              onChange={(e) => {
                setImportRaw(e.target.value);
                setPreviewRows(null);
              }}
              className="surface-input w-full rounded-lg p-2.5 font-mono text-[11px]"
            />
          </div>
          {previewRows && (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Req ID</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Priority</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {previewRows.map((r) => (
                    <tr key={r.rowNumber}>
                      <td className="px-3 py-2">{r.rowNumber}</td>
                      <td className="px-3 py-2 font-mono">{r.requirementId || '—'}</td>
                      <td className="px-3 py-2">{r.title || '—'}</td>
                      <td className="px-3 py-2">{r.priority}</td>
                      <td className="px-3 py-2">
                        {r.valid ? (
                          <span className="text-emerald-400">Valid</span>
                        ) : (
                          <span className="text-rose-400">{r.error}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* New Project Modal */}
      <Modal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        title="Add Project"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setProjectModalOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button type="submit" form="proj-form" className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950">Create Project</button>
          </>
        }
      >
        <form id="proj-form" onSubmit={handleCreateProject} className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block font-medium">Code *</label>
              <input value={pCode} onChange={(e) => setPCode(e.target.value)} placeholder="MED" className="surface-input w-full rounded-lg px-2.5 py-2 font-mono uppercase" required />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block font-medium">Project Name *</label>
              <input value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Nilgiri Lab Portal" className="surface-input w-full rounded-lg px-2.5 py-2" required />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Client Label (Fictional)</label>
            <input value={pClient} onChange={(e) => setPClient(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Location Label</label>
            <input value={pLocation} onChange={(e) => setPLocation(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Description</label>
            <textarea value={pDesc} onChange={(e) => setPDesc(e.target.value)} rows={2} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
