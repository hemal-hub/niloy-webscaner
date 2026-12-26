import { useState } from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { COPY } from '../data/i18n';
import type { ChatMessage, Lang } from '../types';

interface AgentChatViewProps {
  lang: Lang;
  messages: ChatMessage[];
  contextSummary: string;
  onAddMessage: (msg: ChatMessage) => void;
  onClearChat: () => void;
}

const QUICK_PROMPTS = {
  bn: [
    'SSLCommerz IPN ভ্যালিডেশন নিরাপদভাবে কীভাবে করব?',
    'Express অ্যাপে CSP এবং HSTS হেডার যোগ করার কোড দাও',
    'Stripe ওয়েবহুক ডুপ্লিকেট পেমেন্ট ঠেকানোর উপায় কী?',
  ],
  en: [
    'How should I verify SSLCommerz IPN callbacks safely?',
    'Show me secure CSP and HSTS headers for Express.js',
    'How do I prevent duplicate Stripe webhook fulfillment?',
  ],
};

// Safe message renderer: splits fenced code blocks without innerHTML
function SafeFormattedText({ text }: { text: string }) {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      {segments.map((seg, i) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const clean = seg.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '');
          return (
            <pre key={i} className="overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-slate-100">
              <code>{clean}</code>
            </pre>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {seg}
          </p>
        );
      })}
    </div>
  );
}

export function AgentChatView({
  lang,
  messages,
  contextSummary,
  onAddMessage,
  onClearChat,
}: AgentChatViewProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    onAddMessage(userMsg);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
          contextSummary,
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onAddMessage({
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: data.error || (lang === 'bn' ? 'উত্তর পাওয়া যায়নি।' : 'Failed to get AI response.'),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          error: true,
        });
        return;
      }
      onAddMessage({
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch {
      onAddMessage({
        id: `e-${Date.now()}`,
        role: 'assistant',
        content: lang === 'bn' ? 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।' : 'Could not reach AI agent server.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        error: true,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-[520px] flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            {lang === 'bn' ? 'AI সিকিউরিটি এজেন্ট' : 'AI Security Agent'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'নিরাপদ কোডিং, OWASP রিমেডিয়েশন ও পেমেন্ট গেটওয়ে ইন্টিগ্রেশন সহায়িকা'
              : 'Defensive hardening, OWASP remediation, and payment integration guidance'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearChat}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          {COPY.actions.clearChat[lang]}
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 ${
                msg.role === 'user'
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : msg.error
                  ? 'border border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
              }`}
            >
              <SafeFormattedText text={msg.content} />
              <p className={`mt-1.5 text-[11px] tabular-nums ${msg.role === 'user' ? 'text-slate-300 dark:text-blue-100' : 'text-slate-400'}`}>
                {msg.timestamp}
              </p>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {lang === 'bn' ? 'AI এজেন্ট বিশ্লেষণ করছে...' : 'Analyzing securely...'}
          </div>
        )}
      </div>

      {/* Quick Prompts & Composer */}
      <div className="border-t border-slate-100 px-6 py-4 dark:border-slate-800">
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS[lang].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendPrompt(prompt)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="agent-chat-input" className="sr-only">
            {lang === 'bn' ? 'সিকিউরিটি প্রশ্ন লিখুন' : 'Ask a security question'}
          </label>
          <input
            id="agent-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'ওয়েবসাইট নিরাপত্তা বা পেমেন্ট গেটওয়ে সংক্রান্ত প্রশ্ন লিখুন...'
                : 'Ask about header hardening, OWASP fixes, or payment webhooks...'
            }
            className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {COPY.actions.send[lang]}
          </button>
        </form>
      </div>
    </div>
  );
}
