import { useEffect, useState } from 'react';
import {
  Bell,
  Bot,
  CreditCard,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { COPY } from './data/i18n';
import { INITIAL_STATE, SAMPLE_PAYMENT_SNIPPETS, TEAM_MEMBERS } from './data/seedData';
import type {
  ActiveTab,
  AlertItem,
  AppState,
  ChatMessage,
  Lang,
  PaymentCheckResult,
  ProjectItem,
  RemediationTask,
  ScanReport,
  SecurityFinding,
  TaskStatus,
  Theme,
} from './types';
import { analyzePaymentIntegrationCode, calculatePaymentReadiness } from './utils/securityRules';
import { OverviewView } from './components/OverviewView';
import { ScannerView } from './components/ScannerView';
import { PaymentGatewayView } from './components/PaymentGatewayView';
import { AlertsView } from './components/AlertsView';
import { ProjectsBoardView } from './components/ProjectsBoardView';
import { AgentChatView } from './components/AgentChatView';

const STORAGE_KEY = 'shuraksha_state_v1';
const PREF_LANG_KEY = 'shuraksha_lang';
const PREF_THEME_KEY = 'shuraksha_theme';

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed.projects?.length) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      ...parsed,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scannerPrefillUrl, setScannerPrefillUrl] = useState<string | undefined>(undefined);
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem(PREF_LANG_KEY);
    return saved === 'en' ? 'en' : 'bn';
  });
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem(PREF_THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [paymentChecks, setPaymentChecks] = useState<PaymentCheckResult[]>(() =>
    analyzePaymentIntegrationCode(SAMPLE_PAYMENT_SNIPPETS.sslcommerz.vulnerable, 'sslcommerz'),
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    localStorage.setItem(PREF_LANG_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(PREF_THEME_KEY, theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const activeProject =
    state.projects.find((p) => p.id === state.activeProjectId) ?? state.projects[0];
  const unreadAlertsCount = state.alerts.filter((a) => !a.acknowledged).length;

  const paymentReadiness = calculatePaymentReadiness(
    state.paymentChecklist.filter((c) => c.gateway === 'all' || c.gateway === activeProject.gateway),
    paymentChecks,
  );

  function handleSaveScan(report: ScanReport) {
    const newAlerts: AlertItem[] = [];
    const headerRuleEnabled = state.alertRules.find((r) => r.id === 'rule-2')?.enabled ?? true;
    const payRuleEnabled = state.alertRules.find((r) => r.id === 'rule-1')?.enabled ?? true;

    for (const f of report.findings) {
      if ((f.severity === 'critical' || f.severity === 'high') && (headerRuleEnabled || payRuleEnabled)) {
        newAlerts.push({
          id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          projectId: report.projectId,
          title: f.title,
          message: f.description,
          severity: f.severity,
          category: f.category,
          timestamp: lang === 'bn' ? 'এইমাত্র' : 'Just now',
          acknowledged: false,
          source: report.aiEnhanced ? 'AI Audit' : 'Header Inspector',
          findingId: f.id,
        });
      }
    }

    setState((prev) => ({
      ...prev,
      scans: [report, ...prev.scans],
      alerts: [...newAlerts.slice(0, 3), ...prev.alerts],
      projects: prev.projects.map((p) =>
        p.id === report.projectId ? { ...p, lastScanAt: new Date().toLocaleDateString() } : p,
      ),
    }));
  }

  function handleCreateTaskFromFinding(finding: SecurityFinding, target: string) {
    const task: RemediationTask = {
      id: `t-${Date.now()}`,
      projectId: activeProject.id,
      title: finding.title,
      description: `${finding.remediation} (${target})`,
      status: 'todo',
      priority: finding.severity === 'pass' ? 'low' : finding.severity,
      assigneeId: TEAM_MEMBERS[0].id,
      dueDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
      category: finding.category,
      owaspRef: finding.owaspRef,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
  }

  function handlePromoteAlertToTask(alert: AlertItem) {
    const task: RemediationTask = {
      id: `t-${Date.now()}`,
      projectId: alert.projectId,
      title: alert.title,
      description: alert.message,
      status: 'todo',
      priority: alert.severity,
      assigneeId: TEAM_MEMBERS[1].id,
      dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      category: alert.category,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
  }

  function handleAddProject(proj: Omit<ProjectItem, 'id' | 'lastScanAt'>) {
    const created: ProjectItem = {
      ...proj,
      id: `proj-${Date.now()}`,
      lastScanAt: lang === 'bn' ? 'এখনো স্ক্যান হয়নি' : 'Not scanned yet',
    };
    setState((prev) => ({
      ...prev,
      projects: [...prev.projects, created],
      activeProjectId: created.id,
    }));
  }

  function handleAddTask(task: Omit<RemediationTask, 'id' | 'createdAt'>) {
    const created: RemediationTask = {
      ...task,
      id: `t-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, tasks: [created, ...prev.tasks] }));
  }

  function handleUpdateTaskStatus(taskId: string, status: TaskStatus) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  }

  function handleDeleteTask(taskId: string) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
  }

  function handleAckAlert(id: string) {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)),
    }));
  }

  function handleAckAll() {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, acknowledged: true })),
    }));
  }

  function handleToggleRule(id: string) {
    setState((prev) => ({
      ...prev,
      alertRules: prev.alertRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }));
  }

  function handleToggleChecklist(id: string) {
    setState((prev) => ({
      ...prev,
      paymentChecklist: prev.paymentChecklist.map((c) =>
        c.id === id ? { ...c, checked: !c.checked } : c,
      ),
    }));
  }

  function handleAddMessage(msg: ChatMessage) {
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
    }));
  }

  function handleClearChat() {
    setState((prev) => ({
      ...prev,
      chatMessages: INITIAL_STATE.chatMessages,
    }));
  }

  const navItems: Array<{ id: ActiveTab; label: string; Icon: typeof Shield; count?: number }> = [
    { id: 'overview', label: COPY.nav.overview[lang], Icon: LayoutDashboard },
    { id: 'scanner', label: COPY.nav.scanner[lang], Icon: Search },
    { id: 'payments', label: COPY.nav.payments[lang], Icon: CreditCard },
    { id: 'alerts', label: COPY.nav.alerts[lang], Icon: Bell, count: unreadAlertsCount },
    { id: 'projects', label: COPY.nav.projects[lang], Icon: FolderKanban },
    { id: 'agent', label: COPY.nav.agent[lang], Icon: Bot },
  ];

  const contextSummary = `Active project: ${activeProject.name} (${activeProject.domain}), Gateway: ${activeProject.gateway}, Open alerts: ${unreadAlertsCount}, Payment readiness: ${paymentReadiness}%`;

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-blue-600">
            <Shield className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap dark:text-slate-50">
            {COPY.brand[lang]}
          </span>
        </div>

        {/* Navigation */}
        <nav aria-label="Primary navigation" className="space-y-1">
          {navItems.map(({ id, label, Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setMobileMenuOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {count !== undefined && count > 0 && (
                  <span className={`font-mono text-xs tabular-nums ${active ? 'text-slate-200' : 'text-red-700 dark:text-red-400'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Preferences */}
      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${lang === 'bn' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-50' : 'text-slate-500'}`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded px-2.5 py-1 text-xs font-medium ${lang === 'en' ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-50' : 'text-slate-500'}`}
            >
              EN
            </button>
          </div>
          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

        <div className="flex items-center gap-2.5 px-2 pt-1">
          <img
            src={TEAM_MEMBERS[0].avatar}
            alt={TEAM_MEMBERS[0].name}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {TEAM_MEMBERS[0].name}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {TEAM_MEMBERS[0].role[lang]}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:block lg:h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden dark:border-slate-700 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-500 dark:text-slate-400 sm:inline">{activeProject.name}</span>
              <span className="hidden text-slate-300 dark:text-slate-700 sm:inline" aria-hidden="true">/</span>
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {COPY.nav[activeTab][lang]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('scanner')}
            className="h-9 shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {COPY.actions.newScan[lang]}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-7 sm:px-8">
          {activeTab === 'overview' && (
            <OverviewView
              lang={lang}
              activeProject={activeProject}
              scans={state.scans}
              alerts={state.alerts}
              tasks={state.tasks}
              paymentReadiness={paymentReadiness}
              onNavigate={setActiveTab}
              onQuickScan={(url) => {
                setScannerPrefillUrl(url);
                setActiveTab('scanner');
              }}
              onAckAlert={handleAckAlert}
            />
          )}

          {activeTab === 'scanner' && (
            <ScannerView
              key={`${activeProject.id}-${scannerPrefillUrl ?? ''}`}
              lang={lang}
              activeProject={activeProject}
              scans={state.scans}
              prefillUrl={scannerPrefillUrl}
              onSaveScan={handleSaveScan}
              onCreateTaskFromFinding={handleCreateTaskFromFinding}
            />
          )}

          {activeTab === 'payments' && (
            <PaymentGatewayView
              lang={lang}
              initialGateway={activeProject.gateway}
              checklist={state.paymentChecklist}
              onToggleChecklist={handleToggleChecklist}
              onSaveChecks={setPaymentChecks}
              latestChecks={paymentChecks}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              lang={lang}
              alerts={state.alerts}
              rules={state.alertRules}
              onAckAlert={handleAckAlert}
              onAckAll={handleAckAll}
              onToggleRule={handleToggleRule}
              onPromoteToTask={handlePromoteAlertToTask}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsBoardView
              lang={lang}
              projects={state.projects}
              activeProjectId={activeProject.id}
              tasks={state.tasks}
              onSelectProject={(id) => setState((prev) => ({ ...prev, activeProjectId: id }))}
              onAddProject={handleAddProject}
              onAddTask={handleAddTask}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {activeTab === 'agent' && (
            <AgentChatView
              lang={lang}
              messages={state.chatMessages}
              contextSummary={contextSummary}
              onAddMessage={handleAddMessage}
              onClearChat={handleClearChat}
            />
          )}
        </main>
      </div>
    </div>
  );
}
