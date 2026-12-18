'use client';
import { useState, useEffect } from 'react';
import { api, Fld, SKILLS } from '../ui';
const blank = () => ({ name: '', phone: '', email: '', github: '' });
const sizes = { film: 3, group: 2, solo: 1 };
export default function Home() {
  const [cfg, setCfg] = useState(null), [track, setTrack] = useState(null), [kind, setKind] = useState('group');
  const [ms, setMs] = useState([]), [team, setTeam] = useState(''), [link, setLink] = useState(''), [skills, setSkills] = useState([]), [other, setOther] = useState('');
  const [err, setErr] = useState({}), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [copied, setCopied] = useState(false);
  useEffect(() => { api('config').then(setCfg).catch(() => setErr({ form: 'Could not load settings. Refresh the page.' })); }, []);
  const pick = (t, k = kind) => { setTrack(t); setKind(k); setMs(Array.from({ length: sizes[t === 'film' ? 'film' : k] }, blank)); setErr({}); };
  const upd = (i, k, v) => setMs(a => a.map((m, j) => j === i ? { ...m, [k]: v } : m));
  const toggle = s => setSkills(a => a.includes(s) ? a.filter(x => x !== s) : [...a, s]);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr({});
    try { setDone(await api('register', { track, kind, teamName: team, members: ms, link, skills: [...skills, ...other.split(',').map(s => s.trim()).filter(Boolean)] })); window.scrollTo(0, 0); }
    catch (x) { setErr({ ...x.f, form: x.message }); } finally { setBusy(false); }
  }
  if (done) return <div className="card"><h1 style={{ fontSize: 40 }}>You are registered</h1>
    <p className="msg good">Your payment is now waiting for review. Telegram links appear on your status page once an organizer confirms it.</p>
    <p>Registration ID</p><p className="code" style={{ fontSize: 16 }}>{done.id}</p>
    <p>Access code (shown only once)</p><p className="code">{done.code}</p><p />
    <button onClick={() => { navigator.clipboard?.writeText(`ID: ${done.id}\nCode: ${done.code}`); setCopied(true); }}>{copied ? 'Copied' : 'Copy both'}</button>{' '}
    <a className="btn ghost" href={`/status?id=${done.id}`}>Open status page</a></div>;
  const full = track === 'film' && cfg && cfg.left === 0, fee = cfg && track ? cfg.fee[track] : '', pay = cfg && track ? cfg.pay[track] : '';
  if (!track) return <>
    <h1>Pick your track.</h1><p className="lead">Pay the registration fee, paste your receipt link, and you are in the queue for confirmation. Takes about five minutes on a phone.</p>
    <div className="tracks"><button className="track p" onClick={() => pick('programming')}><div><h2>Programming</h2><small>Teams of 2–3, or join solo and find teammates on the board.</small></div><small>{cfg && `Fee: ${cfg.fee.programming} ETB`}</small></button>
      <button className="track f" onClick={() => pick('film')}><div><h2>Film making</h2><small>Teams of 3–4. Limited to {cfg ? cfg.cap : 5} teams.</small></div><small>{cfg ? (cfg.left ? `${cfg.left} of ${cfg.cap} slots left · ${cfg.fee.film} ETB` : 'Registration full') : ''}</small></button></div></>;
  return <form onSubmit={submit} noValidate>
    <button type="button" className="ghost sm" onClick={() => setTrack(null)}>Change track</button>
    <h1 style={{ fontSize: 44 }}>{track === 'film' ? 'Film making' : 'Programming'}</h1>
    {full ? <p className="msg bad">Registration full. All {cfg.cap} film slots are taken. If a team is rejected a slot may reopen, so check back later.</p> : <>
    {err.form && <p className="msg bad" role="alert">{err.form}</p>}
    {track === 'programming' && <div className="chips" role="group" aria-label="Registration type">{[['group', 'Register a group'], ['solo', 'Register solo']].map(([k, t]) => <button type="button" key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => pick('programming', k)}>{t}</button>)}</div>}
    <div className="card"><h2>1. Pay the fee</h2>
      <p>Fee: <b>{fee} ETB</b>. {pay ? <>Pay here, then copy the receipt or transaction link you get: <a href={pay} target="_blank" rel="noopener noreferrer">{pay}</a></> : 'The payment link has not been set yet. Check back soon.'}</p></div>
    <div className="card"><h2>2. Your details</h2>
      {kind !== 'solo' && <Fld l={track === 'film' ? 'Team name' : 'Group name'} value={team} onChange={e => setTeam(e.target.value)} e={err.teamName} />}
      {ms.map((m, i) => <fieldset key={i} style={{ border: 0, padding: 0, margin: 0 }}>
        {kind !== 'solo' && <legend><b>Member {i + 1}</b></legend>}
        <div className="row2"><Fld l="Full name" value={m.name} onChange={e => upd(i, 'name', e.target.value)} e={err[`m${i}.name`]} autoComplete="name" />
          <Fld l="Phone" type="tel" placeholder="09… or +251…" value={m.phone} onChange={e => upd(i, 'phone', e.target.value)} e={err[`m${i}.phone`]} autoComplete="tel" /></div>
        {track === 'programming' && <div className="row2"><Fld l="Email" type="email" value={m.email} onChange={e => upd(i, 'email', e.target.value)} e={err[`m${i}.email`]} autoComplete="email" />
          <Fld l="GitHub username" value={m.github} onChange={e => upd(i, 'github', e.target.value)} e={err[`m${i}.github`]} autoCapitalize="none" /></div>}</fieldset>)}
      {kind === 'group' && <>{ms.length < 3 && <button type="button" className="ghost sm" onClick={() => setMs(a => [...a, blank()])}>Add third member</button>}{ms.length > 2 && <button type="button" className="ghost sm" onClick={() => setMs(a => a.slice(0, 2))}>Remove third member</button>}</>}
      {track === 'film' && <>{ms.length < 4 && <button type="button" className="ghost sm" onClick={() => setMs(a => [...a, blank()])}>Add fourth member</button>}{ms.length > 3 && <button type="button" className="ghost sm" onClick={() => setMs(a => a.slice(0, 3))}>Remove fourth member</button>}</>}
      {err.members && <p className="msg bad">{err.members}</p>}
      {kind === 'solo' && <><p><b>Your skills</b></p><div className="chips">{SKILLS.map(s => <button type="button" key={s} className={'chip' + (skills.includes(s) ? ' on' : '')} aria-pressed={skills.includes(s)} onClick={() => toggle(s)}>{s}</button>)}</div>
        <Fld l="Other skills (comma separated)" value={other} onChange={e => setOther(e.target.value)} e={err.skills} /></>}</div>
    <div className="card"><h2>3. Payment proof</h2><Fld l="Payment verification link" type="url" placeholder="https://…" value={link} onChange={e => setLink(e.target.value)} e={err.link} /></div>
    <button disabled={busy}>{busy ? 'Submitting…' : 'Submit registration'}</button></>}
  </form>;
}
