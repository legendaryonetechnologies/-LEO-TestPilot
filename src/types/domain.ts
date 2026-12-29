export type RoleId =
  | 'qa_lead'
  | 'tester'
  | 'developer_demo'
  | 'product_owner'
  | 'release_reviewer';

export type Priority = 'Critical' | 'High' | 'Medium' | 'Low';
export type RequirementStatus = 'Draft' | 'Review' | 'Approved' | 'Deferred' | 'Archived';
export type TestCaseStatus = 'Draft' | 'Active' | 'Deprecated' | 'Archived';
export type TestType =
  | 'Functional'
  | 'Regression'
  | 'Integration'
  | 'Smoke'
  | 'Accessibility'
  | 'Performance'
  | 'Usability';
export type RunStatus = 'Planned' | 'In Progress' | 'Completed' | 'Blocked' | 'Cancelled';
export type ResultOutcome = 'Pass' | 'Fail' | 'Blocked' | 'Skipped' | 'Untested';
export type DefectSeverity = 'Blocker' | 'Critical' | 'Major' | 'Minor' | 'Trivial';
export type DefectStage =
  | 'New'
  | 'Triaged'
  | 'In Fix'
  | 'Ready for Retest'
  | 'Verified'
  | 'Reopened'
  | 'Deferred'
  | 'Closed';
export type RetestOutcome = 'Pending' | 'Passed' | 'Failed' | 'Blocked';
export type ReleaseDecision = 'Pending Review' | 'Approved' | 'Conditional' | 'Rejected';

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  location: string;
  title: string;
  initials: string;
  active: boolean;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  clientLabel: string;
  location: string;
  description: string;
  leadId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReleaseRecord {
  id: string;
  projectId: string;
  code: string;
  version: string;
  title: string;
  targetDate: string;
  buildLabel: string;
  environmentLabel: string;
  status: 'Planning' | 'Active' | 'In Review' | 'Signed Off' | 'Archived';
  requiredSuiteNames: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Requirement {
  id: string;
  refCode: string;
  projectId: string;
  productArea: string;
  requirementId: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  ownerId: string;
  priority: Priority;
  status: RequirementStatus;
  revision: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestStep {
  id: string;
  order: number;
  action: string;
  expectedResult: string;
}

export interface TestCaseRevision {
  version: number;
  title: string;
  preconditions: string;
  steps: TestStep[];
  expectedResult: string;
  changedBy: string;
  changedAt: string;
  changeNote: string;
}

export interface TestCase {
  id: string;
  refCode: string;
  caseId: string;
  projectId: string;
  linkedRequirementIds: string[];
  suite: string;
  title: string;
  preconditions: string;
  steps: TestStep[];
  expectedResult: string;
  testType: TestType;
  priority: Priority;
  version: number;
  status: TestCaseStatus;
  ownerId: string;
  revisions: TestCaseRevision[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FrozenCaseSnapshot {
  caseRecordId: string;
  caseId: string;
  version: number;
  title: string;
  suite: string;
  priority: Priority;
  testType: TestType;
  preconditions: string;
  steps: TestStep[];
  expectedResult: string;
  linkedRequirementIds: string[];
}

export interface TestRunItem {
  id: string;
  order: number;
  snapshot: FrozenCaseSnapshot;
  assignedTesterId: string | null;
  latestOutcome: ResultOutcome;
  latestResultId: string | null;
}

export interface TestRun {
  id: string;
  refCode: string;
  projectId: string;
  releaseId: string;
  title: string;
  buildLabel: string;
  environmentLabel: string;
  suiteLabel: string;
  assignedTesterId: string;
  plannedDate: string;
  status: RunStatus;
  startedAt: string | null;
  finishedAt: string | null;
  notes: string;
  items: TestRunItem[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StepResult {
  stepOrder: number;
  action: string;
  expectedResult: string;
  actualNote: string;
  outcome: Exclude<ResultOutcome, 'Untested'>;
}

export interface ResultRecord {
  id: string;
  refCode: string;
  projectId: string;
  runId: string;
  runItemId: string;
  caseRecordId: string;
  caseId: string;
  caseVersion: number;
  caseTitle: string;
  outcome: Exclude<ResultOutcome, 'Untested'>;
  actualResultNote: string;
  stepResults: StepResult[];
  evidenceNote: string;
  testerId: string;
  durationMinutes: number;
  recordedAt: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DefectComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface DefectRecord {
  id: string;
  refCode: string;
  defectKey: string;
  projectId: string;
  releaseId: string;
  linkedCaseRecordId: string | null;
  linkedRunId: string | null;
  linkedResultId: string | null;
  title: string;
  reproductionNote: string;
  observedResult: string;
  expectedResult: string;
  severity: DefectSeverity;
  ownerId: string;
  reporterId: string;
  stage: DefectStage;
  resolutionNote: string;
  retestResult: RetestOutcome;
  retestEvidenceNote: string;
  reopenCount: number;
  comments: DefectComment[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  verifiedAt: string | null;
}

export interface ReleaseReview {
  id: string;
  refCode: string;
  releaseId: string;
  projectId: string;
  minCoveragePct: number;
  minPassRatePct: number;
  maxBlockerCount: number;
  maxCriticalCount: number;
  requiredSuitesChecked: Record<string, boolean>;
  reviewerId: string;
  decision: ReleaseDecision;
  reason: string;
  decidedAt: string | null;
  snapshotMetrics: {
    totalRequirements: number;
    coveredRequirements: number;
    coveragePct: number;
    executedCases: number;
    passedCases: number;
    failedCases: number;
    blockedCases: number;
    passRatePct: number;
    unresolvedBlockers: number;
    unresolvedCritical: number;
    unresolvedMajor: number;
    unresolvedMinor: number;
    ruleReady: boolean;
  } | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: RoleId;
  module:
    | 'requirements'
    | 'test_cases'
    | 'test_runs'
    | 'results'
    | 'defects'
    | 'releases'
    | 'settings'
    | 'system';
  entityRef: string;
  action: string;
  summary: string;
}

export interface AppSettings {
  companyName: string;
  branchLabel: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  productTagline: string;
  theme: 'dark' | 'light';
  dateFormat: 'en-IN' | 'ISO';
  currency: 'INR';
  prefixes: {
    requirement: string;
    testCase: string;
    testRun: string;
    result: string;
    defect: string;
    releaseReview: string;
  };
  defaultThresholds: {
    minCoveragePct: number;
    minPassRatePct: number;
    maxBlockerCount: number;
    maxCriticalCount: number;
  };
  environments: string[];
  productAreas: string[];
  suites: string[];
  showSimulatedBadge: boolean;
  notificationsEnabled: boolean;
  printFooterNote: string;
}

export interface DatabaseState {
  schemaVersion: number;
  initializedAt: string;
  activeRole: RoleId;
  activeUserId: string;
  activeProjectFilter: string; // 'ALL' or projectId
  staff: StaffMember[];
  projects: Project[];
  releases: ReleaseRecord[];
  requirements: Requirement[];
  testCases: TestCase[];
  testRuns: TestRun[];
  results: ResultRecord[];
  defects: DefectRecord[];
  releaseReviews: ReleaseReview[];
  activities: ActivityEntry[];
  settings: AppSettings;
}
