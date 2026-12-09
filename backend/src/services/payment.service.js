import crypto from 'crypto';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { WalletService } from './wallet.service.js';

export class PaymentService {
  static hasRealRazorpaySecret() {
    return Boolean(env.RAZORPAY_KEY_SECRET && !env.RAZORPAY_KEY_SECRET.includes('demo'));
  }

  static verifySignature({ orderId, paymentId, signature }) {
    if (!orderId || !paymentId || !signature || !env.RAZORPAY_KEY_SECRET) {
      return false;
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  static async captureAuthorizedPayment(payment) {
    if (!payment?.id || !WalletService.hasLiveOrTestRazorpayKeys()) return null;
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(payment.id)}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: payment.amount,
        currency: payment.currency || 'INR'
      })
    });
    if (!res.ok) return null;
    const captured = await res.json().catch(() => null);
    return captured?.status === 'captured' ? captured : null;
  }

  static async inspectOrderPayments(orderId) {
    if (!orderId || !WalletService.hasLiveOrTestRazorpayKeys()) {
      return { capturedPayment: null, failureReason: null, failedPaymentId: null };
    }
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}/payments`, {
      headers: { Authorization: `Basic ${auth}` }
    });
    if (!res.ok) {
      return { capturedPayment: null, failureReason: null, failedPaymentId: null };
    }
    const data = await res.json().catch(() => ({}));
    const items = Array.isArray(data?.items) ? data.items : [];

    const captured = items.find((p) => p.status === 'captured');
    if (captured) {
      return { capturedPayment: captured, failureReason: null, failedPaymentId: null };
    }

    const authorized = items.find((p) => p.status === 'authorized');
    if (authorized) {
      const newlyCaptured = await this.captureAuthorizedPayment(authorized);
      if (newlyCaptured) {
        return { capturedPayment: newlyCaptured, failureReason: null, failedPaymentId: null };
      }
    }

    const failed = items.find((p) => p.status === 'failed');
    if (failed) {
      const reason = failed.error_description || failed.error_reason || 'Razorpay payment failed';
      return { capturedPayment: null, failureReason: reason, failedPaymentId: failed.id || null };
    }

    return { capturedPayment: null, failureReason: null, failedPaymentId: null };
  }

  static async fetchCapturedPaymentForOrder(orderId) {
    const { capturedPayment } = await this.inspectOrderPayments(orderId);
    return capturedPayment;
  }

  static getConfiguration() {
    return {
      configured: true,
      keyId: env.RAZORPAY_KEY_ID || 'rzp_test_meritx_demo',
      mode: 'test'
    };
  }

  static async createOrder({ userId, examId, amount }) {
    let payablePaise = BigInt(0);
    let itemName = 'Competitive Examination';

    if (examId) {
      const exam = await prisma.exam.findUnique({ where: { id: examId } });
      if (!exam) throw new NotFoundError('Exam not found.');
      payablePaise = BigInt(exam.fee || 9900);
      itemName = exam.title;
    } else if (amount) {
      payablePaise = BigInt(Math.round(Number(amount) * 100));
    }

    let orderId = `ord_demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let isGatewayOrder = false;

    if (WalletService.hasLiveOrTestRazorpayKeys() && payablePaise > BigInt(0)) {
      const rzpOrder = await WalletService.createRazorpayOrder({
        amountPaise: payablePaise,
        receipt: `rcpt_${Date.now()}`,
        notes: {
          platform: 'SW MERITX',
          userId: String(userId),
          purpose: examId ? 'exam_registration' : 'wallet_deposit'
        }
      });
      orderId = rzpOrder.id;
      isGatewayOrder = true;
    }

    await prisma.payment.create({
      data: {
        userId,
        purpose: examId ? 'exam_registration' : 'wallet_deposit',
        targetId: examId || null,
        amountPaise: payablePaise,
        currency: 'INR',
        gateway: isGatewayOrder ? 'Razorpay' : 'Razorpay Demo',
        gatewayOrderId: orderId,
        status: 'created'
      }
    });

    return {
      configured: true,
      keyId: env.RAZORPAY_KEY_ID || 'rzp_test_meritx_demo',
      mode: isGatewayOrder ? (env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test') : 'demo',
      isGatewayOrder,
      orderId,
      order: {
        id: orderId,
        amount: Number(payablePaise),
        currency: 'INR'
      },
      exam: {
        name: itemName
      }
    };
  }

  static async verifyPayment({ userId, examId, examTitle, razorpayOrderId, razorpayPaymentId, razorpaySignature, amount }) {
    const isDemoTx =
      String(razorpayOrderId || '').startsWith('order_demo_') ||
      String(razorpayOrderId || '').startsWith('ord_demo_') ||
      (String(razorpaySignature || '').startsWith('demo_sig') && !this.hasRealRazorpaySecret());

    if (this.hasRealRazorpaySecret() && !isDemoTx) {
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        throw new BadRequestError('Missing Razorpay payment verification parameters.');
      }
      if (!this.verifySignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature })) {
        throw new BadRequestError('Invalid Razorpay payment signature verification.');
      }
    }

    // Check payment order in DB
    const existingPayment = await prisma.payment.findFirst({
      where: {
        OR: [
          { gatewayOrderId: razorpayOrderId },
          { gatewayPaymentId: razorpayPaymentId }
        ]
      }
    });

    if (existingPayment) {
      await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          gatewayPaymentId: razorpayPaymentId,
          gatewaySignature: razorpaySignature,
          status: 'captured',
          verifiedAt: new Date()
        }
      });
    }

    // Register exam if applicable
    if (examId && userId) {
      await prisma.examRegistration.upsert({
        where: {
          studentId_examId: {
            studentId: userId,
            examId
          }
        },
        update: {
          status: 'confirmed',
          paymentStatus: 'successful'
        },
        create: {
          studentId: userId,
          examId,
          amountPaid: Number(existingPayment?.amountPaise || 9900),
          paymentStatus: 'successful',
          status: 'confirmed'
        }
      });
    }

    const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;

    return {
      verified: true,
      enrollmentConfirmed: true,
      studentName: user?.name || 'Candidate',
      courseName: examTitle || 'Competitive Examination',
      payment: {
        paymentId: razorpayPaymentId || `pay_${Date.now()}`,
        orderId: razorpayOrderId || `order_${Date.now()}`,
        amount: amount || (existingPayment ? Number(existingPayment.amountPaise) / 100 : 99),
        date: new Date().toISOString()
      }
    };
  }

  static async recordFailure({ orderId, paymentId, reason }) {
    if (orderId) {
      await prisma.payment.updateMany({
        where: {
          gatewayOrderId: orderId,
          status: { not: 'captured' }
        },
        data: {
          ...(paymentId ? { gatewayPaymentId: paymentId } : {}),
          status: 'failed',
          failureReason: reason || 'Transaction cancelled or gateway failure'
        }
      });
    }
    return { status: 'recorded' };
  }

  static async handleWebhook({ rawBody, signature, payload }) {
    if (env.RAZORPAY_WEBHOOK_SECRET) {
      if (!signature || !rawBody) {
        throw new BadRequestError('Missing Razorpay webhook signature.');
      }
      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(String(signature), 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        throw new BadRequestError('Invalid Razorpay webhook signature.');
      }
    }

    const event = payload?.event;
    const entity = payload?.payload?.payment?.entity;
    const orderEntity = payload?.payload?.order?.entity;
    if (!event || (!entity && !orderEntity)) {
      return { received: true, ignored: true };
    }

    const orderId = entity?.order_id || orderEntity?.id;
    const paymentId = entity?.id;

    if ((event === 'payment.captured' || event === 'order.paid') && orderId) {
      const paymentRow = await prisma.payment.findUnique({
        where: { gatewayOrderId: orderId }
      }).catch(() => null);

      if (paymentRow && paymentRow.purpose === 'wallet_deposit' && paymentRow.status !== 'captured') {
        await WalletService.captureDeposit({
          userId: paymentRow.userId,
          orderId,
          paymentId,
          signature: 'webhook_verified',
          amount: Number(paymentRow.amountPaise) / 100,
          method: `Razorpay ${String(entity?.method || 'UPI').toUpperCase()} (${paymentId || orderId})`
        });
      }
    } else if (event === 'payment.failed' && orderId) {
      const desc = entity?.error_description || entity?.error_reason || 'Razorpay payment failed';
      await this.recordFailure({ orderId, paymentId, reason: desc });
    }

    return { received: true, event };
  }
}
