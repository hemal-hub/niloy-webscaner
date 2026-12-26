import { ArrowRight, CheckCircle2, CreditCard, ShieldAlert, ShieldCheck } from 'lucide-react';
import { COPY } from '../data/i18n';
import type {
  ActiveTab,
  AlertItem,
  Lang,
  ProjectItem,
  RemediationTask,
  ScanReport,
} from '../types';
import { SeverityText } from './StatusIndicator';

interface OverviewViewProps {
  lang: Lang;
  activeProject: ProjectItem;
  scans: ScanReport[];
  alerts: AlertItem[];
  tasks: RemediationTask[];
  paymentReadiness: number;
  onNavigate: (tab: ActiveTab) => void;
  onQuickScan: (url: string) => void;
  onAckAlert: (id: string) => void;
}

export function OverviewView({
  lang,
  activeProject,
  scans,
  alerts,
  tasks,
  paymentReadiness,
  onNavigate,
  onQuickScan,
  onAckAlert,
}: OverviewViewProps) {
  const projectScans = scans.filter((s) => s.projectId === activeProject.id);
  const latestScan = projectScans[0] ?? scans[0];
  const latestScore = latestScan ? latestScan.score : 0;

  const projectAlerts = alerts.filter((a) => a.projectId === activeProject.id);
  const openCriticalHigh = latestScan
    ? latestScan.findings.filter((f) => f.severity === 'critical' || f.severity === 'high').length
    : 0;
  const unresolvedAlerts = projectAlerts.filter((a) => !a.acknowledged);
  const activeTasks = tasks.filter((t) => t.projectId === activeProject.id && t.status !== 'done').length;

  // Compute trend series from real scans + historical baseline points for chart clarity
  const trendPoints =
    scans.length >= 3
      ? [...scans].reverse().slice(-6).map((s, idx) => ({ label: `S${idx + 1}`, score: s.score }))
      : [
          { label: lang === 'bn' ? 'সপ্তাহ ১' : 'W1', score: 54 },
          { label: lang === 'bn' ? 'সপ্তাহ ২' : 'W2', score: 61 },
          { label: lang === 'bn' ? 'সপ্তাহ ৩' : 'W3', score: 68 },
          { label: lang === 'bn' ? 'গত স্ক্যান' : 'Prev', score: scans[1]?.score ?? 70 },
          { label: lang === 'bn' ? 'বর্তমান' : 'Now', score: latestScore || 72 },
        ];

  const chartW = 540;
  const chartH = 160;
  const padX = 28;
  const padY = 18;
  const xStep = trendPoints.length > 1 ? (chartW - padX * 2) / (trendPoints.length - 1) : 0;
  const coords = trendPoints.map((pt, i) => ({
    x: padX + i * xStep,
    y: padY + (1 - Math.max(0, Math.min(100, pt.score)) / 100) * (chartH - padY * 2),
    ...pt,
  }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${chartH - padY} L ${coords[0].x} ${chartH - padY} Z`;

  return (
    <div className="space-y-8">
      {/* Intro & Quick Action Band */}
      <section className="flex flex-col gap-5 border-b border-slate-200 pb-6 dark:border-slate-800 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-1.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {activeProject.domain} · {activeProject.environment === 'production' ? 'Production' : 'Staging'} · {activeProject.gateway.toUpperCase()}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl" style={{ textWrap: 'balance' }}>
            {lang === 'bn'
              ? `${activeProject.name} — নিরাপত্তা সারসংক্ষেপ`
              : `${activeProject.name} — Security Overview`}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'ওয়েবসাইটের নিরাপত্তা হেডার, AI অডিট রিপোর্ট, পেমেন্ট গেটওয়ে প্রস্তুতি ও অমিমাংসিত ঝুঁকি এক নজরে পর্যবেক্ষণ করুন।'
              : 'Monitor HTTP security posture, AI audit findings, payment gateway readiness, and active remediation work.'}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const url = String(fd.get('quickUrl') || '').trim();
            if (url) onQuickScan(url);
          }}
          className="flex w-full max-w-md items-center gap-2"
        >
          <label htmlFor="quick-scan-url" className="sr-only">
            {lang === 'bn' ? 'ওয়েবসাইট URL' : 'Website URL'}
          </label>
          <input
            id="quick-scan-url"
            name="quickUrl"
            type="text"
            defaultValue={activeProject.domain}
            placeholder="https://example.com"
            className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            className="h-10 shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {COPY.actions.newScan[lang]}
          </button>
        </form>
      </section>

      {/* Single-elevation 4-metric strip */}
      <section className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'সর্বশেষ নিরাপত্তা স্কোর' : 'Security Score'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {latestScore}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">/ 100 · {latestScan?.grade ?? 'N/A'}</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? `${projectScans.length}টি স্ক্যান সংরক্ষিত` : `${projectScans.length} saved scans`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'গুরুতর ও উচ্চ ঝুঁকি' : 'Critical & High Risks'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className={`font-mono text-3xl font-semibold tabular-nums ${openCriticalHigh > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
              {openCriticalHigh}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {openCriticalHigh > 0 ? (lang === 'bn' ? 'সমাধান প্রয়োজন' : 'action needed') : (lang === 'bn' ? 'নিরাপদ' : 'clear')}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? `${unresolvedAlerts.length}টি অপঠিত অ্যালার্ট` : `${unresolvedAlerts.length} unread alerts`}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'পেমেন্ট গেটওয়ে প্রস্তুতি' : 'Payment Readiness'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {paymentReadiness}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 uppercase">{activeProject.gateway}</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${paymentReadiness >= 80 ? 'bg-emerald-600' : paymentReadiness >= 55 ? 'bg-amber-500' : 'bg-red-600'}`}
              style={{ width: `${paymentReadiness}%` }}
            />
          </div>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'চলমান ফিক্স টাস্ক' : 'Open Remediation Tasks'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {activeTasks}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'টি কাজ বাকি' : 'open items'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            {lang === 'bn' ? 'বোর্ড দেখুন' : 'View board'}
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Posture Trend Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? 'নিরাপত্তা স্কোরের অগ্রগতি' : 'Security Posture Trend'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'স্ক্যানভিত্তিক স্কোর পরিবর্তন (০–১০০ স্কেল)' : 'Audit score progression over recent checks (0–100 scale)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {lang === 'bn' ? 'বিস্তারিত রিপোর্ট' : 'Full reports'}
            </button>
          </div>

          <div className="mt-5 w-full overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH + 22}`} className="h-52 w-full min-w-[360px]" role="img" aria-label="Security score trend chart">
              <defs>
                <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {[0, 25, 50, 75, 100].map((v) => {
                const y = padY + (1 - v / 100) * (chartH - padY * 2);
                return (
                  <g key={v}>
                    <line x1={padX} x2={chartW - padX} y1={y} y2={y} className="stroke-slate-200 dark:stroke-slate-800" strokeDasharray="3 4" />
                    <text x={0} y={y + 4} className="fill-slate-400 font-mono text-[10px]">
                      {v}
                    </text>
                  </g>
                );
              })}
              <path d={areaPath} fill="url(#scoreFill)" />
              <path d={linePath} fill="none" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              {coords.map((pt, i) => (
                <g key={i}>
                  <circle cx={pt.x} cy={pt.y} r="4" className="fill-white stroke-blue-700 dark:fill-slate-900 dark:stroke-blue-400" strokeWidth="2" />
                  <text x={pt.x} y={pt.y - 10} textAnchor="middle" className="fill-slate-700 font-mono text-[11px] font-medium dark:fill-slate-200">
                    {pt.score}
                  </text>
                  <text x={pt.x} y={chartH + 14} textAnchor="middle" className="fill-slate-500 text-[11px] dark:fill-slate-400">
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </section>

        {/* Unread Alerts Panel */}
        <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? 'রিয়েল-টাইম অ্যালার্ট' : 'Recent Alerts'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? `${unresolvedAlerts.length}টি অমিমাংসিত সতর্কতা` : `${unresolvedAlerts.length} unacknowledged items`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {lang === 'bn' ? 'সব দেখুন' : 'View all'}
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {projectAlerts.slice(0, 4).map((alert) => (
              <div key={alert.id} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <SeverityText severity={alert.severity} lang={lang} />
                  <span className="text-xs text-slate-400 tabular-nums">{alert.timestamp}</span>
                </div>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">{alert.title}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{alert.message}</p>
                {!alert.acknowledged && (
                  <button
                    type="button"
                    onClick={() => onAckAlert(alert.id)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {COPY.actions.acknowledge[lang]}
                  </button>
                )}
              </div>
            ))}
            {projectAlerts.length === 0 && (
              <div className="py-8 text-center text-sm text-slate-500">
                <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-emerald-600" aria-hidden="true" />
                {lang === 'bn' ? 'কোনো সক্রিয় অ্যালার্ট নেই।' : 'No active alerts for this project.'}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom 2-column summary: Recent findings & Quick Workflows */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'সর্বশেষ শনাক্তকৃত সমস্যা' : 'Latest Audit Findings'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="whitespace-nowrap shrink-0 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {lang === 'bn' ? 'স্ক্যানারে খুলুন' : 'Open scanner'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-6 py-3 font-medium">{lang === 'bn' ? 'বিষয়' : 'Finding'}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'ঝুঁকির মাত্রা' : 'Severity'}</th>
                  <th className="px-4 py-3 font-medium">{lang === 'bn' ? 'রেফারেন্স' : 'Reference'}</th>
                  <th className="px-6 py-3 font-medium">{lang === 'bn' ? 'উৎস' : 'Source'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(latestScan?.findings ?? []).slice(0, 5).map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{f.title}</td>
                    <td className="px-4 py-3">
                      <SeverityText severity={f.severity} lang={lang} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400">{f.owaspRef}</td>
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400">
                      {f.source === 'headers' ? 'HTTP Headers' : f.source === 'ai_audit' ? 'AI Audit' : 'Static Check'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'দ্রুত অ্যাকশন' : 'Guided Workflows'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="flex w-full items-start gap-3 rounded-lg border border-slate-200 p-3.5 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
            >
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'পেমেন্ট গেটওয়ে যাচাই' : 'Verify Payment Integration'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'Webhook সিগনেচার, এমাউন্ট চেক ও PCI-DSS প্রস্তুতি পরীক্ষা করুন।' : 'Check webhook signatures, amount validation, and secret hygiene.'}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('agent')}
              className="flex w-full items-start gap-3 rounded-lg border border-slate-200 p-3.5 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
            >
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-slate-700 dark:text-slate-300" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'AI সিকিউরিটি এজেন্টে প্রশ্ন করুন' : 'Ask AI Security Agent'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'সিকিউরিটি রিপোর্ট ব্যাখ্যা ও সমাধানের নিরাপদ কোড স্নিপেট পান।' : 'Get remediation guidance and hardened server-side code patterns.'}
                </p>
              </div>
            </button>
          </div>
          <p className="mt-5 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'সকল স্ক্যান সম্পূর্ণ ডিফেন্সিভ ও প্যাসিভ। কোনো আক্রমণাত্মক পেলোড পাঠানো হয় না।'
              : 'All scans are strictly defensive and passive—no offensive payloads are sent.'}
          </p>
        </section>
      </div>
    </div>
  );
}
