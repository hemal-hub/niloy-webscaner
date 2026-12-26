import { useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, Plus } from 'lucide-react';
import { COPY } from '../data/i18n';
import type { AlertItem, AlertRule, Lang, Severity } from '../types';
import { SeverityText } from './StatusIndicator';

interface AlertsViewProps {
  lang: Lang;
  alerts: AlertItem[];
  rules: AlertRule[];
  onAckAlert: (id: string) => void;
  onAckAll: () => void;
  onToggleRule: (id: string) => void;
  onPromoteToTask: (alert: AlertItem) => void;
}

export function AlertsView({
  lang,
  alerts,
  rules,
  onAckAlert,
  onAckAll,
  onToggleRule,
  onPromoteToTask,
}: AlertsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | Exclude<Severity, 'pass'>>('all');
  const [promotedIds, setPromotedIds] = useState<Record<string, boolean>>({});

  const unreadCount = alerts.filter((a) => !a.acknowledged).length;
  const visible = alerts.filter((a) => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !a.acknowledged;
    return a.severity === filter;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            {lang === 'bn' ? 'রিয়েল-টাইম অ্যালার্ট সেন্টার' : 'Real-Time Alert Center'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {lang === 'bn'
              ? `${unreadCount}টি অপঠিত অ্যালার্ট অপেক্ষমান। যেকোনো সতর্কতা সরাসরি ফিক্স টাস্কে রূপান্তর করুন।`
              : `${unreadCount} unacknowledged alerts. Promote any alert directly into a remediation task.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onAckAll}
          disabled={unreadCount === 0}
          className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          {COPY.actions.ackAll[lang]}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Alert feed */}
        <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 px-5 py-3 dark:border-slate-800">
            {([
              { id: 'all', label: lang === 'bn' ? 'সবগুলো' : 'All' },
              { id: 'unread', label: lang === 'bn' ? `অপঠিত (${unreadCount})` : `Unread (${unreadCount})` },
              { id: 'critical', label: COPY.severityLabel('critical', lang) },
              { id: 'high', label: COPY.severityLabel('high', lang) },
              { id: 'medium', label: COPY.severityLabel('medium', lang) },
              { id: 'low', label: COPY.severityLabel('low', lang) },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === tab.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visible.map((alert) => (
              <article
                key={alert.id}
                className={`px-6 py-5 transition-colors ${alert.acknowledged ? 'opacity-70' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <SeverityText severity={alert.severity} lang={lang} />
                    <span aria-hidden="true">·</span>
                    <span>{alert.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{alert.source}</span>
                  </div>
                  <span className="text-xs text-slate-400 tabular-nums">{alert.timestamp}</span>
                </div>

                <h2 className="mt-2 text-base font-medium text-slate-900 dark:text-slate-100">{alert.title}</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{alert.message}</p>

                <div className="mt-3.5 flex flex-wrap items-center gap-4">
                  {!alert.acknowledged ? (
                    <button
                      type="button"
                      onClick={() => onAckAlert(alert.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {COPY.actions.acknowledge[lang]}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {lang === 'bn' ? 'দেখা হয়েছে' : 'Acknowledged'}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={promotedIds[alert.id]}
                    onClick={() => {
                      onPromoteToTask(alert);
                      setPromotedIds((prev) => ({ ...prev, [alert.id]: true }));
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline disabled:opacity-60 dark:text-blue-400"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    {promotedIds[alert.id]
                      ? lang === 'bn'
                        ? 'টাস্ক হিসেবে যুক্ত হয়েছে'
                        : 'Added to Tasks'
                      : COPY.actions.createTask[lang]}
                  </button>
                </div>
              </article>
            ))}

            {visible.length === 0 && (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                <Bell className="mx-auto mb-2 h-6 w-6 text-slate-400" aria-hidden="true" />
                {lang === 'bn' ? 'এই ফিল্টারে কোনো অ্যালার্ট পাওয়া যায়নি।' : 'No alerts match this filter.'}
              </div>
            )}
          </div>
        </section>

        {/* Alert Rules */}
        <aside className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'মনিটরিং ও অ্যালার্ট নীতি' : 'Alert Detection Rules'}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কোন ধরনের ঝুঁকি ধরা পড়লে অ্যালার্ট তৈরি হবে তা নিয়ন্ত্রণ করুন।'
              : 'Toggle which audit findings automatically raise real-time alerts.'}
          </p>

          <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {rules.map((rule) => (
              <div key={rule.id} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{rule.label[lang]}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{rule.description[lang]}</p>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? `থ্রেশহোল্ড: ${rule.threshold}` : `Threshold: ${rule.threshold}`}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={rule.label[lang]}
                  onClick={() => onToggleRule(rule.id)}
                  className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    rule.enabled ? 'bg-slate-900 dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      rule.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
