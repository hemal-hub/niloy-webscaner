import type { PaymentCheckResult, PaymentGatewayId, SecurityFinding, Severity } from '../types';

const PRIVATE_IPV4_RANGES: Array<[number, number, number, number, number]> = [
  [0, 0, 0, 0, 8],
  [10, 0, 0, 0, 8],
  [100, 64, 0, 0, 10],
  [127, 0, 0, 0, 8],
  [169, 254, 0, 0, 16],
  [172, 16, 0, 0, 12],
  [192, 0, 0, 0, 24],
  [192, 168, 0, 0, 16],
  [198, 18, 0, 0, 15],
  [224, 0, 0, 0, 4],
  [240, 0, 0, 0, 4],
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = (value << 8) + num;
  }
  return value >>> 0;
}

export function isPrivateOrBlockedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!trimmed) return true;

  if (trimmed === '::1' || trimmed === '::' || trimmed === 'localhost') {
    return true;
  }

  // IPv4-mapped IPv6 address ::ffff:127.0.0.1
  if (trimmed.startsWith('::ffff:')) {
    const v4Part = trimmed.slice('::ffff:'.length);
    return isPrivateOrBlockedIp(v4Part);
  }

  // Unique local (fc00::/7) or link-local (fe80::/10) or multicast (ff00::/8)
  if (trimmed.includes(':')) {
    if (
      trimmed.startsWith('fc') ||
      trimmed.startsWith('fd') ||
      trimmed.startsWith('fe8') ||
      trimmed.startsWith('fe9') ||
      trimmed.startsWith('fea') ||
      trimmed.startsWith('feb') ||
      trimmed.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  const num = ipv4ToInt(trimmed);
  if (num === null) return false;

  for (const [a, b, c, d, bits] of PRIVATE_IPV4_RANGES) {
    const base = (((a << 24) | (b << 16) | (c << 8) | d) >>> 0);
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    if ((num & mask) === (base & mask)) {
      return true;
    }
  }
  return false;
}

export function validatePublicHttpUrl(rawUrl: string): {
  valid: boolean;
  normalized?: string;
  hostname?: string;
  reason?: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'URL খালি রাখা যাবে না।' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, reason: 'সঠিক ওয়েবসাইট URL প্রদান করুন (যেমন: https://example.com)।' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'শুধুমাত্র HTTP অথবা HTTPS প্রোটোকল সমর্থিত।' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateOrBlockedIp(host)
  ) {
    return { valid: false, reason: 'নিরাপত্তার কারণে লোকাল বা প্রাইভেট নেটওয়ার্ক ঠিকানা স্ক্যান করা যাবে না।' };
  }

  if (!host.includes('.') && !host.includes(':')) {
    return { valid: false, reason: 'একটি বৈধ পাবলিক ডোমেইন নাম দিন।' };
  }

  // Strip credentials & hash for clean display
  parsed.username = '';
  parsed.password = '';
  parsed.hash = '';

  return {
    valid: true,
    normalized: parsed.toString(),
    hostname: host,
  };
}

export function redactSecrets(input: string): string {
  return input
    // Stripe / generic secret keys
    .replace(/\b(sk_live|sk_test|pk_live|rk_live|whsec)_[A-Za-z0-9]{12,}\b/g, '$1_[REDACTED]')
    // AI / Google / OpenAI / GitHub tokens
    .replace(/\b(AIza[0-9A-Za-z_-]{20,})\b/g, '[REDACTED_API_KEY]')
    .replace(/\b(sk-[A-Za-z0-9_-]{20,})\b/g, '[REDACTED_API_KEY]')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{20,})\b/g, '[REDACTED_TOKEN]')
    // Key/secret assignments in code snippets
    .replace(
      /((?:api[_-]?key|secret[_-]?key|store[_-]?passwd|app[_-]?secret|client[_-]?secret|password|auth[_-]?token)\s*[:=]\s*['"])([^'"]{8,})(['"])/gi,
      '$1[REDACTED]$3',
    );
}

export function calculateSecurityScore(findings: SecurityFinding[]): {
  score: number;
  grade: string;
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
} {
  const weights: Record<Severity, number> = {
    critical: 24,
    high: 14,
    medium: 7,
    low: 3,
    pass: 0,
  };

  let penalty = 0;
  let hasCritical = false;
  let hasHigh = false;
  for (const f of findings) {
    penalty += weights[f.severity] ?? 0;
    if (f.severity === 'critical') hasCritical = true;
    if (f.severity === 'high') hasHigh = true;
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  let grade = 'A+';
  if (score < 50) grade = 'F';
  else if (score < 65) grade = 'D';
  else if (score < 75) grade = 'C';
  else if (score < 85) grade = 'B';
  else if (score < 95) grade = 'A';

  let riskLevel: 'critical' | 'high' | 'medium' | 'low' = 'low';
  if (hasCritical || score < 55) riskLevel = 'critical';
  else if (hasHigh || score < 72) riskLevel = 'high';
  else if (score < 88) riskLevel = 'medium';

  return { score, grade, riskLevel };
}

export function evaluateSecurityHeaders(
  headersInput: Record<string, string | string[] | undefined>,
  targetUrl: string,
): SecurityFinding[] {
  const normalized: Record<string, string> = {};
  for (const [key, val] of Object.entries(headersInput)) {
    if (val === undefined) continue;
    normalized[key.toLowerCase()] = Array.isArray(val) ? val.join('; ') : val;
  }

  const findings: SecurityFinding[] = [];
  const isHttps = targetUrl.toLowerCase().startsWith('https://');

  if (!isHttps) {
    findings.push({
      id: 'hdr-https',
      title: 'HTTPS এনক্রিপশন অনুপস্থিত',
      severity: 'critical',
      category: 'Transport Security',
      owaspRef: 'OWASP A02:2021',
      description: 'সাইটটি নিরাপদ HTTPS-এর বদলে সাধারণ HTTP ব্যবহার করছে, ফলে ডেটা ইন্টারসেপ্ট হতে পারে।',
      remediation: 'সকল HTTP রিকোয়েস্ট 301 রিডাইরেক্টের মাধ্যমে HTTPS-এ পাঠান এবং বৈধ TLS সার্টিফিকেট সক্রিয় করুন।',
      codeSnippet: 'res.redirect(301, `https://${req.headers.host}${req.url}`);',
      source: 'headers',
      headerName: 'Protocol',
      detectedValue: 'http://',
    });
  } else {
    findings.push({
      id: 'hdr-https',
      title: 'HTTPS প্রোটোকল সক্রিয়',
      severity: 'pass',
      category: 'Transport Security',
      owaspRef: 'OWASP A02:2021',
      description: 'ওয়েবসাইটটি এনক্রিপ্টেড HTTPS কানেকশন ব্যবহার করছে।',
      remediation: 'TLS 1.2/1.3 সক্রিয় রাখুন এবং সার্টিফিকেট অটো-রিনিউয়াল নিশ্চিত করুন।',
      source: 'headers',
      headerName: 'Protocol',
      detectedValue: 'https://',
    });
  }

  // HSTS
  const hsts = normalized['strict-transport-security'];
  if (!hsts) {
    findings.push({
      id: 'hdr-hsts',
      title: 'Strict-Transport-Security (HSTS) হেডার নেই',
      severity: 'high',
      category: 'HTTP Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'HSTS না থাকায় ব্রাউজার প্রথম সংযোগে ডাউনগ্রেড বা HTTP অ্যাটাকের ঝুঁকিতে পড়তে পারে।',
      remediation: 'অন্তত ১ বছরের max-age ও includeSubDomains সহ HSTS হেডার যুক্ত করুন।',
      codeSnippet: "res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');",
      source: 'headers',
      headerName: 'Strict-Transport-Security',
      detectedValue: 'Missing',
    });
  } else {
    findings.push({
      id: 'hdr-hsts',
      title: 'Strict-Transport-Security (HSTS) কনফিগার করা আছে',
      severity: 'pass',
      category: 'HTTP Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'ব্রাউজারকে কেবল HTTPS ব্যবহার করতে নির্দেশ দেওয়া হচ্ছে।',
      remediation: 'max-age মান অন্তত 31536000 সেকেন্ড বজায় রাখুন।',
      source: 'headers',
      headerName: 'Strict-Transport-Security',
      detectedValue: hsts,
    });
  }

  // CSP
  const csp = normalized['content-security-policy'];
  if (!csp) {
    findings.push({
      id: 'hdr-csp',
      title: 'Content-Security-Policy (CSP) অনুপস্থিত',
      severity: 'high',
      category: 'XSS Protection',
      owaspRef: 'OWASP A03:2021',
      description: 'CSP না থাকায় অননুমোদিত স্ক্রিপ্ট লোড ও XSS ঝুঁকি বেড়ে যায়।',
      remediation: 'কঠোর default-src ও script-src নীতিসহ CSP হেডার প্রয়োগ করুন।',
      codeSnippet: "res.setHeader('Content-Security-Policy', \"default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'self'\");",
      source: 'headers',
      headerName: 'Content-Security-Policy',
      detectedValue: 'Missing',
    });
  } else if (csp.includes("'unsafe-inline'") || csp.includes("'unsafe-eval'")) {
    findings.push({
      id: 'hdr-csp',
      title: 'CSP নীতিতে unsafe-inline বা unsafe-eval ব্যবহৃত হয়েছে',
      severity: 'medium',
      category: 'XSS Protection',
      owaspRef: 'OWASP A03:2021',
      description: 'CSP হেডার থাকলেও অনিরাপদ ডিরেক্টিভ থাকায় স্ক্রিপ্ট সুরক্ষা দুর্বল হয়।',
      remediation: 'nonce বা hash ভিত্তিক CSP ব্যবহার করে unsafe-inline/unsafe-eval সরান।',
      codeSnippet: "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{random}';",
      source: 'headers',
      headerName: 'Content-Security-Policy',
      detectedValue: csp.slice(0, 140),
    });
  } else {
    findings.push({
      id: 'hdr-csp',
      title: 'Content-Security-Policy (CSP) সক্রিয় ও সুরক্ষিত',
      severity: 'pass',
      category: 'XSS Protection',
      owaspRef: 'OWASP A03:2021',
      description: 'কন্টেন্ট সিকিউরিটি পলিসি সঠিকভাবে কনফিগার করা আছে।',
      remediation: 'নতুন থার্ড-পার্টি পেমেন্ট SDK যোগ করলে ডোমেইন অ্যালাউলিস্ট আপডেট করুন।',
      source: 'headers',
      headerName: 'Content-Security-Policy',
      detectedValue: csp.slice(0, 140),
    });
  }

  // X-Content-Type-Options
  const xcto = normalized['x-content-type-options'];
  if (!xcto || xcto.toLowerCase() !== 'nosniff') {
    findings.push({
      id: 'hdr-xcto',
      title: 'X-Content-Type-Options: nosniff অনুপস্থিত',
      severity: 'medium',
      category: 'HTTP Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'MIME-sniffing প্রতিরোধ না করলে ব্রাউজার ভুল ফাইল টাইপ এক্সিকিউট করতে পারে।',
      remediation: 'সব HTTP রেসপন্সে nosniff হেডার যোগ করুন।',
      codeSnippet: "res.setHeader('X-Content-Type-Options', 'nosniff');",
      source: 'headers',
      headerName: 'X-Content-Type-Options',
      detectedValue: xcto || 'Missing',
    });
  } else {
    findings.push({
      id: 'hdr-xcto',
      title: 'X-Content-Type-Options: nosniff সক্রিয়',
      severity: 'pass',
      category: 'HTTP Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'MIME টাইপ স্নিফিং সফলভাবে বন্ধ রাখা হয়েছে।',
      remediation: 'অপরিবর্তিত রাখুন।',
      source: 'headers',
      headerName: 'X-Content-Type-Options',
      detectedValue: xcto,
    });
  }

  // Clickjacking
  const xfo = normalized['x-frame-options'];
  const hasFrameAncestors = Boolean(csp && csp.toLowerCase().includes('frame-ancestors'));
  if (!xfo && !hasFrameAncestors) {
    findings.push({
      id: 'hdr-xfo',
      title: 'Clickjacking সুরক্ষা (X-Frame-Options / frame-ancestors) নেই',
      severity: 'medium',
      category: 'UI Redressing',
      owaspRef: 'OWASP A05:2021',
      description: 'পেমেন্ট চেকআউট বা লগইন পেজ অন্য সাইটে iframe-এ এম্বেড হওয়ার ঝুঁকি থাকে।',
      remediation: 'X-Frame-Options: DENY অথবা CSP-তে frame-ancestors \'none\' যুক্ত করুন।',
      codeSnippet: "res.setHeader('X-Frame-Options', 'DENY');",
      source: 'headers',
      headerName: 'X-Frame-Options',
      detectedValue: 'Missing',
    });
  } else {
    findings.push({
      id: 'hdr-xfo',
      title: 'Clickjacking সুরক্ষা সক্রিয়',
      severity: 'pass',
      category: 'UI Redressing',
      owaspRef: 'OWASP A05:2021',
      description: 'iframe এম্বেডিং নীতিমালা নির্ধারণ করা আছে।',
      remediation: 'চেকআউট ফ্লোতে অনুমোদিত ফ্রেম ডোমেইন সীমিত রাখুন।',
      source: 'headers',
      headerName: 'X-Frame-Options',
      detectedValue: xfo || 'CSP frame-ancestors',
    });
  }

  // Referrer-Policy
  const refPol = normalized['referrer-policy'];
  if (!refPol) {
    findings.push({
      id: 'hdr-referrer',
      title: 'Referrer-Policy হেডার কনফিগার করা নেই',
      severity: 'low',
      category: 'Privacy & Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'URL-এ থাকা সেন্সিটিভ পাথ বা রেফারেন্স তথ্য থার্ড-পার্টি সাইটে যেতে পারে।',
      remediation: 'strict-origin-when-cross-origin অথবা no-referrer সেট করুন।',
      codeSnippet: "res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');",
      source: 'headers',
      headerName: 'Referrer-Policy',
      detectedValue: 'Missing',
    });
  } else {
    findings.push({
      id: 'hdr-referrer',
      title: 'Referrer-Policy সক্রিয়',
      severity: 'pass',
      category: 'Privacy & Headers',
      owaspRef: 'OWASP A05:2021',
      description: 'রেফারার হেডার তথ্য সীমিত রাখা হয়েছে।',
      remediation: 'অপরিবর্তিত রাখুন।',
      source: 'headers',
      headerName: 'Referrer-Policy',
      detectedValue: refPol,
    });
  }

  // Permissions-Policy
  const permPol = normalized['permissions-policy'];
  if (!permPol) {
    findings.push({
      id: 'hdr-permissions',
      title: 'Permissions-Policy হেডার নেই',
      severity: 'low',
      category: 'Browser Hardening',
      owaspRef: 'OWASP A05:2021',
      description: 'অপ্রয়োজনীয় ব্রাউজার ফিচার (ক্যামেরা, মাইক, লোকেশন) সীমাবদ্ধ করা হয়নি।',
      remediation: 'প্রয়োজন নেই এমন ফিচারগুলোর জন্য Permissions-Policy নির্ধারণ করুন।',
      codeSnippet: "res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');",
      source: 'headers',
      headerName: 'Permissions-Policy',
      detectedValue: 'Missing',
    });
  }

  // Technology Disclosure
  const poweredBy = normalized['x-powered-by'];
  if (poweredBy) {
    findings.push({
      id: 'hdr-powered-by',
      title: 'X-Powered-By হেডারে ফ্রেমওয়ার্কের তথ্য প্রকাশ পাচ্ছে',
      severity: 'low',
      category: 'Information Exposure',
      owaspRef: 'OWASP A05:2021',
      description: `রেসপন্স হেডারে "${poweredBy}" প্রকাশ পাচ্ছে, যা আর্কিটেকচার সম্পর্কে বাড়তি ধারণা দেয়।`,
      remediation: 'Express বা ওয়েব সার্ভারে X-Powered-By হেডার নিষ্ক্রিয় করুন।',
      codeSnippet: "app.disable('x-powered-by');",
      source: 'headers',
      headerName: 'X-Powered-By',
      detectedValue: poweredBy,
    });
  }

  // Cookies
  const cookie = normalized['set-cookie'];
  if (cookie) {
    const lower = cookie.toLowerCase();
    const missingFlags: string[] = [];
    if (!lower.includes('secure')) missingFlags.push('Secure');
    if (!lower.includes('httponly')) missingFlags.push('HttpOnly');
    if (!lower.includes('samesite')) missingFlags.push('SameSite');

    if (missingFlags.length > 0) {
      findings.push({
        id: 'hdr-cookie',
        title: `সেশন কুকিতে প্রয়োজনীয় ফ্ল্যাগ নেই: ${missingFlags.join(', ')}`,
        severity: 'high',
        category: 'Session Security',
        owaspRef: 'OWASP A07:2021',
        description: 'কুকিতে নিরাপত্তা ফ্ল্যাগ অনুপস্থিত থাকায় সেশন চুরি বা CSRF-এর ঝুঁকি তৈরি হয়।',
        remediation: 'সকল অথেনটিকেশন কুকিতে Secure, HttpOnly এবং SameSite ফ্ল্যাগ যোগ করুন।',
        codeSnippet: "res.cookie('session', token, { httpOnly: true, secure: true, sameSite: 'strict' });",
        source: 'headers',
        headerName: 'Set-Cookie',
        detectedValue: `Missing: ${missingFlags.join(', ')}`,
      });
    } else {
      findings.push({
        id: 'hdr-cookie',
        title: 'সেশন কুকি ফ্ল্যাগসমূহ সুরক্ষিত',
        severity: 'pass',
        category: 'Session Security',
        owaspRef: 'OWASP A07:2021',
        description: 'Secure, HttpOnly এবং SameSite ফ্ল্যাগ সক্রিয় আছে।',
        remediation: 'অপরিবর্তিত রাখুন।',
        source: 'headers',
        headerName: 'Set-Cookie',
        detectedValue: 'Secure; HttpOnly; SameSite',
      });
    }
  }

  return findings;
}

export function analyzePaymentIntegrationCode(
  code: string,
  gateway: PaymentGatewayId,
): PaymentCheckResult[] {
  const results: PaymentCheckResult[] = [];

  // 1. Secret Key Exposure
  const hasSecretLeak =
    /(?:VITE_|NEXT_PUBLIC_|REACT_APP_)[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE|WEBHOOK)/i.test(code) ||
    /\b(?:sk_live_|rk_live_|whsec_)[A-Za-z0-9]{10,}/.test(code);
  results.push({
    id: 'pay-secret-exposure',
    label: {
      bn: 'সিক্রেট কী সুরক্ষা (Server-Side Env)',
      en: 'Secret Key Hygiene (Server-Side Env)',
    },
    status: hasSecretLeak ? 'fail' : 'pass',
    severity: hasSecretLeak ? 'critical' : 'pass',
    detail: hasSecretLeak
      ? {
          bn: 'ক্লায়েন্ট এনভায়রনমেন্ট ভ্যারিয়েবল বা হার্ডকোডেড সিক্রেট কী শনাক্ত হয়েছে। এটি অবশ্যই শুধুমাত্র সার্ভারে রাখতে হবে।',
          en: 'Client-exposed env variable or hardcoded secret key detected. Move secrets strictly to server process.env.',
        }
      : {
          bn: 'কোনো হার্ডকোডেড বা ক্লায়েন্ট-এক্সপোজড পেমেন্ট সিক্রেট কী পাওয়া যায়নি।',
          en: 'No hardcoded or client-exposed payment secret keys detected.',
        },
    fixExample: `const secretKey = process.env.${gateway.toUpperCase()}_SECRET_KEY;\nif (!secretKey) throw new Error('Missing server payment key');`,
  });

  // 2. Webhook Signature / Server Validation
  const hasWebhookVerification =
    /constructEvent|stripe-signature|hmac|createHmac|timingSafeEqual|val_id|validationserverapi|verifySignature|x-razorpay-signature|executePayment|queryPayment/i.test(
      code,
    );
  results.push({
    id: 'pay-webhook-sig',
    label: {
      bn: 'ওয়েবহুক সিগনেচার ও পেমেন্ট ভ্যালিডেশন',
      en: 'Webhook Signature / Server Validation',
    },
    status: hasWebhookVerification ? 'pass' : 'fail',
    severity: hasWebhookVerification ? 'pass' : 'critical',
    detail: hasWebhookVerification
      ? {
          bn: 'সিগনেচার যাচাই বা সার্ভার-সাইড পেমেন্ট ভ্যালিডেশন লজিক শনাক্ত হয়েছে।',
          en: 'Signature verification or server-side validation call found in handler.',
        }
      : {
          bn: 'ওয়েবহুক বা কলব্যাক হ্যান্ডলারে ক্রিপ্টোগ্রাফিক সিগনেচার / সার্ভার ভ্যালিডেশন পাওয়া যায়নি।',
          en: 'No cryptographic signature verification or gateway server validation detected.',
        },
    fixExample:
      gateway === 'stripe'
        ? "const event = stripe.webhooks.constructEvent(req.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!);"
        : gateway === 'sslcommerz'
        ? "const verify = await fetch(`${SSL_VALIDATION_URL}?val_id=${encodeURIComponent(valId)}&store_id=...`);"
        : gateway === 'bkash'
        ? "const result = await bkashClient.executePayment(paymentID); // Verify transactionStatus === 'Completed'"
        : "const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');\nconst ok = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));",
  });

  // 3. Server-side amount & currency verification
  const hasAmountCheck =
    /(?:order\.(?:amount|total|expectedTotal)|dbOrder|expectedAmount|expectedTotal|totalAmount|amount_received|paidAmount|currency)\s*(?:===|==|!==|!=)/i.test(
      code,
    ) ||
    /(?:===|==|!==|!=)\s*(?:order\.(?:amount|total|expectedTotal)|expectedAmount|expectedTotal|totalAmount)/i.test(
      code,
    ) ||
    /calculateOrderTotal|lookupOrder|getOrderById/i.test(code);
  results.push({
    id: 'pay-amount-integrity',
    label: {
      bn: 'সার্ভার-সাইড এমাউন্ট ও কারেন্সি মিলিয়ে দেখা',
      en: 'Server-Side Amount & Currency Integrity',
    },
    status: hasAmountCheck ? 'pass' : 'warning',
    severity: hasAmountCheck ? 'pass' : 'high',
    detail: hasAmountCheck
      ? {
          bn: 'ডেটাবেজ বা সার্ভারের অর্ডার মূল্যের সাথে পেমেন্ট এমাউন্ট তুলনা করার লজিক আছে।',
          en: 'Server-side order amount or currency comparison logic detected.',
        }
      : {
          bn: 'ক্লায়েন্ট থেকে আসা amount সরাসরি বিশ্বাস করবেন না; ডেটাবেজের আসল অর্ডার মূল্যের সাথে মিলিয়ে নিন।',
          en: 'Never trust client-supplied amount directly; compare paid amount and currency against your server database.',
        },
    fixExample: "if (paidAmount !== order.expectedTotal || paidCurrency !== order.currency) {\n  return res.status(400).json({ error: 'Amount mismatch' });\n}",
  });

  // 4. Idempotency / Replay protection
  const hasIdempotency =
    /idempotency|alreadyProcessed|processedEvents|unique|trxID|event\.id|transactionStatus/i.test(code);
  results.push({
    id: 'pay-idempotency',
    label: {
      bn: 'আইডেমপোটেন্সি ও ডুপ্লিকেট পেমেন্ট প্রতিরোধ',
      en: 'Idempotency & Duplicate Event Guard',
    },
    status: hasIdempotency ? 'pass' : 'warning',
    severity: hasIdempotency ? 'pass' : 'medium',
    detail: hasIdempotency
      ? {
          bn: 'ডুপ্লিকেট ইভেন্ট বা ট্রানজেকশন পুনরায় প্রসেস করা রোধের চেক পাওয়া গেছে।',
          en: 'Idempotency or duplicate transaction processing check detected.',
        }
      : {
          bn: 'ওয়েবহুক পুনরায় এলে ডাবল অর্ডার বা ডাবল ক্রেডিট এড়াতে event.id বা trxID ইউনিকভাবে ট্র্যাক করুন।',
          en: 'Track processed event IDs / transaction IDs atomically to prevent double fulfillment on webhook retries.',
        },
    fixExample: "const inserted = await db.processedWebhooks.tryInsert(event.id);\nif (!inserted) return res.status(200).json({ duplicate: true });",
  });

  // 5. Plain HTTP endpoints
  const hasPlainHttp = /http:\/\/(?!localhost|127\.0\.0\.1)/i.test(code);
  results.push({
    id: 'pay-tls',
    label: {
      bn: 'এনক্রিপ্টেড HTTPS গেটওয়ে কল',
      en: 'HTTPS-Only Gateway Endpoints',
    },
    status: hasPlainHttp ? 'fail' : 'pass',
    severity: hasPlainHttp ? 'high' : 'pass',
    detail: hasPlainHttp
      ? {
          bn: 'কোডে অনিরাপদ http:// URL শনাক্ত হয়েছে। সকল পেমেন্ট API কল অবশ্যই https:// হতে হবে।',
          en: 'Plain http:// URL detected in payment code. All gateway calls must use https://.',
        }
      : {
          bn: 'পেমেন্ট হ্যান্ডলারে কোনো অনিরাপদ http:// URL পাওয়া যায়নি।',
          en: 'No insecure plain http:// gateway URLs found.',
        },
    fixExample: "const GATEWAY_BASE = 'https://securepay.example.com/api';",
  });

  // 6. Sensitive Card/Token Logging
  const hasSensitiveLog =
    /console\.(?:log|info|warn|error)\([^)]*(?:card|cvv|pan|password|secret|authorization|x-api-key|token)/i.test(
      code,
    );
  results.push({
    id: 'pay-logging',
    label: {
      bn: 'সেন্সিটিভ পেমেন্ট ডেটা লগিং সুরক্ষা',
      en: 'No Sensitive Data in Logs',
    },
    status: hasSensitiveLog ? 'fail' : 'pass',
    severity: hasSensitiveLog ? 'high' : 'pass',
    detail: hasSensitiveLog
      ? {
          bn: 'লগে কার্ড/CVV/টোকেন বা সিক্রেট প্রিন্ট হচ্ছে। PCI-DSS মেনে এটি অবিলম্বে সরিয়ে ফেলুন।',
          en: 'Potential card, token, password, or secret logging detected. Remove sensitive fields from logs.',
        }
      : {
          bn: 'কোনো সেন্সিটিভ কার্ড বা টোকেন তথ্য লগ করার ঝুঁকিপূর্ণ প্যাটার্ন পাওয়া যায়নি।',
          en: 'No obvious card/CVV/secret logging patterns found.',
        },
    fixExample: "console.info('Payment processed', { orderId, status, gateway }); // Never log tokens or card fields",
  });

  return results;
}

export function calculatePaymentReadiness(
  checklist: Array<{ checked: boolean; critical: boolean }>,
  checks: PaymentCheckResult[],
): number {
  const checklistWeight = checklist.length > 0 ? 60 : 0;
  const codeWeight = checks.length > 0 ? 40 : 0;
  const totalWeight = checklistWeight + codeWeight;
  if (totalWeight === 0) return 0;

  let checklistScore = 0;
  if (checklist.length > 0) {
    const totalPoints = checklist.reduce((acc, item) => acc + (item.critical ? 2 : 1), 0);
    const earned = checklist.reduce(
      (acc, item) => acc + (item.checked ? (item.critical ? 2 : 1) : 0),
      0,
    );
    checklistScore = totalPoints > 0 ? earned / totalPoints : 0;
  }

  let codeScore = 0;
  if (checks.length > 0) {
    const passed = checks.reduce((acc, c) => {
      if (c.status === 'pass') return acc + 1;
      if (c.status === 'warning') return acc + 0.5;
      return acc;
    }, 0);
    codeScore = passed / checks.length;
  }

  return Math.round(((checklistScore * checklistWeight + codeScore * codeWeight) / totalWeight) * 100);
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Guard against spreadsheet formula injection
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function findingsToCsv(findings: SecurityFinding[]): string {
  const header = ['ID', 'Title', 'Severity', 'Category', 'OWASP Ref', 'Source', 'Description', 'Remediation']
    .map(escapeCsvCell)
    .join(',');
  const rows = findings.map((f) =>
    [f.id, f.title, f.severity, f.category, f.owaspRef, f.source, f.description, f.remediation]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}
