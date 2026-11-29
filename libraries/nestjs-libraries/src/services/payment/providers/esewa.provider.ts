import { HttpException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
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
import { ESEWA_PROVIDER } from '@gitroom/nestjs-libraries/services/payment/payment.providers';

const REQUIRED_SIGNED_FIELDS = [
  'transaction_uuid',
  'total_amount',
  'product_code',
  'status',
];

// eSewa sends amounts as "1000", "110.00" or "1,500.0" (string or number);
// returns integer paisa, null when the format is not a plain amount
export const parseEsewaAmountToPaisa = (value: unknown): number | null => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const match = /^(\d+)(?:\.(\d+))?$/.exec(
    String(value).trim().replace(/,/g, '')
  );
  const fraction = match?.[2] || '';
  // sub-paisa digits must be zeros ("110.000" is fine, "110.005" is not)
  if (!match || /[^0]/.test(fraction.slice(2))) {
    return null;
  }

  return +match[1] * 100 + +fraction.slice(0, 2).padEnd(2, '0');
};

// eSewa ePay v2: signed form post to eSewa, browser redirect back with a
// signed base64 `data`, and a server side status API that decides the grant.
@PaymentProvider({ provider: ESEWA_PROVIDER })
export class EsewaProvider extends PaymentProviderAbstract {
  platform: PaymentPlatform = 'web';
  override readonly billingMode: PaymentBillingMode = 'prepaid';

  constructor(
    private _subscriptionService: SubscriptionService,
    private _prepaidPaymentService: PrepaidPaymentService
  ) {
    super();
  }

  override isConfigured() {
    return !!(process.env.ESEWA_PRODUCT_CODE && process.env.ESEWA_SECRET_KEY);
  }

  private baseUrl() {
    return process.env.ESEWA_ENV === 'production'
      ? 'https://epay.esewa.com.np'
      : 'https://rc-epay.esewa.com.np';
  }

  private sign(message: string) {
    return createHmac('sha256', process.env.ESEWA_SECRET_KEY || '')
      .update(message)
      .digest('base64');
  }

  // eSewa ePay v2 has no signed server webhook, only redirects + status API
  validateWebhook(): any {
    throw new HttpException('eSewa does not send webhooks', 400);
  }

  async processWebhook() {
    return { ok: true };
  }

  override async initiatePrepaidPayment(
    input: PrepaidInitiateInput
  ): Promise<PrepaidInitiateResult> {
    if (!this.isConfigured()) {
      throw new HttpException('eSewa is not configured', 400);
    }

    const productCode = process.env.ESEWA_PRODUCT_CODE!;
    const totalAmount = String(input.amountNpr);
    const failureUrl = `${input.callbackFailureUrl}?tx=${encodeURIComponent(
      input.transactionUuid
    )}`;

    return {
      type: 'form_post',
      actionUrl: `${this.baseUrl()}/api/epay/main/v2/form`,
      method: 'POST',
      fields: {
        amount: totalAmount,
        tax_amount: '0',
        product_service_charge: '0',
        product_delivery_charge: '0',
        total_amount: totalAmount,
        transaction_uuid: input.transactionUuid,
        product_code: productCode,
        success_url: input.callbackSuccessUrl,
        failure_url: failureUrl,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature: this.sign(
          `total_amount=${totalAmount},transaction_uuid=${input.transactionUuid},product_code=${productCode}`
        ),
      },
    };
  }

  private decodeData(data: unknown): Record<string, unknown> | null {
    if (typeof data !== 'string' || !data || data.length > 16384) {
      return null;
    }

    try {
      const decoded = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
      return decoded && typeof decoded === 'object' && !Array.isArray(decoded)
        ? decoded
        : null;
    } catch (err) {
      return null;
    }
  }

  override async parseCallback(
    input: PrepaidCallbackInput
  ): Promise<PrepaidParsedCallback> {
    try {
      if (input.outcome === 'failure') {
        // The failure redirect carries no signed data, only our own `tx`
        const decoded = this.decodeData(input.query.data);
        const transactionUuid =
          typeof input.query.tx === 'string'
            ? input.query.tx
            : typeof decoded?.transaction_uuid === 'string'
            ? decoded.transaction_uuid
            : undefined;

        if (!transactionUuid || transactionUuid.length > 256) {
          return { valid: false, reason: 'missing_transaction_uuid' };
        }

        return {
          valid: true,
          lookupKey: { transactionUuid },
          reportedStatus: 'FAILED',
        };
      }

      const decoded = this.decodeData(input.query.data);
      if (!decoded) {
        return { valid: false, reason: 'invalid_data' };
      }

      const signedFieldNames = decoded.signed_field_names;
      if (typeof signedFieldNames !== 'string') {
        return { valid: false, reason: 'missing_signed_field_names' };
      }

      const fields = signedFieldNames.split(',').map((f) => f.trim());
      if (!REQUIRED_SIGNED_FIELDS.every((f) => fields.includes(f))) {
        return { valid: false, reason: 'insufficient_signed_fields' };
      }

      // Rebuild the message from the exact raw values eSewa signed
      const message = fields
        .map((field) => {
          const value = decoded[field];
          return `${field}=${
            typeof value === 'string' || typeof value === 'number' ? value : ''
          }`;
        })
        .join(',');

      const expected = Buffer.from(this.sign(message));
      const received = Buffer.from(
        typeof decoded.signature === 'string' ? decoded.signature : ''
      );
      if (
        expected.length !== received.length ||
        !timingSafeEqual(expected, received)
      ) {
        return { valid: false, reason: 'invalid_signature' };
      }

      if (decoded.product_code !== process.env.ESEWA_PRODUCT_CODE) {
        return { valid: false, reason: 'product_code_mismatch' };
      }

      const paisa = parseEsewaAmountToPaisa(decoded.total_amount);
      if (paisa === null || typeof decoded.transaction_uuid !== 'string') {
        return { valid: false, reason: 'invalid_fields' };
      }

      return {
        valid: true,
        lookupKey: { transactionUuid: decoded.transaction_uuid },
        reportedStatus: String(decoded.status),
        reportedAmountNpr: paisa / 100,
        providerTransactionId:
          typeof decoded.transaction_code === 'string'
            ? decoded.transaction_code
            : undefined,
        rawPayload: decoded,
      };
    } catch (err) {
      console.error('esewa_parse_callback_failed', (err as Error)?.message);
      return { valid: false, reason: 'parse_failed' };
    }
  }

  override async verifyPrepaidPayment(
    payment: PrepaidVerificationTarget
  ): Promise<PrepaidVerificationResult> {
    const productCode = process.env.ESEWA_PRODUCT_CODE || '';

    let response: any;
    try {
      const res = await fetch(
        `${this.baseUrl()}/api/epay/transaction/status/?product_code=${encodeURIComponent(
          productCode
        )}&total_amount=${encodeURIComponent(
          String(payment.amountNpr)
        )}&transaction_uuid=${encodeURIComponent(payment.transactionUuid)}`,
        { signal: AbortSignal.timeout(15_000) }
      );

      if (res.status >= 500) {
        console.error('esewa_status_check_failed', res.status);
        return { status: 'PENDING', reason: 'esewa_status_check_unreachable' };
      }

      response = await res.json();
    } catch (err) {
      console.error('esewa_status_check_failed', (err as Error)?.message);
      return { status: 'PENDING', reason: 'esewa_status_check_unreachable' };
    }

    try {
      if (
        !response ||
        response.product_code !== productCode ||
        response.transaction_uuid !== payment.transactionUuid
      ) {
        return {
          status: 'FAILED',
          reason: 'TRANSACTION_MISMATCH',
          rawResponse: response,
        };
      }

      switch (response.status) {
        case 'COMPLETE': {
          if (
            parseEsewaAmountToPaisa(response.total_amount) !==
            payment.amountNpr * 100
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
              typeof response.ref_id === 'string' ? response.ref_id : undefined,
            rawResponse: response,
          };
        }
        case 'PENDING':
          return { status: 'PENDING', rawResponse: response };
        case 'AMBIGUOUS':
          return { status: 'AMBIGUOUS', rawResponse: response };
        case 'CANCELED':
          return { status: 'CANCELED', rawResponse: response };
        case 'FULL_REFUND':
        case 'PARTIAL_REFUND':
          return { status: 'REFUNDED', rawResponse: response };
        default:
          return {
            status: 'FAILED',
            reason: String(response.status || 'NOT_FOUND'),
            rawResponse: response,
          };
      }
    } catch (err) {
      console.error('esewa_status_check_failed', (err as Error)?.message);
      return { status: 'PENDING', reason: 'esewa_status_check_invalid' };
    }
  }

  // Account deletion: drop the prepaid period this provider owns
  override async cancelAllSubscriptions(organizationId: string) {
    try {
      await this._subscriptionService.deleteSubscriptionByOrgId(
        organizationId,
        ESEWA_PROVIDER
      );
    } catch (err) {
      console.error('esewa_cancel_failed', (err as Error)?.message);
    }
  }

  override async getRenewalDate(organizationId: string) {
    return this._prepaidPaymentService.getRenewalDate(
      organizationId,
      ESEWA_PROVIDER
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
