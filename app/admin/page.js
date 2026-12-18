'use client';
import { useState, useEffect } from 'react';
import { api, Fld, Badge } from '../../ui';
export default function Admin() {
  const [d, setD] = useState(null), [auth, setAuth] = useState(true), [u, setU] = useState(''), [p, setP] = useState(''), [msg, setMsg] = useState(''), [fs, setFs] = useState({ q: '', track: '', status: '', kind: '' }), [cfg, setCfg] = useState({}), [open, setOpen] = useState(null);
  const load = () => api('admin/list').then(r => { setD(r); setCfg(r.cfg); setAuth(true); }).catch(e => { if (e.s === 401) setAuth(false); else setMsg(e.message); });
  useEffect(() => { load(); }, []);
  const run = async (path, b) => { try { await api(path, b); setMsg('Saved'); load(); } catch (e) { setMsg(e.message); } };
  if (!auth) return <form className="card" onSubmit={async e => { e.preventDefault(); try { await api('admin/login', { user: u, pass: p }); load(); } catch (x) { setMsg(x.message); } }}><h2>Organizer login</h2>{msg && <p className="msg bad">{msg}</p>}<Fld l="Username" value={u} onChange={e => setU(e.target.value)} /><Fld l="Password" type="password" value={p} onChange={e => setP(e.target.value)} /><button>Log in</button></form>;
  if (!d) return <p className="mut">Loading…</p>;
  const R = d.regs, n = (fn) => R.filter(fn).length, live = r => !['Rejected', 'Cancelled'].includes(r.status);
  const rows = R.filter(r => (!fs.track || r.track === fs.track) && (!fs.status || r.status === fs.status) && (!fs.kind || r.kind === fs.kind) && (!fs.q || JSON.stringify(r).toLowerCase().includes(fs.q.toLowerCase())));
  const set = k => e => setFs({ ...fs, [k]: e.target.value });
  return <><h1 style={{ fontSize: 40 }}>Organizer dashboard</h1>{msg && <p className="msg" role="status">{msg}</p>}
    <div className="stats"><div><b>{n(r => r.track === 'programming')}</b>Programming</div><div><b>{n(r => r.track === 'film')}</b>Film</div><div><b>{n(r => r.status === 'Confirmed')}</b>Confirmed</div><div><b>{n(r => r.status === 'Pending Review')}</b>Pending</div><div><b>{Math.max(0, +cfg.film_cap - n(r => r.track === 'film' && live(r)))}</b>Film slots left</div></div>
    <div className="card"><div className="bar"><input placeholder="Search name, email, team…" value={fs.q} onChange={set('q')} />
      <select value={fs.track} onChange={set('track')}><option value="">All tracks</option><option>programming</option><option>film</option></select>
      <select value={fs.kind} onChange={set('kind')}><option value="">All types</option><option value="prog_group">Group</option><option value="solo">Solo</option><option value="film">Film team</option></select>
      <select value={fs.status} onChange={set('status')}><option value="">All statuses</option>{['Pending Review', 'Confirmed', 'Rejected', 'Cancelled'].map(s => <option key={s}>{s}</option>)}</select>
      <a className="btn ghost" href="/api/admin/csv">Export CSV</a></div>
      <div className="tw"><table><thead><tr><th>Who</th><th>Type</th><th>Status</th><th>Payment link</th><th>Actions</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}>
        <td><b>{r.team_name || r.members[0].name}</b><br /><button className="ghost sm" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide' : 'Details'}</button>
          {open === r.id && r.members.map(m => <div key={m.id} className="mut" style={{ marginTop: 6 }}>{m.name} · {m.phone}{m.email && ` · ${m.email} · @${m.github}`}{m.skills && ` · ${m.skills.join(', ')}`}{m.group && ` · group ${m.group}`}
            {r.track === 'programming' && <> <button className="ghost sm" onClick={() => { const g = prompt('Move to group (blank to remove from group):', m.group || ''); if (g !== null) run('admin/assign', { memberId: m.id, groupName: g }); }}>Group…</button></>}</div>)}</td>
        <td>{r.kind}</td><td><Badge s={r.status} /></td><td><a href={r.link} target="_blank" rel="noopener noreferrer nofollow">Open</a></td>
        <td>{r.status !== 'Confirmed' && <button className="ok sm" onClick={() => run('admin/review', { id: r.id, status: 'Confirmed' })}>Confirm</button>}{' '}{r.status === 'Pending Review' && <button className="no sm" onClick={() => run('admin/review', { id: r.id, status: 'Rejected' })}>Reject</button>}{' '}{!['Cancelled', 'Rejected'].includes(r.status) && <button className="ghost sm" onClick={() => confirm('Cancel this registration?') && run('admin/review', { id: r.id, status: 'Cancelled' })}>Cancel</button>}</td></tr>)}</tbody></table></div></div>
    <div className="card"><h2>Settings</h2><div className="grid">{[['film_cap', 'Film team cap'], ['fee_programming', 'Programming fee'], ['fee_film', 'Film fee'], ['pay_programming', 'Programming payment link'], ['pay_film', 'Film payment link'], ['tg_programming', 'Programming Telegram link'], ['tg_film', 'Film Telegram link']].map(([k, l]) => <div key={k}><Fld l={l} value={cfg[k] ?? ''} onChange={e => setCfg({ ...cfg, [k]: e.target.value })} /><button className="sm" onClick={() => run('admin/config', { key: k, value: cfg[k] })}>Save</button></div>)}</div></div>
    <div className="card"><h2>Teammate requests</h2>{!d.reqs.length && <p className="mut">None yet.</p>}{d.reqs.map(r => <p key={r.id} style={{ margin: '6px 0' }}>{r.from_name} → {r.group_name ? `join ${r.group_name}` : `${r.to_name} as ${r.pname}`} <Badge s={r.status} /></p>)}</div></>;
}
