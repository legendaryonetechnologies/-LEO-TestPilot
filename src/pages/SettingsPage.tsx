import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  Shield,
  AlertTriangle,
  Sun,
  Moon,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Modal } from '../components/ui/Modal';
import { useTestPilotStore } from '../store/useTestPilotStore';
import { ROLE_LIST } from '../domain/permissions';
import { downloadJSON } from '../utils/export';

export const SettingsPage: React.FC = () => {
  const settings = useTestPilotStore((s) => s.settings);
  const updateSettings = useTestPilotStore((s) => s.updateSettings);
  const exportBackupObject = useTestPilotStore((s) => s.exportBackupObject);
  const restoreBackup = useTestPilotStore((s) => s.restoreBackup);
  const resetDemoData = useTestPilotStore((s) => s.resetDemoData);
  const addToast = useTestPilotStore((s) => s.addToast);

  const [companyName, setCompanyName] = useState(settings.companyName);
  const [branchLabel, setBranchLabel] = useState(settings.branchLabel);
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [address, setAddress] = useState(settings.address);
  const [printFooterNote, setPrintFooterNote] = useState(settings.printFooterNote);
  const [minCov, setMinCov] = useState(settings.defaultThresholds.minCoveragePct);
  const [minPass, setMinPass] = useState(settings.defaultThresholds.minPassRatePct);
  const [maxBlk, setMaxBlk] = useState(settings.defaultThresholds.maxBlockerCount);
  const [maxCrit, setMaxCrit] = useState(settings.defaultThresholds.maxCriticalCount);
  const [showSimBadge, setShowSimBadge] = useState(settings.showSimulatedBadge);

  const [restoreErrors, setRestoreErrors] = useState<string[]>([]);
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      companyName: companyName.trim() || 'Legendary One QA Workspace',
      branchLabel: branchLabel.trim(),
      contactEmail: contactEmail.trim(),
      address: address.trim(),
      printFooterNote: printFooterNote.trim(),
      showSimulatedBadge: showSimBadge,
      defaultThresholds: {
        minCoveragePct: Math.min(100, Math.max(0, Number(minCov) || 0)),
        minPassRatePct: Math.min(100, Math.max(0, Number(minPass) || 0)),
        maxBlockerCount: Math.max(0, Number(maxBlk) || 0),
        maxCriticalCount: Math.max(0, Number(maxCrit) || 0),
      },
    });
    addToast('Settings saved locally', 'success', 'Updated values now apply to print headers and new release reviews.');
  };

  const handleBackup = () => {
    const obj = exportBackupObject();
    downloadJSON(`leo-testpilot-backup-${new Date().toISOString().slice(0, 10)}.json`, obj);
    addToast('JSON backup downloaded', 'success', 'Complete browser database snapshot exported.');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = restoreBackup(parsed);
        if (!res.ok) {
          setRestoreErrors(res.errors);
          addToast('Restore aborted — invalid backup', 'error', 'Existing demo data was preserved untouched.');
        } else {
          setRestoreErrors([]);
          addToast('Backup restored successfully', 'success', 'Reloaded all collections from validated JSON.');
        }
      } catch {
        setRestoreErrors(['File is not valid JSON. Existing data was not modified.']);
        addToast('Invalid JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Local Data"
        description="Configure workspace branding, default release thresholds, simulated role matrix, and browser backup/restore."
      />

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="surface-card space-y-3 rounded-xl p-5 text-xs lg:col-span-7">
          <h2 className="text-sm font-semibold">Workspace &amp; Printable Document Profile</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Company / Org Name</label>
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Branch / Hub Label</label>
              <input value={branchLabel} onChange={(e) => setBranchLabel(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Contact Email (Demo)</label>
              <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Appearance</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 ${settings.theme === 'dark' ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300' : 'border-slate-600/40'}`}
                >
                  <Moon className="h-3.5 w-3.5" /> Dark Navy
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 ${settings.theme === 'light' ? 'border-cyan-500 bg-cyan-500/15 text-cyan-600' : 'border-slate-600/40'}`}
                >
                  <Sun className="h-3.5 w-3.5" /> Light
                </button>
              </div>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Address (Printed on Reports)</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Printable Footer Attribution Note</label>
            <textarea rows={2} value={printFooterNote} onChange={(e) => setPrintFooterNote(e.target.value)} className="surface-input w-full rounded-lg px-2.5 py-2" />
          </div>
          <label className="flex cursor-pointer items-center gap-2 pt-1">
            <input type="checkbox" checked={showSimBadge} onChange={(e) => setShowSimBadge(e.target.checked)} />
            <span>Show “Local Demo Mode” disclaimer banner across pages</span>
          </label>
        </div>

        <div className="surface-card flex flex-col justify-between space-y-4 rounded-xl p-5 text-xs lg:col-span-5">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold">Default Release Readiness Thresholds</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">Min Coverage (%)</label>
                <input type="number" min={0} max={100} value={minCov} onChange={(e) => setMinCov(Number(e.target.value))} className="surface-input w-full rounded-lg px-2.5 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-medium">Min Pass Rate (%)</label>
                <input type="number" min={0} max={100} value={minPass} onChange={(e) => setMinPass(Number(e.target.value))} className="surface-input w-full rounded-lg px-2.5 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-medium">Max Blockers</label>
                <input type="number" min={0} value={maxBlk} onChange={(e) => setMaxBlk(Number(e.target.value))} className="surface-input w-full rounded-lg px-2.5 py-2" />
              </div>
              <div>
                <label className="mb-1 block font-medium">Max Critical</label>
                <input type="number" min={0} value={maxCrit} onChange={(e) => setMaxCrit(Number(e.target.value))} className="surface-input w-full rounded-lg px-2.5 py-2" />
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400">
              <Save className="h-3.5 w-3.5" /> Save Settings
            </button>
          </div>
        </div>
      </form>

      {/* Role Permission Matrix */}
      <div className="surface-card overflow-hidden rounded-xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <Shield className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold">Simulated Role Permission Matrix</h2>
          <span className="rounded bg-violet-500/15 px-2 py-0.5 text-[10px] font-medium text-violet-300">Frontend demo only — not real auth</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2 text-center">Create</th>
                <th className="px-3 py-2 text-center">Approve Req</th>
                <th className="px-3 py-2 text-center">Create Run</th>
                <th className="px-3 py-2 text-center">Record Result</th>
                <th className="px-3 py-2 text-center">Triage Defect</th>
                <th className="px-3 py-2 text-center">Verify Defect</th>
                <th className="px-3 py-2 text-center">Approve Release</th>
                <th className="px-3 py-2 text-center">Archive</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {ROLE_LIST.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2.5 font-medium">{r.label}</td>
                  {(['create', 'approve_requirement', 'create_run', 'record_result', 'triage_defect', 'verify_defect', 'approve_release', 'archive'] as const).map((perm) => (
                    <td key={perm} className="px-3 py-2.5 text-center">
                      <span className={r.permissions[perm] ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                        {r.permissions[perm] ? '✓' : '—'}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Local Data Backup / Restore / Reset */}
      <div className="surface-card rounded-xl p-5 text-xs">
        <h2 className="mb-1 text-sm font-semibold">Browser Data Management &amp; Backups</h2>
        <p className="mb-4" style={{ color: 'var(--text-secondary)' }}>
          All records persist in browser LocalStorage. Restoring an invalid backup will abort safely without overwriting your current data.
        </p>
        {restoreErrors.length > 0 && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-300">
            <div className="mb-1 font-semibold">Backup Validation Failed:</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
              {restoreErrors.map((err, i) => <li key={i}>{err}</li>)}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleBackup} className="surface-input inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium hover:border-cyan-400">
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </button>
          <label className="surface-input inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 font-medium hover:border-cyan-400">
            <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
            <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 font-medium text-rose-300 hover:bg-rose-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
        </div>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Demo Data?"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setResetOpen(false)} className="surface-input rounded-lg px-3 py-1.5 text-xs">Cancel</button>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setResetOpen(false);
                addToast('Demo data reset', 'warning', 'Fresh synthetic dataset loaded.');
              }}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              Confirm Reset
            </button>
          </>
        }
      >
        <div className="flex items-start gap-3 text-xs">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <p style={{ color: 'var(--text-secondary)' }}>
            This will overwrite all locally created requirements, test cases, execution runs, results, defects, and settings with the original synthetic seed dataset. Export a JSON backup first if you want to keep your changes.
          </p>
        </div>
      </Modal>
    </div>
  );
};
