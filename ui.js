'use client';
export const api = async (p, b) => {
  const r = await fetch('/api/' + p, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong'), { f: j.fields || {}, s: r.status });
  return j;
};
export const Fld = ({ l, e, ...p }) => <label className={e ? 'f err' : 'f'}><span>{l}</span><input {...p} />{e && <em role="alert">{e}</em>}</label>;
export const SKILLS = ['Front End', 'Back End', 'Full Stack', 'Mobile', 'UI/UX', 'Data/AI', 'DevOps'];
export const Badge = ({ s }) => <b className={'badge ' + String(s).split(' ')[0].toLowerCase()}>{s}</b>;
