import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const SKU_USD_CENTS: Record<string, number> = {
  palette_pack: 99,
  archive_pass: 299,
};
const REFERENCE_PI_USD = 0.05622;

function pegpayLocalPlugin(): Plugin {
  const middleware = (req: { url?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (s: string) => void }, next: () => void) => {
    if (!req.url?.startsWith('/api/pegpay/quote')) return next();
    const url = new URL(req.url, 'http://127.0.0.1');
    const sku = url.searchParams.get('sku') || '';
    const cents = SKU_USD_CENTS[sku];
    if (!cents) {
      res.statusCode = 400;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'Unknown SKU' }));
      return;
    }
    const piAmount = (cents / 100 / REFERENCE_PI_USD).toFixed(2);
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ sku, piAmount, rateSource: 'reference', provider: 'PegPay' }));
  };
  return {
    name: 'shadeday-pegpay-local',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pegpayLocalPlugin()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
