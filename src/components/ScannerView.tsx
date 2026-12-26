import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Loader2, Plus, Search, ShieldCheck } from 'lucide-react';
import { COPY } from '../data/i18n';
import type { Lang, ProjectItem, ScanReport, SecurityFinding, Severity } from '../types';
import { findingsToCsv } from '../utils/securityRules';
import { SeverityText } from './StatusIndicator';

interface ScannerViewProps {
  lang: Lang;
  activeProject: ProjectItem;
  scans: ScanReport[];
  prefillUrl?: string;
  onSaveScan: (report: ScanReport) => void;
  onCreateTaskFromFinding: (finding: SecurityFinding, target: string) => void;
}

export function ScannerView({
  lang,
  activeProject,
  scans,
  prefillUrl,
  onSaveScan,
  onCreateTaskFromFinding,
}: ScannerViewProps) {
  const [urlInput, setUrlInput] = useState(prefillUrl || activeProject.domain);
  const [codeInput, setCodeInput] = useState('');
  const [loadingHeaders, setLoadingHeaders] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<string>(scans[0]?.id || '');
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [taskAddedIds, setTaskAddedIds] = useState<Record<string, boolean>>({});
  const [latestHeaders, setLatestHeaders] = useState<Record<string, string> | null>(null);

  const selectedScan = scans.find((s) => s.id === selectedScanId) ?? scans[0];
  const filteredFindings = (selectedScan?.findings ?? []).filter(
    (f) => severityFilter === 'all' || f.severity === severityFilter,
  );

  async function runHeaderScan() {
    setError(null);
    setLoadingHeaders(true);
    try {
      const res = await fetch('/api/scan/headers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (lang === 'bn' ? 'হেডার স্ক্যান করা যায়নি।' : 'Header scan failed.'));
        return;
      }
      setLatestHeaders(data.rawHeaders || null);
      const report: ScanReport = {
        id: `scan-${Date.now()}`,
        projectId: activeProject.id,
        target: data.target,
        mode: 'url_headers',
        createdAt: new Date().toISOString(),
        score: data.score,
        grade: data.grade,
        riskLevel: data.riskLevel,
        summary:
          lang === 'bn'
            ? `${data.target} থেকে HTTP স্ট্যাটাস ${data.httpStatus} সহ প্যাসিভ সিকিউরিটি হেডার সংগ্রহ ও বিশ্লেষণ করা হয়েছে।`
            : `Passive HTTP security headers collected from ${data.target} (HTTP ${data.httpStatus}) and evaluated.`,
        findings: data.findings,
        rawHeaders: data.rawHeaders,
        aiEnhanced: false,
        liveReached: true,
      };
      onSaveScan(report);
      setSelectedScanId(report.id);
    } catch {
      setError(lang === 'bn' ? 'সার্ভারের সাথে সংযোগ করতে ব্যর্থ হয়েছে।' : 'Failed to connect to scanning server.');
    } finally {
      setLoadingHeaders(false);
    }
  }

  async function runAiDeepAudit() {
    setError(null);
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/security-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: urlInput || activeProject.domain,
          codeSnippet: codeInput,
          headersSummary: latestHeaders ?? selectedScan?.rawHeaders ?? null,
          gateway: activeProject.gateway,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (lang === 'bn' ? 'AI অডিট সম্পন্ন করা যায়নি।' : 'AI audit failed.'));
        return;
      }
      const report: ScanReport = {
        id: `scan-ai-${Date.now()}`,
        projectId: activeProject.id,
        target: urlInput || activeProject.name,
        mode: codeInput.trim() ? 'combined' : 'code_audit',
        createdAt: new Date().toISOString(),
        score: data.score,
        grade: data.grade,
        riskLevel: data.riskLevel,
        summary: data.summary,
        findings: data.findings,
        rawHeaders: latestHeaders ?? selectedScan?.rawHeaders,
        aiEnhanced: true,
      };
      onSaveScan(report);
      setSelectedScanId(report.id);
    } catch {
      setError(lang === 'bn' ? 'AI অডিট সার্ভারে সংযোগ করা যায়নি।' : 'Could not reach AI audit endpoint.');
    } finally {
      setLoadingAi(false);
    }
  }

  function downloadFile(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(href);
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {lang === 'bn' ? 'সিকিউরিটি স্ক্যানার ও অডিট রিপোর্ট' : 'Security Scanner & Audit Reports'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {lang === 'bn'
            ? 'যেকোনো পাবলিক ওয়েবসাইটের HTTP নিরাপত্তা হেডার প্যাসিভভাবে পরীক্ষা করুন অথবা কোড/কনফিগ স্নিপেট দিয়ে বিস্তারিত AI অডিট রিপোর্ট তৈরি করুন।'
            : 'Passively inspect HTTP security headers for any public URL, or paste redacted code/config for a defensive AI audit report.'}
        </p>
      </div>

      {/* Scanner Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div>
              <label htmlFor="scanner-url" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                {lang === 'bn' ? 'টার্গেট ওয়েবসাইট URL' : 'Target Website URL'}
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="scanner-url"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={runHeaderScan}
                  disabled={loadingHeaders}
                  className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {loadingHeaders ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                  {COPY.actions.runHeaderScan[lang]}
                </button>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'নিরাপত্তার স্বার্থে কেবল পাবলিক ডোমেইন ও প্যাসিভ হেডার (CSP, HSTS, Cookies) পরীক্ষা করা হয়।'
                  : 'Only public hosts are allowed; inspects headers passively with zero attack payloads.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'দ্রুত নমুনা:' : 'Quick presets:'}
              </span>
              {['https://example.com', 'https://stripe.com'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setUrlInput(preset)}
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  {preset.replace('https://', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <label htmlFor="scanner-code" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'কোড বা কনফিগারেশন স্নিপেট (ঐচ্ছিক — সিক্রেট কী সরিয়ে নিন)' : 'Code or Config Snippet (Optional — redact secrets first)'}
            </label>
            <textarea
              id="scanner-code"
              rows={4}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'এখানে Express রাউট, Nginx কনফিগ, বা পেমেন্ট ওয়েবহুক কোড পেস্ট করুন...'
                  : 'Paste an Express route, Nginx config, or payment webhook handler for AI review...'
              }
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'API কী ও সিক্রেট টোকেন পাঠানোর আগে স্বয়ংক্রিয়ভাবে মাস্ক করা হয়।'
                  : 'Secret-like tokens are automatically redacted before AI analysis.'}
              </span>
              <button
                type="button"
                onClick={runAiDeepAudit}
                disabled={loadingAi}
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {loadingAi ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                {COPY.actions.runAiAudit[lang]}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
      </section>

      {/* Report Viewer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Archive List */}
        <aside className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'সংরক্ষিত রিপোর্টসমূহ' : 'Saved Audit Reports'}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {scans.map((scan) => {
              const active = scan.id === selectedScan?.id;
              return (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => setSelectedScanId(scan.id)}
                  className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors ${
                    active
                      ? 'bg-slate-100/90 dark:bg-slate-800/80'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {scan.target.replace(/^https?:\/\//, '')}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {scan.aiEnhanced ? 'AI Audit' : 'Headers'} · {scan.findings.length} {lang === 'bn' ? 'আইটেম' : 'checks'}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {scan.score} ({scan.grade})
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Report Detail */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          {selectedScan ? (
            <div>
              <div className="flex flex-col gap-4 border-b border-slate-100 p-6 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedScan.aiEnhanced ? 'AI Defensive Report' : 'Passive Header Inspection'} · {new Date(selectedScan.createdAt).toLocaleDateString()}
                  </p>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">{selectedScan.target}</h2>
                  <p className="max-w-xl text-sm text-slate-600 dark:text-slate-400">{selectedScan.summary}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        findingsToCsv(selectedScan.findings),
                        `shuraksha-report-${selectedScan.id}.csv`,
                        'text/csv;charset=utf-8;',
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {COPY.actions.exportCsv[lang]}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(selectedScan, null, 2),
                        `shuraksha-report-${selectedScan.id}.json`,
                        'application/json',
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {COPY.actions.exportJson[lang]}
                  </button>
                </div>
              </div>

              {/* Filter Segmented Control */}
              <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-6 py-3 dark:border-slate-800">
                {(['all', 'critical', 'high', 'medium', 'low', 'pass'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      severityFilter === sev
                        ? 'bg-slate-900 text-white dark:bg-blue-600'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {sev === 'all' ? (lang === 'bn' ? 'সবগুলো' : 'All') : COPY.severityLabel(sev, lang)}
                  </button>
                ))}
              </div>

              {/* Expandable Findings */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredFindings.map((f) => {
                  const isOpen = expandedId === f.id;
                  return (
                    <div key={f.id} className="px-6 py-4">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : f.id)}
                        className="flex w-full items-center justify-between gap-4 text-left"
                        aria-expanded={isOpen}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <SeverityText severity={f.severity} lang={lang} />
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{f.owaspRef}</span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{f.category}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{f.title}</p>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                          <p className="text-slate-600 dark:text-slate-300">{f.description}</p>
                          <div>
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {lang === 'bn' ? 'সমাধানের নির্দেশনা' : 'Recommended Remediation'}
                            </p>
                            <p className="mt-1 text-slate-600 dark:text-slate-400">{f.remediation}</p>
                          </div>
                          {f.codeSnippet && (
                            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100">
                              <code>{f.codeSnippet}</code>
                            </pre>
                          )}
                          {f.severity !== 'pass' && (
                            <button
                              type="button"
                              disabled={taskAddedIds[f.id]}
                              onClick={() => {
                                onCreateTaskFromFinding(f, selectedScan.target);
                                setTaskAddedIds((prev) => ({ ...prev, [f.id]: true }));
                              }}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              {taskAddedIds[f.id]
                                ? lang === 'bn'
                                  ? 'টাস্ক বোর্ডে যুক্ত হয়েছে'
                                  : 'Added to Tasks'
                                : COPY.actions.createTask[lang]}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredFindings.length === 0 && (
                  <p className="px-6 py-8 text-center text-sm text-slate-500">
                    {lang === 'bn' ? 'এই ফিল্টারে কোনো ফলাফল নেই।' : 'No findings match the selected severity filter.'}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              {lang === 'bn' ? 'প্রথম স্ক্যান চালিয়ে রিপোর্ট তৈরি করুন।' : 'Run your first scan to inspect results here.'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
