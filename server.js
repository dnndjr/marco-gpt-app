import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { OAuth2Client } from 'google-auth-library';
const pair = async (...args) => (await import('./whatsapp.js')).pair(...args);
import { ask, image, provider } from './ai.js';
import { balance, spend, refund, DAILY } from './credits.js';
import { video } from './video.js';
import { edit } from './editor.js';

const { GOOGLE_CLIENT_ID: CID, ADMIN_PASSWORD, ADMIN_EMAIL = 'am77857866@gmail.com' } = process.env;
const DATA = process.env.DATA_DIR || 'data';
fs.mkdirSync(DATA, { recursive: true });
if (ADMIN_PASSWORD && ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must have at least 12 characters');
const adminVersion = crypto.createHash('sha256').update(ADMIN_PASSWORD || '').digest('hex');
if (!fs.existsSync(`${DATA}/secret`)) fs.writeFileSync(`${DATA}/secret`, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const SECRET = fs.readFileSync(`${DATA}/secret`, 'utf8');
const app = express(), google = new OAuth2Client(CID), small = express.json({ limit: '8mb' });
app.use((req, res, next) => {
  if (req.method === 'POST' && req.headers.origin && req.headers.cookie && !req.headers.authorization) {
    try { if (new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request refused' }); } catch { return res.status(403).json({ error: 'Invalid origin' }); }
  }
  next();
});
app.use((req, res, next) => req.path === '/edit' ? next() : small(req, res, next), express.static('public'));

const sign = v => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const token = o => { const b = Buffer.from(JSON.stringify(o)).toString('base64url'); return b + '.' + sign(b); };
const read = t => {
  try { const [b, s, extra] = (t || '').split('.'); if (!b || !s || extra) return null; const expected = Buffer.from(sign(b)), actual = Buffer.from(s); if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null; return JSON.parse(Buffer.from(b, 'base64url').toString('utf8')); } catch { return null; }
};
const user = req => {
  const u = read(req.headers.authorization?.replace('Bearer ', '') || req.headers.cookie?.match(/s=([^;]+)/)?.[1]);
  return u && typeof u.email === 'string' && u.exp > Date.now() && (!u.admin || u.version === adminVersion) ? u : null;
};
const auth = (req, res, next) => {
  req.user = user(req);
  if (!req.user) return res.status(401).json({ error: 'Sign in first' });
  const cost = { '/image': 100, '/edit': 200, '/video': 3000, '/chat': 10, '/api/v1/chat': 10 }[req.path] || 0;
  if (!spend(req.user.email, cost)) return res.status(429).json({ error: 'Credits finished. They refill tomorrow.' });
  const day = new Date().toISOString().slice(0, 10);
  let finished = false;
  res.once('finish', () => { finished = true; if (res.statusCode >= 400) refund(req.user.email, cost, day); });
  res.once('close', () => { if (!finished) refund(req.user.email, cost, day); });
  next();
};
const wrap = f => (req, res) => Promise.resolve().then(() => f(req, res)).catch(e => { if (!res.headersSent) res.status(500).json({ error: e.message }); });

const start = (req, res, email, admin = false) => {
  res.cookie('s', token({ email, admin, version: admin ? adminVersion : undefined, exp: Date.now() + 6048e5 }), { httpOnly: true, sameSite: 'lax', secure: req.hostname !== 'localhost' });
  res.json({ email, admin });
};
app.post('/guest', (req, res) => {
  if (CID) return res.status(403).json({ error: 'Use Google sign in' });
  const u = user(req);
  start(req, res, u?.email || 'guest-' + crypto.randomBytes(8).toString('hex'), Boolean(u?.admin));
});
let tries = 0; setInterval(() => tries = 0, 6e5);
app.post('/admin-login', (req, res) => {
  if (++tries > 10 || !ADMIN_PASSWORD || req.body.password !== ADMIN_PASSWORD) return res.status(403).json({ error: 'Wrong password' });
  start(req, res, ADMIN_EMAIL, true);
});
app.get('/config', (req, res) => res.json({ clientId: CID || null, provider: provider(), dailyAppCredits: DAILY, adminConfigured: Boolean(ADMIN_PASSWORD) }));
app.get('/status', (req, res) => {
  const e = process.env, p = provider();
  res.json({ chat: p === 'gemini' ? Boolean(e.GEMINI_API_KEY) : p === 'openai' ? Boolean(e.OPENAI_API_KEY && e.OPENAI_MODEL) : Boolean(e.OLLAMA_URL), image: Boolean(e.CF_ACCOUNT_ID && e.CF_API_TOKEN), video: e.ENABLE_EXPERIMENTAL_VIDEO === 'true' && Boolean(e.GEMINI_API_KEY), deploy: Boolean(ADMIN_PASSWORD || CID) });
});
// Owner-only website hosting. The sandbox header keeps hosted pages away from app cookies and APIs.
app.post('/deploy', (req, res) => {
  if (!user(req)?.admin) return res.status(403).json({ error: 'Only the owner can deploy. Log in at /admin.html first.' });
  const html = req.body?.html;
  if (typeof html !== 'string' || !html.trim() || html.length > 1000000) return res.status(400).json({ error: 'HTML is empty or too large' });
  const id = crypto.randomBytes(6).toString('hex');
  fs.mkdirSync(`${DATA}/sites`, { recursive: true });
  fs.writeFileSync(`${DATA}/sites/${id}.html`, html);
  res.json({ url: '/s/' + id });
});
app.get('/s/:id', (req, res) => {
  const f = `${DATA}/sites/${req.params.id}.html`;
  if (!/^[a-f0-9]{12}$/.test(req.params.id) || !fs.existsSync(f)) return res.status(404).send('Not found');
  res.set('Content-Security-Policy', 'sandbox allow-scripts allow-forms allow-popups').type('html').send(fs.readFileSync(f, 'utf8'));
});
app.get('/health', (req, res) => res.json({ ok: true, aiProvider: provider(), note: 'App is running; this does not verify the AI model is installed.' }));
app.post('/login', wrap(async (req, res) => {
  const p = (await google.verifyIdToken({ idToken: req.body.credential, audience: CID })).getPayload();
  if (!p.email_verified) throw new Error('Email not verified');
  start(req, res, p.email, p.email === ADMIN_EMAIL);
}));
const chat = wrap(async (req, res) => {
  const { message = '', history = [], file } = req.body;
  const reply = await ask(message, history, file);
  fs.appendFileSync(`${DATA}/log.jsonl`, JSON.stringify({ time: new Date().toISOString(), email: req.user.email, q: message, a: reply }) + '\n');
  res.json({ reply });
});
app.post('/chat', auth, chat);
app.post('/api/v1/chat', auth, chat);
app.post('/like', auth, (req, res) => { fs.appendFileSync(`${DATA}/likes.jsonl`, JSON.stringify({ email: req.user.email, a: String(req.body.text) }) + '\n'); res.json({ ok: true }); });
app.post('/key', auth, (req, res) => res.json({ key: token({ email: req.user.email, exp: Date.now() + 2592e6 }) }));
app.post('/image', auth, wrap(async (req, res) => res.json({ image: await image(req.body.prompt) })));
app.get('/credits', auth, (req, res) => res.json({ left: balance(req.user.email) }));
app.post('/edit', auth, express.json({ limit: '45mb' }), wrap(async (req, res) => res.json({ result: await edit(req.body) })));
app.post('/video', auth, wrap(async (req, res) => {
  if (!req.user.admin && process.env.VIDEO_FOR_ALL !== 'true') return res.status(403).json({ error: 'AI video is for the owner only (it costs money).' });
  res.json({ video: await video(req.body.prompt, req.body.seconds) });
}));
app.post('/pair', auth, wrap(async (req, res) => res.json({ code: await pair(req.user.email, String(req.body.phone).replace(/\D/g, '')) })));
app.get('/admin/logs', (req, res) => {
  if (!user(req)?.admin) return res.status(403).json({ error: 'Admin only' });
  const t = fs.existsSync(`${DATA}/log.jsonl`) ? fs.readFileSync(`${DATA}/log.jsonl`, 'utf8') : '';
  res.json(t.trim().split('\n').filter(Boolean).slice(-200).reverse().map(JSON.parse));
});
app.use((err, req, res, next) => { if (res.headersSent) return next(err); res.status(err.status || 500).json({ error: err.type === 'entity.too.large' ? 'File is too large' : err instanceof SyntaxError ? 'Invalid JSON request' : 'Request failed' }); });
app.listen(process.env.PORT || 3000, () => console.log('Marco GPT running'));
