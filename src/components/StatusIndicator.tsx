import { AlertCircle, AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { COPY } from '../data/i18n';
import type { Lang, Severity } from '../types';

export function SeverityText({ severity, lang }: { severity: Severity; lang: Lang }) {
  const styles: Record<Severity, { text: string; Icon: typeof ShieldAlert }> = {
    critical: { text: 'text-red-700 dark:text-red-400', Icon: ShieldAlert },
    high: { text: 'text-orange-700 dark:text-orange-400', Icon: AlertCircle },
    medium: { text: 'text-amber-700 dark:text-amber-400', Icon: AlertTriangle },
    low: { text: 'text-slate-600 dark:text-slate-400', Icon: Info },
    pass: { text: 'text-emerald-700 dark:text-emerald-400', Icon: CheckCircle2 },
  };
  const { text, Icon } = styles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {COPY.severityLabel(severity, lang)}
    </span>
  );
}

export function MemberAvatar({
  src,
  name,
  initials,
  size = 'sm',
}: {
  src: string;
  name: string;
  initials: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const sizeClass =
    size === 'xs' ? 'h-6 w-6 text-[10px]' : size === 'md' ? 'h-9 w-9 text-xs' : 'h-7 w-7 text-[11px]';
  return (
    <span
      className={`relative inline-flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-200 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200`}
      title={name}
    >
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      <span className="sr-only">{name}</span>
      <span aria-hidden="true" className="absolute -z-10">
        {initials}
      </span>
    </span>
  );
}
