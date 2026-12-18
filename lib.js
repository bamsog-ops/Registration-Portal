import { Pool, neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import crypto from 'crypto';
neonConfig.webSocketConstructor = ws;
export const pool = globalThis._pool || (globalThis._pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));
export const q = (s, a) => pool.query(s, a).then(r => r.rows);
export async function tx(fn) {
  const c = await pool.connect();
  try { await c.query('begin'); const r = await fn((s, a) => c.query(s, a).then(r => r.rows)); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
export const sha = s => crypto.createHash('sha256').update(String(s).trim().toLowerCase()).digest('hex');
export const code = () => crypto.randomBytes(5).toString('hex');
const mac = v => crypto.createHmac('sha256', process.env.SESSION_SECRET || 'change-me').update(v).digest('hex');
export const sign = v => v + '.' + mac(v);
export const unsign = t => { const i = (t || '').lastIndexOf('.'); const v = (t || '').slice(0, i), m = (t || '').slice(i + 1); try { return i > 0 && crypto.timingSafeEqual(Buffer.from(m), Buffer.from(mac(v))) ? v : null; } catch { return null; } };
export class E extends Error { constructor(m, s = 400, f) { super(m); this.s = s; this.f = f; } }
export const RE = { email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, phone: /^(?:\+251|0)[79]\d{8}$|^\+\d{8,15}$/, gh: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i, url: /^https?:\/\/\S+$/i, id: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i };
