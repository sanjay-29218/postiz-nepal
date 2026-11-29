import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'crypto';
import {
  EsewaProvider,
  parseEsewaAmountToPaisa,
} from '@gitroom/nestjs-libraries/services/payment/providers/esewa.provider';

const SECRET = '8gBm/:&EnhH.1/q';
const PRODUCT = 'EPAYTEST';

const sign = (message: string, secret = SECRET) =>
  createHmac('sha256', secret).update(message).digest('base64');

// Builds the base64 `data` eSewa appends to success_url
const callbackData = (
  overrides: Record<string, unknown> = {},
  options: { secret?: string; signedFieldNames?: string } = {}
) => {
  const payload: Record<string, unknown> = {
    transaction_code: '000AWEO',
    status: 'COMPLETE',
    total_amount: '3500.0',
    transaction_uuid: 'tx-1',
    product_code: PRODUCT,
    signed_field_names:
      options.signedFieldNames ||
      'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names',
    ...overrides,
  };
  const fields = String(payload.signed_field_names).split(',');
  payload.signature = sign(
    fields.map((f) => `${f}=${payload[f]}`).join(','),
    options.secret
  );
  return Buffer.from(JSON.stringify(payload)).toString('base64');
};

const jsonResponse = (body: unknown, status = 200) =>
  ({
    status,
    ok: status < 400,
    json: async () => body,
  } as any);

describe('EsewaProvider', () => {
  let provider: EsewaProvider;
  const subscriptionService = {
    deleteSubscriptionByOrgId: vi.fn(),
    checkSubscription: vi.fn(),
  };
  const prepaidPaymentService = {
    getRenewalDate: vi.fn(),
    getInvoices: vi.fn(),
  };

  beforeEach(() => {
    vi.stubEnv('ESEWA_PRODUCT_CODE', PRODUCT);
    vi.stubEnv('ESEWA_SECRET_KEY', SECRET);
    vi.stubEnv('ESEWA_ENV', 'sandbox');
    provider = new EsewaProvider(
      subscriptionService as any,
      prepaidPaymentService as any
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it('is a prepaid web provider configured by product code + secret', () => {
    expect(provider.billingMode).toBe('prepaid');
    expect(provider.platform).toBe('web');
    expect(provider.isConfigured()).toBe(true);
    vi.stubEnv('ESEWA_SECRET_KEY', '');
    expect(provider.isConfigured()).toBe(false);
  });

  describe('initiatePrepaidPayment', () => {
    const input = {
      paymentId: 'p1',
      transactionUuid: 'tx-1',
      organizationId: 'org',
      userId: 'user',
      tier: 'PRO' as const,
      periodMonths: 1 as const,
      amountNpr: 6000,
      callbackSuccessUrl: 'https://api.test/payment/esewa/callback/success',
      callbackFailureUrl: 'https://api.test/payment/esewa/callback/failure',
    };

    it('returns a signed form post for the sandbox', async () => {
      const result = await provider.initiatePrepaidPayment(input);
      expect(result.type).toBe('form_post');
      if (result.type !== 'form_post') return;

      expect(result.actionUrl).toBe(
        'https://rc-epay.esewa.com.np/api/epay/main/v2/form'
      );
      expect(result.fields).toMatchObject({
        amount: '6000',
        total_amount: '6000',
        tax_amount: '0',
        product_service_charge: '0',
        product_delivery_charge: '0',
        transaction_uuid: 'tx-1',
        product_code: PRODUCT,
        success_url: input.callbackSuccessUrl,
        failure_url: `${input.callbackFailureUrl}?tx=tx-1`,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
      });
      expect(result.fields.signature).toBe(
        sign(`total_amount=6000,transaction_uuid=tx-1,product_code=${PRODUCT}`)
      );
    });

    it('uses the production form url', async () => {
      vi.stubEnv('ESEWA_ENV', 'production');
      const result = await provider.initiatePrepaidPayment(input);
      expect(result.type === 'form_post' && result.actionUrl).toBe(
        'https://epay.esewa.com.np/api/epay/main/v2/form'
      );
    });

    it('refuses when not configured', async () => {
      vi.stubEnv('ESEWA_PRODUCT_CODE', '');
      await expect(provider.initiatePrepaidPayment(input)).rejects.toThrow(
        'eSewa is not configured'
      );
    });
  });

  describe('parseCallback', () => {
    const parse = (query: Record<string, unknown>, outcome = 'success') =>
      provider.parseCallback({
        outcome: outcome as 'success' | 'failure',
        query,
        headers: {},
      });

    it('accepts a correctly signed success payload', async () => {
      const result = await parse({ data: callbackData() });
      expect(result).toMatchObject({
        valid: true,
        lookupKey: { transactionUuid: 'tx-1' },
        reportedStatus: 'COMPLETE',
        reportedAmountNpr: 3500,
        providerTransactionId: '000AWEO',
      });
    });

    it('verifies the signature over the raw comma formatted amount', async () => {
      const result = await parse({
        data: callbackData({ total_amount: '3,500.0' }),
      });
      expect(result.valid).toBe(true);
      expect(result.reportedAmountNpr).toBe(3500);
    });

    it('rejects a tampered amount, status or transaction', async () => {
      for (const field of ['total_amount', 'status', 'transaction_uuid']) {
        const decoded = JSON.parse(
          Buffer.from(callbackData(), 'base64').toString('utf8')
        );
        decoded[field] = field === 'total_amount' ? '10.0' : 'tampered';
        const data = Buffer.from(JSON.stringify(decoded)).toString('base64');
        expect((await parse({ data })).reason).toBe('invalid_signature');
      }
    });

    it('rejects a payload signed with another key', async () => {
      const result = await parse({
        data: callbackData({}, { secret: 'wrong' }),
      });
      expect(result).toEqual({ valid: false, reason: 'invalid_signature' });
    });

    it('rejects a signed_field_names downgrade', async () => {
      const result = await parse({
        data: callbackData({}, { signedFieldNames: 'status' }),
      });
      expect(result).toEqual({
        valid: false,
        reason: 'insufficient_signed_fields',
      });
    });

    it('rejects another merchant product code', async () => {
      const result = await parse({
        data: callbackData({ product_code: 'OTHER' }),
      });
      expect(result.reason).toBe('product_code_mismatch');
    });

    it('rejects missing, oversized and malformed data without throwing', async () => {
      const cases: unknown[] = [
        undefined,
        123,
        ['a'],
        'x'.repeat(16385),
        '%%%not-base64%%%',
        Buffer.from('not json').toString('base64'),
        Buffer.from('[1,2]').toString('base64'),
        Buffer.from('"string"').toString('base64'),
      ];
      for (const data of cases) {
        const result = await parse({ data });
        expect(result.valid).toBe(false);
      }
    });

    it('reads the failure redirect transaction from our tx param', async () => {
      const result = await parse({ tx: 'tx-9' }, 'failure');
      expect(result).toEqual({
        valid: true,
        lookupKey: { transactionUuid: 'tx-9' },
        reportedStatus: 'FAILED',
      });
      expect((await parse({}, 'failure')).valid).toBe(false);
    });
  });

  describe('verifyPrepaidPayment', () => {
    const target = {
      transactionUuid: 'tx-1',
      providerReference: null,
      amountNpr: 3500,
    };
    const status = (body: Record<string, unknown>) => ({
      product_code: PRODUCT,
      transaction_uuid: 'tx-1',
      total_amount: 3500.0,
      ref_id: 'REF1',
      ...body,
    });

    it('calls the status api with the stored amount and completes', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(jsonResponse(status({ status: 'COMPLETE' })));
      vi.stubGlobal('fetch', fetchMock);

      const result = await provider.verifyPrepaidPayment(target);
      expect(result).toMatchObject({
        status: 'COMPLETED',
        verifiedAmountNpr: 3500,
        providerTransactionId: 'REF1',
      });
      expect(fetchMock.mock.calls[0][0]).toBe(
        `https://rc-epay.esewa.com.np/api/epay/transaction/status/?product_code=${PRODUCT}&total_amount=3500&transaction_uuid=tx-1`
      );
    });

    it('accepts comma formatted amounts from the status api', async () => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            jsonResponse(
              status({ status: 'COMPLETE', total_amount: '3,500.00' })
            )
          )
      );
      expect((await provider.verifyPrepaidPayment(target)).status).toBe(
        'COMPLETED'
      );
    });

    it('fails an underpaid transaction', async () => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            jsonResponse(status({ status: 'COMPLETE', total_amount: 100 }))
          )
      );
      expect(await provider.verifyPrepaidPayment(target)).toMatchObject({
        status: 'FAILED',
        reason: 'AMOUNT_MISMATCH',
      });
    });

    it('fails a response for another transaction or merchant', async () => {
      for (const body of [
        status({ status: 'COMPLETE', transaction_uuid: 'other' }),
        status({ status: 'COMPLETE', product_code: 'OTHER' }),
      ]) {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body)));
        expect((await provider.verifyPrepaidPayment(target)).status).toBe(
          'FAILED'
        );
      }
    });

    it('maps every eSewa status', async () => {
      const cases: [string, string][] = [
        ['PENDING', 'PENDING'],
        ['AMBIGUOUS', 'AMBIGUOUS'],
        ['CANCELED', 'CANCELED'],
        ['FULL_REFUND', 'REFUNDED'],
        ['PARTIAL_REFUND', 'REFUNDED'],
        ['NOT_FOUND', 'FAILED'],
      ];
      for (const [esewa, expected] of cases) {
        vi.stubGlobal(
          'fetch',
          vi.fn().mockResolvedValue(jsonResponse(status({ status: esewa })))
        );
        expect((await provider.verifyPrepaidPayment(target)).status).toBe(
          expected
        );
      }
    });

    it('stays pending when eSewa is unreachable, without leaking the secret', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
      expect(await provider.verifyPrepaidPayment(target)).toEqual({
        status: 'PENDING',
        reason: 'esewa_status_check_unreachable',
      });

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 503)));
      expect((await provider.verifyPrepaidPayment(target)).status).toBe(
        'PENDING'
      );

      expect(JSON.stringify(errors.mock.calls)).not.toContain(SECRET);
    });
  });

  it('parses eSewa amounts to exact paisa', () => {
    expect(parseEsewaAmountToPaisa('110')).toBe(11000);
    expect(parseEsewaAmountToPaisa('110.00')).toBe(11000);
    expect(parseEsewaAmountToPaisa('110.5')).toBe(11050);
    expect(parseEsewaAmountToPaisa('1,500.0')).toBe(150000);
    expect(parseEsewaAmountToPaisa(35000)).toBe(3500000);
    expect(parseEsewaAmountToPaisa('110.000')).toBe(11000);
    expect(parseEsewaAmountToPaisa('110.005')).toBe(null);
    expect(parseEsewaAmountToPaisa('-5')).toBe(null);
    expect(parseEsewaAmountToPaisa('abc')).toBe(null);
    expect(parseEsewaAmountToPaisa(null)).toBe(null);
  });

  it('cancelAllSubscriptions removes only its own period and never throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    subscriptionService.deleteSubscriptionByOrgId.mockRejectedValue(
      new Error('db down')
    );
    await expect(provider.cancelAllSubscriptions('org')).resolves.toBe(
      undefined
    );
    expect(subscriptionService.deleteSubscriptionByOrgId).toHaveBeenCalledWith(
      'org',
      'esewa'
    );
  });

  it('checkSubscription answers like Stripe (2 = active)', async () => {
    subscriptionService.checkSubscription.mockResolvedValueOnce({ id: 's' });
    expect(await provider.checkSubscription('org', 'tx-1')).toBe(2);
    subscriptionService.checkSubscription.mockResolvedValueOnce(null);
    expect(await provider.checkSubscription('org', 'tx-1')).toBe(0);
  });
});
