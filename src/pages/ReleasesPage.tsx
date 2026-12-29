import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Printer,
  Plus,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { evaluateReleaseReadiness, filterByProject } from '../domain/metrics';
import { canPerform } from '../domain/permissions';
import { formatDate, formatDateTime } from '../utils/cn';
import type { ReleaseDecision } from '../types/domain';

export const ReleasesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useTestPilotStore();
  const {
    activeRole,
    activeProjectFilter,
    releases,
    releaseReviews,
    staff,
    settings,
    addReleaseReview,
    updateReleaseReview,
    submitReleaseDecision,
    addToast,
  } = state;

  const canApprove = canPerform(activeRole, 'approve_release');
  const scopedReleases = useMemo(() => filterByProject(releases, activeProjectFilter), [releases, activeProjectFilter]);
  const [selectedReleaseId, setSelectedReleaseId] = useState<string>(scopedReleases[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [decisionNote, setDecisionNote] = useState('');

  useEffect(() => {
    const relParam = searchParams.get('release');
    if (relParam) {
      setSelectedReleaseId(relParam);
      setSearchParams({}, { replace: true });
    } else if (!scopedReleases.some((r) => r.id === selectedReleaseId) && scopedReleases[0]) {
      setSelectedReleaseId(scopedReleases[0].id);
    }
  }, [searchParams, setSearchParams, scopedReleases, selectedReleaseId]);

  const selectedRelease = releases.find((r) => r.id === selectedReleaseId) ?? scopedReleases[0];
  const review = releaseReviews.find((rv) => !rv.archived && rv.releaseId === selectedRelease?.id);
  const staffMap = useMemo(() => new Map(staff.map((u) => [u.id, u])), [staff]);

  const evaluation = useMemo(() => {
    if (!selectedRelease) return null;
    const cfg = review ?? {
      minCoveragePct: settings.defaultThresholds.minCoveragePct,
      minPassRatePct: settings.defaultThresholds.minPassRatePct,
      maxBlockerCount: settings.defaultThresholds.maxBlockerCount,
      maxCriticalCount: settings.defaultThresholds.maxCriticalCount,
      requiredSuitesChecked: {},
    };
    return evaluateReleaseReadiness(selectedRelease, cfg, state);
  }, [selectedRelease, review, settings.defaultThresholds, state]);

  const [newRelId, setNewRelId] = useState(releases.find((r) => !releaseReviews.some((rv) => rv.releaseId === r.id))?.id ?? '');

  const handleDecision = (decision: ReleaseDecision) => {
    if (!review) return;
    if (!canApprove) {
      addToast('Permission restricted', 'warning', 'Switch to QA Lead or Release Reviewer role to record sign-off.');
      return;
    }
    const reason = decisionNote.trim() || review.reason || `Manual ${decision} review recorded in demo.`;
    const res = submitReleaseDecision(review.id, decision, reason);
    if (res.ok) {
      setDecisionNote('');
      addToast(`Release review marked ${decision}`, decision === 'Approved' ? 'success' : 'info', 'No actual production deployment was performed.');
    } else {
      addToast(res.error ?? 'Could not save decision', 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Release Review & Sign-off"
        description="Deterministic rule-based readiness indicator from local QA records. Explicit denominators and manual approval only."
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print surface-input inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium hover:border-cyan-400"
            >
              <Printer className="h-3.5 w-3.5" /> Print Evidence
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" /> New Review
            </button>
          </>
        }
      />

      {/* Release selector strip */}
      <div className="no-print mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {scopedReleases.map((rel) => {
          const rv = releaseReviews.find((x) => x.releaseId === rel.id);
          const active = rel.id === selectedRelease?.id;
          return (
            <button
              key={rel.id}
              type="button"
              onClick={() => setSelectedReleaseId(rel.id)}
              className={`surface-card rounded-xl p-3.5 text-left transition ${
                active ? 'ring-1 ring-cyan-400 bg-cyan-500/[0.06]' : 'hover:border-cyan-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-cyan-400">{rel.version}</span>
                <StatusBadge label={rv?.decision ?? rel.status} />
              </div>
              <div className="mt-1 text-xs font-semibold">{rel.title}</div>
              <div className="mt-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Target: {formatDate(rel.targetDate)} · {rel.buildLabel}
              </div>
            </button>
          );
        })}
      </div>

      {/* Print header */}
      <div className="print-only mb-4 border-b border-slate-300 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">{settings.companyName} — Release Evidence Summary</h2>
            <p className="text-xs text-slate-600">{settings.branchLabel} · {selectedRelease?.title}</p>
          </div>
          <div className="text-right text-[10px] text-slate-500">
            Powered by Legendary One<br />{formatDateTime(new Date().toISOString())}
          </div>
        </div>
      </div>

      {selectedRelease && evaluation && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Readiness Rules */}
          <div className="space-y-4 lg:col-span-8">
            <div className="surface-card rounded-xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                      evaluation.ruleReady
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {evaluation.ruleReady ? <ShieldCheck className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                      Rule-Based Readiness Indicator (Local Arithmetic)
                    </div>
                    <h2 className="font-display text-lg font-bold">
                      {evaluation.ruleReady ? 'All Configured Criteria Passed' : 'Criteria Not Yet Met'}
                    </h2>
                  </div>
                </div>
                <StatusBadge label={review?.decision ?? 'No Review'} />
              </div>

              <div className="mt-5 space-y-2.5">
                {evaluation.checks.map((chk) => (
                  <div
                    key={chk.key}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                  >
                    <div className="flex items-start gap-2.5">
                      {chk.passed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <div className="text-xs font-semibold">{chk.label}</div>
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{chk.explanation}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className={chk.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                        {chk.actual}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Target: {chk.threshold}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Required Suites Checklist */}
            {review && (
              <div className="surface-card rounded-xl p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                  Required Suites Manual Confirmation
                </h3>
                <div className="space-y-2">
                  {evaluation.requiredSuitesStatus.map((s) => (
                    <label
                      key={s.suite}
                      className="flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={s.checked}
                          disabled={!canApprove}
                          onChange={(e) =>
                            updateReleaseReview(review.id, {
                              requiredSuitesChecked: {
                                ...review.requiredSuitesChecked,
                                [s.suite]: e.target.checked,
                              },
                            })
                          }
                        />
                        <span className="font-medium">{s.suite}</span>
                      </div>
                      <StatusBadge label={s.hasCompletedRun ? 'Completed' : 'Pending'} />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Thresholds & Sign-off Panel */}
          <div className="space-y-4 lg:col-span-4">
            {review ? (
              <>
                <div className="surface-card rounded-xl p-4 text-xs">
                  <h3 className="mb-3 font-semibold">Configured Policy Thresholds</h3>
                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 flex justify-between">
                        <span>Min Coverage %</span>
                        <span className="font-mono text-cyan-400">{review.minCoveragePct}%</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={review.minCoveragePct}
                        disabled={!canApprove}
                        onChange={(e) => updateReleaseReview(review.id, { minCoveragePct: Math.min(100, Math.max(0, Number(e.target.value))) })}
                        className="surface-input w-full rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex justify-between">
                        <span>Min Pass Rate %</span>
                        <span className="font-mono text-cyan-400">{review.minPassRatePct}%</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={review.minPassRatePct}
                        disabled={!canApprove}
                        onChange={(e) => updateReleaseReview(review.id, { minPassRatePct: Math.min(100, Math.max(0, Number(e.target.value))) })}
                        className="surface-input w-full rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block">Max Blockers</label>
                        <input
                          type="number"
                          min={0}
                          value={review.maxBlockerCount}
                          disabled={!canApprove}
                          onChange={(e) => updateReleaseReview(review.id, { maxBlockerCount: Math.max(0, Number(e.target.value)) })}
                          className="surface-input w-full rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block">Max Critical</label>
                        <input
                          type="number"
                          min={0}
                          value={review.maxCriticalCount}
                          disabled={!canApprove}
                          onChange={(e) => updateReleaseReview(review.id, { maxCriticalCount: Math.max(0, Number(e.target.value)) })}
                          className="surface-input w-full rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="surface-card rounded-xl p-4 text-xs">
                  <h3 className="mb-1 font-semibold">Manual Sign-off Decision</h3>
                  <p className="mb-3 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Reviewer: {staffMap.get(review.reviewerId)?.name ?? '—'} · Demo only (no real deployment).
                  </p>
                  {review.reason && (
                    <div className="mb-3 rounded-lg border p-2.5 text-[11px]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}>
                      <div className="font-semibold">Latest Note:</div>
                      <div className="mt-0.5">{review.reason}</div>
                      {review.decidedAt && (
                        <div className="mt-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          Decided: {formatDateTime(review.decidedAt)}
                        </div>
                      )}
                    </div>
                  )}
                  <textarea
                    rows={3}
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Enter audit justification for sign-off decision..."
                    className="no-print surface-input mb-3 w-full rounded-lg px-2.5 py-2"
                  />
                  <div className="no-print grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDecision('Approved')}
                      className="rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('Conditional')}
                      className="rounded-lg bg-amber-500/20 px-2 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/30"
                    >
                      Conditional
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision('Rejected')}
                      className="rounded-lg bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="surface-card rounded-xl p-5 text-center text-xs">
                <p style={{ color: 'var(--text-secondary)' }}>No formal review record exists for {selectedRelease.version} yet.</p>
                <button
                  type="button"
                  onClick={() => {
                    const res = addReleaseReview({
                      releaseId: selectedRelease.id,
                      minCoveragePct: settings.defaultThresholds.minCoveragePct,
                      minPassRatePct: settings.defaultThresholds.minPassRatePct,
                      maxBlockerCount: settings.defaultThresholds.maxBlockerCount,
                      maxCriticalCount: settings.defaultThresholds.maxCriticalCount,
                      reviewerId: staff.find((u) => u.role === 'release_reviewer')?.id ?? staff[0].id,
                      reason: 'Initial readiness review created.',
                    });
                    if (res.ok) addToast('Release review created', 'success', selectedRelease.version);
                  }}
                  className="mt-3 rounded-lg bg-cyan-500 px-3 py-1.5 font-semibold text-slate-950"
                >
                  Create Review for {selectedRelease.version}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="print-only mt-6 border-t border-slate-300 pt-2 text-[10px] text-slate-500">
        {settings.printFooterNote}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Start New Release Review"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button
              type="button"
              onClick={() => {
                if (!newRelId) return;
                const res = addReleaseReview({
                  releaseId: newRelId,
                  minCoveragePct: settings.defaultThresholds.minCoveragePct,
                  minPassRatePct: settings.defaultThresholds.minPassRatePct,
                  maxBlockerCount: settings.defaultThresholds.maxBlockerCount,
                  maxCriticalCount: settings.defaultThresholds.maxCriticalCount,
                  reviewerId: staff.find((u) => u.role === 'release_reviewer')?.id ?? staff[0].id,
                  reason: 'Awaiting verification of release criteria.',
                });
                if (res.ok) {
                  setSelectedReleaseId(newRelId);
                  setCreateOpen(false);
                  addToast('Release review created', 'success');
                } else {
                  addToast(res.error ?? 'Could not create review', 'error');
                }
              }}
              className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950"
            >
              Create Review
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium">Select Release</label>
          <select value={newRelId} onChange={(e) => setNewRelId(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2">
            {releases.map((r) => (
              <option key={r.id} value={r.id}>{r.version} — {r.title}</option>
            ))}
          </select>
        </div>
      </Modal>
    </div>
  );
};
