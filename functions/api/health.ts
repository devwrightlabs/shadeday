// GET /api/health -> 200 JSON
export async function onRequestGet(context: { env?: { PEGPAY?: unknown } }): Promise<Response> {
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'shadeday',
      pegpayBound: Boolean(context.env && context.env.PEGPAY),
      time: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    }
  );
}
