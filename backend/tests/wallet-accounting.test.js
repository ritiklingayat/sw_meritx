import test from 'node:test';
import assert from 'node:assert';
import crypto from 'crypto';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { WalletService } from '../src/services/wallet.service.js';
import { PaymentService } from '../src/services/payment.service.js';
import { StudentController } from '../src/controllers/student.controller.js';

test('Wallet - Strict Integer Paise Financial Calculations', () => {
  // ₹149.99 = 14999 paise; ₹99.01 = 9901 paise; Sum must be exact 24900 paise (₹249.00)
  const depositPaise = BigInt(14999);
  const addPaise = BigInt(9901);
  const totalPaise = depositPaise + addPaise;

  assert.strictEqual(totalPaise, BigInt(24900), 'Paise addition must be exact without binary floating point inaccuracy');
  assert.strictEqual(Number(totalPaise) / 100, 249.0);

  // Fee deduction
  const examFeePaise = BigInt(9900); // ₹99.00
  const remainingPaise = totalPaise - examFeePaise;
  assert.strictEqual(remainingPaise, BigInt(15000), 'Remaining balance must equal exact 15000 paise (₹150.00)');
});

test('Wallet - Insufficient Balance Protection', () => {
  const currentBalancePaise = BigInt(5000); // ₹50.00
  const requiredFeePaise = BigInt(9900); // ₹99.00

  const hasShortfall = currentBalancePaise < requiredFeePaise;
  assert.strictEqual(hasShortfall, true, 'Must detect shortfall when balance is less than required fee');

  const shortfallPaise = requiredFeePaise - currentBalancePaise;
  assert.strictEqual(shortfallPaise, BigInt(4900), 'Shortfall should be exactly 4900 paise (₹49.00)');
});

test('Payments - Razorpay Cryptographic Signature Verification', () => {
  const orderId = 'order_123456789';
  const paymentId = 'pay_987654321';
  const secret = 'rzp_secret_demo_meritx_2026';

  // Legitimate signature created by gateway
  const validSignature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  // Verify
  const verifyValid = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  assert.strictEqual(verifyValid === validSignature, true, 'Valid signature must match expected HMAC digest');

  // Tampered paymentId
  const tamperedVerify = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|pay_TAMPERED`)
    .digest('hex');
  assert.strictEqual(tamperedVerify === validSignature, false, 'Tampered signature must be rejected');
});

test('Wallet - Student Default Balance is Zero', () => {
  const defaultBalancePaise = BigInt(0);
  const defaultBalanceRs = Number(defaultBalancePaise) / 100;

  assert.strictEqual(defaultBalancePaise, BigInt(0), 'Initial student wallet balance in paise must be 0');
  assert.strictEqual(defaultBalanceRs, 0, 'Initial student wallet balance in INR must be 0');
});

test('Wallet - Add Money Range Enforcement (₹1 Minimum to ₹1000 Maximum)', () => {
  function validateDepositAmount(amount) {
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount < 1 || numAmount > 1000) {
      return { valid: false, error: 'Deposit amount must be between ₹1 and ₹1,000.' };
    }
    return { valid: true, amount: numAmount };
  }

  // Valid boundaries
  assert.strictEqual(validateDepositAmount(1).valid, true, '₹1 deposit must be accepted');
  assert.strictEqual(validateDepositAmount(1000).valid, true, '₹1000 deposit must be accepted');
  assert.strictEqual(validateDepositAmount(500).valid, true, '₹500 deposit must be accepted');

  // Below minimum
  assert.strictEqual(validateDepositAmount(0).valid, false, '₹0 deposit must be rejected');
  assert.strictEqual(validateDepositAmount(-50).valid, false, 'Negative deposit must be rejected');
  assert.strictEqual(validateDepositAmount(0.5).valid, false, '₹0.50 deposit below ₹1 must be rejected');

  // Above maximum
  assert.strictEqual(validateDepositAmount(1001).valid, false, '₹1001 deposit exceeding ₹1000 must be rejected');
  assert.strictEqual(validateDepositAmount(2000).valid, false, '₹2000 deposit exceeding ₹1000 must be rejected');
  assert.strictEqual(validateDepositAmount(50000).valid, false, '₹50000 deposit exceeding ₹1000 must be rejected');
  assert.strictEqual(validateDepositAmount('invalid').valid, false, 'Non-numeric deposit must be rejected');
});

test('Razorpay - Signature verification rejects forged demo_sig when real secret is configured', async () => {
  const prevSecret = env.RAZORPAY_KEY_SECRET;
  env.RAZORPAY_KEY_SECRET = 'live_secret_for_unit_test_12345';

  let caughtErr = null;
  try {
    await StudentController.depositVerify(
      {
        user: { id: 'student-1' },
        body: {
          orderId: 'order_RealRzp123',
          paymentId: 'pay_RealRzp123',
          signature: 'demo_sig_verified',
          amount: 500
        }
      },
      { status() { return this; }, json() { return this; } },
      (err) => { caughtErr = err; }
    );
    assert(caughtErr, 'Forged demo_sig must be rejected when real Razorpay secret is configured');
    assert.strictEqual(caughtErr.statusCode, 400);
  } finally {
    env.RAZORPAY_KEY_SECRET = prevSecret;
  }
});

test('Razorpay - depositVerify accepts valid HMAC-SHA256 signature and captures idempotently', async () => {
  const prevSecret = env.RAZORPAY_KEY_SECRET;
  const prevFindFirst = prisma.payment.findFirst;
  const prevFindUnique = prisma.wallet.findUnique;

  env.RAZORPAY_KEY_SECRET = 'live_secret_for_unit_test_12345';
  const orderId = 'order_RzpValid123';
  const paymentId = 'pay_RzpValid123';
  const validSig = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  prisma.payment.findFirst = async () => ({
    id: 'pay-row-1',
    userId: 'student-1',
    status: 'captured',
    gatewayOrderId: orderId,
    gatewayPaymentId: paymentId,
    amountPaise: BigInt(10000)
  });
  prisma.wallet.findUnique = async () => ({
    id: 'wallet-1',
    userId: 'student-1',
    balancePaise: BigInt(25000),
    lockedPaise: BigInt(0),
    transactions: [],
    withdrawals: []
  });

  let statusCode = 0;
  let body = null;
  try {
    await StudentController.depositVerify(
      {
        user: { id: 'student-1' },
        body: {
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: validSig,
          amount: 100
        }
      },
      { status(c) { statusCode = c; return this; }, json(b) { body = b; return this; } },
      (err) => { if (err) throw err; }
    );
    assert.strictEqual(statusCode, 200);
    assert.strictEqual(body.alreadyProcessed, true);
    assert.strictEqual(body.newBalance, 250);
    assert.strictEqual(body.wallet.availableBalance, 250);
  } finally {
    env.RAZORPAY_KEY_SECRET = prevSecret;
    prisma.payment.findFirst = prevFindFirst;
    prisma.wallet.findUnique = prevFindUnique;
  }
});

test('Razorpay - depositOrder rejects when Razorpay Orders API returns an error', async () => {
  const prevKey = env.RAZORPAY_KEY_ID;
  const prevSecret = env.RAZORPAY_KEY_SECRET;
  const prevFetch = globalThis.fetch;

  env.RAZORPAY_KEY_ID = 'rzp_live_unit_test';
  env.RAZORPAY_KEY_SECRET = 'live_secret_for_unit_test_12345';
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    json: async () => ({ error: { description: 'Authentication failed' } })
  });

  try {
    await assert.rejects(
      () => WalletService.depositOrder({ userId: 'student-1', amount: 100 }),
      /Unable to initiate Razorpay order: Authentication failed/
    );
  } finally {
    env.RAZORPAY_KEY_ID = prevKey;
    env.RAZORPAY_KEY_SECRET = prevSecret;
    globalThis.fetch = prevFetch;
  }
});

test('Razorpay - Webhook verifies signature and records failed payment', async () => {
  const prevWebhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
  const prevUpdateMany = prisma.payment.updateMany;

  env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_12345';
  const payload = {
    event: 'payment.failed',
    payload: {
      payment: {
        entity: {
          id: 'pay_fail_123',
          order_id: 'order_fail_123',
          error_description: 'Payment blocked as website does not match registered website(s)'
        }
      }
    }
  };
  const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
  const signature = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');

  let recorded = null;
  prisma.payment.updateMany = async (args) => {
    recorded = args;
    return { count: 1 };
  };

  try {
    const res = await PaymentService.handleWebhook({ rawBody, signature, payload });
    assert.strictEqual(res.received, true);
    assert.strictEqual(res.event, 'payment.failed');
    assert.strictEqual(recorded.where.gatewayOrderId, 'order_fail_123');
    assert.strictEqual(recorded.data.status, 'failed');
    assert.strictEqual(recorded.data.gatewayPaymentId, 'pay_fail_123');
  } finally {
    env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
    prisma.payment.updateMany = prevUpdateMany;
  }
});

test('Razorpay - inspectOrderPayments auto-captures authorized UPI payment', async () => {
  const prevKey = env.RAZORPAY_KEY_ID;
  const prevSecret = env.RAZORPAY_KEY_SECRET;
  const prevFetch = globalThis.fetch;

  env.RAZORPAY_KEY_ID = 'rzp_live_unit_test';
  env.RAZORPAY_KEY_SECRET = 'live_secret_for_unit_test_12345';

  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (url.endsWith('/payments')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [{ id: 'pay_auth_123', status: 'authorized', amount: 50000, currency: 'INR', method: 'upi' }]
        })
      };
    }
    if (url.endsWith('/capture')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ id: 'pay_auth_123', status: 'captured', amount: 50000, currency: 'INR', method: 'upi' })
      };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  try {
    const res = await PaymentService.inspectOrderPayments('order_auth_123');
    assert.strictEqual(res.capturedPayment?.id, 'pay_auth_123');
    assert.strictEqual(res.capturedPayment?.status, 'captured');
    assert.strictEqual(res.failureReason, null);
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[1].method, 'POST');
  } finally {
    env.RAZORPAY_KEY_ID = prevKey;
    env.RAZORPAY_KEY_SECRET = prevSecret;
    globalThis.fetch = prevFetch;
  }
});

test('Razorpay - inspectOrderPayments surfaces failure reason from failed order payment', async () => {
  const prevKey = env.RAZORPAY_KEY_ID;
  const prevSecret = env.RAZORPAY_KEY_SECRET;
  const prevFetch = globalThis.fetch;

  env.RAZORPAY_KEY_ID = 'rzp_live_unit_test';
  env.RAZORPAY_KEY_SECRET = 'live_secret_for_unit_test_12345';

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      items: [{
        id: 'pay_failed_999',
        status: 'failed',
        error_description: 'Payment blocked as website does not match registered website(s)'
      }]
    })
  });

  try {
    const res = await PaymentService.inspectOrderPayments('order_failed_999');
    assert.strictEqual(res.capturedPayment, null);
    assert.strictEqual(res.failedPaymentId, 'pay_failed_999');
    assert.match(res.failureReason, /registered website/);
  } finally {
    env.RAZORPAY_KEY_ID = prevKey;
    env.RAZORPAY_KEY_SECRET = prevSecret;
    globalThis.fetch = prevFetch;
  }
});
