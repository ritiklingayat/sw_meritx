import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export class WalletService {
  static async getWallet(userId) {
    let wallet = await prisma.wallet.findUnique({
      where: { userId },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 50
        },
        withdrawals: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });

    if (!wallet) {
      const initialPaise = BigInt(0);
      wallet = await prisma.wallet.create({
        data: {
          userId,
          balancePaise: initialPaise,
          currency: 'INR'
        },
        include: {
          transactions: true,
          withdrawals: true
        }
      });
    }

    const balanceRs = Number(wallet.balancePaise) / 100;
    const lockedRs = Number(wallet.lockedPaise) / 100;

    const formattedTxs = (wallet.transactions || []).map((t) => ({
      id: t.id,
      transactionId: t.id,
      userId: t.userId,
      studentId: t.userId,
      type: t.type,
      transactionType: t.type,
      direction: t.direction,
      amount: Number(t.amountPaise) / 100,
      balanceBefore: Number(t.balanceBeforePaise) / 100,
      balanceAfter: Number(t.balanceAfterPaise) / 100,
      status: t.status,
      referenceId: t.referenceId,
      description: t.description,
      memo: t.description,
      createdAt: t.createdAt,
      timestamp: t.createdAt
    }));

    const deposits = formattedTxs.filter((t) => t.type === 'credit' || t.type === 'deposit');
    const totalCredits = deposits.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const debits = formattedTxs.filter((t) => t.type === 'debit');
    const totalDebits = debits.reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const withdrawals = (wallet.withdrawals || []).map((w) => ({
      id: w.id,
      amount: Number(w.amountPaise) / 100,
      status: w.status,
      payoutMethod: w.payoutMethod,
      payoutDetails: w.payoutDetails,
      upiId: w.payoutDetails?.upiId || 'student@demo',
      createdAt: w.createdAt
    }));

    return {
      balance: balanceRs,
      availableBalance: balanceRs - lockedRs,
      currency: 'INR',
      lockedBalance: lockedRs,
      totalCredits,
      totalDebits,
      totalDeposited: totalCredits,
      totalSpent: totalDebits,
      wallet: {
        id: wallet.id,
        balance: balanceRs,
        availableBalance: balanceRs - lockedRs,
        currency: 'INR',
        totalDeposited: totalCredits,
        totalSpent: totalDebits,
        transactions: formattedTxs
      },
      deposits,
      withdrawals,
      transactions: formattedTxs
    };
  }

  static async getTransactions(userId = null) {
    const where = userId ? { userId } : {};
    const txs = await prisma.walletTransaction.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    return txs.map((t) => ({
      id: t.id,
      transactionId: t.id,
      userId: t.userId,
      studentId: t.userId,
      type: t.type,
      transactionType: t.type,
      direction: t.direction,
      amount: Number(t.amountPaise) / 100,
      balanceBefore: Number(t.balanceBeforePaise) / 100,
      balanceAfter: Number(t.balanceAfterPaise) / 100,
      status: t.status,
      referenceId: t.referenceId,
      description: t.description,
      memo: t.description,
      createdAt: t.createdAt,
      timestamp: t.createdAt
    }));
  }

  static hasLiveOrTestRazorpayKeys() {
    return Boolean(
      env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('demo') &&
      !env.RAZORPAY_KEY_SECRET.includes('demo')
    );
  }

  static async createRazorpayOrder({ amountPaise, receipt, notes = {} }) {
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Number(amountPaise),
        currency: 'INR',
        receipt,
        payment_capture: 1,
        notes
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.id) {
      const reason = data?.error?.description || data?.error?.reason || `Razorpay Orders API returned HTTP ${res.status}`;
      throw new BadRequestError(`Unable to initiate Razorpay order: ${reason}`);
    }
    return data;
  }

  static async depositOrder({ userId, amount }) {
    const numAmount = Number(amount || 0);
    if (isNaN(numAmount) || numAmount < 1 || numAmount > 1000) {
      throw new BadRequestError('Deposit amount must be between ₹1 and ₹1,000.');
    }

    const amountPaise = BigInt(Math.round(numAmount * 100));
    const useRazorpay = this.hasLiveOrTestRazorpayKeys();
    let orderId = `order_demo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let isGatewayOrder = false;

    if (useRazorpay) {
      const rzpOrder = await this.createRazorpayOrder({
        amountPaise,
        receipt: `rcpt_${Date.now()}`,
        notes: {
          platform: 'SW MERITX',
          userId: String(userId),
          purpose: 'wallet_deposit'
        }
      });
      orderId = rzpOrder.id;
      isGatewayOrder = true;
    }

    await prisma.payment.create({
      data: {
        userId,
        purpose: 'wallet_deposit',
        amountPaise,
        currency: 'INR',
        gateway: isGatewayOrder ? 'Razorpay' : 'Demo UPI / Simulated',
        gatewayOrderId: orderId,
        status: 'created'
      }
    });

    return {
      orderId,
      isGatewayOrder,
      mode: isGatewayOrder ? (env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test') : 'demo',
      amount: numAmount,
      amountPaise: Number(amountPaise),
      currency: 'INR',
      keyId: env.RAZORPAY_KEY_ID || 'rzp_test_meritx_demo'
    };
  }

  static async creditReward({ userId, amount, examTitle = 'Competitive Mock Examination', memo = 'Merit Prize Reward' }) {
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) return null;

    const amountPaise = BigInt(Math.round(numAmount * 100));

    return prisma.$transaction(async (tx) => {
      let wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) {
        wallet = await tx.wallet.create({
          data: { userId, balancePaise: BigInt(0), currency: 'INR' }
        });
      }

      const balanceBefore = wallet.balancePaise;
      const balanceAfter = balanceBefore + amountPaise;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balancePaise: balanceAfter }
      });

      const refId = `REW-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const walletTx = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          userId,
          type: 'reward',
          direction: 'credit',
          amountPaise,
          balanceBeforePaise: balanceBefore,
          balanceAfterPaise: balanceAfter,
          status: 'successful',
          referenceId: refId,
          description: `Merit Reward: ${examTitle}`
        }
      });

      await tx.walletLedgerEntry.create({
        data: {
          walletId: wallet.id,
          transactionKey: `LEDGER-${refId}`,
          entryType: 'CREDIT',
          category: 'PRIZE_REWARD',
          amountPaise,
          balanceAfterPaise: balanceAfter,
          memo: `${memo}: ₹${numAmount} for ${examTitle}`
        }
      });

      return {
        success: true,
        rewardAmount: numAmount,
        newBalance: Number(balanceAfter) / 100,
        transaction: walletTx
      };
    });
  }

  static async addMoney({ userId, amount = 500, method = 'UPI / Instant Demo Recharge', metadata = null }) {
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount < 1 || numAmount > 1000) {
      throw new BadRequestError('Deposit amount must be between ₹1 and ₹1,000.');
    }

    const amountPaise = BigInt(Math.round(numAmount * 100));

    return prisma.$transaction(async (tx) => {
      return this._creditDepositInTx(tx, { userId, amountPaise, method, metadata });
    });
  }

  static async _creditDepositInTx(tx, { userId, amountPaise, method, metadata = null }) {
    let wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet) {
      wallet = await tx.wallet.create({
        data: { userId, balancePaise: BigInt(0), currency: 'INR' }
      });
    }

    const balanceBefore = wallet.balancePaise;
    const balanceAfter = balanceBefore + amountPaise;
    const numAmount = Number(amountPaise) / 100;

    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balancePaise: balanceAfter }
    });

    const refId = `DEP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const walletTx = await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        userId,
        type: 'credit',
        direction: 'credit',
        amountPaise,
        balanceBeforePaise: balanceBefore,
        balanceAfterPaise: balanceAfter,
        status: 'successful',
        referenceId: refId,
        description: `Wallet Deposit (${method})`,
        ...(metadata ? { metadata } : {})
      }
    });

    await tx.walletLedgerEntry.create({
      data: {
        walletId: wallet.id,
        transactionKey: `LEDGER-${refId}`,
        entryType: 'CREDIT',
        category: 'DEPOSIT',
        amountPaise,
        balanceAfterPaise: balanceAfter,
        memo: `Wallet Deposit: ₹${numAmount} via ${method}`
      }
    });

    const balanceRs = Number(balanceAfter) / 100;
    return {
      success: true,
      message: `₹${numAmount} successfully added to your wallet!`,
      newBalance: balanceRs,
      reference: refId,
      wallet: {
        availableBalance: balanceRs,
        balance: balanceRs,
        currency: 'INR'
      },
      transaction: {
        id: walletTx.id,
        referenceId: refId,
        amount: numAmount,
        balanceBefore: Number(balanceBefore) / 100,
        balanceAfter: balanceRs,
        createdAt: walletTx.createdAt
      }
    };
  }

  static async captureDeposit({ userId, orderId, paymentId, signature, amount, method }) {
    const orFilters = [];
    if (orderId) orFilters.push({ gatewayOrderId: orderId });
    if (paymentId) orFilters.push({ gatewayPaymentId: paymentId });

    const existingPayment = orFilters.length > 0
      ? await prisma.payment.findFirst({ where: { OR: orFilters } })
      : null;

    if (existingPayment && existingPayment.userId && userId && existingPayment.userId !== userId) {
      throw new BadRequestError('Payment order does not belong to this student account.');
    }

    const targetUserId = userId || existingPayment?.userId;
    if (!targetUserId) {
      throw new BadRequestError('Student user context is required for deposit verification.');
    }

    if (existingPayment && existingPayment.status === 'captured') {
      const currentWallet = await this.getWallet(targetUserId);
      return {
        success: true,
        alreadyProcessed: true,
        message: 'Payment already verified and credited to your wallet.',
        newBalance: currentWallet.balance,
        reference: existingPayment.gatewayPaymentId || existingPayment.gatewayOrderId,
        wallet: {
          availableBalance: currentWallet.availableBalance,
          balance: currentWallet.balance,
          currency: 'INR'
        }
      };
    }

    const resolvedPaise = existingPayment
      ? BigInt(existingPayment.amountPaise)
      : BigInt(Math.round(Number(amount || 0) * 100));

    const numAmount = Number(resolvedPaise) / 100;
    if (isNaN(numAmount) || numAmount < 1 || numAmount > 1000) {
      throw new BadRequestError('Deposit amount must be between ₹1 and ₹1,000.');
    }

    return prisma.$transaction(async (tx) => {
      if (existingPayment) {
        // Atomic conditional status transition prevents concurrent double-crediting
        const updated = await tx.payment.updateMany({
          where: {
            id: existingPayment.id,
            status: { not: 'captured' }
          },
          data: {
            gatewayPaymentId: paymentId || undefined,
            gatewaySignature: signature || undefined,
            status: 'captured',
            verifiedAt: new Date()
          }
        });

        if (updated.count === 0) {
          const wallet = await tx.wallet.findUnique({ where: { userId: targetUserId } });
          const balanceRs = Number(wallet?.balancePaise || 0) / 100;
          return {
            success: true,
            alreadyProcessed: true,
            message: 'Payment already verified and credited to your wallet.',
            newBalance: balanceRs,
            reference: paymentId || existingPayment.gatewayOrderId,
            wallet: {
              availableBalance: balanceRs,
              balance: balanceRs,
              currency: 'INR'
            }
          };
        }
      }

      return this._creditDepositInTx(tx, {
        userId: targetUserId,
        amountPaise: resolvedPaise,
        method: method || (paymentId ? `Razorpay (${paymentId})` : 'UPI Instant'),
        metadata: {
          paymentMethod: method || 'Razorpay',
          gatewayOrderId: orderId || null,
          gatewayPaymentId: paymentId || null
        }
      });
    });
  }

  static async withdrawMoney({ userId, amount, payoutMethod = 'upi', destinationDetails = {} }) {
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      throw new BadRequestError('Withdrawal amount must be a positive number.');
    }

    const amountPaise = BigInt(Math.round(numAmount * 100));

    return prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({ where: { userId } });
      if (!wallet) throw new NotFoundError('Wallet not found.');

      if (wallet.balancePaise < amountPaise) {
        const balanceRs = Number(wallet.balancePaise) / 100;
        throw new BadRequestError(`Cannot withdraw ₹${numAmount}. Available balance is only ₹${balanceRs}.`);
      }

      const balanceBefore = wallet.balancePaise;
      const balanceAfter = balanceBefore - amountPaise;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: {
          balancePaise: balanceAfter,
          totalWithdrawnPaise: wallet.totalWithdrawnPaise + amountPaise
        }
      });

      const refId = `WD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const walletTx = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          userId,
          type: 'withdrawal',
          direction: 'debit',
          amountPaise,
          balanceBeforePaise: balanceBefore,
          balanceAfterPaise: balanceAfter,
          status: 'successful',
          referenceId: refId,
          description: `Withdrawal payout via ${payoutMethod.toUpperCase()}`
        }
      });

      await tx.walletLedgerEntry.create({
        data: {
          walletId: wallet.id,
          transactionKey: `LEDGER-${refId}`,
          entryType: 'DEBIT',
          category: 'WITHDRAWAL',
          amountPaise,
          balanceAfterPaise: balanceAfter,
          memo: `Withdrawal Request: ₹${numAmount}`
        }
      });

      const withdrawal = await tx.withdrawalRequest.create({
        data: {
          userId,
          walletId: wallet.id,
          amountPaise,
          payoutMethod,
          payoutDetails: destinationDetails,
          status: 'approved',
          referenceNumber: refId
        }
      });

      const balanceRs = Number(balanceAfter) / 100;
      return {
        success: true,
        message: `₹${numAmount} successfully withdrawn to your ${payoutMethod.toUpperCase()} destination.`,
        newBalance: balanceRs,
        transaction: walletTx,
        withdrawal
      };
    });
  }

  static async getWithdrawals(userId) {
    const list = await prisma.withdrawalRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });

    return list.map((w) => ({
      id: w.id,
      referenceNumber: w.referenceNumber,
      amount: Number(w.amountPaise) / 100,
      payoutMethod: w.payoutMethod,
      payoutDetails: w.payoutDetails,
      status: w.status,
      createdAt: w.createdAt
    }));
  }
}
