/**
 * Payment gateways. Payments are redirect based: we never see card data. Zarinpal (v4 REST API) is the live gateway;
 * when no merchant ID is configured a local test gateway is used so the whole flow can be tried before launch.
 */
export interface StartResult { authority: string; redirectUrl: string }
export interface VerifyResult { ok: boolean; refId?: string; cardPan?: string; code: number }
export interface Gateway {
  name: string;
  start(input: { amountRial: number; callbackUrl: string; description: string; email?: string }): Promise<StartResult>;
  verify(input: { authority: string; amountRial: number }): Promise<VerifyResult>;
}

export class GatewayError extends Error {
  constructor(public code: string) { super(code); }
}

export class ZarinpalGateway implements Gateway {
  name = "zarinpal";
  private host: string;
  constructor(private merchantId: string, sandbox: boolean, private fetcher: typeof fetch = fetch) {
    this.host = sandbox ? "https://sandbox.zarinpal.com" : "https://payment.zarinpal.com";
  }
  private async post(path: string, body: Record<string, unknown>) {
    const res = await this.fetcher(`${this.host}/pg/v4/payment/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ merchant_id: this.merchantId, ...body }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { data?: { code?: number; authority?: string; ref_id?: number | string; card_pan?: string }; errors?: unknown };
    return json.data && !Array.isArray(json.data) ? json.data : {};
  }
  async start(i: Parameters<Gateway["start"]>[0]) {
    const d = await this.post("request.json", { amount: i.amountRial, currency: "IRR", callback_url: i.callbackUrl, description: i.description, metadata: i.email ? { email: i.email } : undefined });
    if (d.code !== 100 || !d.authority) throw new GatewayError(`zarinpal_request_${d.code ?? "failed"}`);
    return { authority: d.authority, redirectUrl: `${this.host}/pg/StartPay/${d.authority}` };
  }
  async verify(i: Parameters<Gateway["verify"]>[0]) {
    const d = await this.post("verify.json", { amount: i.amountRial, authority: i.authority });
    const code = d.code ?? -1;
    return { ok: code === 100 || code === 101, code, refId: d.ref_id != null ? String(d.ref_id) : undefined, cardPan: d.card_pan };
  }
}

/** Local test gateway: "paying" means following a link back to our own callback. Never used when a merchant ID is set. */
export class TestGateway implements Gateway {
  name = "test";
  async start(i: Parameters<Gateway["start"]>[0]) {
    const authority = `TEST-${crypto.randomUUID()}`;
    const u = new URL(i.callbackUrl);
    u.searchParams.set("Authority", authority);
    u.searchParams.set("Status", "OK");
    return { authority, redirectUrl: u.toString() };
  }
  async verify(i: Parameters<Gateway["verify"]>[0]) {
    return i.authority.startsWith("TEST-") ? { ok: true, code: 100, refId: i.authority.slice(5, 17), cardPan: "6037******0000" } : { ok: false, code: -51 };
  }
}

export function gatewayFromEnv(env: NodeJS.ProcessEnv = process.env): Gateway {
  const id = env.ZARINPAL_MERCHANT_ID?.trim();
  if (id) return new ZarinpalGateway(id, env.ZARINPAL_SANDBOX === "true");
  if (env.APP_ENV === "production" && env.ALLOW_TEST_PAYMENTS !== "true") throw new GatewayError("gateway_not_configured");
  return new TestGateway();
}
