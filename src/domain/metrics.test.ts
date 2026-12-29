import { describe, expect, it } from 'vitest';
import { createSeedDatabase } from '../data/seedData';
import {
  computeDefectSummary,
  computeExecutionSummary,
  computeRequirementCoverage,
  evaluateReleaseReadiness,
} from './metrics';
import { validateBackupPayload, validateRequirementImportRows } from './validation';
import { parseCsvText } from '../utils/export';

describe('LEO TestPilot domain calculations', () => {
  const db = createSeedDatabase();

  it('computes requirement coverage accurately from linked cases', () => {
    const activeReqs = db.requirements.filter((r) => !r.archived && r.projectId === 'prj_kaveripay' && r.status !== 'Deferred');
    const activeCases = db.testCases.filter((c) => !c.archived && c.projectId === 'prj_kaveripay');
    const rows = computeRequirementCoverage(activeReqs, activeCases, db.testRuns, db.defects);
    expect(rows.length).toBe(activeReqs.length);
    const covered = rows.filter((r) => r.covered).length;
    expect(covered).toBeGreaterThan(0);
    expect(covered).toBeLessThanOrEqual(activeReqs.length);
  });

  it('computes execution summary counts and pass rate with explicit denominator', () => {
    const summary = computeExecutionSummary(db.testRuns);
    expect(summary.totalPlannedItems).toBe(
      summary.executedItems + summary.untestedItems
    );
    expect(summary.executedItems).toBe(
      summary.passCount + summary.failCount + summary.blockedCount + summary.skippedCount
    );
    const expectedPassRate = Math.round((summary.passCount / summary.executedItems) * 1000) / 10;
    expect(summary.passRatePct).toBe(expectedPassRate);
  });

  it('computes defect reopen rate and unresolved severity counts', () => {
    const summary = computeDefectSummary(db.defects);
    expect(summary.total).toBe(db.defects.length);
    expect(summary.reopenedCount).toBe(2);
    expect(summary.unresolvedBySeverity.Blocker).toBe(1);
    expect(summary.unresolvedBySeverity.Critical).toBe(1);
  });

  it('evaluates release readiness accurately for signed-off vs pending releases', () => {
    const rel24 = db.releases.find((r) => r.id === 'rel_kvp_24')!;
    const rev24 = db.releaseReviews.find((r) => r.releaseId === 'rel_kvp_24')!;
    const eval24 = evaluateReleaseReadiness(rel24, rev24, db);
    expect(eval24.unresolvedBlockers).toBe(0);
    expect(eval24.passRatePct).toBe(100);

    const rel25 = db.releases.find((r) => r.id === 'rel_kvp_25')!;
    const rev25 = db.releaseReviews.find((r) => r.releaseId === 'rel_kvp_25')!;
    const eval25 = evaluateReleaseReadiness(rel25, rev25, db);
    expect(eval25.ruleReady).toBe(false);
    expect(eval25.unresolvedBlockers).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid JSON backups and protects referential integrity', () => {
    const valid = validateBackupPayload(db);
    expect(valid.valid).toBe(true);

    const invalidMissing = validateBackupPayload({ schemaVersion: 1 });
    expect(invalidMissing.valid).toBe(false);

    const brokenLink = structuredClone(db);
    brokenLink.requirements[0].projectId = 'missing_project';
    const invalidLink = validateBackupPayload(brokenLink);
    expect(invalidLink.valid).toBe(false);
    expect(invalidLink.errors[0]).toContain('missing project');
  });

  it('parses quoted CSV fields without shifting columns and flags duplicate IDs', () => {
    const rows = parseCsvText('KVP-REQ-900,Settlements,"Split, quoted title",Description,Criteria,High\nKVP-REQ-101,Settlements,Dup,Desc,Crit,Low');
    expect(rows.length).toBe(2);
    expect(rows[0][2]).toBe('Split, quoted title');

    const validated = validateRequirementImportRows(rows, new Set(['kvp-req-101']));
    expect(validated[0].valid).toBe(true);
    expect(validated[1].valid).toBe(false);
    expect(validated[1].error).toContain('Duplicate ID');
  });
});
