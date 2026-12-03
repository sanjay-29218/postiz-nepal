import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KhaltiProvider } from '@gitroom/nestjs-libraries/services/payment/providers/khalti.provider';
import { getBrand } from '@gitroom/helpers/configuration/brand';

// Never a real key: every Khalti call is mocked
const SECRET = 'test-khalti-secret-not-real';

const jsonResponse = (body: unknown, status = 200) =>
  ({
    status,
    ok: status < 400,
    json: async () => body,
  } as any);

describe('KhaltiProvider', () => {
  let provider: KhaltiProvider;
  const subscriptionService = {
    deleteSubscriptionByOrgId: vi.fn(),
    checkSubscription: vi.fn(),
  };

  beforeEach(() => {
    vi.stubEnv('KHALTI_SECRET_KEY', SECRET);
    vi.stubEnv('KHALTI_ENV', 'sandbox');
    vi.stubEnv('FRONTEND_URL', 'https://app.test/');
    provider = new KhaltiProvider(subscriptionService as any, {} as any);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it('is a prepaid web provider configured by its secret key', () => {
    expect(provider.billingMode).toBe('prepaid');
    expect(provider.platform).toBe('web');
    expect(provider.isConfigured()).toBe(true);
    vi.stubEnv('KHALTI_SECRET_KEY', '');
    expect(provider.isConfigured()).toBe(false);
  });

  describe('initiatePrepaidPayment', () => {
    const input = {
      paymentId: 'p1',
      transactionUuid: 'tx-1',
      organizationId: 'org',
      userId: 'user',
      tier: 'STANDARD' as const,
      periodMonths: 3 as const,
      amountNpr: 9500,
      customerName: 'Ram',
      customerEmail: 'ram@example.com',
      callbackSuccessUrl: 'https://api.test/payment/khalti/callback/success',
      callbackFailureUrl: 'https://api.test/payment/khalti/callback/failure',
    };

    it('initiates in paisa and returns the hosted payment url', async () => {
      const fetchMock = vi.fn().mockResolvedValue(
        jsonResponse({
          pidx: 'PIDX1',
          payment_url: 'https://test-pay.khalti.com/?pidx=PIDX1',
          expires_at: '2026-12-01T00:00:00Z',
        })
      );
      vi.stubGlobal('fetch', fetchMock);

      const result = await provider.initiatePrepaidPayment(input);
      expect(result).toEqual({
        type: 'redirect',
        redirectUrl: 'https://test-pay.khalti.com/?pidx=PIDX1',
        providerReference: 'PIDX1',
        expiresAt: '2026-12-01T00:00:00Z',
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://dev.khalti.com/api/v2/epayment/initiate/');
      expect(init.headers.Authorization).toBe(`Key ${SECRET}`);
      expect(JSON.parse(init.body)).toEqual({
        return_url: input.callbackSuccessUrl,
        website_url: 'https://app.test',
        amount: 950000,
        purchase_order_id: 'tx-1',
        purchase_order_name: `${getBrand().name} STANDARD (3M)`,
        customer_info: { name: 'Ram', email: 'ram@example.com' },
      });
    });

    it('omits empty customer info and uses the production api', async () => {
      vi.stubEnv('KHALTI_ENV', 'production');
      const fetchMock = vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ pidx: 'P', payment_url: 'https://pay.khalti.com/?p' })
        );
      vi.stubGlobal('fetch', fetchMock);

      await provider.initiatePrepaidPayment({
        ...input,
        customerName: undefined,
        customerEmail: undefined,
      });
      expect(fetchMock.mock.calls[0][0]).toBe(
        'https://khalti.com/api/v2/epayment/initiate/'
      );
      expect(JSON.parse(fetchMock.mock.calls[0][1].body).customer_info).toBe(
        undefined
      );
    });

    it('throws on 4xx / 5xx / invalid responses so the attempt is marked failed', async () => {
      const cases = [
        [jsonResponse({ detail: 'invalid' }, 400), 400],
        [jsonResponse({}, 503), 502],
        [jsonResponse({ pidx: 'P', payment_url: 'http://insecure' }), 400],
        [jsonResponse({ payment_url: 'https://x' }), 400],
      ] as const;
      for (const [response, status] of cases) {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
        await expect(
          provider.initiatePrepaidPayment(input)
        ).rejects.toMatchObject({ status });
      }
    });

    it('refuses when not configured', async () => {
      vi.stubEnv('KHALTI_SECRET_KEY', '');
      await expect(provider.initiatePrepaidPayment(input)).rejects.toThrow(
        'Khalti is not configured'
      );
    });
  });

  describe('parseCallback', () => {
    it('returns the pidx to look up and does not trust the query status', async () => {
      const result = await provider.parseCallback({
        outcome: 'success',
        query: {
          pidx: 'PIDX1',
          purchase_order_id: 'tx-1',
          status: 'Completed',
          amount: '950000',
        },
        headers: {},
      });
      expect(result).toMatchObject({
        valid: true,
        lookupKey: { providerReference: 'PIDX1', transactionUuid: 'tx-1' },
        reportedStatus: 'Completed',
      });
      expect(result.reportedAmountNpr).toBe(undefined);
    });

    it('rejects a missing or oversized pidx', async () => {
      for (const pidx of [undefined, '', 'x'.repeat(257), ['a']]) {
        const result = await provider.parseCallback({
          outcome: 'success',
          query: { pidx },
          headers: {},
        });
        expect(result.valid).toBe(false);
      }
    });
  });

  describe('verifyPrepaidPayment', () => {
    const target = {
      transactionUuid: 'tx-1',
      providerReference: 'PIDX1',
      amountNpr: 9500,
    };
    const lookup = (body: Record<string, unknown>) =>
      jsonResponse({
        pidx: 'PIDX1',
        total_amount: 950000,
        transaction_id: 'TXN1',
        refunded: false,
        ...body,
      });

    it('completes a paid lookup with the exact paisa amount', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(lookup({ status: 'Completed' }));
      vi.stubGlobal('fetch', fetchMock);

      expect(await provider.verifyPrepaidPayment(target)).toMatchObject({
        status: 'COMPLETED',
        verifiedAmountNpr: 9500,
        providerTransactionId: 'TXN1',
      });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://dev.khalti.com/api/v2/epayment/lookup/');
      expect(JSON.parse(init.body)).toEqual({ pidx: 'PIDX1' });
      expect(init.headers.Authorization).toBe(`Key ${SECRET}`);
    });

    it('rejects refunded, underpaid, fractional and foreign lookups', async () => {
      const cases: [Record<string, unknown>, string][] = [
        [{ status: 'Completed', refunded: true }, 'REFUNDED'],
        [{ status: 'Completed', total_amount: 10000 }, 'FAILED'],
        [{ status: 'Completed', total_amount: 950000.5 }, 'FAILED'],
        [{ status: 'Completed', total_amount: '950000' }, 'FAILED'],
        [{ status: 'Completed', pidx: 'OTHER' }, 'FAILED'],
      ];
      for (const [body, expected] of cases) {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(lookup(body)));
        expect((await provider.verifyPrepaidPayment(target)).status).toBe(
          expected
        );
      }
    });

    it('maps every Khalti status', async () => {
      const cases: [string, string][] = [
        ['Pending', 'PENDING'],
        ['Initiated', 'PENDING'],
        ['User canceled', 'CANCELED'],
        ['Expired', 'CANCELED'],
        ['Refunded', 'REFUNDED'],
        ['Partially Refunded', 'REFUNDED'],
        ['Something new', 'FAILED'],
      ];
      for (const [khalti, expected] of cases) {
        vi.stubGlobal(
          'fetch',
          vi.fn().mockResolvedValue(lookup({ status: khalti }))
        );
        expect((await provider.verifyPrepaidPayment(target)).status).toBe(
          expected
        );
      }
    });

    it('fails without a pidx and stays pending when Khalti is unreachable', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      expect(
        await provider.verifyPrepaidPayment({
          ...target,
          providerReference: null,
        })
      ).toEqual({ status: 'FAILED', reason: 'missing_pidx' });

      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
      expect(await provider.verifyPrepaidPayment(target)).toEqual({
        status: 'PENDING',
        reason: 'khalti_lookup_unreachable',
      });

      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 500)));
      expect((await provider.verifyPrepaidPayment(target)).status).toBe(
        'PENDING'
      );

      expect(JSON.stringify(errors.mock.calls)).not.toContain(SECRET);
    });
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
      'khalti'
    );
  });
});
