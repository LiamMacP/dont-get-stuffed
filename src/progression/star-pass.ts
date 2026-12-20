import { Wardrobe } from './wardrobe.ts';
type Credit = [source: string, biscuits: number];
export type Wallet = { source: string; balance: number; owned: string[]; imports: Credit[] };
// An address contributes its lifetime earnings once. Merge by maximum
// credit per source and charge each unique outfit once, even on a return trip.

const validSource = (s: unknown) => typeof s === 'string' && /^[a-z0-9]{10}$/.test(s);
const validCredit = (row: unknown) =>
  Array.isArray(row) &&
  row.length === 2 &&
  validSource(row[0]) &&
  Number.isSafeInteger(row[1]) &&
  row[1] > 0;
const spent = (keys: string[]) =>
  Wardrobe.items.reduce((sum, item) => sum + (keys.includes(item.key) ? item.price : 0), 0);
const total = (credits: Map<string, number>) => [...credits.values()].reduce((a, b) => a + b, 0);
function newSource() {
  const n = new Uint32Array(2);
  if (typeof globalThis.crypto?.getRandomValues === 'function') crypto.getRandomValues(n);
  else for (let i = 0; i < 2; i++) n[i] = Math.random() * 2 ** 32;
  return Array.from(n, (v) => v.toString(36).padStart(5, '0').slice(-5)).join('');
}
function earnings(data: Wallet) {
  const credits = new Map(data.imports);
  const local = data.balance + spent(data.owned) - total(credits);
  if (local > 0) credits.set(data.source, local);
  return credits;
}
// This checksum catches copy errors. Family passes are not credentials.
function checksum(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
function encode(data: Wallet) {
  const credits = earnings(data);
  if (!credits.size) return '';
  const rows = Array.from(credits, ([k, v]) => k + v.toString(36)).sort();
  const body = 'dgs1-' + rows.join('.') + '-' + data.owned.slice().sort().join('.');
  return (body + '-' + checksum(body)).toUpperCase();
}
function merge(data: Wallet, input: unknown) {
  const bad = { error: 'Check the pass and paste the whole code again.' };
  if (typeof input !== 'string' || input.length > 4096) return bad;
  const text = input.trim().toLowerCase();
  const [version, rows, items, check, ...extra] = text.split('-');
  if (
    version !== 'dgs1' ||
    !rows ||
    !check ||
    extra.length ||
    check !== checksum(text.slice(0, text.lastIndexOf('-')))
  )
    return bad;
  const keys = items ? items.split('.') : [];
  if (keys.some((k) => !Wardrobe.items.some((item) => item.key === k))) return bad;
  const incoming = rows.split('.').map<Credit>((s) => [s.slice(0, 10), parseInt(s.slice(10), 36)]);
  if (!/^[a-z0-9.]+$/.test(rows) || !incoming.every(validCredit)) return bad;
  const credits = earnings(data);
  for (const [k, v] of incoming) credits.set(k, Math.max(credits.get(k) || 0, v));
  // Leave a slot for local earnings if this browser has none yet.
  if (credits.size + (credits.has(data.source) ? 0 : 1) > 128)
    return { error: 'This tin already has too many different saves.' };
  const owned = [...new Set([...data.owned, ...keys])];
  const balance = total(credits) - spent(owned);
  if (!Number.isSafeInteger(total(credits))) return bad;
  if (balance < 0)
    return {
      error: 'Those tins spent the same biscuits. Earn ' + -balance + ' more here and try again.',
    };
  credits.delete(data.source);
  return { balance, owned, imports: [...credits] };
}
export const StarPass = { validSource, validCredit, newSource, encode, merge };
