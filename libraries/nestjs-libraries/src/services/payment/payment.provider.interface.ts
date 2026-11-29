import { HttpException, Injectable } from '@nestjs/common';
import { Organization } from '@prisma/client';
import { BillingSubscribeDto } from '@gitroom/nestjs-libraries/dtos/billing/billing.subscribe.dto';
import { AdminApplyCouponDto } from '@gitroom/nestjs-libraries/dtos/billing/admin.apply.coupon.dto';
import {
  PaidSubscriptionTier,
  PrepaidPeriodMonths,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';

export type PaymentPlatform = 'web' | 'mobile';

// recurring: the provider renews and tells us through webhooks (Stripe, stores)
// prepaid: the user pays a fixed period upfront, access ends at expiresAt
export type PaymentBillingMode = 'recurring' | 'prepaid';

export interface PrepaidInitiateInput {
  paymentId: string;
  transactionUuid: string;
  organizationId: string;
  userId: string;
  tier: PaidSubscriptionTier;
  periodMonths: PrepaidPeriodMonths;
  amountNpr: number;
  customerName?: string;
  customerEmail?: string;
  callbackSuccessUrl: string;
  callbackFailureUrl: string;
}

export type PrepaidInitiateResult =
  | {
      type: 'redirect';
      redirectUrl: string;
      providerReference?: string;
      expiresAt?: string;
    }
  | {
      type: 'form_post';
      actionUrl: string;
      method: 'POST';
      fields: Record<string, string>;
      providerReference?: string;
    };

export interface PrepaidCallbackInput {
  outcome: 'success' | 'failure';
  query: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
}

// What the browser redirect claims. Never trusted for granting, it only tells
// us which payment to verify server side.
export interface PrepaidParsedCallback {
  valid: boolean;
  lookupKey?: {
    transactionUuid?: string;
    providerReference?: string;
  };
  reportedStatus?: string;
  reportedAmountNpr?: number;
  providerTransactionId?: string;
  rawPayload?: unknown;
  reason?: string;
}

export interface PrepaidVerificationTarget {
  transactionUuid: string;
  providerReference: string | null;
  amountNpr: number;
}

export type PrepaidVerificationStatus =
  | 'COMPLETED'
  | 'PENDING'
  | 'FAILED'
  | 'CANCELED'
  | 'REFUNDED'
  | 'AMBIGUOUS';

export interface PrepaidVerificationResult {
  status: PrepaidVerificationStatus;
  verifiedAmountNpr?: number;
  providerTransactionId?: string;
  rawResponse?: unknown;
  reason?: string;
}

// One row of the billing history, in a provider neutral shape
export interface PaymentInvoice {
  id: string;
  number: string | null;
  // pricing key and MONTHLY / YEARLY the invoice was for, when the provider knows it
  tier: string | null;
  period: string | null;
  description: string | null;
  // minor units (cents)
  amount: number;
  currency: string;
  // unix seconds
  created: number;
  periodEnd: number;
  status: 'paid' | 'pending' | 'failed' | 'void';
  downloadUrl: string | null;
  viewUrl: string | null;
}

// Every billing use-case goes through this contract. Webhooks and `platform`
// are mandatory; everything else has a default that says "not supported on
// this platform" so a provider only implements what its platform offers
// (e.g. app stores have no hosted checkout / portal / coupons).
export abstract class PaymentProviderAbstract {
  // Where the subscription is bought / managed. An organization can only be
  // subscribed on one platform at a time, the other platform is blocked.
  abstract platform: PaymentPlatform;

  readonly billingMode: PaymentBillingMode = 'recurring';

  // Prepaid providers are only offered when their credentials are set
  isConfigured(): boolean {
    return true;
  }

  // Turn the raw webhook request into a trusted event (throw on bad signature / secret)
  abstract validateWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): Promise<any> | any;

  // Apply a validated webhook event to our subscriptions
  abstract processWebhook(event: any): Promise<any>;

  protected notSupported(): never {
    throw new HttpException(
      `This action is not supported on ${this.platform}`,
      400
    );
  }

  // --- subscription lifecycle -------------------------------------------

  // Client initiated re-check of the organization subscription against the
  // provider (mobile app after purchase / restore)
  async syncSubscription(organizationId: string): Promise<{ active: boolean }> {
    return this.notSupported();
  }

  // Hosted checkout page
  async subscribe(
    uniqueId: string,
    organizationId: string,
    userId: string,
    body: BillingSubscribeDto,
    allowTrial: boolean
  ): Promise<any> {
    return this.notSupported();
  }

  // Embedded checkout (client secret rendered inside our page)
  async embedded(
    uniqueId: string,
    organizationId: string,
    userId: string,
    body: BillingSubscribeDto,
    allowTrial: boolean
  ): Promise<any> {
    return this.notSupported();
  }

  // Price difference preview when switching plans
  async prorate(
    organizationId: string,
    body: BillingSubscribeDto
  ): Promise<any> {
    return this.notSupported();
  }

  // Set (cancel true) or remove (cancel false) cancel-at-period-end; toggles when cancel is not given
  async setToCancel(organizationId: string, cancel?: boolean): Promise<any> {
    return this.notSupported();
  }

  // Cancel everything right now (account deletion). Must not throw when the
  // provider has nothing to cancel server side.
  async cancelAllSubscriptions(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  // Self-service portal (payment method / invoices)
  async portalLink(organizationId: string): Promise<{ url: string }> {
    return this.notSupported();
  }

  // Billing history (invoices) of the organization
  async getInvoices(organizationId: string): Promise<PaymentInvoice[]> {
    return this.notSupported();
  }

  // Unix seconds of the next charge (the trial end while trialing), null when unknown
  async getRenewalDate(
    organizationId: string
  ): Promise<{ renewsAt: number | null; trialing: boolean }> {
    return { renewsAt: null, trialing: false };
  }

  // Post-checkout poll: is this subscription id active for the org
  async checkSubscription(
    organizationId: string,
    subscriptionId: string
  ): Promise<any> {
    return this.notSupported();
  }

  // Available plans / prices
  async getPackages(): Promise<any> {
    return this.notSupported();
  }

  // --- prepaid periods ----------------------------------------------------

  // Create the checkout for one prepaid period (redirect or auto-submitted form)
  async initiatePrepaidPayment(
    input: PrepaidInitiateInput
  ): Promise<PrepaidInitiateResult> {
    return this.notSupported();
  }

  // Read the browser redirect back from the provider. Must never throw.
  async parseCallback(
    input: PrepaidCallbackInput
  ): Promise<PrepaidParsedCallback> {
    return { valid: false, reason: 'Callbacks not supported by this provider' };
  }

  // Server to server status check of a payment. Must never throw.
  async verifyPrepaidPayment(
    payment: PrepaidVerificationTarget
  ): Promise<PrepaidVerificationResult> {
    return {
      status: 'FAILED',
      reason: 'Prepaid verification not supported by this provider',
    };
  }

  // --- trial & discounts --------------------------------------------------

  async finishTrial(organization: Organization): Promise<any> {
    return this.notSupported();
  }

  async checkDiscount(organization: Organization): Promise<boolean> {
    return false;
  }

  async applyDiscount(organization: Organization): Promise<any> {
    return this.notSupported();
  }

  async lifetimeDeal(organizationId: string, code: string): Promise<any> {
    return this.notSupported();
  }

  // --- admin --------------------------------------------------------------

  async getCharges(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  async refundCharges(
    organizationId: string,
    chargeIds: string[]
  ): Promise<any> {
    return this.notSupported();
  }

  async cancelSubscription(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  async getCouponInfo(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  async applyCoupon(
    organizationId: string,
    body: AdminApplyCouponDto
  ): Promise<any> {
    return this.notSupported();
  }

  async cancelCoupon(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  async chatbaseRefundPreview(organizationId: string): Promise<any> {
    return this.notSupported();
  }

  async chatbaseRefund(
    organizationId: string
  ): Promise<{ refunded: boolean; amount?: number; currency?: string }> {
    return this.notSupported();
  }

  // After a login swap, keep the provider's customer email in sync (no-op by default)
  async syncCustomerEmailsAfterSwitch(
    accounts: { id: string; email: string }[]
  ): Promise<void> {}
}

export interface PaymentProviderParams {
  provider: string;
}

export function PaymentProvider(params: PaymentProviderParams) {
  return function (target: any) {
    Injectable()(target);

    const existingMetadata =
      Reflect.getMetadata('payment-provider', PaymentProviderAbstract) || [];

    existingMetadata.push({ target, provider: params.provider });

    Reflect.defineMetadata(
      'payment-provider',
      existingMetadata,
      PaymentProviderAbstract
    );
  };
}
