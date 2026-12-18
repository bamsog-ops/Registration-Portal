import { NextResponse as N } from 'next/server';
import { cookies } from 'next/headers';
import { q, tx, sha, code, sign, unsign, E, RE } from '../../../lib';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const KEYS = ['film_cap', 'fee_programming', 'fee_film', 'pay_programming', 'pay_film', 'tg_programming', 'tg_film'];
const OPEN = "status in ('Pending Review','Confirmed')";
const settings = async () => Object.fromEntries((await q('select key,value from setting')).map(r => [r.key, r.value]));
const log = (d, a, t, x = 'system') => d('insert into audit_log(actor,action,target) values($1,$2,$3)', [x, a, t]);
const auth = async (id, c) => { if (!RE.id.test(id || '')) throw new E('Invalid ID or access code', 403); const [r] = await q('select * from registration where id=$1 and access_code_hash=$2', [id, sha(c || '')]); if (!r) throw new E('Invalid ID or access code', 403); return r; };
const admin = () => { const c = cookies().get('adm'); if (!c || unsign(c.value) !== 'admin') throw new E('Login required', 401); };

async function register(b) {
  const f = {}, film = b.track === 'film', kind = film ? 'film' : b.kind === 'solo' ? 'solo' : 'prog_group';
  const ms = (b.members || []).map(m => ({ n: (m.name || '').trim(), p: (m.phone || '').replace(/[\s-]/g, ''), e: (m.email || '').trim().toLowerCase(), g: (m.github || '').trim() }));
  const [lo, hi] = film ? [3, 4] : kind === 'solo' ? [1, 1] : [2, 3];
  if (ms.length < lo || ms.length > hi) f.members = `This needs ${lo === hi ? lo : lo + ' to ' + hi} members`;
  ms.forEach((m, i) => { const k = x => `m${i}.${x}`;
    if (!m.n) f[k('name')] = 'Required';
    if (!RE.phone.test(m.p)) f[k('phone')] = 'Use +251…, 09… or 07…';
    if (!film) { if (!RE.email.test(m.e)) f[k('email')] = 'Enter a valid email'; if (!RE.gh.test(m.g)) f[k('github')] = 'Not a valid GitHub username'; } });
  const skills = kind === 'solo' ? [...new Set((b.skills || []).map(s => String(s).trim().slice(0, 30)).filter(Boolean))].slice(0, 12) : null;
  if (kind === 'solo' && !skills.length) f.skills = 'Pick at least one skill';
  const name = (b.teamName || '').trim().slice(0, 60); if (kind !== 'solo' && !name) f.teamName = 'Required';
  const link = (b.link || '').trim(); if (!RE.url.test(link)) f.link = 'Must start with http:// or https://';
  if (!Object.keys(f).length && !film) await Promise.all(ms.map(async (m, i) => { try { const r = await fetch('https://api.github.com/users/' + m.g, { headers: { 'User-Agent': 'reg' }, signal: AbortSignal.timeout(3000) }); if (r.status === 404) f[`m${i}.github`] = 'GitHub account not found'; } catch {} }));
  if (Object.keys(f).length) throw new E('Please fix the highlighted fields', 422, f);
  const c = code();
  try {
    const id = await tx(async d => {
      if (film) { const [{ value }] = await d("select value from setting where key='film_cap' for update"); const [{ n }] = await d(`select count(*)::int n from registration where track='film' and ${OPEN}`); if (n >= +value) throw new E('Film registration is full', 409); }
      const [r] = await d('insert into registration(track,kind,team_name,verification_link,access_code_hash) values($1,$2,$3,$4,$5) returning id', [film ? 'film' : 'programming', kind, name || null, link, sha(c)]);
      const gid = kind === 'prog_group' ? (await d('insert into prog_group(name) values($1) returning id', [name]))[0].id : null;
      for (const m of ms) await d('insert into member(registration_id,group_id,full_name,phone,email,github,skillset) values($1,$2,$3,$4,$5,$6,$7)', [r.id, gid, m.n, m.p, m.e || null, m.g || null, skills]);
      return r.id;
    });
    return { id, code: c };
  } catch (e) {
    if (e.code === '23505') { const k = e.constraint; throw new E('Already registered', 409, k === 'u_link' ? { link: 'This payment link was already used' } : k === 'u_gname' ? { teamName: 'This group name is taken' } : { form: 'That email, phone or GitHub username is already registered' }); }
    throw e;
  }
}

const H = {
  'GET config': async () => { const s = await settings(); const [{ n }] = await q(`select count(*)::int n from registration where track='film' and ${OPEN}`);
    return { fee: { programming: s.fee_programming, film: s.fee_film }, pay: { programming: s.pay_programming, film: s.pay_film }, cap: +s.film_cap, left: Math.max(0, +s.film_cap - n) }; },
  'POST register': ({ b }) => register(b),
  'POST status': async ({ b }) => { const r = await auth(b.id, b.code), s = await settings();
    const members = await q('select id,full_name,group_id,skillset from member where registration_id=$1', [r.id]);
    const gids = [...new Set(members.map(m => m.group_id).filter(Boolean))];
    const gm = gids.length ? await q('select g.name,m.full_name from member m join prog_group g on g.id=m.group_id where g.id=any($1)', [gids]) : [];
    const reqs = await q(`select gr.id,gr.status,gr.proposed_group_name pname,gr.from_registration=$1 mine,
      (select full_name from member where registration_id=gr.from_registration limit 1) from_name,
      (select name from prog_group where id=gr.to_group) group_name,
      (select full_name from member where registration_id=gr.to_registration limit 1) to_name
      from group_request gr where gr.from_registration=$1 or gr.to_registration=$1 or gr.to_group=any($2) order by gr.created_at desc limit 50`, [r.id, gids]);
    return { id: r.id, track: r.track, kind: r.kind, status: r.status, team: r.team_name, members, reqs, group: gm.length ? { name: gm[0].name, members: gm.map(x => x.full_name) } : null, tg: r.status === 'Confirmed' ? s['tg_' + r.track] : null }; },
  'GET board': async () => ({
    solos: await q("select m.id mid,m.full_name name,m.skillset skills from member m join registration r on r.id=m.registration_id where r.kind='solo' and r.status='Confirmed' and m.group_id is null and m.active order by r.created_at"),
    groups: await q("select g.id,g.name,array_agg(m.full_name) members,3-count(*)::int free from prog_group g join member m on m.group_id=g.id where g.active and exists(select 1 from member m2 join registration r on r.id=m2.registration_id where m2.group_id=g.id and r.status='Confirmed') group by g.id having count(*)<3 order by g.name") }),
  'POST req/send': async ({ b }) => { const r = await auth(b.id, b.code); return tx(async d => {
    const [me] = await d('select group_id from member where registration_id=$1', [r.id]);
    if (r.kind !== 'solo' || r.status !== 'Confirmed' || me.group_id) throw new E('Only confirmed solo competitors without a group can send requests', 403);
    let toReg = null, toGroup = null, pname = null;
    if (b.groupId) { if (!RE.id.test(b.groupId)) throw new E('Bad group'); const [g] = await d('select (select count(*)::int from member where group_id=g.id) n from prog_group g where id=$1 and active', [b.groupId]); if (!g || g.n >= 3) throw new E('That group has no free spot', 409); toGroup = b.groupId; }
    else { if (!RE.id.test(b.memberId || '')) throw new E('Bad target'); const [t] = await d("select m.registration_id from member m join registration rg on rg.id=m.registration_id where m.id=$1 and rg.kind='solo' and rg.status='Confirmed' and m.group_id is null", [b.memberId]);
      if (!t || t.registration_id === r.id) throw new E('That competitor is not available', 409); pname = (b.groupName || '').trim().slice(0, 60); if (!pname) throw new E('Enter a group name', 422); toReg = t.registration_id; }
    if ((await d("select 1 from group_request where status='Pending' and from_registration=$1 and to_registration is not distinct from $2::uuid and to_group is not distinct from $3::uuid", [r.id, toReg, toGroup])).length) throw new E('You already sent this request', 409);
    await d('insert into group_request(from_registration,to_registration,to_group,proposed_group_name) values($1,$2,$3,$4)', [r.id, toReg, toGroup, pname]);
    return { msg: 'Request sent' }; }); },
  'POST req/answer': async ({ b }) => { const r = await auth(b.id, b.code); return tx(async d => {
    if (!RE.id.test(b.reqId || '')) throw new E('Bad request');
    const [x] = await d('select * from group_request where id=$1 for update', [b.reqId]); if (!x || x.status !== 'Pending') throw new E('This request is no longer pending', 409);
    const mine = x.to_registration === r.id || (x.to_group && (await d('select 1 from member where registration_id=$1 and group_id=$2', [r.id, x.to_group])).length);
    if (!mine) throw new E('Not your request', 403);
    const end = async (st, msg) => { await d('update group_request set status=$2,answered_at=now() where id=$1', [x.id, st]); return { msg }; };
    if (!b.accept) return end('Declined', 'Request declined');
    const lock = id => d("select m.id,m.group_id,rg.status from member m join registration rg on rg.id=m.registration_id where m.registration_id=$1 for update of m", [id]).then(a => a[0]);
    const snd = await lock(x.from_registration);
    if (!snd || snd.group_id || snd.status !== 'Confirmed') return end('Declined', 'The sender is no longer available. Request declined.');
    const others = [x.from_registration];
    if (x.to_group) {
      await d('select id from prog_group where id=$1 for update', [x.to_group]);
      const [{ n }] = await d('select count(*)::int n from member where group_id=$1', [x.to_group]);
      if (n >= 3) return end('Declined', 'That group is already full. Request declined automatically.');
      await d('update member set group_id=$1 where id=$2', [x.to_group, snd.id]);
    } else {
      const rec = await lock(x.to_registration); if (!rec || rec.group_id) return end('Declined', 'You are already in a group.');
      let g; try { [g] = await d('insert into prog_group(name) values($1) returning id', [x.proposed_group_name]); } catch (e) { if (e.code === '23505') throw new E('That group name is taken. Ask the sender to resend with another name.', 409); throw e; }
      await d('update member set group_id=$1 where id=any($2)', [g.id, [snd.id, rec.id]]); others.push(x.to_registration);
    }
    await d("update group_request set status='Cancelled',answered_at=now() where status='Pending' and id<>$1 and (from_registration=any($2) or to_registration=any($2))", [x.id, others]);
    await d("update group_request set status='Accepted',answered_at=now() where id=$1", [x.id]);
    return { msg: 'Accepted. Your group is formed.' }; }); },
  'POST req/cancel': async ({ b }) => { const r = await auth(b.id, b.code); if (!RE.id.test(b.reqId || '')) throw new E('Bad request');
    const u = await q("update group_request set status='Cancelled',answered_at=now() where id=$1 and from_registration=$2 and status='Pending' returning id", [b.reqId, r.id]); if (!u.length) throw new E('Nothing to cancel', 409); return { msg: 'Request cancelled' }; },
  'POST admin/login': ({ b }) => { if (!process.env.ADMIN_USER || b.user !== process.env.ADMIN_USER || b.pass !== process.env.ADMIN_PASS) throw new E('Wrong credentials', 401); return { ok: 1, _cookie: sign('admin') }; },
  'GET admin/list': async () => ({ regs: await q(`select r.id,r.track,r.kind,r.status,r.team_name,r.verification_link link,r.created_at,r.reviewed_by,
    (select json_agg(json_build_object('id',m.id,'name',m.full_name,'phone',m.phone,'email',m.email,'github',m.github,'skills',m.skillset,'group',(select name from prog_group where id=m.group_id))) from member m where m.registration_id=r.id) members
    from registration r order by r.created_at desc limit 2000`),
    reqs: await q("select gr.id,gr.status,gr.proposed_group_name pname,(select full_name from member where registration_id=gr.from_registration limit 1) from_name,(select full_name from member where registration_id=gr.to_registration limit 1) to_name,(select name from prog_group where id=gr.to_group) group_name from group_request gr order by gr.created_at desc limit 200"),
    cfg: await settings() }),
  'POST admin/review': async ({ b }) => { if (!['Confirmed', 'Rejected', 'Cancelled', 'Pending Review'].includes(b.status) || !RE.id.test(b.id || '')) throw new E('Bad input');
    await tx(async d => { const [r] = await d('select status,track from registration where id=$1 for update', [b.id]); if (!r) throw new E('Not found', 404);
      const dead = ['Rejected', 'Cancelled'].includes(b.status);
      if (r.track === 'film' && !dead && ['Rejected', 'Cancelled'].includes(r.status)) { const [{ value }] = await d("select value from setting where key='film_cap' for update"); const [{ n }] = await d(`select count(*)::int n from registration where track='film' and ${OPEN}`); if (n >= +value) throw new E('No film slot is free', 409); }
      await d('update registration set status=$2,reviewed_at=now(),reviewed_by=$3 where id=$1', [b.id, b.status, 'admin']);
      await d('update member set active=$2 where registration_id=$1', [b.id, !dead]);
      if (dead) { await d('update member set group_id=null where registration_id=$1', [b.id]); await d('update prog_group g set active=false where active and not exists(select 1 from member m where m.group_id=g.id)'); await d("update group_request set status='Cancelled',answered_at=now() where status='Pending' and (from_registration=$1 or to_registration=$1)", [b.id]); }
      await log(d, b.status, b.id, 'admin'); }); return { ok: 1 }; },
  'POST admin/config': async ({ b }) => { if (!KEYS.includes(b.key)) throw new E('Unknown setting'); if (b.key === 'film_cap' && !(+b.value >= 0)) throw new E('Cap must be a number');
    await tx(async d => { await d('insert into setting values($1,$2) on conflict(key) do update set value=$2', [b.key, String(b.value)]); await log(d, 'config ' + b.key, String(b.value), 'admin'); }); return { ok: 1 }; },
  'POST admin/assign': async ({ b }) => { if (!RE.id.test(b.memberId || '')) throw new E('Bad member');
    await tx(async d => { const name = (b.groupName || '').trim();
      if (!name) await d('update member set group_id=null where id=$1', [b.memberId]);
      else { let [g] = await d('select id from prog_group where lower(name)=lower($1) and active for update', [name]); if (!g) [g] = await d('insert into prog_group(name) values($1) returning id', [name]);
        const [{ n }] = await d('select count(*)::int n from member where group_id=$1 and id<>$2', [g.id, b.memberId]); if (n >= 3) throw new E('Group already has 3 members', 409);
        await d('update member set group_id=$1 where id=$2', [g.id, b.memberId]); }
      await d('update prog_group g set active=false where active and not exists(select 1 from member m where m.group_id=g.id)'); await log(d, 'assign ' + (name || '(remove)'), b.memberId, 'admin'); }); return { ok: 1 }; },
};

async function run(req, { params }) {
  const key = req.method + ' ' + params.p.join('/');
  try {
    const h = H[key]; if (!h) throw new E('Not found', 404);
    if (params.p[0] === 'admin' && params.p[1] !== 'login') admin();
    if (key === 'GET admin/csv') return;
    const b = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const out = await h({ b }); const ck = out && out._cookie; if (ck) delete out._cookie;
    const res = N.json(out, { headers: ['GET config', 'GET board'].includes(key) ? { 'Cache-Control': 's-maxage=5, stale-while-revalidate=30' } : {} });
    if (ck) res.cookies.set('adm', ck, { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 43200 });
    return res;
  } catch (e) { if (!(e instanceof E)) console.error(e); return N.json({ error: e instanceof E ? e.message : 'Server error. Please try again.', fields: e.f }, { status: e instanceof E ? e.s : 500 }); }
}
export async function GET(req, c) {
  if (c.params.p.join('/') === 'admin/csv') { try { admin(); } catch { return new Response('Login required', { status: 401 }); }
    const rows = await q("select r.id,r.track,r.kind,r.status,r.team_name,r.verification_link,r.created_at,m.full_name,m.phone,m.email,m.github,array_to_string(m.skillset,'; ') skills,g.name grp from registration r join member m on m.registration_id=r.id left join prog_group g on g.id=m.group_id order by r.created_at");
    const cols = rows[0] ? Object.keys(rows[0]) : []; const esc = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"';
    return new Response([cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n'), { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename=registrations.csv' } }); }
  return run(req, c);
}
export const POST = run;
