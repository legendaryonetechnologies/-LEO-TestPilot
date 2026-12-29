import type {
  DatabaseState,
  DefectRecord,
  ReleaseRecord,
  ReleaseReview,
  Requirement,
  ResultOutcome,
  TestCase,
  TestRun,
} from '../types/domain';
import { daysBetween, pct } from '../utils/cn';

export interface RequirementCoverageRow {
  requirement: Requirement;
  linkedCases: TestCase[];
  latestRunOutcome: ResultOutcome;
  covered: boolean;
  passed: boolean;
  openDefects: number;
}

export interface ExecutionSummary {
  totalPlannedItems: number;
  executedItems: number;
  untestedItems: number;
  passCount: number;
  failCount: number;
  blockedCount: number;
  skippedCount: number;
  passRatePct: number; // pass / executed
  executionProgressPct: number; // executed / totalPlanned
}

export interface DefectSummary {
  total: number;
  openCount: number;
  verifiedCount: number;
  closedCount: number;
  reopenedCount: number;
  reopenRatePct: number; // defects with reopenCount > 0 / total defects
  avgAgeDays: number;
  bySeverity: Record<'Blocker' | 'Critical' | 'Major' | 'Minor' | 'Trivial', number>;
  unresolvedBySeverity: Record<'Blocker' | 'Critical' | 'Major' | 'Minor' | 'Trivial', number>;
  byStage: Record<string, number>;
  ageingBuckets: { label: string; count: number }[];
}

export interface ReleaseReadinessEvaluation {
  releaseId: string;
  totalRequirements: number;
  coveredRequirements: number;
  coveragePct: number;
  executedCases: number;
  passedCases: number;
  failedCases: number;
  blockedCases: number;
  skippedCases: number;
  passRatePct: number;
  unresolvedBlockers: number;
  unresolvedCritical: number;
  unresolvedMajor: number;
  unresolvedMinor: number;
  requiredSuitesStatus: { suite: string; checked: boolean; hasCompletedRun: boolean }[];
  checks: {
    key: string;
    label: string;
    actual: string;
    threshold: string;
    passed: boolean;
    explanation: string;
  }[];
  ruleReady: boolean;
}

const RESOLVED_STAGES = new Set(['Verified', 'Closed', 'Deferred']);

export function isDefectUnresolved(d: DefectRecord): boolean {
  return !d.archived && !RESOLVED_STAGES.has(d.stage);
}

export function computeRequirementCoverage(
  requirements: Requirement[],
  testCases: TestCase[],
  testRuns: TestRun[],
  defects: DefectRecord[]
): RequirementCoverageRow[] {
  const activeReqs = requirements.filter((r) => !r.archived);
  const activeCases = testCases.filter((c) => !c.archived);
  const activeRuns = testRuns.filter((r) => !r.archived && r.status !== 'Cancelled');
  const activeDefects = defects.filter((d) => !d.archived && !RESOLVED_STAGES.has(d.stage));

  // Map caseRecordId -> latest outcome across active runs
  const caseOutcomeMap = new Map<string, ResultOutcome>();
  const sortedRuns = [...activeRuns].sort((a, b) =>
    (b.finishedAt || b.updatedAt).localeCompare(a.finishedAt || a.updatedAt)
  );
  for (const run of sortedRuns) {
    for (const item of run.items) {
      if (!caseOutcomeMap.has(item.snapshot.caseRecordId) && item.latestOutcome !== 'Untested') {
        caseOutcomeMap.set(item.snapshot.caseRecordId, item.latestOutcome);
      }
    }
  }

  return activeReqs.map((req) => {
    const linkedCases = activeCases.filter((tc) => tc.linkedRequirementIds.includes(req.id));
    const caseIds = new Set(linkedCases.map((c) => c.id));
    let latestRunOutcome: ResultOutcome = 'Untested';
    if (linkedCases.length > 0) {
      const outcomes = linkedCases.map((c) => caseOutcomeMap.get(c.id) ?? 'Untested');
      if (outcomes.includes('Fail')) latestRunOutcome = 'Fail';
      else if (outcomes.includes('Blocked')) latestRunOutcome = 'Blocked';
      else if (outcomes.includes('Pass')) latestRunOutcome = 'Pass';
      else if (outcomes.includes('Skipped')) latestRunOutcome = 'Skipped';
    }
    const openDefects = activeDefects.filter(
      (d) => d.linkedCaseRecordId && caseIds.has(d.linkedCaseRecordId)
    ).length;

    return {
      requirement: req,
      linkedCases,
      latestRunOutcome,
      covered: linkedCases.length > 0,
      passed: latestRunOutcome === 'Pass',
      openDefects,
    };
  });
}

export function computeExecutionSummary(testRuns: TestRun[]): ExecutionSummary {
  const activeRuns = testRuns.filter((r) => !r.archived && r.status !== 'Cancelled');
  let totalPlannedItems = 0;
  let passCount = 0;
  let failCount = 0;
  let blockedCount = 0;
  let skippedCount = 0;
  let untestedItems = 0;

  for (const run of activeRuns) {
    for (const item of run.items) {
      totalPlannedItems++;
      if (item.latestOutcome === 'Pass') passCount++;
      else if (item.latestOutcome === 'Fail') failCount++;
      else if (item.latestOutcome === 'Blocked') blockedCount++;
      else if (item.latestOutcome === 'Skipped') skippedCount++;
      else untestedItems++;
    }
  }

  const executedItems = passCount + failCount + blockedCount + skippedCount;
  return {
    totalPlannedItems,
    executedItems,
    untestedItems,
    passCount,
    failCount,
    blockedCount,
    skippedCount,
    passRatePct: pct(passCount, executedItems),
    executionProgressPct: pct(executedItems, totalPlannedItems),
  };
}

export function computeDefectSummary(defects: DefectRecord[]): DefectSummary {
  const active = defects.filter((d) => !d.archived);
  const bySeverity = { Blocker: 0, Critical: 0, Major: 0, Minor: 0, Trivial: 0 };
  const unresolvedBySeverity = { Blocker: 0, Critical: 0, Major: 0, Minor: 0, Trivial: 0 };
  const byStage: Record<string, number> = {};

  let openCount = 0;
  let verifiedCount = 0;
  let closedCount = 0;
  let reopenedCount = 0;
  let totalAgeDays = 0;

  let age0to3 = 0;
  let age4to7 = 0;
  let age8to14 = 0;
  let age15Plus = 0;

  for (const d of active) {
    bySeverity[d.severity]++;
    byStage[d.stage] = (byStage[d.stage] || 0) + 1;
    if (d.reopenCount > 0) reopenedCount++;
    if (d.stage === 'Verified') verifiedCount++;
    if (d.stage === 'Closed') closedCount++;

    if (isDefectUnresolved(d)) {
      openCount++;
      unresolvedBySeverity[d.severity]++;
      const age = daysBetween(d.createdAt);
      totalAgeDays += age;
      if (age <= 3) age0to3++;
      else if (age <= 7) age4to7++;
      else if (age <= 14) age8to14++;
      else age15Plus++;
    }
  }

  return {
    total: active.length,
    openCount,
    verifiedCount,
    closedCount,
    reopenedCount,
    reopenRatePct: pct(reopenedCount, active.length),
    avgAgeDays: openCount > 0 ? Math.round((totalAgeDays / openCount) * 10) / 10 : 0,
    bySeverity,
    unresolvedBySeverity,
    byStage,
    ageingBuckets: [
      { label: '0–3d', count: age0to3 },
      { label: '4–7d', count: age4to7 },
      { label: '8–14d', count: age8to14 },
      { label: '15d+', count: age15Plus },
    ],
  };
}

export function evaluateReleaseReadiness(
  release: ReleaseRecord,
  review: Pick<
    ReleaseReview,
    'minCoveragePct' | 'minPassRatePct' | 'maxBlockerCount' | 'maxCriticalCount' | 'requiredSuitesChecked'
  >,
  state: DatabaseState
): ReleaseReadinessEvaluation {
  const projectReqs = state.requirements.filter(
    (r) => !r.archived && r.projectId === release.projectId && r.status !== 'Deferred'
  );
  const projectCases = state.testCases.filter(
    (c) => !c.archived && c.projectId === release.projectId
  );
  const releaseRuns = state.testRuns.filter(
    (r) => !r.archived && r.releaseId === release.id && r.status !== 'Cancelled'
  );
  const releaseDefects = state.defects.filter(
    (d) => !d.archived && d.releaseId === release.id
  );

  const coverageRows = computeRequirementCoverage(projectReqs, projectCases, releaseRuns, releaseDefects);
  const coveredRequirements = coverageRows.filter((c) => c.covered).length;
  const coveragePct = pct(coveredRequirements, projectReqs.length);

  const exec = computeExecutionSummary(releaseRuns);
  const defSummary = computeDefectSummary(releaseDefects);

  const requiredSuitesStatus = release.requiredSuiteNames.map((suite) => {
    const hasCompletedRun = releaseRuns.some(
      (r) => r.suiteLabel === suite && r.status === 'Completed'
    );
    const checked = Boolean(review.requiredSuitesChecked[suite]);
    return { suite, checked, hasCompletedRun };
  });
  const allSuitesSatisfied = requiredSuitesStatus.every((s) => s.checked);

  const checks = [
    {
      key: 'coverage',
      label: 'Requirement Coverage',
      actual: `${coveragePct}% (${coveredRequirements}/${projectReqs.length})`,
      threshold: `≥ ${review.minCoveragePct}%`,
      passed: projectReqs.length > 0 && coveragePct >= review.minCoveragePct,
      explanation: 'Denominator: active non-deferred requirements in this project.',
    },
    {
      key: 'pass_rate',
      label: 'Execution Pass Rate',
      actual: `${exec.passRatePct}% (${exec.passCount}/${exec.executedItems})`,
      threshold: `≥ ${review.minPassRatePct}%`,
      passed: exec.executedItems > 0 && exec.passRatePct >= review.minPassRatePct,
      explanation: 'Denominator: executed case items across non-cancelled runs for this release.',
    },
    {
      key: 'blockers',
      label: 'Unresolved Blockers',
      actual: String(defSummary.unresolvedBySeverity.Blocker),
      threshold: `≤ ${review.maxBlockerCount}`,
      passed: defSummary.unresolvedBySeverity.Blocker <= review.maxBlockerCount,
      explanation: 'Excludes Verified, Closed, Deferred, and archived defects.',
    },
    {
      key: 'critical',
      label: 'Unresolved Critical Defects',
      actual: String(defSummary.unresolvedBySeverity.Critical),
      threshold: `≤ ${review.maxCriticalCount}`,
      passed: defSummary.unresolvedBySeverity.Critical <= review.maxCriticalCount,
      explanation: 'Counted once per defect key linked to this release.',
    },
    {
      key: 'suites',
      label: 'Required Suites Sign-off',
      actual: `${requiredSuitesStatus.filter((s) => s.checked).length}/${requiredSuitesStatus.length} confirmed`,
      threshold: 'All confirmed',
      passed: allSuitesSatisfied,
      explanation: 'Manual checklist confirmation by reviewer based on run evidence.',
    },
  ];

  return {
    releaseId: release.id,
    totalRequirements: projectReqs.length,
    coveredRequirements,
    coveragePct,
    executedCases: exec.executedItems,
    passedCases: exec.passCount,
    failedCases: exec.failCount,
    blockedCases: exec.blockedCount,
    skippedCases: exec.skippedCount,
    passRatePct: exec.passRatePct,
    unresolvedBlockers: defSummary.unresolvedBySeverity.Blocker,
    unresolvedCritical: defSummary.unresolvedBySeverity.Critical,
    unresolvedMajor: defSummary.unresolvedBySeverity.Major,
    unresolvedMinor: defSummary.unresolvedBySeverity.Minor,
    requiredSuitesStatus,
    checks,
    ruleReady: checks.every((c) => c.passed),
  };
}

export function filterByProject<T extends { projectId: string }>(
  items: T[],
  projectFilter: string
): T[] {
  if (!projectFilter || projectFilter === 'ALL') return items;
  return items.filter((item) => item.projectId === projectFilter);
}
