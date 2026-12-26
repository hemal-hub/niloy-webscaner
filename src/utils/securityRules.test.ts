import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrBlockedIp,
  validatePublicHttpUrl,
  redactSecrets,
  evaluateSecurityHeaders,
  calculateSecurityScore,
  analyzePaymentIntegrationCode,
  calculatePaymentReadiness,
  escapeCsvCell,
} from './securityRules';

test('blocks loopback, private, and cloud metadata IPs', () => {
  assert.equal(isPrivateOrBlockedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrBlockedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrBlockedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrBlockedIp('::1'), true);
  assert.equal(isPrivateOrBlockedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('93.184.216.34'), false);
});

test('validates public HTTP/HTTPS URLs and rejects local targets', () => {
  assert.equal(validatePublicHttpUrl('https://example.com').valid, true);
  assert.equal(validatePublicHttpUrl('example.com/checkout').normalized, 'https://example.com/checkout');
  assert.equal(validatePublicHttpUrl('http://localhost:3000').valid, false);
  assert.equal(validatePublicHttpUrl('http://169.254.169.254/latest').valid, false);
  assert.equal(validatePublicHttpUrl('ftp://example.com').valid, false);
  assert.equal(validatePublicHttpUrl('').valid, false);
});

test('redacts common API keys and webhook secrets before AI calls', () => {
  const sample = 'const k = "sk_live_1234567890abcdef"; const g = "AIzaSyD12345678901234567890";';
  const redacted = redactSecrets(sample);
  assert.equal(redacted.includes('1234567890abcdef'), false);
  assert.equal(redacted.includes('AIzaSyD12345678901234567890'), false);
  assert.equal(redacted.includes('[REDACTED]'), true);
});

test('evaluates missing and present security headers accurately', () => {
  const weak = evaluateSecurityHeaders({ 'x-powered-by': 'Express' }, 'http://example.com');
  assert.ok(weak.some((f) => f.id === 'hdr-https' && f.severity === 'critical'));
  assert.ok(weak.some((f) => f.id === 'hdr-csp' && f.severity === 'high'));
  assert.ok(weak.some((f) => f.id === 'hdr-powered-by' && f.severity === 'low'));

  const strong = evaluateSecurityHeaders(
    {
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'content-security-policy': "default-src 'self'",
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
      'set-cookie': 'sid=abc; Secure; HttpOnly; SameSite=Strict',
    },
    'https://example.com',
  );
  const { score, grade } = calculateSecurityScore(strong);
  assert.equal(score, 100);
  assert.equal(grade, 'A+');
});

test('analyzes payment integration code for key exposure, webhook sig, and amount check', () => {
  const riskyCode = `
    const key = "VITE_PAYMENT_SECRET_KEY";
    console.log("card token", cardToken);
    fetch("http://api.pay.example/charge");
  `;
  const riskyResults = analyzePaymentIntegrationCode(riskyCode, 'stripe');
  assert.equal(riskyResults.find((r) => r.id === 'pay-secret-exposure')?.status, 'fail');
  assert.equal(riskyResults.find((r) => r.id === 'pay-webhook-sig')?.status, 'fail');
  assert.equal(riskyResults.find((r) => r.id === 'pay-tls')?.status, 'fail');
  assert.equal(riskyResults.find((r) => r.id === 'pay-logging')?.status, 'fail');

  const safeCode = `
    const event = stripe.webhooks.constructEvent(req.rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET);
    const inserted = await db.processedEvents.insert(event.id);
    if (paidAmount !== order.expectedTotal) return res.status(400).end();
    console.info("ok", { orderId });
  `;
  const safeResults = analyzePaymentIntegrationCode(safeCode, 'stripe');
  assert.equal(safeResults.every((r) => r.status === 'pass'), true);

  const readiness = calculatePaymentReadiness(
    [{ checked: true, critical: true }],
    safeResults,
  );
  assert.equal(readiness, 100);
});

test('escapes CSV formulas to prevent spreadsheet injection', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('Safe "text"'), `"Safe ""text"""`);
});
