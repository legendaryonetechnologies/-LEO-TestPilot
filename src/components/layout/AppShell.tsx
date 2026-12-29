import React, { useMemo, useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileCheck2,
  ClipboardList,
  PlayCircle,
  CheckSquare,
  Bug,
  ShieldCheck,
  BarChart3,
  Settings,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Bell,
  Menu,
  X,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { useTestPilotStore } from '../../store/useTestPilotStore';
import { ROLE_LIST, ROLES } from '../../domain/permissions';
import type { RoleId } from '../../types/domain';
import { formatDateTime } from '../../utils/cn';

interface NavGroup {
  label: string;
  items: {
    to: string;
    label: string;
    icon: React.FC<{ className?: string }>;
    end?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Command Center',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    ],
  },
  {
    label: 'Authoring & Traceability',
    items: [
      { to: '/requirements', label: 'Projects & Requirements', icon: FileCheck2 },
      { to: '/test-cases', label: 'Test Case Repository', icon: ClipboardList },
    ],
  },
  {
    label: 'Execution & Evidence',
    items: [
      { to: '/test-runs', label: 'Test Plans & Runs', icon: PlayCircle },
      { to: '/results', label: 'Results & Evidence', icon: CheckSquare },
    ],
  },
  {
    label: 'Quality & Governance',
    items: [
      { to: '/defects', label: 'Defect Tracker', icon: Bug },
      { to: '/releases', label: 'Release Review', icon: ShieldCheck },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/settings', label: 'Settings & Data', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/requirements': 'Projects & Requirements',
  '/test-cases': 'Test Case Repository',
  '/test-runs': 'Test Plans & Execution Runs',
  '/results': 'Result Records & Evidence',
  '/defects': 'Defect Tracker & Retest',
  '/releases': 'Release Review & Sign-off',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings & Local Data',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const activeRole = useTestPilotStore((s) => s.activeRole);
  const setActiveRole = useTestPilotStore((s) => s.setActiveRole);
  const activeProjectFilter = useTestPilotStore((s) => s.activeProjectFilter);
  const setActiveProjectFilter = useTestPilotStore((s) => s.setActiveProjectFilter);
  const projects = useTestPilotStore((s) => s.projects);
  const requirements = useTestPilotStore((s) => s.requirements);
  const testCases = useTestPilotStore((s) => s.testCases);
  const testRuns = useTestPilotStore((s) => s.testRuns);
  const defects = useTestPilotStore((s) => s.defects);
  const releases = useTestPilotStore((s) => s.releases);
  const activities = useTestPilotStore((s) => s.activities);
  const settings = useTestPilotStore((s) => s.settings);
  const setTheme = useTestPilotStore((s) => s.setTheme);
  const addToast = useTestPilotStore((s) => s.addToast);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: { id: string; type: string; ref: string; title: string; path: string }[] = [];

    for (const r of requirements) {
      if (!r.archived && (r.requirementId.toLowerCase().includes(q) || r.title.toLowerCase().includes(q) || r.productArea.toLowerCase().includes(q))) {
        hits.push({ id: r.id, type: 'Requirement', ref: r.requirementId, title: r.title, path: `/requirements?focus=${r.id}` });
      }
    }
    for (const tc of testCases) {
      if (!tc.archived && (tc.caseId.toLowerCase().includes(q) || tc.title.toLowerCase().includes(q) || tc.suite.toLowerCase().includes(q))) {
        hits.push({ id: tc.id, type: 'Test Case', ref: tc.caseId, title: tc.title, path: `/test-cases?focus=${tc.id}` });
      }
    }
    for (const run of testRuns) {
      if (!run.archived && (run.refCode.toLowerCase().includes(q) || run.title.toLowerCase().includes(q) || run.buildLabel.toLowerCase().includes(q))) {
        hits.push({ id: run.id, type: 'Test Run', ref: run.refCode, title: run.title, path: `/test-runs?focus=${run.id}` });
      }
    }
    for (const d of defects) {
      if (!d.archived && (d.defectKey.toLowerCase().includes(q) || d.refCode.toLowerCase().includes(q) || d.title.toLowerCase().includes(q))) {
        hits.push({ id: d.id, type: 'Defect', ref: d.defectKey, title: d.title, path: `/defects?focus=${d.id}` });
      }
    }
    for (const rel of releases) {
      if (rel.code.toLowerCase().includes(q) || rel.title.toLowerCase().includes(q) || rel.version.toLowerCase().includes(q)) {
        hits.push({ id: rel.id, type: 'Release', ref: rel.version, title: rel.title, path: `/releases?release=${rel.id}` });
      }
    }
    return hits.slice(0, 10);
  }, [searchQuery, requirements, testCases, testRuns, defects, releases]);

  const roleMeta = ROLES[activeRole];
  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Workspace';

  const handleRoleChange = (nextRole: RoleId) => {
    setActiveRole(nextRole);
    addToast(`Switched demo role to ${ROLES[nextRole].label}`, 'info', 'Simulated frontend permission view updated.');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="flex h-15 items-center justify-between border-b border-white/10 px-4">
        <BrandLogo compact={collapsed && !isMobile} />
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                        isActive
                          ? 'bg-gradient-to-r from-cyan-500/20 to-violet-500/15 text-cyan-300 ring-1 ring-cyan-400/30'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-3 py-3">
        {(!collapsed || isMobile) ? (
          <div className="space-y-2">
            <div className="rounded-lg bg-white/5 px-2.5 py-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Local Demo Session
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-300">
                {roleMeta.label}
              </div>
            </div>
            <div className="px-1 text-[10px] text-slate-400">
              Powered by{' '}
              <a
                href="https://www.legendaryone.in"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-cyan-300/90 hover:underline"
              >
                Legendary One
              </a>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <span className="h-2 w-2 rounded-full bg-emerald-400" title="Local Demo Session Active" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden">
      {/* Desktop sidebar */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r transition-all duration-200 lg:flex ${
          collapsed ? 'w-16' : 'w-60'
        }`}
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'rgba(255,255,255,0.08)' }}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="relative z-10 flex w-64 max-w-[80vw] flex-col"
            style={{ backgroundColor: 'var(--bg-sidebar)' }}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header
          className="no-print sticky top-0 z-30 flex h-15 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:px-6"
          style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 hover:bg-white/10 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-1.5 text-xs sm:flex" style={{ color: 'var(--text-secondary)' }}>
              <span className="font-medium text-cyan-400">LEO TestPilot</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                {currentTitle}
              </span>
            </div>
          </div>

          {/* Search */}
          <div ref={searchRef} className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search requirements, cases, runs, defects..."
              className="surface-input w-full rounded-lg py-1.5 pl-8 pr-3 text-xs"
              aria-label="Global search"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div
                className="surface-card absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl p-1.5"
              >
                {searchResults.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                    No matching records found for “{searchQuery}”.
                  </div>
                ) : (
                  searchResults.map((hit) => (
                    <button
                      key={`${hit.type}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        navigate(hit.path);
                        setSearchFocused(false);
                        setSearchQuery('');
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-cyan-500/10"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-semibold text-cyan-400">
                            {hit.ref}
                          </span>
                          <span className="truncate font-medium">{hit.title}</span>
                        </div>
                      </div>
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px]"
                        style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}
                      >
                        {hit.type}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={activeProjectFilter}
              onChange={(e) => setActiveProjectFilter(e.target.value)}
              className="surface-input hidden rounded-lg px-2.5 py-1.5 text-xs md:block"
              aria-label="Filter active project"
            >
              <option value="ALL">All Projects ({projects.length})</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>

            <div className="relative flex items-center gap-1">
              <UserCheck className="hidden h-3.5 w-3.5 text-violet-400 sm:block" />
              <select
                value={activeRole}
                onChange={(e) => handleRoleChange(e.target.value as RoleId)}
                className="surface-input rounded-lg px-2 py-1.5 text-xs"
                aria-label="Switch simulated demo role"
                title="Simulated frontend-only role switcher"
              >
                {ROLE_LIST.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              className="surface-input rounded-lg p-1.5 transition hover:border-cyan-400"
              aria-label="Toggle theme"
              title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-violet-600" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="surface-input relative rounded-lg p-1.5 transition hover:border-cyan-400"
                aria-label="Recent activity"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-cyan-400" />
              </button>
              {notifOpen && (
                <div className="surface-card absolute right-0 top-full z-40 mt-2 w-80 max-w-[90vw] rounded-xl p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold">Recent QA Activity</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-cyan-400 hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {activities.slice(0, 8).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-lg border p-2 text-[11px]"
                        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-input)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-cyan-400">{a.entityRef}</span>
                          <span style={{ color: 'var(--text-muted)' }}>{formatDateTime(a.timestamp)}</span>
                        </div>
                        <div className="mt-0.5 font-medium">{a.action}</div>
                        <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {a.summary}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto px-4 py-5 lg:px-6">
          <div className="mx-auto max-w-[1440px]">
            {settings.showSimulatedBadge && (
              <div
                className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-1.5 text-[11px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>
                  <strong className="text-cyan-400">Local Demo Mode:</strong> All data, role permissions, test executions, and release sign-offs are stored locally in your browser. No real CI/CD, API, or deployment actions occur.
                </span>
                <span className="font-mono text-[10px] opacity-80">Role: {roleMeta.shortLabel}</span>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
