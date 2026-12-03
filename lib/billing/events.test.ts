import { describe, expect, it, vi } from 'vitest';
import { toAction } from './events';
import { createCheckout } from './polar';

const USER = '0b2f6a52-3c1d-4e5f-8a9b-0c1d2e3f4a5b';

describe('event Polar -> aksi', () => {
  it('order.paid -> grant (user dari external_id yang diset server)', () => {
    expect(toAction({ type: 'order.paid', data: { id: 'ord_1', status: 'paid', product_id: 'prod_1', customer: { external_id: USER } } })).toEqual({
      kind: 'grant',
      type: 'order.paid',
      orderId: 'ord_1',
      polarProductId: 'prod_1',
      userId: USER,
    });
  });

  it('refund penuh -> revoke; refund sebagian -> abaikan', () => {
    expect(toAction({ type: 'order.refunded', data: { id: 'ord_1', status: 'refunded' } })).toEqual({ kind: 'revoke', type: 'order.refunded', orderId: 'ord_1' });
    expect(toAction({ type: 'order.refunded', data: { id: 'ord_1', status: 'partially_refunded' } })).toMatchObject({ kind: 'ignore', reason: 'partial_refund' });
  });

  it('event lain / data kurang / user bukan UUID -> abaikan; payload rusak -> null', () => {
    expect(toAction({ type: 'checkout.created', data: {} })).toMatchObject({ kind: 'ignore', reason: 'unhandled_type' });
    expect(toAction({ type: 'order.paid', data: { id: 'o', status: 'paid', product_id: 'p', customer: { external_id: 'admin' } } })).toMatchObject({ kind: 'ignore' });
    expect(toAction({ type: 'order.paid', data: { id: 'o', status: 'pending', product_id: 'p', customer: { external_id: USER } } })).toMatchObject({ reason: 'not_paid' });
    expect(toAction('bukan json object')).toBeNull();
    expect(toAction({ type: 'order.paid', data: { status: 'paid' } })).toBeNull();
  });
});

describe('checkout Polar', () => {
  it('produk & user dari server; nggak ada harga dari client', async () => {
    const fetchImpl = vi.fn(async () => Response.json({ id: 'co_1', url: 'https://sandbox.polar.sh/checkout/co_1' }));
    const out = await createCheckout(
      { token: 'polar_oat_x', server: 'sandbox', fetchImpl: fetchImpl as unknown as typeof fetch },
      { polarProductId: 'prod_1', userId: USER, sku: 'neon-frame', successUrl: 'https://movieblend.vercel.app/en/wardrobe' },
    );
    expect(out.url).toContain('polar.sh');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://sandbox-api.polar.sh/v1/checkouts/');
    const sent = JSON.parse(String(init.body));
    expect(sent).toMatchObject({ products: ['prod_1'], external_customer_id: USER, metadata: { userId: USER, sku: 'neon-frame' } });
    expect(JSON.stringify(sent)).not.toMatch(/price|amount/);
  });
});
