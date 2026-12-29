import { z } from 'zod';
import type { DatabaseState, DefectStage, RequirementStatus } from '../types/domain';

export const ALLOWED_DEFECT_TRANSITIONS: Record<DefectStage, DefectStage[]> = {
  New: ['Triaged', 'In Fix', 'Deferred', 'Closed'],
  Triaged: ['In Fix', 'Deferred', 'Closed'],
  'In Fix': ['Ready for Retest', 'Triaged', 'Deferred'],
  'Ready for Retest': ['Verified', 'Reopened', 'In Fix'],
  Verified: ['Closed', 'Reopened'],
  Reopened: ['Triaged', 'In Fix', 'Deferred'],
  Deferred: ['Triaged', 'In Fix', 'Closed'],
  Closed: ['Reopened'],
};

export const ALLOWED_REQ_TRANSITIONS: Record<RequirementStatus, RequirementStatus[]> = {
  Draft: ['Review', 'Deferred', 'Archived'],
  Review: ['Approved', 'Draft', 'Deferred'],
  Approved: ['Review', 'Deferred', 'Archived'],
  Deferred: ['Draft', 'Review', 'Archived'],
  Archived: ['Draft'],
};

const databaseBackupSchema = z.object({
  schemaVersion: z.number().int().min(1),
  initializedAt: z.string().min(1),
  activeRole: z.string().min(1),
  activeUserId: z.string().min(1),
  activeProjectFilter: z.string().min(1),
  staff: z.array(z.object({ id: z.string().min(1), name: z.string().min(1) }).passthrough()).min(1),
  projects: z.array(z.object({ id: z.string().min(1), name: z.string().min(1) }).passthrough()),
  releases: z.array(z.object({ id: z.string().min(1), projectId: z.string().min(1) }).passthrough()),
  requirements: z.array(z.object({ id: z.string().min(1), requirementId: z.string().min(1) }).passthrough()),
  testCases: z.array(z.object({ id: z.string().min(1), caseId: z.string().min(1) }).passthrough()),
  testRuns: z.array(z.object({ id: z.string().min(1), releaseId: z.string().min(1) }).passthrough()),
  results: z.array(z.object({ id: z.string().min(1), runId: z.string().min(1) }).passthrough()),
  defects: z.array(z.object({ id: z.string().min(1), defectKey: z.string().min(1) }).passthrough()),
  releaseReviews: z.array(z.object({ id: z.string().min(1), releaseId: z.string().min(1) }).passthrough()),
  activities: z.array(z.object({ id: z.string().min(1) }).passthrough()),
  settings: z.object({ companyName: z.string().min(1) }).passthrough(),
});

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: string[];
}

export function validateBackupPayload(raw: unknown): ValidationResult<DatabaseState> {
  const parsed = databaseBackupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const state = parsed.data as unknown as DatabaseState;
  const errors: string[] = [];

  const projectIds = new Set(state.projects.map((p) => p.id));
  const releaseIds = new Set(state.releases.map((r) => r.id));
  const runIds = new Set(state.testRuns.map((r) => r.id));

  for (const rel of state.releases) {
    if (!projectIds.has(rel.projectId)) {
      errors.push(`Release "${rel.code || rel.id}" references missing project "${rel.projectId}".`);
    }
  }
  for (const req of state.requirements) {
    if (!projectIds.has(req.projectId)) {
      errors.push(`Requirement "${req.requirementId}" references missing project "${req.projectId}".`);
    }
  }
  for (const tc of state.testCases) {
    if (!projectIds.has(tc.projectId)) {
      errors.push(`Test Case "${tc.caseId}" references missing project "${tc.projectId}".`);
    }
  }
  for (const run of state.testRuns) {
    if (!releaseIds.has(run.releaseId)) {
      errors.push(`Test Run "${run.refCode || run.id}" references missing release "${run.releaseId}".`);
    }
  }
  for (const res of state.results) {
    if (!runIds.has(res.runId)) {
      errors.push(`Result "${res.refCode || res.id}" references missing test run "${res.runId}".`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 10) };
  }

  return { valid: true, data: state, errors: [] };
}

export interface ImportedReqRow {
  rowNumber: number;
  requirementId: string;
  productArea: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  valid: boolean;
  error?: string;
}

export function validateRequirementImportRows(
  rows: string[][],
  existingReqIds: Set<string>
): ImportedReqRow[] {
  const seen = new Set<string>();
  const validPriorities = new Set(['Critical', 'High', 'Medium', 'Low']);

  return rows.map((cols, idx) => {
    const rowNumber = idx + 2;
    const requirementId = (cols[0] ?? '').trim();
    const productArea = (cols[1] ?? 'Core Workflow').trim();
    const title = (cols[2] ?? '').trim();
    const description = (cols[3] ?? '').trim();
    const acceptanceCriteria = (cols[4] ?? '').trim();
    const rawPriority = (cols[5] ?? 'Medium').trim();
    const priority = validPriorities.has(rawPriority)
      ? (rawPriority as 'Critical' | 'High' | 'Medium' | 'Low')
      : 'Medium';

    let error: string | undefined;
    if (!requirementId) error = 'Missing requirement ID';
    else if (existingReqIds.has(requirementId.toLowerCase())) error = `Duplicate ID already in store: ${requirementId}`;
    else if (seen.has(requirementId.toLowerCase())) error = `Duplicate ID in CSV file: ${requirementId}`;
    else if (!title) error = 'Missing requirement title';
    else if (!description) error = 'Missing description';

    if (requirementId) seen.add(requirementId.toLowerCase());

    return {
      rowNumber,
      requirementId,
      productArea: productArea || 'Core Workflow',
      title,
      description,
      acceptanceCriteria: acceptanceCriteria || 'To be verified in linked test cases.',
      priority,
      valid: !error,
      error,
    };
  });
}
