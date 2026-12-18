'use client';
import { useState, useEffect } from 'react';
import { api, Fld, SKILLS } from '../../ui';
export default function Board() {
  const [d, setD] = useState(null), [f, setF] = useState(''), [t, setT] = useState(null), [id, setId] = useState(''), [code, setCode] = useState(''), [gn, setGn] = useState(''), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { api('board').then(setD).catch(e => setMsg({ bad: 1, t: e.message })); }, []);
  async function send(e) { e.preventDefault(); setBusy(true); setMsg(null);
    try { const r = await api('req/send', { id: id.trim(), code: code.trim(), groupName: gn, ...(t.g ? { groupId: t.id } : { memberId: t.id }) }); setMsg({ t: r.msg + '. They will see it on their status page.' }); setT(null); } catch (x) { setMsg({ bad: 1, t: x.message }); } setBusy(false); }
  const solos = d ? d.solos.filter(s => !f || s.skills?.includes(f)) : [];
  return <><h1 style={{ fontSize: 44 }}>Solo board</h1><p className="lead">Confirmed solo programmers and groups with a free spot. Send a request with your registration ID and access code. Then find each other in the Telegram group.</p>
    {msg && <p className={'msg ' + (msg.bad ? 'bad' : 'good')} role="status">{msg.t}</p>}
    {t && <form className="card" onSubmit={send}><h2>{t.g ? `Join ${t.name}` : `Team up with ${t.name}`}</h2>
      {!t.g && <Fld l="Proposed group name" value={gn} onChange={e => setGn(e.target.value)} />}
      <div className="row2"><Fld l="Your registration ID" value={id} onChange={e => setId(e.target.value)} /><Fld l="Your access code" value={code} onChange={e => setCode(e.target.value)} autoCapitalize="none" /></div>
      <button disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>{' '}<button type="button" className="ghost" onClick={() => setT(null)}>Close</button></form>}
    {!d ? <p className="mut">Loading…</p> : <>
      <h2>Groups with a free spot</h2>{!d.groups.length && <p className="mut">No open groups yet.</p>}
      <div className="grid">{d.groups.map(g => <div className="card" key={g.id}><b>{g.name}</b><p className="mut">{g.members.join(', ')}<br />{g.free} free spot{g.free > 1 ? 's' : ''}</p><button className="sm" onClick={() => { setT({ g: 1, id: g.id, name: g.name }); window.scrollTo(0, 0); }}>Ask to join</button></div>)}</div>
      <h2 style={{ marginTop: 28 }}>Solo competitors</h2>
      <div className="chips">{['', ...SKILLS].map(s => <button key={s} className={'chip' + (f === s ? ' on' : '')} onClick={() => setF(s)}>{s || 'All skills'}</button>)}</div>
      {!solos.length && <p className="mut">Nobody here yet for this skill. Check back after more registrations are confirmed.</p>}
      <div className="grid">{solos.map(s => <div className="card" key={s.mid}><b>{s.name}</b><p className="mut">{(s.skills || []).join(', ')}</p><button className="sm" onClick={() => { setT({ id: s.mid, name: s.name }); window.scrollTo(0, 0); }}>Send teammate request</button></div>)}</div></>}</>;
}
