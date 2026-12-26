import 'dotenv/config';
import express from 'express';
import dns from 'node:dns/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  calculateSecurityScore,
  evaluateSecurityHeaders,
  isPrivateOrBlockedIp,
  redactSecrets,
  validatePublicHttpUrl,
} from './src/utils/securityRules';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Defensive response headers for our own API routes
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function resolveAndValidateHost(hostname: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      return { ok: false, reason: 'ডোমেইনটি DNS-এ খুঁজে পাওয়া যায়নি।' };
    }
    for (const rec of records) {
      if (isPrivateOrBlockedIp(rec.address)) {
        return {
          ok: false,
          reason: 'নিরাপত্তার কারণে প্রাইভেট বা লোকাল IP ঠিকানায় অনুরোধ পাঠানো ব্লক করা হয়েছে।',
        };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'ডোমেইনের DNS তথ্য যাচাই করা যায়নি। ইন্টারনেট সংযোগ বা ডোমেইন নাম পরীক্ষা করুন।' };
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// Passive SSRF-safe HTTP security header inspector
app.post('/api/scan/headers', async (req, res) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
  const check = validatePublicHttpUrl(rawUrl);
  if (!check.valid || !check.normalized || !check.hostname) {
    res.status(400).json({ error: check.reason || 'অবৈধ URL।' });
    return;
  }

  const dnsCheck = await resolveAndValidateHost(check.hostname);
  if (!dnsCheck.ok) {
    res.status(400).json({ error: dnsCheck.reason || 'অননুমোদিত টার্গেট।' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    let response: Response;
    try {
      response = await fetch(check.normalized, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'Shuraksha-Header-Inspector/1.0' },
      });
    } catch {
      response = await fetch(check.normalized, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'Shuraksha-Header-Inspector/1.0' },
      });
    }

    const rawHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') {
        // Mask cookie value, retain only attributes for security flag analysis
        rawHeaders[key] = value
          .split(';')
          .map((part, idx) => (idx === 0 ? '[cookie-redacted]' : part.trim()))
          .join('; ');
      } else {
        rawHeaders[key] = value;
      }
    });

    const findings = evaluateSecurityHeaders(rawHeaders, check.normalized);
    const { score, grade, riskLevel } = calculateSecurityScore(findings);

    res.json({
      target: check.normalized,
      httpStatus: response.status,
      liveReached: true,
      rawHeaders,
      findings,
      score,
      grade,
      riskLevel,
    });
  } catch (err) {
    const message = err instanceof Error && err.name === 'AbortError'
      ? 'ওয়েবসাইট থেকে ৫ সেকেন্ডের মধ্যে কোনো উত্তর পাওয়া যায়নি (Timeout)।'
      : 'এই পরিবেশ থেকে টার্গেট ওয়েবসাইটে সরাসরি সংযোগ করা যায়নি। আপনি কোড/কনফিগারেশন স্নিপেট পেস্ট করেও AI অডিট চালাতে পারবেন।';
    res.status(502).json({
      error: message,
      target: check.normalized,
      liveReached: false,
    });
  } finally {
    clearTimeout(timeout);
  }
});

// Defensive AI security & payment code audit via Gemini Interactions API
app.post('/api/ai/security-audit', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API কী কনফিগার করা নেই। Settings > Secrets প্যানেল থেকে GEMINI_API_KEY সেট করুন।',
    });
    return;
  }

  const target = typeof req.body?.target === 'string' ? req.body.target.slice(0, 300) : 'Application Code';
  const codeSnippet = typeof req.body?.codeSnippet === 'string' ? req.body.codeSnippet.slice(0, 12000) : '';
  const headersSummary = typeof req.body?.headersSummary === 'object' && req.body.headersSummary !== null
    ? JSON.stringify(req.body.headersSummary).slice(0, 4000)
    : '';
  const gateway = typeof req.body?.gateway === 'string' ? req.body.gateway.slice(0, 40) : 'general';
  const lang = req.body?.lang === 'en' ? 'en' : 'bn';

  if (!codeSnippet.trim() && !headersSummary.trim() && !target.trim()) {
    res.status(400).json({ error: 'অডিটের জন্য একটি URL, হেডার অথবা কোড স্নিপেট প্রদান করুন।' });
    return;
  }

  const sanitizedCode = redactSecrets(codeSnippet);

  const systemInstruction = `You are a senior defensive application security architect and payment integration reviewer.
Your role is strictly defensive: identify configuration weaknesses, OWASP Top 10 risks, and payment gateway integration issues (webhook signature verification, server-side amount/currency checks, idempotency, secret hygiene, HTTPS/TLS, log sanitization).
Never output exploit payloads, attack scripts, or offensive instructions. Focus strictly on secure coding patterns and remediation guidance.
Respond in ${lang === 'bn' ? 'clear, natural Bengali (বাংলা) while keeping technical identifiers (OWASP, CSP, HSTS, API, Webhook, code) in English' : 'clear, concise English'}.`;

  const prompt = `Review the following defensive security input and produce a structured audit report.
Target: ${target}
Payment Gateway Context: ${gateway}
HTTP Headers Snapshot: ${headersSummary || 'None provided'}
Code / Configuration Snippet (secrets already redacted):
\`\`\`
${sanitizedCode || 'No code snippet provided — audit based on target URL and header snapshot.'}
\`\`\`

Return concrete findings with defensive remediation steps and short secure code examples.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'medium' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: 'Concise executive defensive summary.' },
            findings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low', 'pass'] },
                  category: { type: 'string' },
                  owaspRef: { type: 'string' },
                  description: { type: 'string' },
                  remediation: { type: 'string' },
                  codeSnippet: { type: 'string' },
                },
                required: ['title', 'severity', 'category', 'owaspRef', 'description', 'remediation'],
              },
            },
          },
          required: ['summary', 'findings'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'AI এজেন্ট থেকে কোনো রিপোর্ট পাওয়া যায়নি।' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      summary: string;
      findings: Array<{
        title: string;
        severity: 'critical' | 'high' | 'medium' | 'low' | 'pass';
        category: string;
        owaspRef: string;
        description: string;
        remediation: string;
        codeSnippet?: string;
      }>;
    };

    const normalizedFindings = (Array.isArray(parsed.findings) ? parsed.findings : []).map((f, idx) => ({
      id: `ai-${Date.now()}-${idx}`,
      title: String(f.title || 'Security finding'),
      severity: ['critical', 'high', 'medium', 'low', 'pass'].includes(f.severity) ? f.severity : 'medium',
      category: String(f.category || 'Defensive Review'),
      owaspRef: String(f.owaspRef || 'OWASP ASVS'),
      description: String(f.description || ''),
      remediation: String(f.remediation || ''),
      codeSnippet: f.codeSnippet ? String(f.codeSnippet) : undefined,
      source: 'ai_audit' as const,
    }));

    const { score, grade, riskLevel } = calculateSecurityScore(normalizedFindings);

    res.json({
      summary: String(parsed.summary || ''),
      findings: normalizedFindings,
      score,
      grade,
      riskLevel,
      aiEnhanced: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('AI audit error:', msg);
    if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
      res.status(403).json({
        error: 'Gemini API কী যাচাই করা যায়নি। অনুগ্রহ করে Settings > Secrets প্যানেল পরীক্ষা করুন।',
      });
      return;
    }
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'API কোটা সাময়িকভাবে শেষ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
      return;
    }
    res.status(500).json({ error: 'AI অডিট সম্পন্ন করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।' });
  }
});

// Interactive Defensive AI Security Agent Chat
app.post('/api/ai/chat', async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API কী কনফিগার করা নেই। Settings > Secrets প্যানেল থেকে GEMINI_API_KEY সেট করুন।',
    });
    return;
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 6000) : '';
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
  const contextSummary = typeof req.body?.contextSummary === 'string' ? req.body.contextSummary.slice(0, 1500) : '';
  const lang = req.body?.lang === 'en' ? 'en' : 'bn';

  if (!message) {
    res.status(400).json({ error: 'অনুগ্রহ করে একটি প্রশ্ন বা কোড লিখুন।' });
    return;
  }

  const systemInstruction = `You are Shuraksha AI, a strictly defensive web security engineer and payment integration specialist.
Help developers harden websites (HTTP headers, CSP, HSTS, cookies, auth, rate limiting, input validation) and safely integrate payment gateways (Stripe, SSLCommerz, bKash, Nagad, Razorpay — webhook signature verification, server-side amount validation, idempotency, secret management).
Never provide exploit payloads, attack scripts, or instructions to target unauthorized websites.
Keep answers structured, actionable, and concise with safe code snippets when helpful.
Respond in ${lang === 'bn' ? 'natural Bengali (বাংলা) keeping technical terms/code in English' : 'clear English'}.
Current Dashboard Context: ${redactSecrets(contextSummary)}`;

  const conversationInput: Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }> = [];
  for (const h of history) {
    const role = h?.role === 'assistant' ? 'model_output' : 'user_input';
    const text = typeof h?.content === 'string' ? redactSecrets(h.content.slice(0, 2000)) : '';
    if (text) {
      conversationInput.push({ type: role, content: [{ type: 'text', text }] });
    }
  }
  conversationInput.push({
    type: 'user_input',
    content: [{ type: 'text', text: redactSecrets(message) }],
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: conversationInput,
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'AI এজেন্ট কোনো উত্তর তৈরি করতে পারেনি।' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('AI chat error:', msg);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({ error: 'API কোটা সাময়িকভাবে সীমাবদ্ধ। একটু পর আবার চেষ্টা করুন।' });
      return;
    }
    res.status(500).json({ error: 'AI এজেন্টের সাথে সংযোগ করতে সমস্যা হয়েছে।' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shuraksha server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
