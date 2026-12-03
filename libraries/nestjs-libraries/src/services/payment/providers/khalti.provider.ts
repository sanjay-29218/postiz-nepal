import { HttpException } from '@nestjs/common';
import {
  PaymentBillingMode,
  PaymentPlatform,
  PaymentProvider,
  PaymentProviderAbstract,
  PrepaidCallbackInput,
  PrepaidInitiateInput,
  PrepaidInitiateResult,
  PrepaidParsedCallback,
  PrepaidVerificationResult,
  PrepaidVerificationTarget,
} from '@gitroom/nestjs-libraries/services/payment/payment.provider.interface';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { PrepaidPaymentService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.service';
import { KHALTI_PROVIDER } from '@gitroom/nestjs-libraries/services/payment/payment.providers';
import { getBrand } from '@gitroom/helpers/configuration/brand';

// Khalti KPG-2: server side initiate returns a hosted payment url and a pidx,
// the browser comes back to return_url and the lookup API decides the grant.
// Amounts are integer paisa.
@PaymentProvider({ provider: KHALTI_PROVIDER })
export class KhaltiProvider extends PaymentProviderAbstract {
  platform: PaymentPlatform = 'web';
  override readonly billingMode: PaymentBillingMode = 'prepaid';

  constructor(
    private _subscriptionService: SubscriptionService,
    private _prepaidPaymentService: PrepaidPaymentService
  ) {
    super();
  }

  override isConfigured() {
    return !!process.env.KHALTI_SECRET_KEY;
  }

  private baseUrl() {
    return process.env.KHALTI_ENV === 'production'
      ? 'https://khalti.com/api/v2'
      : 'https://dev.khalti.com/api/v2';
  }

  private headers() {
    return {
      Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
      'Content-Type': 'application/json',
    };
  }

  // Khalti has no signed webhook, only the return_url redirect + lookup API
  validateWebhook(): any {
    throw new HttpException('Khalti does not send webhooks', 400);
  }

  async processWebhook() {
    return { ok: true };
  }

  override async initiatePrepaidPayment(
    input: PrepaidInitiateInput
  ): Promise<PrepaidInitiateResult> {
    if (!this.isConfigured()) {
      throw new HttpException('Khalti is not configured', 400);
    }

    const customerInfo = {
      ...(input.customerName ? { name: input.customerName } : {}),
      ...(input.customerEmail ? { email: input.customerEmail } : {}),
    };

    const res = await fetch(`${this.baseUrl()}/epayment/initiate/`, {
      method: 'POST',
      headers: this.headers(),
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        return_url: input.callbackSuccessUrl,
        website_url: (process.env.FRONTEND_URL || '').replace(/\/+$/, ''),
        amount: input.amountNpr * 100,
        purchase_order_id: input.transactionUuid,
        purchase_order_name: `${getBrand().name} ${input.tier} (${input.periodMonths}M)`,
        ...(Object.keys(customerInfo).length
          ? { customer_info: customerInfo }
          : {}),
      }),
    });

    const body = await res.json().catch(() => null);
    if (
      res.status !== 200 ||
      typeof body?.pidx !== 'string' ||
      !body.pidx ||
      typeof body?.payment_url !== 'string' ||
      !body.payment_url.startsWith('https://')
    ) {
      throw new HttpException(
        `Khalti initiate failed (${res.status})`,
        res.status >= 500 ? 502 : 400
      );
    }

    return {
      type: 'redirect',
      redirectUrl: body.payment_url,
      providerReference: body.pidx,
      expiresAt:
        typeof body.expires_at === 'string' ? body.expires_at : undefined,
    };
  }

  override async parseCallback(
    input: PrepaidCallbackInput
  ): Promise<PrepaidParsedCallback> {
    try {
      const { pidx, purchase_order_id, status } = input.query;
      if (typeof pidx !== 'string' || !pidx || pidx.length > 256) {
        return { valid: false, reason: 'missing_pidx' };
      }

      // status / amount in the query are not trusted, the lookup decides
      return {
        valid: true,
        lookupKey: {
          providerReference: pidx,
          transactionUuid:
            typeof purchase_order_id === 'string' && purchase_order_id
              ? purchase_order_id
              : undefined,
        },
        reportedStatus: typeof status === 'string' ? status : undefined,
        rawPayload: input.query,
      };
    } catch (err) {
      console.error('khalti_parse_callback_failed', (err as Error)?.message);
      return { valid: false, reason: 'parse_failed' };
    }
  }

  override async verifyPrepaidPayment(
    payment: PrepaidVerificationTarget
  ): Promise<PrepaidVerificationResult> {
    if (!payment.providerReference) {
      return { status: 'FAILED', reason: 'missing_pidx' };
    }

    let response: any;
    try {
      const res = await fetch(`${this.baseUrl()}/epayment/lookup/`, {
        method: 'POST',
        headers: this.headers(),
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ pidx: payment.providerReference }),
      });

      if (res.status >= 500) {
        console.error('khalti_lookup_failed', res.status);
        return { status: 'PENDING', reason: 'khalti_lookup_unreachable' };
      }

      response = await res.json();
    } catch (err) {
      console.error('khalti_lookup_failed', (err as Error)?.message);
      return { status: 'PENDING', reason: 'khalti_lookup_unreachable' };
    }

    try {
      if (!response || response.pidx !== payment.providerReference) {
        return {
          status: 'FAILED',
          reason: 'TRANSACTION_MISMATCH',
          rawResponse: response,
        };
      }

      switch (response.status) {
        case 'Completed': {
          if (response.refunded === true) {
            return { status: 'REFUNDED', rawResponse: response };
          }

          if (
            !Number.isInteger(response.total_amount) ||
            response.total_amount !== payment.amountNpr * 100
          ) {
            return {
              status: 'FAILED',
              reason: 'AMOUNT_MISMATCH',
              rawResponse: response,
            };
          }

          return {
            status: 'COMPLETED',
            verifiedAmountNpr: payment.amountNpr,
            providerTransactionId:
              typeof response.transaction_id === 'string'
                ? response.transaction_id
                : undefined,
            rawResponse: response,
          };
        }
        case 'Pending':
        case 'Initiated':
          return { status: 'PENDING', rawResponse: response };
        case 'User canceled':
        case 'Expired':
          return { status: 'CANCELED', rawResponse: response };
        case 'Refunded':
        case 'Partially Refunded':
          return { status: 'REFUNDED', rawResponse: response };
        default:
          return {
            status: 'FAILED',
            reason: String(response.status || 'UNKNOWN_STATUS'),
            rawResponse: response,
          };
      }
    } catch (err) {
      console.error('khalti_lookup_failed', (err as Error)?.message);
      return { status: 'PENDING', reason: 'khalti_lookup_invalid' };
    }
  }

  // Account deletion: drop the prepaid period this provider owns
  override async cancelAllSubscriptions(organizationId: string) {
    try {
      await this._subscriptionService.deleteSubscriptionByOrgId(
        organizationId,
        KHALTI_PROVIDER
      );
    } catch (err) {
      console.error('khalti_cancel_failed', (err as Error)?.message);
    }
  }

  override async getRenewalDate(organizationId: string) {
    return this._prepaidPaymentService.getRenewalDate(
      organizationId,
      KHALTI_PROVIDER
    );
  }

  override async getInvoices(organizationId: string) {
    return this._prepaidPaymentService.getInvoices(organizationId);
  }

  override async checkSubscription(
    organizationId: string,
    subscriptionId: string
  ) {
    return (await this._subscriptionService.checkSubscription(
      organizationId,
      subscriptionId
    ))
      ? 2
      : 0;
  }
}
