import { HttpException, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { getBrand } from '@gitroom/helpers/configuration/brand';
import { PrepaidPaymentRepository } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.repository';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { NotificationService } from '@gitroom/nestjs-libraries/database/prisma/notifications/notification.service';
import { OrganizationService } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service';
import {
  getPrepaidPriceNpr,
  PaidSubscriptionTier,
  PrepaidPeriodMonths,
  pricing,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import {
  PaymentInvoice,
  PaymentProviderAbstract,
  PrepaidCallbackInput,
  PrepaidVerificationResult,
  PrepaidVerificationStatus,
} from '@gitroom/nestjs-libraries/services/payment/payment.provider.interface';

dayjs.extend(utc);

export type PrepaidPaymentForVerification = NonNullable<
  Awaited<ReturnType<PrepaidPaymentRepository['getPaymentByTransactionUuid']>>
>;

export interface PrepaidVerifyResult {
  status: PrepaidVerificationStatus;
  granted: boolean;
  alreadyGranted?: boolean;
  tier?: PaidSubscriptionTier;
  expiresAt?: Date | null;
  failureReason?: string | null;
}

export type PrepaidRedirectStatus =
  | 'success'
  | 'pending'
  | 'canceled'
  | 'failed';

const trimUrl = (url?: string) => (url || '').replace(/\/+$/, '');

// Verification responses are kept for support, bounded so a misbehaving
// provider can't bloat the row
const serialize = (value: unknown) => {
  if (value === undefined || value === null) {
    return null;
  }
  try {
    return JSON.stringify(value).slice(0, 4000);
  } catch (err) {
    return null;
  }
};

@Injectable()
export class PrepaidPaymentService {
  constructor(
    private _prepaidPaymentRepository: PrepaidPaymentRepository,
    private _subscriptionService: SubscriptionService,
    private _notificationService: NotificationService,
    private _organizationService: OrganizationService
  ) {}

  listPayments(organizationId: string) {
    return this._prepaidPaymentRepository.listPayments(organizationId);
  }

  getOrganizationPayment(organizationId: string, transactionUuid: string) {
    return this._prepaidPaymentRepository.getOrganizationPayment(
      organizationId,
      transactionUuid
    );
  }

  async initiatePayment(
    providerName: string,
    provider: PaymentProviderAbstract,
    organizationId: string,
    user: { id: string; email?: string; name?: string | null },
    tier: PaidSubscriptionTier,
    periodMonths: PrepaidPeriodMonths
  ) {
    // Always priced server side, the client only picks tier and period
    const amountNpr = getPrepaidPriceNpr(tier, periodMonths);
    const payment = await this._prepaidPaymentRepository.createPayment({
      organizationId,
      userId: user.id,
      provider: providerName,
      transactionUuid: randomUUID(),
      tier,
      periodMonths,
      amountNpr,
    });

    const callback = `${trimUrl(
      process.env.NEXT_PUBLIC_BACKEND_URL
    )}/payment/${providerName}/callback`;

    try {
      const checkout = await provider.initiatePrepaidPayment({
        paymentId: payment.id,
        transactionUuid: payment.transactionUuid,
        organizationId,
        userId: user.id,
        tier,
        periodMonths,
        amountNpr,
        customerName: user.name || undefined,
        customerEmail: user.email || undefined,
        callbackSuccessUrl: `${callback}/success`,
        callbackFailureUrl: `${callback}/failure`,
      });

      if (checkout.providerReference) {
        await this._prepaidPaymentRepository.setProviderReference(
          payment.id,
          checkout.providerReference
        );
      }

      return {
        paymentId: payment.id,
        transactionUuid: payment.transactionUuid,
        provider: providerName,
        amountNpr,
        currency: 'NPR',
        tier,
        periodMonths,
        checkout,
      };
    } catch (err) {
      console.error('prepaid_initiate_failed', {
        provider: providerName,
        paymentId: payment.id,
        organizationId,
        error: (err as Error)?.message,
      });
      try {
        await this._prepaidPaymentRepository.updatePendingStatus(
          payment.id,
          'FAILED',
          'INITIATE_FAILED',
          null
        );
      } catch (e) {}
      throw new HttpException(
        'Could not start the payment, please try again',
        502
      );
    }
  }

  // Browser redirect back from the provider. Never throws: it only tells us
  // which payment to verify, the grant is decided by the server side check.
  async handleCallback(
    providerName: string,
    provider: PaymentProviderAbstract,
    input: PrepaidCallbackInput
  ): Promise<{ status: PrepaidRedirectStatus; transactionUuid?: string }> {
    try {
      const parsed = await provider.parseCallback(input);
      if (!parsed.valid || !parsed.lookupKey) {
        console.warn('prepaid_callback_invalid', {
          provider: providerName,
          reason: parsed.reason,
        });
        return { status: 'failed' };
      }

      const { providerReference, transactionUuid } = parsed.lookupKey;
      const payment = providerReference
        ? await this._prepaidPaymentRepository.getPaymentByProviderReference(
            providerReference
          )
        : transactionUuid
        ? await this._prepaidPaymentRepository.getPaymentByTransactionUuid(
            transactionUuid
          )
        : null;

      if (
        !payment ||
        payment.provider !== providerName ||
        (transactionUuid && payment.transactionUuid !== transactionUuid)
      ) {
        console.warn('prepaid_callback_unknown_payment', {
          provider: providerName,
          transactionUuid,
        });
        return { status: 'failed' };
      }

      // A failure redirect is still verified: a paid order is granted, an
      // unpaid one is reported as canceled
      const result = await this.verifyAndGrant(provider, payment);
      // Paid but blocked by a recurring / lifetime plan, never a success
      if (result.failureReason === 'CONFLICTING_ACTIVE_SUBSCRIPTION') {
        return { status: 'failed', transactionUuid: payment.transactionUuid };
      }

      const status = this.redirectStatus(result.status);
      return {
        status:
          input.outcome === 'failure' && status === 'failed'
            ? 'canceled'
            : status,
        transactionUuid: payment.transactionUuid,
      };
    } catch (err) {
      console.error('prepaid_callback_failed', {
        provider: providerName,
        error: (err as Error)?.message,
      });
      return { status: 'failed' };
    }
  }

  redirectStatus(status: PrepaidVerificationStatus): PrepaidRedirectStatus {
    switch (status) {
      case 'COMPLETED':
        return 'success';
      case 'PENDING':
      case 'AMBIGUOUS':
        return 'pending';
      case 'CANCELED':
        return 'canceled';
      default:
        return 'failed';
    }
  }

  // Server side verification + idempotent grant, shared by the callback and
  // the manual verify endpoint. Never throws.
  async verifyAndGrant(
    provider: PaymentProviderAbstract,
    payment: PrepaidPaymentForVerification
  ): Promise<PrepaidVerifyResult> {
    const context = {
      provider: payment.provider,
      paymentId: payment.id,
      transactionUuid: payment.transactionUuid,
      organizationId: payment.organizationId,
    };

    try {
      if (payment.grantedAt) {
        return {
          status: 'COMPLETED',
          granted: false,
          alreadyGranted: true,
          tier: payment.tier,
        };
      }

      let verification: PrepaidVerificationResult;
      try {
        verification = await provider.verifyPrepaidPayment({
          transactionUuid: payment.transactionUuid,
          providerReference: payment.providerReference,
          amountNpr: payment.amountNpr,
        });
      } catch (err) {
        console.error('prepaid_verify_failed', {
          ...context,
          error: (err as Error)?.message,
        });
        verification = { status: 'PENDING', reason: 'verification_failed' };
      }

      // Providers already compare the amount, checked again here so a
      // provider bug can never grant an underpaid period
      if (
        verification.status === 'COMPLETED' &&
        verification.verifiedAmountNpr !== undefined &&
        verification.verifiedAmountNpr !== payment.amountNpr
      ) {
        verification = {
          ...verification,
          status: 'FAILED',
          reason: 'AMOUNT_MISMATCH',
        };
      }

      const raw = serialize(verification.rawResponse);

      if (verification.status !== 'COMPLETED') {
        await this._prepaidPaymentRepository.updatePendingStatus(
          payment.id,
          verification.status,
          verification.reason || null,
          raw
        );
        return {
          status: verification.status,
          granted: false,
          tier: payment.tier,
          failureReason: verification.reason || null,
        };
      }

      const grant = await this._prepaidPaymentRepository.grantPayment(
        payment,
        verification.providerTransactionId || null,
        raw
      );

      if (grant.status === 'already_granted') {
        return {
          status: 'COMPLETED',
          granted: false,
          alreadyGranted: true,
          tier: payment.tier,
        };
      }

      if (grant.status === 'conflict') {
        console.error('prepaid_grant_conflicting_subscription', {
          ...context,
          existingProvider: grant.existingProvider,
        });
        return {
          status: 'COMPLETED',
          granted: false,
          tier: payment.tier,
          failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
        };
      }

      // A recurring provider can still deliver an event for its old row
      // after this grant replaced it, see the PR known behaviour
      if (grant.replacedRecurringProvider) {
        console.warn('prepaid_grant_replaced_recurring_subscription', {
          ...context,
          replacedProvider: grant.replacedRecurringProvider,
        });
      }

      if (grant.lowerTierConvertedDays !== null) {
        const log = {
          ...context,
          paidTier: payment.tier,
          currentTier: grant.tier,
          convertedDays: grant.lowerTierConvertedDays,
          periodEnd: grant.periodEnd,
        };
        if (grant.lowerTierConvertedDays) {
          console.log('prepaid_grant_lower_tier_converted', log);
        } else {
          console.warn('prepaid_grant_lower_tier_converted_to_zero_days', log);
        }
      }

      try {
        await this._subscriptionService.applySubscriptionChangeByOrg(
          payment.organizationId,
          grant.previousTier,
          grant.previousTotalChannels,
          grant.tier,
          pricing[grant.tier].channel!
        );
      } catch (err) {
        console.error('prepaid_grant_apply_failed', {
          ...context,
          error: (err as Error)?.message,
        });
      }

      const until = dayjs.utc(grant.periodEnd).format('D MMM, YYYY');
      await this.notifyAdmins(
        payment.organizationId,
        `Your ${getBrand().name} payment was received`,
        grant.lowerTierConvertedDays === null
          ? `Thank you! Your ${grant.tier} plan is active until ${until} (UTC).`
          : `Thank you! Your ${
              payment.tier
            } payment was added to your current ${grant.tier} plan as ${
              grant.lowerTierConvertedDays
            } extra day${
              grant.lowerTierConvertedDays === 1 ? '' : 's'
            }. It is active until ${until} (UTC).`
      );

      return {
        status: 'COMPLETED',
        granted: true,
        tier: grant.tier,
        expiresAt: grant.periodEnd,
      };
    } catch (err) {
      // The grant transaction rolled back, grantedAt is still null so the
      // payment can be verified again
      console.error('prepaid_grant_failed', {
        ...context,
        code: (err as { code?: string })?.code,
        error: (err as Error)?.message,
      });
      return {
        status: 'PENDING',
        granted: false,
        tier: payment.tier,
        failureReason: 'GRANT_FAILED',
      };
    }
  }

  // Paid prepaid periods of the organization, whatever wallet paid them
  async getInvoices(organizationId: string): Promise<PaymentInvoice[]> {
    const payments = await this._prepaidPaymentRepository.listPayments(
      organizationId
    );

    return payments
      .filter((p) => !!p.grantedAt || p.status === 'REFUNDED')
      .map((p) => ({
        id: p.id,
        number: p.transactionUuid,
        tier: p.tier,
        period: `${p.periodMonths}M`,
        description: `${getBrand().name} ${p.tier} (${p.periodMonths} month${
          p.periodMonths > 1 ? 's' : ''
        }, ${p.provider})`,
        amount: p.amountNpr * 100,
        currency: 'npr',
        created: dayjs(p.createdAt).unix(),
        periodEnd: p.periodEnd ? dayjs(p.periodEnd).unix() : 0,
        status: p.status === 'REFUNDED' ? ('void' as const) : ('paid' as const),
        downloadUrl: null,
        viewUrl: null,
      }));
  }

  async getRenewalDate(organizationId: string, providerName: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    if (subscription?.provider !== providerName || !subscription.expiresAt) {
      return { renewsAt: null, trialing: false };
    }

    return { renewsAt: dayjs(subscription.expiresAt).unix(), trialing: false };
  }

  // --- expiry & reminders (orchestrator) ---------------------------------

  private reminderMilestones() {
    const parsed = (process.env.PREPAID_REMINDER_DAYS || '7,3,1')
      .split(',')
      .map((p) => +p.trim())
      .filter((p) => Number.isInteger(p) && p > 0);

    return (parsed.length ? [...new Set(parsed)] : [7, 3, 1]).sort(
      (a, b) => b - a
    );
  }

  async processRenewalReminders() {
    const milestones = this.reminderMilestones();
    const subscriptions =
      await this._prepaidPaymentRepository.getPrepaidSubscriptionsExpiringWithin(
        milestones[0]
      );

    let sent = 0;
    for (const subscription of subscriptions) {
      try {
        const now = dayjs();
        const daysRemaining = Math.ceil(
          dayjs(subscription.expiresAt!).diff(now, 'hour', true) / 24
        );

        // The smallest milestone reached that wasn't sent yet in this period
        const milestone = [...milestones]
          .reverse()
          .find(
            (m) =>
              daysRemaining <= m &&
              (subscription.lastReminderDaysSent === null ||
                m < subscription.lastReminderDaysSent)
          );

        if (!milestone) {
          continue;
        }

        const { count } =
          await this._prepaidPaymentRepository.claimReminderMilestone(
            subscription.id,
            subscription.lastReminderDaysSent,
            subscription.expiresAt!,
            milestone
          );

        if (!count) {
          continue;
        }

        await this.notifyAdmins(
          subscription.organizationId,
          `Your ${getBrand().name} plan expires in ${daysRemaining} day${
            daysRemaining > 1 ? 's' : ''
          }`,
          `Your ${subscription.subscriptionTier} plan expires on ${dayjs
            .utc(subscription.expiresAt!)
            .format(
              'D MMM, YYYY HH:mm'
            )} (UTC). Renew it from the <a href="${trimUrl(
            process.env.FRONTEND_URL
          )}/billing">Billing page</a> to keep your channels running.`
        );
        sent++;
      } catch (err) {
        console.error('prepaid_reminder_failed', {
          subscriptionId: subscription.id,
          organizationId: subscription.organizationId,
          error: (err as Error)?.message,
        });
      }
    }

    return { sent };
  }

  // Same teardown as a lapsed Stripe / store subscription. Never throws.
  async expireSubscription(subscription: {
    id: string;
    organizationId: string;
    subscriptionTier: PaidSubscriptionTier;
    totalChannels: number;
  }) {
    try {
      const expired = await this._subscriptionService.expirePrepaidSubscription(
        subscription
      );
      if (!expired) {
        return false;
      }

      await this.notifyAdmins(
        subscription.organizationId,
        `Your ${getBrand().name} plan has expired`,
        `Your ${
          subscription.subscriptionTier
        } plan has expired and your channels were paused. Renew it from the <a href="${trimUrl(
          process.env.FRONTEND_URL
        )}/billing">Billing page</a> to continue posting.`
      );
      return true;
    } catch (err) {
      console.error('prepaid_expire_failed', {
        subscriptionId: subscription.id,
        organizationId: subscription.organizationId,
        error: (err as Error)?.message,
      });
      return false;
    }
  }

  async expireLapsedSubscriptions() {
    let expired = 0;
    // Batches of 100; rows that fail stay and are retried on the next sweep
    for (let batch = 0; batch < 50; batch++) {
      const subscriptions =
        await this._prepaidPaymentRepository.getExpiredPrepaidSubscriptions();
      if (!subscriptions.length) {
        break;
      }

      let progressed = 0;
      for (const subscription of subscriptions) {
        if (await this.expireSubscription(subscription)) {
          progressed++;
        }
      }

      expired += progressed;
      if (!progressed || subscriptions.length < 100) {
        break;
      }
    }

    return { expired };
  }

  // In-app notification + email to the organization admins. Never throws.
  private async notifyAdmins(
    organizationId: string,
    subject: string,
    message: string
  ) {
    try {
      await this._notificationService.inAppNotification(
        organizationId,
        subject,
        message,
        false
      );
    } catch (err) {
      console.error('prepaid_notification_failed', {
        organizationId,
        error: (err as Error)?.message,
      });
    }

    try {
      const team = await this._organizationService.getTeam(organizationId);
      for (const member of team?.users || []) {
        if (member.role !== 'SUPERADMIN' && member.role !== 'ADMIN') {
          continue;
        }
        try {
          await this._notificationService.sendEmail(
            member.user.email,
            subject,
            message
          );
        } catch (err) {
          console.error('prepaid_email_failed', {
            organizationId,
            error: (err as Error)?.message,
          });
        }
      }
    } catch (err) {
      console.error('prepaid_email_failed', {
        organizationId,
        error: (err as Error)?.message,
      });
    }
  }
}
