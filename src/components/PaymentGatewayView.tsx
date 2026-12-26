import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Check, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import { COPY } from '../data/i18n';
import { SAMPLE_PAYMENT_SNIPPETS } from '../data/seedData';
import type {
  Lang,
  PaymentCheckResult,
  PaymentChecklistItem,
  PaymentGatewayId,
} from '../types';
import { analyzePaymentIntegrationCode, calculatePaymentReadiness } from '../utils/securityRules';

interface PaymentGatewayViewProps {
  lang: Lang;
  initialGateway: PaymentGatewayId;
  checklist: PaymentChecklistItem[];
  onToggleChecklist: (id: string) => void;
  onSaveChecks: (results: PaymentCheckResult[]) => void;
  latestChecks: PaymentCheckResult[];
}

const GATEWAYS: Array<{ id: PaymentGatewayId; label: string; region: string }> = [
  { id: 'sslcommerz', label: 'SSLCommerz', region: 'Bangladesh' },
  { id: 'bkash', label: 'bKash', region: 'Bangladesh' },
  { id: 'stripe', label: 'Stripe', region: 'Global' },
  { id: 'razorpay', label: 'Razorpay', region: 'South Asia' },
];

export function PaymentGatewayView({
  lang,
  initialGateway,
  checklist,
  onToggleChecklist,
  onSaveChecks,
  latestChecks,
}: PaymentGatewayViewProps) {
  const [gateway, setGateway] = useState<PaymentGatewayId>(initialGateway);
  const [code, setCode] = useState<string>(SAMPLE_PAYMENT_SNIPPETS[initialGateway].vulnerable);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const visibleChecklist = checklist.filter((c) => c.gateway === 'all' || c.gateway === gateway);
  const activeChecks = latestChecks.length > 0 ? latestChecks : analyzePaymentIntegrationCode(code, gateway);
  const readiness = calculatePaymentReadiness(visibleChecklist, activeChecks);

  function handleGatewayChange(next: PaymentGatewayId) {
    setGateway(next);
    setCode(SAMPLE_PAYMENT_SNIPPETS[next].vulnerable);
    setAiAdvice(null);
    setAiError(null);
    onSaveChecks(analyzePaymentIntegrationCode(SAMPLE_PAYMENT_SNIPPETS[next].vulnerable, next));
  }

  function runStaticCheck() {
    setAiError(null);
    const res = analyzePaymentIntegrationCode(code, gateway);
    onSaveChecks(res);
  }

  async function runAiPaymentReview() {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/security-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: `${gateway.toUpperCase()} Payment Integration`,
          codeSnippet: code,
          gateway,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || (lang === 'bn' ? 'AI পর্যালোচনা ব্যর্থ হয়েছে।' : 'AI review failed.'));
        return;
      }
      setAiAdvice(data.summary);
    } catch {
      setAiError(lang === 'bn' ? 'AI সার্ভারে সংযোগ করা যায়নি।' : 'Could not reach AI review server.');
    } finally {
      setAiLoading(false);
    }
  }

  function copyTemplate(key: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {lang === 'bn' ? 'পেমেন্ট গেটওয়ে ইন্টিগ্রেশন নিরাপত্তা' : 'Payment Gateway Integration Security'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? 'ওয়েবহুক সিগনেচার, সার্ভার-সাইড এমাউন্ট ভ্যালিডেশন, আইডেমপোটেন্সি ও সিক্রেট কী সুরক্ষা নিশ্চিত করুন।'
              : 'Verify webhook signature validation, server-side amount integrity, idempotency, and secret key hygiene.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'ইন্টিগ্রেশন প্রস্তুতি' : 'Readiness'}
            </p>
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
              {readiness}%
            </p>
          </div>
        </div>
      </div>

      {/* Gateway selector tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900 sm:w-fit">
        {GATEWAYS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => handleGatewayChange(g.id)}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              gateway === g.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Code Verifier */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? `${gateway.toUpperCase()} ওয়েবহুক / কলব্যাক কোড যাচাই` : `${gateway.toUpperCase()} Webhook & Callback Verifier`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'আসল API কী দেবেন না — শুধু স্যানিটাইজড হ্যান্ডলার কোড পেস্ট করুন।'
                  : 'Never paste real live keys — test with redacted handler snippets only.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const s = SAMPLE_PAYMENT_SNIPPETS[gateway].vulnerable;
                  setCode(s);
                  onSaveChecks(analyzePaymentIntegrationCode(s, gateway));
                }}
                className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
              >
                {COPY.actions.loadVulnerable[lang]}
              </button>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <button
                type="button"
                onClick={() => {
                  const s = SAMPLE_PAYMENT_SNIPPETS[gateway].secure;
                  setCode(s);
                  onSaveChecks(analyzePaymentIntegrationCode(s, gateway));
                }}
                className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {COPY.actions.loadSecure[lang]}
              </button>
            </div>
          </div>

          <label htmlFor="payment-code-editor" className="sr-only">
            {lang === 'bn' ? 'পেমেন্ট কোড এডিটর' : 'Payment handler code'}
          </label>
          <textarea
            id="payment-code-editor"
            rows={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 dark:border-slate-700"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={runStaticCheck}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {COPY.actions.verifyCode[lang]}
            </button>
            <button
              type="button"
              onClick={runAiPaymentReview}
              disabled={aiLoading}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {aiLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {lang === 'bn' ? 'AI পরামর্শ নিন' : 'Get AI Review'}
            </button>
            <button
              type="button"
              onClick={() => copyTemplate('secure', SAMPLE_PAYMENT_SNIPPETS[gateway].secure)}
              className="ml-auto inline-flex h-9 items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {copiedKey === 'secure' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              {copiedKey === 'secure'
                ? lang === 'bn' ? 'কপি হয়েছে' : 'Copied'
                : lang === 'bn' ? 'নিরাপদ টেমপ্লেট কপি করুন' : 'Copy secure template'}
            </button>
          </div>

          {aiError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {aiError}
            </div>
          )}
          {aiAdvice && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-slate-800 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-slate-200">
              <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                {lang === 'bn' ? 'AI সিকিউরিটি সারসংক্ষেপ' : 'AI Security Summary'}
              </p>
              <p className="mt-1 leading-relaxed">{aiAdvice}</p>
            </div>
          )}

          {/* Static Check Results */}
          <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2 dark:divide-slate-800 dark:border-slate-800">
            {activeChecks.map((check) => {
              const Icon =
                check.status === 'pass' ? CheckCircle2 : check.status === 'warning' ? AlertTriangle : XCircle;
              const tone =
                check.status === 'pass'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : check.status === 'warning'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-red-700 dark:text-red-400';
              return (
                <div key={check.id} className="py-3.5">
                  <div className="flex items-start gap-2.5">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{check.label[lang]}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{check.detail[lang]}</p>
                      {check.status !== 'pass' && (
                        <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-slate-100 p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 dark:bg-slate-950 dark:text-slate-200">
                          <code>{check.fixExample}</code>
                        </pre>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* PCI-DSS / Integration Checklist */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'প্রোডাকশন চেকলিস্ট (PCI-DSS)' : 'Production Readiness Checklist'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'লাইভ পেমেন্ট চালুর আগে প্রতিটি নিরাপত্তা ধাপ নিশ্চিত করুন।'
              : 'Confirm each defensive control before accepting live transactions.'}
          </p>

          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {visibleChecklist.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => onToggleChecklist(item.id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 dark:border-slate-600 dark:bg-slate-950"
                />
                <div className="space-y-0.5">
                  <p className={`text-sm font-medium ${item.checked ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {item.title[lang]}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.critical && (
                      <span className="font-semibold text-red-700 dark:text-red-400">
                        {lang === 'bn' ? 'আবশ্যিক · ' : 'Required · '}
                      </span>
                    )}
                    {item.description[lang]}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
