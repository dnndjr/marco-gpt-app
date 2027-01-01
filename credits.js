import fs from 'node:fs';
import path from 'node:path';
const DIR = process.env.DATA_DIR || 'data', FILE = path.join(DIR,'credits.json');
export const DAILY = 15000; // App quota, NOT money or AI provider credits.
fs.mkdirSync(DIR,{recursive:true});
const db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE,'utf8')) : Object.create(null);
const save = () => { fs.writeFileSync(FILE+'.tmp',JSON.stringify(db),{mode:0o600}); fs.renameSync(FILE+'.tmp',FILE); };
export function balance(email) {
  const day = new Date().toISOString().slice(0,10);
  if (!Object.hasOwn(db,email) || db[email].day !== day) { Object.defineProperty(db,email,{value:{day,left:DAILY},enumerable:true,writable:true,configurable:true}); save(); }
  return db[email].left;
}
export function spend(email,n) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid credit cost');
  if (balance(email) < n) return false;
  db[email].left -= n; save(); return true;
}
export function refund(email,n,day) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid credit refund');
  balance(email);
  if (db[email].day === day) { db[email].left = Math.min(DAILY,db[email].left+n); save(); }
}
