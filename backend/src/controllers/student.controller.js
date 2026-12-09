import { env } from '../config/env.js';
import { StudentService } from '../services/student.service.js';
import { WalletService } from '../services/wallet.service.js';
import { PaymentService } from '../services/payment.service.js';
import { ExamService } from '../services/exam.service.js';
import { prisma } from '../config/prisma.js';
import { successResponse } from '../utils/apiResponse.js';
import { BadRequestError } from '../utils/errors.js';

export class StudentController {
  static async getDashboard(req, res, next) {
    try {
      const data = await StudentService.getDashboard(req.user.id);
      return res.status(200).json(data);
    } catch (err) {
      next(err);
    }
  }

  static async getProfile(req, res, next) {
    try {
      const user = await StudentService.getProfile(req.user.id);
      return successResponse(res, { user });
    } catch (err) {
      next(err);
    }
  }

  static async updateProfile(req, res, next) {
    try {
      const user = await StudentService.updateProfile(req.user.id, req.body);
      return successResponse(res, { user });
    } catch (err) {
      next(err);
    }
  }

  static async getCourses(req, res, next) {
    try {
      const enrollments = await prisma.courseEnrollment.findMany({
        where: { studentId: req.user.id },
        include: { course: true }
      });
      return successResponse(res, { courses: enrollments.map((e) => e.course) });
    } catch (err) {
      next(err);
    }
  }

  static async enrollCourse(req, res, next) {
    try {
      const courseId = req.body.courseId || req.params.id;
      const enrollment = await prisma.courseEnrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: req.user.id,
            courseId
          }
        },
        update: {},
        create: {
          studentId: req.user.id,
          courseId,
          feePaid: 0,
          status: 'active'
        }
      });
      return successResponse(res, { enrollment }, 'Enrolled successfully');
    } catch (err) {
      next(err);
    }
  }

  static async getExams(req, res, next) {
    try {
      const registrations = await prisma.examRegistration.findMany({
        where: { studentId: req.user.id },
        include: { exam: true }
      });
      return successResponse(res, { exams: registrations.map((r) => r.exam) });
    } catch (err) {
      next(err);
    }
  }

  static async getRegistrations(req, res, next) {
    try {
      const registrations = await prisma.examRegistration.findMany({
        where: { studentId: req.user.id },
        include: { exam: true },
        orderBy: { registeredAt: 'desc' }
      });
      return successResponse(res, { registrations });
    } catch (err) {
      next(err);
    }
  }

  static async getResults(req, res, next) {
    try {
      const results = await StudentService.getResults(req.user.id);
      return successResponse(res, { results });
    } catch (err) {
      next(err);
    }
  }

  static async getWallet(req, res, next) {
    try {
      const wallet = await WalletService.getWallet(req.user.id);
      return res.status(200).json(wallet);
    } catch (err) {
      next(err);
    }
  }

  static async getWalletTransactions(req, res, next) {
    try {
      const transactions = await WalletService.getTransactions(req.user.id);
      return successResponse(res, { transactions });
    } catch (err) {
      next(err);
    }
  }

  static async depositOrder(req, res, next) {
    try {
      const order = await WalletService.depositOrder({
        userId: req.user.id,
        amount: req.body.amount
      });
      return res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  }

  static async depositVerify(req, res, next) {
    try {
      const orderId = req.body.orderId || req.body.razorpay_order_id || req.body.razorpayOrderId;
      const paymentId = req.body.paymentId || req.body.razorpay_payment_id || req.body.razorpayPaymentId;
      const signature = req.body.signature || req.body.razorpay_signature || req.body.razorpaySignature;
      const { amount, method } = req.body;

      const isDemoOrder =
        String(orderId || '').startsWith('order_demo_') ||
        String(orderId || '').startsWith('ord_demo_');
      const hasRealSecret = PaymentService.hasRealRazorpaySecret();

      // When real Razorpay credentials are configured, require valid HMAC-SHA256 signature verification
      if (hasRealSecret && !isDemoOrder) {
        if (!orderId || !paymentId || !signature) {
          throw new BadRequestError('Missing Razorpay payment verification parameters.');
        }
        const valid = PaymentService.verifySignature({ orderId, paymentId, signature });
        if (!valid) {
          throw new BadRequestError('Invalid Razorpay payment signature verification.');
        }
      }

      const result = await WalletService.captureDeposit({
        userId: req.user.id,
        orderId,
        paymentId,
        signature: signature || 'demo_sig_verified',
        amount,
        method
      });

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async depositStatus(req, res, next) {
    try {
      const orderId = req.params.orderId || req.body.orderId;
      if (!orderId) {
        throw new BadRequestError('Order ID is required.');
      }

      const existing = await prisma.payment.findUnique({
        where: { gatewayOrderId: orderId }
      });

      if (!existing || existing.userId !== req.user.id) {
        throw new BadRequestError('Deposit order not found for this account.');
      }

      if (existing.status === 'captured') {
        const wallet = await WalletService.getWallet(req.user.id);
        return res.status(200).json({
          success: true,
          status: 'captured',
          newBalance: wallet.balance,
          reference: existing.gatewayPaymentId || existing.gatewayOrderId,
          wallet: {
            availableBalance: wallet.availableBalance,
            balance: wallet.balance,
            currency: 'INR'
          }
        });
      }

      // Check directly with Razorpay Orders API if payment was captured/authorized or failed
      const { capturedPayment, failureReason, failedPaymentId } =
        await PaymentService.inspectOrderPayments(orderId);
      if (capturedPayment) {
        const result = await WalletService.captureDeposit({
          userId: req.user.id,
          orderId,
          paymentId: capturedPayment.id,
          signature: 'razorpay_api_verified',
          amount: Number(existing.amountPaise) / 100,
          method: `Razorpay ${String(capturedPayment.method || 'UPI').toUpperCase()} (${capturedPayment.id})`
        });
        return res.status(200).json({ ...result, status: 'captured' });
      }

      if (failureReason && existing.status !== 'failed') {
        await PaymentService.recordFailure({
          orderId,
          paymentId: failedPaymentId,
          reason: failureReason
        }).catch(() => {});
      }

      return res.status(200).json({
        success: false,
        status: failureReason ? 'failed' : existing.status,
        failureReason: failureReason || existing.failureReason || null
      });
    } catch (err) {
      next(err);
    }
  }

  static async withdraw(req, res, next) {
    try {
      const result = await WalletService.withdrawMoney({
        userId: req.user.id,
        amount: req.body.amount,
        payoutMethod: req.body.payoutMethod,
        destinationDetails: req.body.destinationDetails
      });
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getWithdrawals(req, res, next) {
    try {
      const withdrawals = await WalletService.getWithdrawals(req.user.id);
      return res.status(200).json({ withdrawals });
    } catch (err) {
      next(err);
    }
  }
}
