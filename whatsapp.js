import makeWASocket, { useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys';
import crypto from 'node:crypto';
import fs from 'node:fs';
import pino from 'pino';
import { ask } from './ai.js';
import { spend, refund } from './credits.js';
const DATA = process.env.DATA_DIR || 'data';
const live = new Map();
async function start(id) {
  const { state, saveCreds } = await useMultiFileAuthState(DATA + '/wa/' + id);
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  live.set(id, sock);
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', u => {
    if (u.connection !== 'close') return;
    if (u.lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut) {
      live.delete(id); fs.rmSync(DATA + '/wa/' + id, { recursive: true, force: true });
    } else setTimeout(() => start(id).catch(() => live.delete(id)), 3000);
  });
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      const t = m.message?.conversation || m.message?.extendedTextMessage?.text;
      if (!t?.startsWith('.ai ')) continue; // only commands, other chats are ignored
      const account = 'wa-' + id;
      const day = new Date().toISOString().slice(0, 10);
      if (!spend(account, 10)) { await sock.sendMessage(m.key.remoteJid, { text: 'App quota finished; it resets tomorrow UTC.' }, { quoted: m }).catch(() => {}); continue; }
      try { await sock.sendMessage(m.key.remoteJid, { text: await ask(t.slice(4)) }, { quoted: m }); }
      catch { refund(account, 10, day); await sock.sendMessage(m.key.remoteJid, { text: 'AI is unavailable. Ask the owner to check its configuration.' }, { quoted: m }).catch(() => {}); }
    }
  });
  return sock;
}
export async function pair(email, phone) {
  if (!/^\d{8,15}$/.test(phone)) throw new Error('Enter a valid phone number with country code');
  const id = crypto.createHash('sha256').update(email).digest('hex').slice(0, 16);
  const sock = live.get(id) || await start(id);
  if (sock.authState.creds.registered) return 'Already linked';
  await new Promise(r => setTimeout(r, 3000));
  return sock.requestPairingCode(phone);
}
if (fs.existsSync(DATA + '/wa')) fs.readdirSync(DATA + '/wa').forEach(id => start(id).catch(() => live.delete(id)));
