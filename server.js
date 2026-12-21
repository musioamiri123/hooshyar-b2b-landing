import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  deliverConsultationLead,
  validateConsultationPayload,
} from './lib/leadStorage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, 'public');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// Minimal security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    webhookConfigured: Boolean((process.env.FORM_WEBHOOK_URL || '').trim()),
  });
});

app.post('/api/consultation', async (req, res) => {
  const result = validateConsultationPayload(req.body);
  if (!result.valid) {
    return res.status(400).json({
      ok: false,
      errors: result.errors,
    });
  }

  try {
    const delivery = await deliverConsultationLead(result.data);
    return res.status(200).json({
      ok: true,
      referenceId: delivery.referenceId,
      channel: delivery.channel,
    });
  } catch (err) {
    console.error('Consultation delivery error:', err instanceof Error ? err.message : String(err));
    return res.status(502).json({
      ok: false,
      error: 'delivery_failed',
    });
  }
});

app.use(
  express.static(publicDir, {
    extensions: ['html'],
    maxAge: '1h',
    setHeaders(res, filePath) {
      if (filePath.endsWith('.woff2')) {
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
      } else if (
        filePath.endsWith('.html') ||
        filePath.endsWith('.css') ||
        filePath.endsWith('.js')
      ) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
