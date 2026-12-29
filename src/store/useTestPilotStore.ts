import { create } from 'zustand';
import { createSeedDatabase } from '../data/seedData';
import { evaluateReleaseReadiness } from '../domain/metrics';
import { validateBackupPayload } from '../domain/validation';
import type {
  ActivityEntry,
  AppSettings,
  DatabaseState,
  DefectRecord,
  DefectStage,
  Project,
  ReleaseDecision,
  ReleaseRecord,
  ReleaseReview,
  Requirement,
  RequirementStatus,
  ResultOutcome,
  ResultRecord,
  RetestOutcome,
  RoleId,
  StepResult,
  TestCase,
  TestRun,
  TestStep,
} from '../types/domain';
import { generateId } from '../utils/cn';

const STORAGE_KEY = 'leo_testpilot_db_v1';

function loadInitialState(): DatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const checked = validateBackupPayload(parsed);
      if (checked.valid && checked.data) {
        return checked.data;
      }
    }
  } catch {
    // Fallback to seed data if storage is unavailable or corrupted
  }
  const seed = createSeedDatabase();
  saveState(seed);
  return seed;
}

function saveState(state: DatabaseState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function nextRefCode(prefix: string, existingCount: number): string {
  return `${prefix}-${String(existingCount + 1).padStart(3, '0')}`;
}

function makeActivity(
  state: DatabaseState,
  module: ActivityEntry['module'],
  entityRef: string,
  action: string,
  summary: string
): ActivityEntry {
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId: state.activeUserId,
    actorRole: state.activeRole,
    module,
    entityRef,
    action,
    summary,
  };
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface TestPilotStore extends DatabaseState {
  toasts: ToastMessage[];
  addToast: (title: string, type?: ToastMessage['type'], description?: string) => void;
  dismissToast: (id: string) => void;

  setActiveRole: (role: RoleId) => void;
  setActiveProjectFilter: (projectId: string) => void;
  setTheme: (theme: 'dark' | 'light') => void;

  // Projects & Releases
  addProject: (input: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'active'>) => { ok: boolean; error?: string; id?: string };
  addRelease: (input: Omit<ReleaseRecord, 'id' | 'createdAt' | 'updatedAt'>) => { ok: boolean; error?: string; id?: string };
  updateReleaseStatus: (id: string, status: ReleaseRecord['status']) => void;

  // Requirements
  addRequirement: (input: Omit<Requirement, 'id' | 'refCode' | 'revision' | 'archived' | 'createdAt' | 'updatedAt'>) => { ok: boolean; error?: string; id?: string };
  updateRequirement: (id: string, patch: Partial<Pick<Requirement, 'projectId' | 'productArea' | 'requirementId' | 'title' | 'description' | 'acceptanceCriteria' | 'ownerId' | 'priority' | 'status'>>) => { ok: boolean; error?: string };
  setRequirementStatus: (id: string, status: RequirementStatus) => void;
  archiveRequirement: (id: string, archived: boolean) => void;
  bulkImportRequirements: (projectId: string, rows: { requirementId: string; productArea: string; title: string; description: string; acceptanceCriteria: string; priority: Requirement['priority'] }[]) => { ok: boolean; importedCount: number; error?: string };

  // Test Cases
  addTestCase: (input: Omit<TestCase, 'id' | 'refCode' | 'version' | 'revisions' | 'archived' | 'createdAt' | 'updatedAt'>) => { ok: boolean; error?: string; id?: string };
  updateTestCase: (id: string, patch: Partial<Pick<TestCase, 'title' | 'suite' | 'preconditions' | 'steps' | 'expectedResult' | 'testType' | 'priority' | 'status' | 'linkedRequirementIds' | 'ownerId'>>, changeNote?: string, bumpVersion?: boolean) => { ok: boolean; error?: string };
  duplicateTestCase: (id: string) => { ok: boolean; id?: string };
  archiveTestCase: (id: string, archived: boolean) => void;

  // Test Runs
  addTestRun: (input: {
    projectId: string;
    releaseId: string;
    title: string;
    buildLabel: string;
    environmentLabel: string;
    suiteLabel: string;
    assignedTesterId: string;
    plannedDate: string;
    notes: string;
    selectedCaseIds: string[];
  }) => { ok: boolean; error?: string; id?: string };
  updateTestRunStatus: (id: string, status: TestRun['status']) => void;
  assignRunItemTester: (runId: string, itemId: string, testerId: string) => void;
  archiveTestRun: (id: string, archived: boolean) => void;

  // Result Records
  recordResult: (input: {
    runId: string;
    runItemId: string;
    outcome: Exclude<ResultOutcome, 'Untested'>;
    actualResultNote: string;
    evidenceNote: string;
    durationMinutes: number;
    stepResults: StepResult[];
    createDefectIfFailed?: boolean;
    defectSeverity?: DefectRecord['severity'];
  }) => { ok: boolean; error?: string; id?: string; defectId?: string };

  // Defects
  addDefect: (input: {
    projectId: string;
    releaseId: string;
    linkedCaseRecordId: string | null;
    linkedRunId: string | null;
    linkedResultId: string | null;
    title: string;
    reproductionNote: string;
    observedResult: string;
    expectedResult: string;
    severity: DefectRecord['severity'];
    ownerId: string;
  }) => { ok: boolean; error?: string; id?: string };
  updateDefect: (id: string, patch: Partial<Pick<DefectRecord, 'title' | 'reproductionNote' | 'observedResult' | 'expectedResult' | 'severity' | 'ownerId' | 'resolutionNote' | 'retestResult' | 'retestEvidenceNote'>>) => void;
  transitionDefectStage: (id: string, nextStage: DefectStage, note?: string, retestResult?: RetestOutcome) => { ok: boolean; error?: string };
  addDefectComment: (id: string, text: string) => void;
  archiveDefect: (id: string, archived: boolean) => void;

  // Release Reviews
  addReleaseReview: (input: {
    releaseId: string;
    minCoveragePct: number;
    minPassRatePct: number;
    maxBlockerCount: number;
    maxCriticalCount: number;
    reviewerId: string;
    reason: string;
  }) => { ok: boolean; error?: string; id?: string };
  updateReleaseReview: (id: string, patch: Partial<Pick<ReleaseReview, 'minCoveragePct' | 'minPassRatePct' | 'maxBlockerCount' | 'maxCriticalCount' | 'requiredSuitesChecked' | 'reviewerId' | 'reason'>>) => void;
  submitReleaseDecision: (id: string, decision: ReleaseDecision, reason: string) => { ok: boolean; error?: string };

  // Settings & Data Management
  updateSettings: (patch: Partial<AppSettings>) => void;
  exportBackupObject: () => DatabaseState;
  restoreBackup: (payload: unknown) => { ok: boolean; errors: string[] };
  resetDemoData: () => void;
}

const initialDb = loadInitialState();

function persistAndSet(
  set: (partial: Partial<TestPilotStore>) => void,
  next: DatabaseState
): void {
  saveState(next);
  set(next);
}

function getDbSlice(state: TestPilotStore): DatabaseState {
  return {
    schemaVersion: state.schemaVersion,
    initializedAt: state.initializedAt,
    activeRole: state.activeRole,
    activeUserId: state.activeUserId,
    activeProjectFilter: state.activeProjectFilter,
    staff: state.staff,
    projects: state.projects,
    releases: state.releases,
    requirements: state.requirements,
    testCases: state.testCases,
    testRuns: state.testRuns,
    results: state.results,
    defects: state.defects,
    releaseReviews: state.releaseReviews,
    activities: state.activities,
    settings: state.settings,
  };
}

export const useTestPilotStore = create<TestPilotStore>((set, get) => ({
  ...initialDb,
  toasts: [],

  addToast: (title, type = 'info', description) => {
    const id = generateId('toast');
    set((s) => ({ toasts: [...s.toasts, { id, title, type, description }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3800);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setActiveRole: (role) => {
    const db = getDbSlice(get());
    const matchingUser = db.staff.find((u) => u.role === role);
    const next: DatabaseState = {
      ...db,
      activeRole: role,
      activeUserId: matchingUser ? matchingUser.id : db.activeUserId,
      activities: [
        makeActivity(db, 'system', role, 'Switched Role', `Switched simulated demo role to ${role}.`),
        ...db.activities.slice(0, 149),
      ],
    };
    persistAndSet(set, next);
  },

  setActiveProjectFilter: (projectId) => {
    const next = { ...getDbSlice(get()), activeProjectFilter: projectId };
    persistAndSet(set, next);
  },

  setTheme: (theme) => {
    const db = getDbSlice(get());
    const next = { ...db, settings: { ...db.settings, theme } };
    document.documentElement.setAttribute('data-theme', theme);
    persistAndSet(set, next);
  },

  addProject: (input) => {
    const db = getDbSlice(get());
    if (!input.code.trim() || !input.name.trim()) {
      return { ok: false, error: 'Project code and name are required.' };
    }
    if (db.projects.some((p) => p.code.toLowerCase() === input.code.trim().toLowerCase())) {
      return { ok: false, error: `Project code "${input.code}" already exists.` };
    }
    const now = new Date().toISOString();
    const project: Project = {
      ...input,
      id: generateId('prj'),
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      projects: [project, ...db.projects],
      activities: [makeActivity(db, 'requirements', project.code, 'Created Project', `Added project ${project.name}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: project.id };
  },

  addRelease: (input) => {
    const db = getDbSlice(get());
    if (!input.code.trim() || !input.version.trim()) {
      return { ok: false, error: 'Release code and version are required.' };
    }
    if (db.releases.some((r) => r.code.toLowerCase() === input.code.trim().toLowerCase())) {
      return { ok: false, error: `Release code "${input.code}" already exists.` };
    }
    const now = new Date().toISOString();
    const release: ReleaseRecord = {
      ...input,
      id: generateId('rel'),
      code: input.code.trim().toUpperCase(),
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      releases: [release, ...db.releases],
      activities: [makeActivity(db, 'releases', release.code, 'Created Release', `Scheduled ${release.title}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: release.id };
  },

  updateReleaseStatus: (id, status) => {
    const db = getDbSlice(get());
    const rel = db.releases.find((r) => r.id === id);
    if (!rel) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      releases: db.releases.map((r) => (r.id === id ? { ...r, status, updatedAt: now } : r)),
      activities: [makeActivity(db, 'releases', rel.code, 'Updated Status', `Changed release status to ${status}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  addRequirement: (input) => {
    const db = getDbSlice(get());
    if (!input.requirementId.trim() || !input.title.trim()) {
      return { ok: false, error: 'Requirement ID and title are required.' };
    }
    if (db.requirements.some((r) => r.requirementId.toLowerCase() === input.requirementId.trim().toLowerCase())) {
      return { ok: false, error: `Requirement ID "${input.requirementId}" already exists.` };
    }
    const now = new Date().toISOString();
    const req: Requirement = {
      ...input,
      id: generateId('req'),
      refCode: nextRefCode(db.settings.prefixes.requirement, db.requirements.length),
      requirementId: input.requirementId.trim().toUpperCase(),
      title: input.title.trim(),
      revision: 1,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      requirements: [req, ...db.requirements],
      activities: [makeActivity(db, 'requirements', req.requirementId, 'Created Requirement', `Created ${req.title}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: req.id };
  },

  updateRequirement: (id, patch) => {
    const db = getDbSlice(get());
    const existing = db.requirements.find((r) => r.id === id);
    if (!existing) return { ok: false, error: 'Requirement not found.' };
    if (
      patch.requirementId &&
      patch.requirementId.toLowerCase() !== existing.requirementId.toLowerCase() &&
      db.requirements.some((r) => r.id !== id && r.requirementId.toLowerCase() === patch.requirementId!.toLowerCase())
    ) {
      return { ok: false, error: `Duplicate requirement ID: ${patch.requirementId}` };
    }
    const now = new Date().toISOString();
    const updated: Requirement = {
      ...existing,
      ...patch,
      revision: existing.revision + 1,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      requirements: db.requirements.map((r) => (r.id === id ? updated : r)),
      activities: [makeActivity(db, 'requirements', updated.requirementId, 'Updated Requirement', `Updated to rev ${updated.revision}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true };
  },

  setRequirementStatus: (id, status) => {
    const db = getDbSlice(get());
    const req = db.requirements.find((r) => r.id === id);
    if (!req) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      requirements: db.requirements.map((r) => (r.id === id ? { ...r, status, updatedAt: now } : r)),
      activities: [makeActivity(db, 'requirements', req.requirementId, `Status → ${status}`, `Requirement status changed to ${status}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  archiveRequirement: (id, archived) => {
    const db = getDbSlice(get());
    const req = db.requirements.find((r) => r.id === id);
    if (!req) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      requirements: db.requirements.map((r) => (r.id === id ? { ...r, archived, updatedAt: now } : r)),
      activities: [makeActivity(db, 'requirements', req.requirementId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${req.requirementId}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  bulkImportRequirements: (projectId, rows) => {
    const db = getDbSlice(get());
    if (!rows.length) return { ok: false, importedCount: 0, error: 'No valid rows to import.' };
    const now = new Date().toISOString();
    const newReqs: Requirement[] = rows.map((row, idx) => ({
      id: generateId('req'),
      refCode: nextRefCode(db.settings.prefixes.requirement, db.requirements.length + idx),
      projectId,
      productArea: row.productArea,
      requirementId: row.requirementId.toUpperCase(),
      title: row.title,
      description: row.description,
      acceptanceCriteria: row.acceptanceCriteria,
      ownerId: db.activeUserId,
      priority: row.priority,
      status: 'Draft',
      revision: 1,
      archived: false,
      createdAt: now,
      updatedAt: now,
    }));
    const next: DatabaseState = {
      ...db,
      requirements: [...newReqs, ...db.requirements],
      activities: [makeActivity(db, 'requirements', `${newReqs.length} rows`, 'CSV Import', `Imported ${newReqs.length} synthetic requirement rows.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, importedCount: newReqs.length };
  },

  addTestCase: (input) => {
    const db = getDbSlice(get());
    if (!input.caseId.trim() || !input.title.trim()) {
      return { ok: false, error: 'Case ID and title are required.' };
    }
    if (db.testCases.some((c) => c.caseId.toLowerCase() === input.caseId.trim().toLowerCase())) {
      return { ok: false, error: `Test Case ID "${input.caseId}" already exists.` };
    }
    const now = new Date().toISOString();
    const tc: TestCase = {
      ...input,
      id: generateId('tc'),
      refCode: nextRefCode(db.settings.prefixes.testCase, db.testCases.length),
      caseId: input.caseId.trim().toUpperCase(),
      title: input.title.trim(),
      version: 1,
      revisions: [],
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      testCases: [tc, ...db.testCases],
      activities: [makeActivity(db, 'test_cases', tc.caseId, 'Created Case', `Created v1 of ${tc.title}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: tc.id };
  },

  updateTestCase: (id, patch, changeNote = 'Updated test case definition.', bumpVersion = true) => {
    const db = getDbSlice(get());
    const existing = db.testCases.find((c) => c.id === id);
    if (!existing) return { ok: false, error: 'Test case not found.' };
    const now = new Date().toISOString();
    const revisions = bumpVersion
      ? [
          {
            version: existing.version,
            title: existing.title,
            preconditions: existing.preconditions,
            steps: existing.steps.map((s: TestStep) => ({ ...s })),
            expectedResult: existing.expectedResult,
            changedBy: db.activeUserId,
            changedAt: now,
            changeNote,
          },
          ...existing.revisions,
        ]
      : existing.revisions;

    const updated: TestCase = {
      ...existing,
      ...patch,
      version: bumpVersion ? existing.version + 1 : existing.version,
      revisions,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      testCases: db.testCases.map((c) => (c.id === id ? updated : c)),
      activities: [makeActivity(db, 'test_cases', updated.caseId, `Updated Case v${updated.version}`, changeNote), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true };
  },

  duplicateTestCase: (id) => {
    const db = getDbSlice(get());
    const src = db.testCases.find((c) => c.id === id);
    if (!src) return { ok: false };
    const now = new Date().toISOString();
    const copyId = `${src.caseId}-COPY-${db.testCases.length + 1}`;
    const copy: TestCase = {
      ...src,
      id: generateId('tc'),
      refCode: nextRefCode(db.settings.prefixes.testCase, db.testCases.length),
      caseId: copyId,
      title: `${src.title} (Copy)`,
      version: 1,
      status: 'Draft',
      revisions: [],
      steps: src.steps.map((s) => ({ ...s, id: generateId('stp') })),
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      testCases: [copy, ...db.testCases],
      activities: [makeActivity(db, 'test_cases', copy.caseId, 'Duplicated Case', `Cloned from ${src.caseId}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: copy.id };
  },

  archiveTestCase: (id, archived) => {
    const db = getDbSlice(get());
    const tc = db.testCases.find((c) => c.id === id);
    if (!tc) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      testCases: db.testCases.map((c) => (c.id === id ? { ...c, archived, updatedAt: now } : c)),
      activities: [makeActivity(db, 'test_cases', tc.caseId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} test case.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  addTestRun: (input) => {
    const db = getDbSlice(get());
    if (!input.title.trim()) return { ok: false, error: 'Run title is required.' };
    if (!input.selectedCaseIds.length) return { ok: false, error: 'Select at least one test case to snapshot into the run.' };

    // Deduplicate case IDs to avoid accidental duplicate entries
    const uniqueCaseIds = Array.from(new Set(input.selectedCaseIds));
    const items = uniqueCaseIds
      .map((cid) => db.testCases.find((c) => c.id === cid))
      .filter((c): c is TestCase => Boolean(c))
      .map((tc, index) => ({
        id: generateId('ri'),
        order: index + 1,
        snapshot: {
          caseRecordId: tc.id,
          caseId: tc.caseId,
          version: tc.version,
          title: tc.title,
          suite: tc.suite,
          priority: tc.priority,
          testType: tc.testType,
          preconditions: tc.preconditions,
          steps: tc.steps.map((s) => ({ ...s })),
          expectedResult: tc.expectedResult,
          linkedRequirementIds: [...tc.linkedRequirementIds],
        },
        assignedTesterId: input.assignedTesterId || null,
        latestOutcome: 'Untested' as const,
        latestResultId: null,
      }));

    if (!items.length) return { ok: false, error: 'No valid test cases found for selection.' };

    const now = new Date().toISOString();
    const run: TestRun = {
      id: generateId('run'),
      refCode: nextRefCode(db.settings.prefixes.testRun, db.testRuns.length),
      projectId: input.projectId,
      releaseId: input.releaseId,
      title: input.title.trim(),
      buildLabel: input.buildLabel.trim() || 'build-local-demo',
      environmentLabel: input.environmentLabel.trim() || 'Staging-Chennai-01',
      suiteLabel: input.suiteLabel.trim() || 'Smoke Suite',
      assignedTesterId: input.assignedTesterId,
      plannedDate: input.plannedDate || now.slice(0, 10),
      status: 'Planned',
      startedAt: null,
      finishedAt: null,
      notes: input.notes,
      items,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    const next: DatabaseState = {
      ...db,
      testRuns: [run, ...db.testRuns],
      activities: [makeActivity(db, 'test_runs', run.refCode, 'Created Run', `Created run with ${items.length} frozen case snapshots.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: run.id };
  },

  updateTestRunStatus: (id, status) => {
    const db = getDbSlice(get());
    const run = db.testRuns.find((r) => r.id === id);
    if (!run) return;
    const now = new Date().toISOString();
    const startedAt = status === 'In Progress' && !run.startedAt ? now : run.startedAt;
    const finishedAt = status === 'Completed' ? now : run.finishedAt;
    const next: DatabaseState = {
      ...db,
      testRuns: db.testRuns.map((r) => (r.id === id ? { ...r, status, startedAt, finishedAt, updatedAt: now } : r)),
      activities: [makeActivity(db, 'test_runs', run.refCode, `Run → ${status}`, `Updated run status to ${status}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  assignRunItemTester: (runId, itemId, testerId) => {
    const db = getDbSlice(get());
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      testRuns: db.testRuns.map((r) =>
        r.id === runId
          ? {
              ...r,
              updatedAt: now,
              items: r.items.map((it) => (it.id === itemId ? { ...it, assignedTesterId: testerId } : it)),
            }
          : r
      ),
    };
    persistAndSet(set, next);
  },

  archiveTestRun: (id, archived) => {
    const db = getDbSlice(get());
    const run = db.testRuns.find((r) => r.id === id);
    if (!run) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      testRuns: db.testRuns.map((r) => (r.id === id ? { ...r, archived, updatedAt: now } : r)),
      activities: [makeActivity(db, 'test_runs', run.refCode, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} test run.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  recordResult: (input) => {
    const db = getDbSlice(get());
    const run = db.testRuns.find((r) => r.id === input.runId);
    if (!run) return { ok: false, error: 'Test run not found.' };
    const item = run.items.find((i) => i.id === input.runItemId);
    if (!item) return { ok: false, error: 'Run case item not found.' };

    const now = new Date().toISOString();
    const result: ResultRecord = {
      id: generateId('res'),
      refCode: nextRefCode(db.settings.prefixes.result, db.results.length),
      projectId: run.projectId,
      runId: run.id,
      runItemId: item.id,
      caseRecordId: item.snapshot.caseRecordId,
      caseId: item.snapshot.caseId,
      caseVersion: item.snapshot.version,
      caseTitle: item.snapshot.title,
      outcome: input.outcome,
      actualResultNote: input.actualResultNote.trim() || `Manually recorded outcome: ${input.outcome}.`,
      stepResults: input.stepResults,
      evidenceNote: input.evidenceNote.trim(),
      testerId: db.activeUserId,
      durationMinutes: Math.max(0, Number(input.durationMinutes) || 0),
      recordedAt: now,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };

    const updatedItems = run.items.map((it) =>
      it.id === item.id ? { ...it, latestOutcome: input.outcome, latestResultId: result.id } : it
    );
    const allExecuted = updatedItems.every((it) => it.latestOutcome !== 'Untested');
    const updatedRunStatus: TestRun['status'] =
      allExecuted && run.status !== 'Blocked'
        ? 'Completed'
        : run.status === 'Planned'
        ? 'In Progress'
        : run.status;

    let createdDefect: DefectRecord | undefined;
    const defectsList = [...db.defects];
    const activitiesList = [
      makeActivity(db, 'results', result.refCode, `Recorded ${result.outcome}`, `${result.caseId} (v${result.caseVersion}) marked ${result.outcome} in ${run.refCode}.`),
      ...db.activities.slice(0, 148),
    ];

    if (input.outcome === 'Fail' && input.createDefectIfFailed) {
      const defRef = nextRefCode(db.settings.prefixes.defect, defectsList.length);
      const proj = db.projects.find((p) => p.id === run.projectId);
      const devUser = db.staff.find((u) => u.role === 'developer_demo') ?? db.staff[0];
      createdDefect = {
        id: generateId('def'),
        refCode: defRef,
        defectKey: `${proj?.code ?? 'LEO'}-BUG-${300 + defectsList.length + 1}`,
        projectId: run.projectId,
        releaseId: run.releaseId,
        linkedCaseRecordId: item.snapshot.caseRecordId,
        linkedRunId: run.id,
        linkedResultId: result.id,
        title: `Failure in ${item.snapshot.caseId}: ${item.snapshot.title}`,
        reproductionNote: item.snapshot.steps.map((s) => `${s.order}. ${s.action}`).join('\n'),
        observedResult: result.actualResultNote,
        expectedResult: item.snapshot.expectedResult,
        severity: input.defectSeverity ?? 'Major',
        ownerId: devUser.id,
        reporterId: db.activeUserId,
        stage: 'New',
        resolutionNote: '',
        retestResult: 'Pending',
        retestEvidenceNote: '',
        reopenCount: 0,
        comments: [],
        archived: false,
        createdAt: now,
        updatedAt: now,
        verifiedAt: null,
      };
      defectsList.unshift(createdDefect);
      activitiesList.unshift(
        makeActivity(db, 'defects', createdDefect.refCode, 'Auto-linked Defect', `Created ${createdDefect.defectKey} from failed result ${result.refCode}.`)
      );
    }

    const next: DatabaseState = {
      ...db,
      results: [result, ...db.results],
      testRuns: db.testRuns.map((r) =>
        r.id === run.id
          ? {
              ...r,
              items: updatedItems,
              status: updatedRunStatus,
              startedAt: r.startedAt ?? now,
              finishedAt: updatedRunStatus === 'Completed' ? now : r.finishedAt,
              updatedAt: now,
            }
          : r
      ),
      defects: defectsList,
      activities: activitiesList.slice(0, 150),
    };
    persistAndSet(set, next);
    return { ok: true, id: result.id, defectId: createdDefect?.id };
  },

  addDefect: (input) => {
    const db = getDbSlice(get());
    if (!input.title.trim()) return { ok: false, error: 'Defect title is required.' };
    const now = new Date().toISOString();
    const proj = db.projects.find((p) => p.id === input.projectId);
    const defect: DefectRecord = {
      id: generateId('def'),
      refCode: nextRefCode(db.settings.prefixes.defect, db.defects.length),
      defectKey: `${proj?.code ?? 'LEO'}-BUG-${300 + db.defects.length + 1}`,
      projectId: input.projectId,
      releaseId: input.releaseId,
      linkedCaseRecordId: input.linkedCaseRecordId,
      linkedRunId: input.linkedRunId,
      linkedResultId: input.linkedResultId,
      title: input.title.trim(),
      reproductionNote: input.reproductionNote.trim(),
      observedResult: input.observedResult.trim(),
      expectedResult: input.expectedResult.trim(),
      severity: input.severity,
      ownerId: input.ownerId,
      reporterId: db.activeUserId,
      stage: 'New',
      resolutionNote: '',
      retestResult: 'Pending',
      retestEvidenceNote: '',
      reopenCount: 0,
      comments: [],
      archived: false,
      createdAt: now,
      updatedAt: now,
      verifiedAt: null,
    };
    const next: DatabaseState = {
      ...db,
      defects: [defect, ...db.defects],
      activities: [makeActivity(db, 'defects', defect.defectKey, 'Logged Defect', `Created ${defect.severity} defect: ${defect.title}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: defect.id };
  },

  updateDefect: (id, patch) => {
    const db = getDbSlice(get());
    const d = db.defects.find((x) => x.id === id);
    if (!d) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      defects: db.defects.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: now } : x)),
      activities: [makeActivity(db, 'defects', d.defectKey, 'Updated Defect', `Updated details on ${d.defectKey}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  transitionDefectStage: (id, nextStage, note, retestResult) => {
    const db = getDbSlice(get());
    const d = db.defects.find((x) => x.id === id);
    if (!d) return { ok: false, error: 'Defect not found.' };
    const now = new Date().toISOString();
    const reopened = nextStage === 'Reopened';
    const verified = nextStage === 'Verified';
    const updated: DefectRecord = {
      ...d,
      stage: nextStage,
      reopenCount: reopened ? d.reopenCount + 1 : d.reopenCount,
      resolutionNote: note && !verified && !reopened ? note : d.resolutionNote,
      retestEvidenceNote: note && (verified || reopened) ? note : d.retestEvidenceNote,
      retestResult: retestResult ?? (verified ? 'Passed' : reopened ? 'Failed' : d.retestResult),
      verifiedAt: verified ? now : d.verifiedAt,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      defects: db.defects.map((x) => (x.id === id ? updated : x)),
      activities: [makeActivity(db, 'defects', d.defectKey, `Stage → ${nextStage}`, `${d.defectKey} moved from ${d.stage} to ${nextStage}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true };
  },

  addDefectComment: (id, text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const db = getDbSlice(get());
    const d = db.defects.find((x) => x.id === id);
    if (!d) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      defects: db.defects.map((x) =>
        x.id === id
          ? {
              ...x,
              updatedAt: now,
              comments: [...x.comments, { id: generateId('cmt'), authorId: db.activeUserId, text: trimmed, createdAt: now }],
            }
          : x
      ),
    };
    persistAndSet(set, next);
  },

  archiveDefect: (id, archived) => {
    const db = getDbSlice(get());
    const d = db.defects.find((x) => x.id === id);
    if (!d) return;
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      defects: db.defects.map((x) => (x.id === id ? { ...x, archived, updatedAt: now } : x)),
      activities: [makeActivity(db, 'defects', d.defectKey, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${d.defectKey}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  addReleaseReview: (input) => {
    const db = getDbSlice(get());
    const rel = db.releases.find((r) => r.id === input.releaseId);
    if (!rel) return { ok: false, error: 'Selected release not found.' };
    if (db.releaseReviews.some((rv) => !rv.archived && rv.releaseId === input.releaseId)) {
      return { ok: false, error: 'A review already exists for this release. Open it to edit thresholds or sign off.' };
    }
    const now = new Date().toISOString();
    const checked: Record<string, boolean> = {};
    rel.requiredSuiteNames.forEach((s) => {
      checked[s] = false;
    });
    const review: ReleaseReview = {
      id: generateId('rev'),
      refCode: nextRefCode(db.settings.prefixes.releaseReview, db.releaseReviews.length),
      releaseId: rel.id,
      projectId: rel.projectId,
      minCoveragePct: Math.min(100, Math.max(0, input.minCoveragePct)),
      minPassRatePct: Math.min(100, Math.max(0, input.minPassRatePct)),
      maxBlockerCount: Math.max(0, input.maxBlockerCount),
      maxCriticalCount: Math.max(0, input.maxCriticalCount),
      requiredSuitesChecked: checked,
      reviewerId: input.reviewerId,
      decision: 'Pending Review',
      reason: input.reason.trim(),
      decidedAt: null,
      snapshotMetrics: null,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const next: DatabaseState = {
      ...db,
      releaseReviews: [review, ...db.releaseReviews],
      activities: [makeActivity(db, 'releases', review.refCode, 'Created Review', `Created readiness review for ${rel.version}.`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true, id: review.id };
  },

  updateReleaseReview: (id, patch) => {
    const db = getDbSlice(get());
    const now = new Date().toISOString();
    const next: DatabaseState = {
      ...db,
      releaseReviews: db.releaseReviews.map((rv) => (rv.id === id ? { ...rv, ...patch, updatedAt: now } : rv)),
    };
    persistAndSet(set, next);
  },

  submitReleaseDecision: (id, decision, reason) => {
    const db = getDbSlice(get());
    const rv = db.releaseReviews.find((x) => x.id === id);
    if (!rv) return { ok: false, error: 'Review record not found.' };
    const rel = db.releases.find((r) => r.id === rv.releaseId);
    if (!rel) return { ok: false, error: 'Release record not found.' };
    if (!reason.trim()) return { ok: false, error: 'Decision reason / audit note is required.' };

    const evalResult = evaluateReleaseReadiness(rel, rv, db);
    const now = new Date().toISOString();
    const updatedReview: ReleaseReview = {
      ...rv,
      decision,
      reason: reason.trim(),
      decidedAt: decision === 'Pending Review' ? null : now,
      snapshotMetrics: {
        totalRequirements: evalResult.totalRequirements,
        coveredRequirements: evalResult.coveredRequirements,
        coveragePct: evalResult.coveragePct,
        executedCases: evalResult.executedCases,
        passedCases: evalResult.passedCases,
        failedCases: evalResult.failedCases,
        blockedCases: evalResult.blockedCases,
        passRatePct: evalResult.passRatePct,
        unresolvedBlockers: evalResult.unresolvedBlockers,
        unresolvedCritical: evalResult.unresolvedCritical,
        unresolvedMajor: evalResult.unresolvedMajor,
        unresolvedMinor: evalResult.unresolvedMinor,
        ruleReady: evalResult.ruleReady,
      },
      updatedAt: now,
    };

    const nextRelStatus: ReleaseRecord['status'] =
      decision === 'Approved' ? 'Signed Off' : decision === 'Rejected' ? 'In Review' : rel.status;

    const next: DatabaseState = {
      ...db,
      releaseReviews: db.releaseReviews.map((x) => (x.id === id ? updatedReview : x)),
      releases: db.releases.map((r) => (r.id === rel.id ? { ...r, status: nextRelStatus, updatedAt: now } : r)),
      activities: [makeActivity(db, 'releases', rv.refCode, `Decision: ${decision}`, `${rel.version} manual review marked ${decision} (demo only).`), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
    return { ok: true };
  },

  updateSettings: (patch) => {
    const db = getDbSlice(get());
    const nextSettings: AppSettings = { ...db.settings, ...patch };
    if (patch.theme) {
      document.documentElement.setAttribute('data-theme', patch.theme);
    }
    const next: DatabaseState = {
      ...db,
      settings: nextSettings,
      activities: [makeActivity(db, 'settings', 'SETTINGS', 'Updated Settings', 'Saved workspace configuration locally.'), ...db.activities.slice(0, 149)],
    };
    persistAndSet(set, next);
  },

  exportBackupObject: () => getDbSlice(get()),

  restoreBackup: (payload) => {
    const check = validateBackupPayload(payload);
    if (!check.valid || !check.data) {
      return { ok: false, errors: check.errors };
    }
    document.documentElement.setAttribute('data-theme', check.data.settings.theme ?? 'dark');
    persistAndSet(set, check.data);
    return { ok: true, errors: [] };
  },

  resetDemoData: () => {
    const fresh = createSeedDatabase();
    document.documentElement.setAttribute('data-theme', fresh.settings.theme);
    persistAndSet(set, fresh);
  },
}));
