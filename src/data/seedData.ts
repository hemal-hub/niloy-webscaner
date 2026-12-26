import type { AppState, PaymentGatewayId, TeamMember } from '../types';

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'm1',
    name: 'রাফি আহমেদ',
    role: { bn: 'লিড সিকিউরিটি ইঞ্জিনিয়ার', en: 'Lead Security Engineer' },
    avatar: '/src/assets/images/avatar_lead_engineer_1798268711389.jpg',
    initials: 'RA',
  },
  {
    id: 'm2',
    name: 'তানিয়া রহমান',
    role: { bn: 'পেমেন্ট ইন্টিগ্রেশন ডেভেলপার', en: 'Payment Integration Engineer' },
    avatar: '/src/assets/images/avatar_payment_dev_1798268712082.jpg',
    initials: 'TR',
  },
  {
    id: 'm3',
    name: 'জাহিদ হাসান',
    role: { bn: 'ক্লাউড ও DevOps লিড', en: 'Cloud & DevOps Lead' },
    avatar: '/src/assets/images/avatar_devops_lead_1798268711989.jpg',
    initials: 'JH',
  },
];

export const SAMPLE_PAYMENT_SNIPPETS: Record<PaymentGatewayId, { vulnerable: string; secure: string }> = {
  stripe: {
    vulnerable: `// Webhook handler (Needs Review)
app.post('/api/webhook/stripe', express.json(), async (req, res) => {
  const event = req.body;
  console.log('Payment token received:', req.headers.authorization, event.card);
  if (event.type === 'payment_intent.succeeded') {
    await markOrderPaid(event.data.object.metadata.orderId, req.body.amount);
  }
  res.json({ received: true });
});`,
    secure: `import Stripe from 'stripe';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

app.post('/api/webhook/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);

  const alreadyProcessed = await db.processedEvents.has(event.id);
  if (alreadyProcessed) return res.status(200).json({ duplicate: true });

  if (event.type === 'payment_intent.succeeded') {
    const intent = event.data.object;
    const order = await db.getOrderById(intent.metadata.orderId);
    if (intent.amount_received !== order.expectedTotal || intent.currency !== order.currency) {
      return res.status(400).json({ error: 'Amount mismatch' });
    }
    await db.markOrderPaidAtomically(order.id, event.id);
  }
  res.json({ received: true });
});`,
  },
  sslcommerz: {
    vulnerable: `app.post('/api/payment/ipn', async (req, res) => {
  const { tran_id, amount, status } = req.body;
  // Unverified IPN payload sent directly to DB update
  if (status === 'VALID') {
    await fetch('http://internal-billing.example/mark-paid?id=' + tran_id);
  }
  res.send('OK');
});`,
    secure: `app.post('/api/payment/ipn', async (req, res) => {
  const { val_id, tran_id, amount, currency } = req.body;
  const validationRes = await fetch(
    'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php?val_id=' +
      encodeURIComponent(val_id) +
      '&store_id=' + encodeURIComponent(process.env.SSL_STORE_ID!) +
      '&store_passwd=' + encodeURIComponent(process.env.SSL_STORE_PASS!)
  );
  const data = await validationRes.json();
  const order = await db.getOrderById(tran_id);
  const alreadyProcessed = await db.processedEvents.has(data.bank_tran_id);
  if (alreadyProcessed) return res.status(200).send('OK');

  if (data.status === 'VALID' && Number(data.amount) === order.expectedTotal && data.currency === order.currency) {
    await db.markOrderPaidAtomically(order.id, data.bank_tran_id);
  }
  res.status(200).send('OK');
});`,
  },
  bkash: {
    vulnerable: `const BKASH_APP_SECRET = process.env.VITE_BKASH_APP_SECRET;
app.get('/api/bkash/callback', async (req, res) => {
  const { paymentID, status } = req.query;
  console.log('bKash callback token:', BKASH_APP_SECRET);
  if (status === 'success') {
    await activateSubscription(req.user.id);
  }
  res.redirect('/success');
});`,
    secure: `app.get('/api/bkash/callback', async (req, res) => {
  const { paymentID, status } = req.query;
  if (status !== 'success' || typeof paymentID !== 'string') {
    return res.redirect('/checkout?error=cancelled');
  }
  const result = await bkashClient.executePayment(paymentID);
  const order = await db.getOrderById(result.merchantInvoiceNumber);
  const alreadyProcessed = await db.processedEvents.has(result.trxID);
  if (alreadyProcessed) return res.redirect('/orders/' + order.id);

  if (result.transactionStatus === 'Completed' && Number(result.amount) === order.expectedTotal) {
    await db.markOrderPaidAtomically(order.id, result.trxID);
  }
  res.redirect('/orders/' + order.id);
});`,
  },
  razorpay: {
    vulnerable: `app.post('/api/razorpay/verify', (req, res) => {
  const { razorpay_order_id, razorpay_payment_id } = req.body;
  console.log('Verifying payment:', req.body.secretToken);
  res.json({ verified: true, order: razorpay_order_id });
});`,
    secure: `import crypto from 'crypto';

app.post('/api/razorpay/verify', async (req, res) => {
  const sig = String(req.headers['x-razorpay-signature'] ?? '');
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(req.rawBody)
    .digest('hex');

  const valid =
    sig.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  if (!valid) return res.status(401).json({ error: 'Invalid signature' });

  const payment = req.body.payload.payment.entity;
  const order = await db.getOrderById(payment.order_id);
  const alreadyProcessed = await db.processedEvents.has(payment.id);
  if (alreadyProcessed) return res.status(200).json({ duplicate: true });

  if (payment.amount === order.expectedTotal && payment.currency === order.currency) {
    await db.markOrderPaidAtomically(order.id, payment.id);
  }
  res.json({ verified: true });
});`,
  },
};

export const INITIAL_STATE: AppState = {
  activeProjectId: 'proj-shop',
  projects: [
    {
      id: 'proj-shop',
      name: 'কমার্সবিডি ওয়েব স্টোর',
      domain: 'https://commerce-demo.example.com',
      environment: 'production',
      gateway: 'sslcommerz',
      lastScanAt: '২০২৬-১২-২৫ · ১০:১৫',
    },
    {
      id: 'proj-saas',
      name: 'বিলিং ও সাবস্ক্রিপশন পোর্টাল',
      domain: 'https://billing-portal.example.com',
      environment: 'staging',
      gateway: 'stripe',
      lastScanAt: '২০২৬-১২-২৪ · ১৬:৪০',
    },
  ],
  scans: [
    {
      id: 'scan-101',
      projectId: 'proj-shop',
      target: 'https://commerce-demo.example.com',
      mode: 'combined',
      createdAt: '2026-12-25T10:15:00Z',
      score: 72,
      grade: 'C',
      riskLevel: 'high',
      summary: 'হোমপেজ ও চেকআউট এন্ডপয়েন্টে HTTPS সক্রিয় থাকলেও Content-Security-Policy এবং HSTS preload হেডার অনুপস্থিত। এছাড়া পেমেন্ট IPN হ্যান্ডলারে সার্ভার-সাইড এমাউন্ট ভ্যালিডেশন জোরদার করা জরুরি।',
      aiEnhanced: true,
      liveReached: true,
      findings: [
        {
          id: 'f-101-1',
          title: 'Content-Security-Policy (CSP) অনুপস্থিত',
          severity: 'high',
          category: 'XSS Protection',
          owaspRef: 'OWASP A03:2021',
          description: 'চেকআউট ও অ্যাকাউন্ট পেজে CSP হেডার না থাকায় অননুমোদিত স্ক্রিপ্ট ইনজেকশন ঝুঁকি বাড়ছে।',
          remediation: 'অনুমোদিত পেমেন্ট SDK ডোমেইন উল্লেখ করে কঠোর CSP হেডার প্রয়োগ করুন।',
          codeSnippet: "res.setHeader('Content-Security-Policy', \"default-src 'self'; script-src 'self' https://sandbox.sslcommerz.com; frame-ancestors 'self'\");",
          source: 'headers',
          headerName: 'Content-Security-Policy',
          detectedValue: 'Missing',
        },
        {
          id: 'f-101-2',
          title: 'IPN ওয়েবহুকে সার্ভার-সাইড এমাউন্ট মিলিয়ে দেখা হয়নি',
          severity: 'critical',
          category: 'Payment Security',
          owaspRef: 'PCI-DSS 6.5',
          description: 'শুধু স্ট্যাটাস VALID চেক করলে অর্ডার মূল্যের সাথে পেইড এমাউন্টের গরমিল ধরা পড়বে না।',
          remediation: 'গেটওয়ে ভ্যালিডেশন API থেকে প্রাপ্ত amount ও currency ডেটাবেজের সাথে === দিয়ে যাচাই করুন।',
          codeSnippet: "if (Number(data.amount) !== order.expectedTotal || data.currency !== order.currency) {\n  return res.status(400).json({ error: 'Amount mismatch' });\n}",
          source: 'ai_audit',
        },
        {
          id: 'f-101-3',
          title: 'Strict-Transport-Security (HSTS) হেডার নেই',
          severity: 'high',
          category: 'HTTP Headers',
          owaspRef: 'OWASP A05:2021',
          description: 'প্রথম HTTP রিকোয়েস্টে ডাউনগ্রেড ঝুঁকি এড়াতে HSTS হেডার আবশ্যক।',
          remediation: 'সব রেসপন্সে ১ বছরের max-age সহ HSTS হেডার যুক্ত করুন।',
          codeSnippet: "res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');",
          source: 'headers',
          headerName: 'Strict-Transport-Security',
          detectedValue: 'Missing',
        },
        {
          id: 'f-101-4',
          title: 'সেশন কুকিতে SameSite অ্যাট্রিবিউট নেই',
          severity: 'medium',
          category: 'Session Security',
          owaspRef: 'OWASP A07:2021',
          description: 'কুকিতে SameSite না থাকায় ক্রস-সাইট রিকোয়েস্ট ফোরজারি (CSRF) ঝুঁকি থাকতে পারে।',
          remediation: 'কুকি সেট করার সময় HttpOnly, Secure এবং SameSite ফ্ল্যাগ নিশ্চিত করুন।',
          codeSnippet: "res.cookie('session', token, { httpOnly: true, secure: true, sameSite: 'lax' });",
          source: 'headers',
          headerName: 'Set-Cookie',
          detectedValue: 'Missing: SameSite',
        },
        {
          id: 'f-101-5',
          title: 'HTTPS প্রোটোকল সক্রিয়',
          severity: 'pass',
          category: 'Transport Security',
          owaspRef: 'OWASP A02:2021',
          description: 'সাইটটি নিরাপদ HTTPS কানেকশনে পরিবেশিত হচ্ছে।',
          remediation: 'TLS 1.3 সক্রিয় রাখুন।',
          source: 'headers',
          headerName: 'Protocol',
          detectedValue: 'https://',
        },
      ],
    },
    {
      id: 'scan-102',
      projectId: 'proj-saas',
      target: 'https://billing-portal.example.com',
      mode: 'url_headers',
      createdAt: '2026-12-24T16:40:00Z',
      score: 86,
      grade: 'B',
      riskLevel: 'medium',
      summary: 'বেশিরভাগ নিরাপত্তা হেডার সক্রিয় আছে। Permissions-Policy যুক্ত করা এবং X-Powered-By হেডার লুকিয়ে রাখলে স্কোর আরও উন্নত হবে।',
      aiEnhanced: false,
      liveReached: true,
      findings: [
        {
          id: 'f-102-1',
          title: 'Permissions-Policy হেডার নেই',
          severity: 'low',
          category: 'Browser Hardening',
          owaspRef: 'OWASP A05:2021',
          description: 'ব্রাউজার ফিচার সীমাবদ্ধ করতে Permissions-Policy নির্ধারণ করা হয়নি।',
          remediation: 'অপ্রয়োজনীয় ক্যামেরা, মাইক্রোফোন ও লোকেশন অ্যাক্সেস বন্ধ করুন।',
          codeSnippet: "res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');",
          source: 'headers',
        },
        {
          id: 'f-102-2',
          title: 'Content-Security-Policy (CSP) সক্রিয় ও সুরক্ষিত',
          severity: 'pass',
          category: 'XSS Protection',
          owaspRef: 'OWASP A03:2021',
          description: 'কঠোর CSP পলিসি কার্যকর আছে।',
          remediation: 'অপরিবর্তিত রাখুন।',
          source: 'headers',
        },
      ],
    },
  ],
  alerts: [
    {
      id: 'al-1',
      projectId: 'proj-shop',
      title: 'পেমেন্ট IPN ভ্যালিডেশনে গুরুতর ঝুঁকি',
      message: 'SSLCommerz IPN রাউটে অর্ডার এমাউন্ট মিলিয়ে দেখার চেক অনুপস্থিত। দ্রুত সার্ভার-সাইড ভেরিফিকেশন যোগ করুন।',
      severity: 'critical',
      category: 'Payment Gateway',
      timestamp: '১০ মিনিট আগে',
      acknowledged: false,
      source: 'AI Code Auditor',
      findingId: 'f-101-2',
    },
    {
      id: 'al-2',
      projectId: 'proj-shop',
      title: 'CSP নিরাপত্তা হেডার অনুপস্থিত',
      message: 'প্রোডাকশন ডোমেইনের চেকআউট রেসপন্সে Content-Security-Policy পাওয়া যায়নি।',
      severity: 'high',
      category: 'HTTP Headers',
      timestamp: '৪২ মিনিট আগে',
      acknowledged: false,
      source: 'Header Inspector',
      findingId: 'f-101-1',
    },
    {
      id: 'al-3',
      projectId: 'proj-shop',
      title: 'HSTS প্রিলোড কনফিগারেশন বাকি',
      message: 'ডাউনগ্রেড ঝুঁকি কমাতে Strict-Transport-Security হেডার সক্রিয় করার পরামর্শ দেওয়া হচ্ছে।',
      severity: 'high',
      category: 'Transport Security',
      timestamp: '২ ঘণ্টা আগে',
      acknowledged: false,
      source: 'Header Inspector',
      findingId: 'f-101-3',
    },
    {
      id: 'al-4',
      projectId: 'proj-saas',
      title: 'Permissions-Policy সুপারিশ',
      message: 'বিলিং পোর্টাল স্টেজিং পরিবেশে অপ্রয়োজনীয় ব্রাউজার পারমিশন বন্ধ রাখুন।',
      severity: 'low',
      category: 'Hardening',
      timestamp: 'গতকাল',
      acknowledged: true,
      source: 'Scheduled Review',
    },
  ],
  alertRules: [
    {
      id: 'rule-1',
      label: { bn: 'পেমেন্ট সিগনেচার ও এমাউন্ট অ্যালার্ট', en: 'Payment Signature & Amount Alerts' },
      description: { bn: 'ওয়েবহুকে সিগনেচার বা এমাউন্ট চেক বাদ পড়লে তাৎক্ষণিক অ্যালার্ট তৈরি করবে।', en: 'Trigger immediately when webhook signature or amount validation is missing.' },
      enabled: true,
      threshold: 'Critical',
    },
    {
      id: 'rule-2',
      label: { bn: 'HTTP নিরাপত্তা হেডার মনিটরিং', en: 'Security Header Drift Alerts' },
      description: { bn: 'CSP, HSTS বা X-Frame-Options অনুপস্থিত থাকলে সতর্কতা পাঠাবে।', en: 'Alert when CSP, HSTS, or X-Frame-Options headers are missing.' },
      enabled: true,
      threshold: 'High',
    },
    {
      id: 'rule-3',
      label: { bn: 'সিক্রেট কী ও লগিং চেক', en: 'Secret Key & Logging Alerts' },
      description: { bn: 'সাবমিট করা কোডে হার্ডকোডেড কী বা কার্ড লগিং ধরা পড়লে সতর্ক করবে।', en: 'Flag hardcoded API secrets or sensitive payment logging.' },
      enabled: true,
      threshold: 'Critical',
    },
  ],
  tasks: [
    {
      id: 't-1',
      projectId: 'proj-shop',
      title: 'SSLCommerz IPN ভ্যালিডেশনে amount ও currency চেক যুক্ত করা',
      description: 'ভ্যালিডেশন API থেকে প্রাপ্ত ডেটার সাথে ডেটাবেজের অর্ডার এমাউন্ট ও কারেন্সি সঠিকভাবে মিলিয়ে দেখুন।',
      status: 'in_progress',
      priority: 'critical',
      assigneeId: 'm2',
      dueDate: '2026-12-27',
      category: 'Payment Security',
      owaspRef: 'PCI-DSS 6.5',
      createdAt: '2026-12-25',
    },
    {
      id: 't-2',
      projectId: 'proj-shop',
      title: 'প্রোডাকশন সার্ভারে CSP ও HSTS হেডার কনফিগার',
      description: 'Express/Nginx লেয়ারে Content-Security-Policy এবং Strict-Transport-Security যোগ করে ভেরিফাই করুন।',
      status: 'todo',
      priority: 'high',
      assigneeId: 'm3',
      dueDate: '2026-12-28',
      category: 'HTTP Headers',
      owaspRef: 'OWASP A05:2021',
      createdAt: '2026-12-25',
    },
    {
      id: 't-3',
      projectId: 'proj-shop',
      title: 'সেশন কুকিতে SameSite ও HttpOnly রিভিউ',
      description: 'সব অথেনটিকেশন কুকিতে Secure, HttpOnly ও SameSite ফ্ল্যাগ নিশ্চিত করুন।',
      status: 'review',
      priority: 'medium',
      assigneeId: 'm1',
      dueDate: '2026-12-29',
      category: 'Session Security',
      owaspRef: 'OWASP A07:2021',
      createdAt: '2026-12-24',
    },
    {
      id: 't-4',
      projectId: 'proj-shop',
      title: 'চেকআউট এন্ডপয়েন্টে HTTPS রিডাইরেক্ট চালু',
      description: 'সকল HTTP ট্রাফিক স্বয়ংক্রিয়ভাবে 301 রিডাইরেক্টের মাধ্যমে HTTPS-এ নেওয়া হয়েছে।',
      status: 'done',
      priority: 'high',
      assigneeId: 'm3',
      dueDate: '2026-12-22',
      category: 'Transport Security',
      owaspRef: 'OWASP A02:2021',
      createdAt: '2026-12-20',
    },
    {
      id: 't-5',
      projectId: 'proj-saas',
      title: 'Stripe ওয়েবহুক আইডেমপোটেন্সি টেবিল টেস্ট',
      description: 'পুনরায় পাঠানো একই event.id যেন ডাবল সাবস্ক্রিপশন না তৈরি করে তা নিশ্চিত করুন।',
      status: 'todo',
      priority: 'high',
      assigneeId: 'm2',
      dueDate: '2026-12-30',
      category: 'Payment Security',
      owaspRef: 'PCI-DSS 6.5',
      createdAt: '2026-12-24',
    },
  ],
  paymentChecklist: [
    {
      id: 'pc-1',
      gateway: 'all',
      category: 'transport',
      title: { bn: 'চেকআউট ও সব API এন্ডপয়েন্টে HTTPS / TLS 1.2+ সক্রিয়', en: 'HTTPS / TLS 1.2+ enforced across checkout and API routes' },
      description: { bn: 'ক্লায়েন্ট থেকে গেটওয়ে কলব্যাক পর্যন্ত সম্পূর্ণ ট্রাফিক এনক্রিপ্টেড থাকতে হবে।', en: 'Encrypt all traffic between client, backend, and gateway callbacks.' },
      critical: true,
      checked: true,
    },
    {
      id: 'pc-2',
      gateway: 'all',
      category: 'auth',
      title: { bn: 'সিক্রেট কী শুধু সার্ভার-সাইড env ভ্যারিয়েবলে সংরক্ষিত', en: 'Secret keys stored exclusively in server-side env variables' },
      description: { bn: 'কখনোই VITE_ বা ফ্রন্টএন্ড বান্ডেলে সিক্রেট কী/স্টোর পাসওয়ার্ড রাখবেন না।', en: 'Never place secret keys or store passwords inside browser bundles.' },
      critical: true,
      checked: true,
    },
    {
      id: 'pc-3',
      gateway: 'all',
      category: 'webhook',
      title: { bn: 'ওয়েবহুক ক্রিপ্টোগ্রাফিক সিগনেচার / সার্ভার ভ্যালিডেশন API সক্রিয়', en: 'Webhook signature verification / server validation API active' },
      description: { bn: 'পেমেন্ট স্ট্যাটাস শুধু ব্রাউজার রিডাইরেক্ট থেকে নয়, সার্ভার ভেরিফিকেশনের মাধ্যমে নিশ্চিত করুন।', en: 'Confirm payment status using cryptographic signatures or server-to-server validation.' },
      critical: true,
      checked: false,
    },
    {
      id: 'pc-4',
      gateway: 'all',
      category: 'webhook',
      title: { bn: 'অর্ডার এমাউন্ট ও কারেন্সি ডেটাবেজের সাথে মিলিয়ে নেওয়া', en: 'Order amount and currency verified against server database' },
      description: { bn: 'ক্লায়েন্টের পাঠানো মূল্য পরিবর্তন ঠেকাতে পেইড এমাউন্ট অবশ্যই যাচাই করতে হবে।', en: 'Compare paid amount and currency strictly with your server-side order total.' },
      critical: true,
      checked: false,
    },
    {
      id: 'pc-5',
      gateway: 'all',
      category: 'ops',
      title: { bn: 'ডুপ্লিকেট ট্রানজেকশন প্রতিরোধে আইডেমপোটেন্সি কী ট্র্যাকিং', en: 'Idempotency key tracking prevents duplicate fulfillment' },
      description: { bn: 'একই event.id বা trxID একাধিকবার এলে অর্ডার কেবল একবারই সম্পন্ন হবে।', en: 'Ensure retried webhooks or callbacks never double-credit an order.' },
      critical: false,
      checked: true,
    },
    {
      id: 'pc-6',
      gateway: 'all',
      category: 'data',
      title: { bn: 'অ্যাপ্লিকেশন লগে কার্ড নম্বর, CVV বা অ্যাক্সেস টোকেন সংরক্ষণ বন্ধ', en: 'No raw card data, CVV, or tokens written to logs' },
      description: { bn: 'PCI-DSS অনুযায়ী কেবল টোকেনাইজড রেফারেন্স এবং অর্ডার আইডি লগ করুন।', en: 'Keep logs sanitized with only order IDs and non-sensitive gateway references.' },
      critical: true,
      checked: true,
    },
    {
      id: 'pc-7',
      gateway: 'all',
      category: 'ops',
      title: { bn: 'চেকআউট ও রিফান্ড এন্ডপয়েন্টে রেট লিমিটিং চালু', en: 'Rate limiting enabled on checkout and refund endpoints' },
      description: { bn: 'অস্বাভাবিক সংখ্যক পেমেন্ট রিকোয়েস্ট বা কার্ড টেস্টিং সীমিত করতে রেট লিমিট ব্যবহার করুন।', en: 'Throttle excessive payment attempts and refund API calls.' },
      critical: false,
      checked: false,
    },
  ],
  chatMessages: [
    {
      id: 'msg-welcome',
      role: 'assistant',
      content: 'স্বাগতম! আমি আপনার সুরক্ষা AI সিকিউরিটি এজেন্ট। ওয়েবসাইটের HTTP হেডার কনফিগারেশন, OWASP সুরক্ষা গাইড, কিংবা Stripe / SSLCommerz / bKash / Razorpay পেমেন্ট গেটওয়ে সঠিকভাবে ইন্টিগ্রেট করতে যেকোনো প্রশ্ন করুন বা কোড স্নিপেট পেস্ট করুন।',
      timestamp: 'এখন',
    },
  ],
};
