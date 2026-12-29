import type { RoleId } from '../types/domain';

export type PermissionAction =
  | 'read'
  | 'create'
  | 'update'
  | 'archive'
  | 'approve_requirement'
  | 'create_run'
  | 'record_result'
  | 'triage_defect'
  | 'verify_defect'
  | 'approve_release'
  | 'manage_settings'
  | 'export_data'
  | 'reset_data';

export interface RoleMeta {
  id: RoleId;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
  permissions: Record<PermissionAction, boolean>;
}

export const ROLES: Record<RoleId, RoleMeta> = {
  qa_lead: {
    id: 'qa_lead',
    label: 'QA Lead (Admin Demo)',
    shortLabel: 'QA Lead',
    description: 'Full demonstration control across test suites, runs, defects, approvals, and settings.',
    accent: 'cyan',
    permissions: {
      read: true,
      create: true,
      update: true,
      archive: true,
      approve_requirement: true,
      create_run: true,
      record_result: true,
      triage_defect: true,
      verify_defect: true,
      approve_release: true,
      manage_settings: true,
      export_data: true,
      reset_data: true,
    },
  },
  tester: {
    id: 'tester',
    label: 'Test Engineer',
    shortLabel: 'Tester',
    description: 'Creates test cases, records local execution evidence, logs defects, and retests fixes.',
    accent: 'emerald',
    permissions: {
      read: true,
      create: true,
      update: true,
      archive: false,
      approve_requirement: false,
      create_run: false,
      record_result: true,
      triage_defect: false,
      verify_defect: true,
      approve_release: false,
      manage_settings: false,
      export_data: true,
      reset_data: false,
    },
  },
  developer_demo: {
    id: 'developer_demo',
    label: 'Developer (Demo)',
    shortLabel: 'Developer',
    description: 'Reviews requirements and defects, updates fix status with resolution notes, views reports.',
    accent: 'violet',
    permissions: {
      read: true,
      create: false,
      update: true,
      archive: false,
      approve_requirement: false,
      create_run: false,
      record_result: false,
      triage_defect: true,
      verify_defect: false,
      approve_release: false,
      manage_settings: false,
      export_data: true,
      reset_data: false,
    },
  },
  product_owner: {
    id: 'product_owner',
    label: 'Product Owner',
    shortLabel: 'Product Owner',
    description: 'Authors and approves requirements, reviews coverage matrix, and tracks release readiness.',
    accent: 'amber',
    permissions: {
      read: true,
      create: true,
      update: true,
      archive: false,
      approve_requirement: true,
      create_run: false,
      record_result: false,
      triage_defect: true,
      verify_defect: false,
      approve_release: false,
      manage_settings: false,
      export_data: true,
      reset_data: false,
    },
  },
  release_reviewer: {
    id: 'release_reviewer',
    label: 'Release Reviewer',
    shortLabel: 'Release Reviewer',
    description: 'Audits release readiness rules, inspects evidence, exports reports, and records sign-off.',
    accent: 'sky',
    permissions: {
      read: true,
      create: false,
      update: false,
      archive: false,
      approve_requirement: false,
      create_run: false,
      record_result: false,
      triage_defect: false,
      verify_defect: false,
      approve_release: true,
      manage_settings: false,
      export_data: true,
      reset_data: false,
    },
  },
};

export const ROLE_LIST: RoleMeta[] = Object.values(ROLES);

export function canPerform(role: RoleId, action: PermissionAction): boolean {
  return Boolean(ROLES[role]?.permissions[action]);
}
