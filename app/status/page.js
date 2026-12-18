'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { api, Fld, Badge } from '../../ui';
export default function Status() {
  const [id, setId] = useState(''), [code, setCode] = useState(''), [d, setD] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false);
  const load = async (i = id, c = code) => { setBusy(true); try { setD(await api('status', { id: i.trim(), code: c.trim() })); } catch (e) { setD(null); setMsg({ bad: 1, t: e.message }); } setBusy(false); };
  useEffect(() => { const p = new URLSearchParams(location.search); if (p.get('id')) setId(p.get('id')); }, []);
  const act = async (path, body) => { try { const r = await api(path, { id, code, ...body }); setMsg({ t: r.msg }); } catch (e) { setMsg({ bad: 1, t: e.message }); } load(); };
  return <><h1 style={{ fontSize: 44 }}>My status</h1>
    {!d ? <form className="card" onSubmit={e => { e.preventDefault(); setMsg(null); load(); }}>
      {msg && <p className={'msg ' + (msg.bad ? 'bad' : '')} role="alert">{msg.t}</p>}
      <Fld l="Registration ID" value={id} onChange={e => setId(e.target.value)} /><Fld l="Access code" value={code} onChange={e => setCode(e.target.value)} autoCapitalize="none" /><button disabled={busy}>{busy ? 'Checking…' : 'Check status'}</button></form> : <>
      {msg && <p className={'msg ' + (msg.bad ? 'bad' : 'good')} role="status">{msg.t}</p>}
      <div className="card"><h2>{d.team || d.members[0]?.full_name} <Badge s={d.status} /></h2>
        <p className="mut">{d.track === 'film' ? 'Film making team' : d.kind === 'solo' ? 'Programming, solo' : 'Programming group'}. Members: {d.members.map(m => m.full_name).join(', ')}</p>
        {d.status === 'Pending Review' && <p>An organizer is checking your payment. Refresh to see updates.</p>}
        {d.status === 'Rejected' && <p className="msg bad">Your payment could not be verified. Contact the organizers.</p>}
        {d.status === 'Confirmed' && <div className="msg good"><b>Confirmed.</b> {d.track === 'film' ? 'Joining the Telegram group is recommended for notices.' : d.kind === 'solo' ? 'Join the Telegram group to find a teammate.' : 'Join the Telegram group for notices.'}{' '}
          {d.tg ? <a href={d.tg} target="_blank" rel="noopener noreferrer"><b>Open Telegram</b></a> : 'The invite link will appear here soon.'}</div>}
        {d.kind === 'solo' && d.status === 'Confirmed' && !d.group && <Link href="/board" className="btn">Find a teammate on the board</Link>}
        {d.group && <p><b>Group: {d.group.name}</b><br />{d.group.members.join(', ')}</p>}
        <button className="ghost sm" onClick={() => load()}>Refresh</button>{' '}<button className="ghost sm" onClick={() => { setD(null); setCode(''); }}>Sign out</button></div>
      {d.reqs.length > 0 && <div className="card"><h2>Teammate requests</h2>{d.reqs.map(r => <div key={r.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
        <p style={{ margin: 0 }}>{r.mine ? <>You asked {r.group_name ? <>to join <b>{r.group_name}</b></> : <><b>{r.to_name}</b> to form <b>{r.pname}</b></>}</> : <><b>{r.from_name}</b> wants {r.group_name ? <>to join <b>{r.group_name}</b></> : <>to team up as <b>{r.pname}</b></>}</>} <Badge s={r.status} /></p>
        {r.status === 'Pending' && (r.mine ? <button className="ghost sm" onClick={() => act('req/cancel', { reqId: r.id })}>Cancel request</button> : <><button className="ok sm" onClick={() => act('req/answer', { reqId: r.id, accept: true })}>Accept</button>{' '}<button className="no sm" onClick={() => act('req/answer', { reqId: r.id, accept: false })}>Decline</button></>)}</div>)}</div>}</>}</>;
}
