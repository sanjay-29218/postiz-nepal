import { HttpException, Injectable } from '@nestjs/common';
import { PaymentProviderManager } from '@gitroom/nestjs-libraries/services/payment/payment.provider.manager';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { PaymentPlatform } from '@gitroom/nestjs-libraries/services/payment/payment.provider.interface';
import { PrepaidPaymentService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.service';
import {
  getAllPrepaidPricesNpr,
  PAID_SUBSCRIPTION_TIERS,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { PrepaidInitiateDto } from '@gitroom/nestjs-libraries/dtos/billing/prepaid.initiate.dto';
import dayjs from 'dayjs';

@Injectable()
export class PaymentService {
  constructor(
    private _paymentProviderManager: PaymentProviderManager,
    private _subscriptionService: SubscriptionService,
    private _prepaidPaymentService: PrepaidPaymentService
  ) {}

  async webhook(
    provider: string,
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ) {
    const paymentProvider = this._paymentProviderManager.getProvider(provider);
    const event = await paymentProvider.validateWebhook(rawBody, headers);
    return paymentProvider.processWebhook(event);
  }

  syncSubscription(provider: string, organizationId: string) {
    return this._paymentProviderManager
      .getProvider(provider)
      .syncSubscription(organizationId);
  }

  getDefaultProvider(platform: PaymentPlatform) {
    return this._paymentProviderManager.getDefaultProvider(platform).provider;
  }

  getDefaultProviderName(platform: PaymentPlatform) {
    return this._paymentProviderManager.getDefaultProvider(platform).name;
  }

  // Subscription row + the platform (web / mobile) of the provider that owns it,
  // so clients can tell the user where to manage the subscription.
  async getSubscription(organizationId: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );
    if (!subscription) {
      return null;
    }

    // A dangling provider name (provider removed from the build) must not
    // break reading the subscription
    let platform: PaymentPlatform | undefined;
    try {
      platform = this._paymentProviderManager.getProvider(
        subscription.provider
      ).platform;
    } catch (err) {
      platform = undefined;
    }

    return {
      ...subscription,
      platform,
    };
  }

  // The provider that handles billing actions for this organization on the
  // given platform: the one owning the current subscription, otherwise the
  // platform default. Throws when the subscription lives on another platform.
  async getProviderForOrganization(
    organizationId: string,
    platform: PaymentPlatform
  ) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    if (!subscription) {
      return this._paymentProviderManager.getDefaultProvider(platform).provider;
    }

    const current = this._paymentProviderManager.getProvider(
      subscription.provider
    );
    if (current.platform !== platform) {
      throw new HttpException(
        `Your subscription is managed on ${current.platform}, please use ${current.platform} to manage it`,
        400
      );
    }

    return current;
  }

  // An organization subscribed through one provider cannot checkout, sync or
  // manage the subscription through another one.
  async assertCanUseProvider(organizationId: string, provider: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    if (!subscription || subscription.provider === provider) {
      return;
    }

    const current = this._paymentProviderManager.getProvider(
      subscription.provider
    );
    const requested = this._paymentProviderManager.getProvider(provider);

    throw new HttpException(
      current.platform !== requested.platform
        ? `Your subscription is managed on ${current.platform}, please use ${current.platform} to manage it`
        : `Your subscription is managed by ${subscription.provider}`,
      400
    );
  }

  // Account deletion: the provider owning the org's subscription, or - when
  // there is no row (missed webhook, cleaned up) - every provider, so nothing
  // keeps charging a deleted account. Providers no-op when they own nothing.
  async cancelAllSubscriptions(organizationId: string) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    if (subscription) {
      return this._paymentProviderManager
        .getProvider(subscription.provider)
        .cancelAllSubscriptions(organizationId);
    }

    for (const { provider } of this._paymentProviderManager.getProviders()) {
      await provider.cancelAllSubscriptions(organizationId);
    }
  }

  async syncCustomerEmailsAfterSwitch(
    accounts: { id: string; email: string }[]
  ) {
    for (const { provider } of this._paymentProviderManager.getProviders()) {
      await provider.syncCustomerEmailsAfterSwitch(accounts);
    }
  }

  // --- prepaid periods ----------------------------------------------------

  getPrepaidPlans() {
    return {
      providers: this._paymentProviderManager
        .getPrepaidProviders()
        .map((p) => p.name),
      currency: 'NPR',
      plans: getAllPrepaidPricesNpr(),
    };
  }

  private getPrepaidProvider(name: string) {
    return this._paymentProviderManager
      .getPrepaidProviders()
      .find((p) => p.name === name)?.provider;
  }

  // Prepaid periods can be extended / upgraded with any prepaid provider, but
  // never stacked on a recurring or lifetime subscription. Downgrades wait for
  // the current period to end.
  private async assertCanBuyPrepaid(
    organizationId: string,
    tier: PrepaidInitiateDto['billing']
  ) {
    const subscription =
      await this._subscriptionService.getSubscriptionByOrganizationId(
        organizationId
      );

    if (!subscription) {
      return;
    }

    if (subscription.isLifetime) {
      throw new HttpException('You already have a lifetime plan', 400);
    }

    let billingMode: string | undefined;
    try {
      billingMode = this._paymentProviderManager.getProvider(
        subscription.provider
      ).billingMode;
    } catch (err) {
      billingMode = undefined;
    }

    if (billingMode !== 'prepaid' || !subscription.expiresAt) {
      throw new HttpException(
        `Your subscription is managed by ${subscription.provider}`,
        400
      );
    }

    if (
      PAID_SUBSCRIPTION_TIERS.indexOf(tier) <
      PAID_SUBSCRIPTION_TIERS.indexOf(subscription.subscriptionTier)
    ) {
      throw new HttpException(
        `You can switch to a lower plan after your current plan ends on ${dayjs(
          subscription.expiresAt
        ).format('D MMM, YYYY')}`,
        400
      );
    }
  }

  async initiatePrepaidPayment(
    organizationId: string,
    user: { id: string; email?: string; name?: string | null },
    body: PrepaidInitiateDto
  ) {
    const provider = this.getPrepaidProvider(body.provider);
    if (!provider) {
      throw new HttpException('Provider is not configured', 400);
    }

    await this.assertCanBuyPrepaid(organizationId, body.billing);

    return this._prepaidPaymentService.initiatePayment(
      body.provider,
      provider,
      organizationId,
      user,
      body.billing,
      body.periodMonths
    );
  }

  // Browser redirect back from a prepaid provider. Never throws, always
  // returns a url on our own frontend.
  async handlePrepaidCallback(
    providerName: string,
    outcome: string,
    query: Record<string, unknown>,
    headers: Record<string, string | string[] | undefined>
  ) {
    const params = new URLSearchParams({ payment: 'failed' });
    const provider = this.getPrepaidProviderSafe(providerName);

    if (provider && (outcome === 'success' || outcome === 'failure')) {
      const result = await this._prepaidPaymentService.handleCallback(
        providerName,
        provider,
        { outcome, query: query || {}, headers: headers || {} }
      );
      params.set('payment', result.status);
      params.set('provider', providerName);
      if (result.transactionUuid) {
        params.set('tx', result.transactionUuid);
      }
    }

    return `${(process.env.FRONTEND_URL || '').replace(
      /\/+$/,
      ''
    )}/billing?${params.toString()}`;
  }

  private getPrepaidProviderSafe(name: string) {
    try {
      return this.getPrepaidProvider(name);
    } catch (err) {
      return undefined;
    }
  }

  async verifyPrepaidPayment(organizationId: string, transactionUuid: string) {
    const payment = await this._prepaidPaymentService.getOrganizationPayment(
      organizationId,
      transactionUuid
    );

    if (!payment) {
      throw new HttpException('Payment not found', 404);
    }

    const provider = this.getPrepaidProvider(payment.provider);
    if (!provider) {
      return {
        status: payment.status,
        granted: false,
        tier: payment.tier,
        failureReason: 'Provider is not configured',
      };
    }

    const result = await this._prepaidPaymentService.verifyAndGrant(
      provider,
      payment
    );

    return {
      status: result.status,
      granted: result.granted,
      tier: result.tier,
      expiresAt: result.expiresAt || null,
      failureReason: result.failureReason || null,
    };
  }

  listPrepaidPayments(organizationId: string) {
    return this._prepaidPaymentService.listPayments(organizationId);
  }

  // A prepaid period that lapsed but wasn't swept yet still holds the
  // subscription row, so a recurring checkout would be skipped by its
  // provider. Lapse it now with the same teardown the sweep runs. Never throws.
  async expireLapsedPrepaidSubscription(organizationId: string) {
    try {
      const subscription =
        await this._subscriptionService.getSubscriptionByOrgId(organizationId);

      if (
        !subscription?.expiresAt ||
        subscription.isLifetime ||
        subscription.expiresAt > new Date() ||
        this._paymentProviderManager.getProvider(subscription.provider)
          .billingMode !== 'prepaid'
      ) {
        return;
      }

      await this._prepaidPaymentService.expireSubscription(subscription);
    } catch (err) {
      console.error('prepaid_expire_before_checkout_failed', {
        organizationId,
        error: (err as Error)?.message,
      });
    }
  }
}
