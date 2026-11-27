// The Identity and Access Atlas's file panel. With nothing picked, what needs attention;
// otherwise the record: its fields, what holds it and what it gives, and for a person their
// effective access, for an account its entitlements and how each is granted, for a role or
// entitlement who holds it, for a system its accounts and review, and the findings on it.
import type { ReactNode } from 'react';
import { AccFlags, AccLine, Btn, Go, Kv, Level, Lnk, Person, Recs, RevTag, SevTag, Tone, useAA, Via, type Any } from './ui';

const Sec = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <section><h4><i>{n}</i>{title}</h4>{children}</section>;
const muted = (t: ReactNode) => <span className="mono-muted">{t}</span>;

export function Dossier() {
  const { A, st } = useAA();
  const r = st.sel ? A.obj(st.sel) : null;
  return <div className="dz">{r ? <RecordFile r={r} /> : <Overview />}</div>;
}

function Overview() {
  const { A } = useAA();
  const K = A.kpiData(), F = A.activeFindings().slice(0, 7);
  return <>
    <div className="hd"><div className="kind"><span>FILE</span></div><h3>Nothing picked</h3></div>
    <p className="mono-muted">Pick a record on any sheet to open its file, or add one with + Add. On the map, a pick lights up everything it reaches and everything that reaches it.</p>
    <Sec n="§" title="Where things stand"><Kv rows={[['People', String(K.people)], ['Accounts', K.enabled + ' enabled of ' + K.accounts], ['SoD breaks', String(K.sod)], ['No owner', String(K.ownerless)], ['Leaver access', String(K.leaver)],
      ['Dormant', String(K.dormant)], ['Privileged without MFA', K.nomfa + ' of ' + K.priv], ['Reviews overdue', K.overdue + ' of ' + K.sys + ' systems']]} /></Sec>
    <Sec n="§" title="Highest findings">{F.length ? <div>{F.map((f: Any) => <div key={f.key} className="fx"><SevTag s={f.sev} /> <Lnk id={f.id} text={f.title} /><div className="mono-muted">{A.label(f.id)}</div></div>)}<p><Go view="findings">Every finding</Go></p></div> : <p className="good">Nothing open.</p>}</Sec>
    <Sec n="§" title="Register"><p className="mono-muted">{A.plural(A.DB.records.length, 'record')} · {A.DB.sample ? 'Example register' : 'Single-client register'}.</p></Sec>
  </>;
}

function RecordFile({ r }: { r: Any }) {
  const { A, openForm, go, print, spine, openSpine, st, changed, flash } = useAA();
  const a = A.an(), sp = spine(r.id), F = A.findingsOf(r.id);
  const val = (f: Any) => {
    const [k, , t] = f, v = r[k];
    if (t === 'ref') return A.kindOf(v) === 'person' || f[3] === 'person' ? <Person id={v} none={muted('None')} /> : v ? <Lnk id={v} text={A.label(v)} /> : muted('None');
    if (t === 'refs') return <Recs ids={v} none="None" />;
    if (t === 'bool') return v ? 'Yes' : 'No';
    if (t === 'date') return v ? A.fmtD(v) : muted('Not recorded');
    if (t === 'num') return v == null ? muted('Default') : String(v);
    return v ? String(v) : muted('Not recorded');
  };
  const fields = A.FIELDS[r.kind].filter((f: Any) => f[0] !== 'name' && f[0] !== 'summary');
  const up = A.up(r.id);
  const P = r.kind === 'person' ? a.per[r.id] : null, X = r.kind === 'account' ? a.acc[r.id] : null, V = r.kind === 'system' ? a.review[r.id] : null;
  const sods = r.kind === 'person' ? a.sod.filter((s: Any) => s.person.id === r.id) : [];
  return <>
    <div className="hd"><div className="kind"><span>{A.singular[r.kind].toUpperCase()} · {r.id}</span><span>
      {print ? null : <>{sp ? <Btn cls="sm" tip="Open the record this maps to in the spine" onClick={() => openSpine(sp)}>Spine</Btn> : null}{' '}<Btn cls="sm" onClick={() => openForm(r.kind, r.id)}>Edit</Btn></>}</span></div>
      <h3>{r.name}</h3>
      <div className="pills">{X ? <AccFlags id={r.id} /> : null}{V && A.accountsOn(r.id).length ? <RevTag r={V} /> : null}{r.kind === 'entitlement' ? <Level l={r.level} /> : null}
        {r.kind === 'person' ? <Tone tone={r.status === 'Active' ? 'success' : r.status === 'Leaver' && P.live.length ? 'danger' : 'warning'} text={r.status} /> : null}
        {sods.length ? <Tone tone="danger" text={A.plural(sods.length, 'SoD break')} /> : null}
        {r.kind === 'system' ? <Tone tone={r.mfa ? 'success' : 'warning'} text={r.mfa ? 'MFA enforced' : 'MFA not enforced'} /> : null}</div></div>
    {r.summary ? <p>{r.summary}</p> : null}
    <Sec n="1" title="Record"><Kv rows={fields.filter((f: Any) => f[2] !== 'refs' || r.kind === 'rule' || r.kind === 'review').map((f: Any) => [f[1], val(f)] as [string, ReactNode])} /></Sec>
    {P ? <Sec n="2" title="Effective access">{Object.keys(P.ents).length ? <table className="t"><tbody>{A.uniq(Object.keys(P.ents).map((e: string) => A.obj(e).system)).map((sid: string) => <tr key={sid}><td className="nw"><Lnk id={sid} text={A.label(sid)} /></td>
      <td>{Object.keys(P.ents).filter(e => A.obj(e).system === sid).map(e => <div key={e}><Lnk id={e} text={A.label(e)} /> {A.obj(e).level !== 'Standard' ? <Level l={A.obj(e).level} /> : null} <span className="mono-muted">· {P.ents[e].map((h: Any) => h.acc.name).join(', ')}</span></div>)}</td></tr>)}</tbody></table> : <p className="mono-muted">No enabled access.</p>}
      <Kv rows={[['Accounts', <Recs ids={P.accounts.map((x: Any) => x.id)} none="None" />], ['Reports to', r.manager ? <Person id={r.manager} /> : null]]} />
      {!print && r.status === 'Leaver' && P.live.length ? <p><Btn cls="sm pri" onClick={() => { const n = A.disableAll(r.id); changed(); flash(A.plural(n, 'account') + ' disabled. Save a revision to keep it.'); }}>Disable all {A.plural(P.live.length, 'account')}</Btn></p> : null}
      {!print ? <p><a className="lnk" onClick={() => openForm('account', null, r.id)}>+ Add an account for {r.name}</a></p> : null}</Sec> : null}
    {X ? <Sec n="2" title="What it can do">{X.ents.length ? <table className="t"><tbody>{X.ents.map((e: Any) => <tr key={e.id}><td><Lnk id={e.id} text={e.name} /></td><td className="nw">{e.level !== 'Standard' ? <Level l={e.level} /> : null}</td><td><Via via={X.via[e.id]} /></td></tr>)}</tbody></table> : <p className="mono-muted">Nothing granted.</p>}
      <Kv rows={[['MFA', X.mfaOk ? (r.mfa ? 'On the account' : 'Enforced by the system') : <span className={X.privileged ? 'bad' : ''}>None</span>], ['Last used', r.lastLogin ? A.fmtD(r.lastLogin) + ' (' + A.plural(X.since, 'day') + ' ago)' : muted('Never')]]} /></Sec> : null}
    {r.kind === 'role' || r.kind === 'entitlement' ? <Sec n="2" title="Held by">{(() => { const accs = up.filter((x: Any) => x.kind === 'account');
      return accs.length ? <table className="t"><tbody>{accs.map((x: Any) => <tr key={x.id}><td><Lnk id={x.id} text={x.name} /></td><td className="nw">{x.person ? <Person id={x.person} /> : muted('no person')}</td><td>{r.kind === 'entitlement' ? <Via via={a.acc[x.id].via[r.id] || []} /> : null}</td><td><AccFlags id={x.id} /></td></tr>)}</tbody></table> : <p className="mono-muted">No account holds it.</p>; })()}
      {r.kind === 'entitlement' ? <Kv rows={[['In roles', <Recs ids={by(up, 'role')} none="None" />], ['In SoD rules', <Recs ids={A.recs('rule').filter((x: Any) => x.a.includes(r.id) || x.b.includes(r.id)).map((x: Any) => x.id)} none="None" />]]} /> : null}</Sec> : null}
    {V ? <Sec n="2" title="Access">{(() => { const accs = A.accountsOn(r.id); return <Kv rows={[['Accounts', accs.filter((x: Any) => a.acc[x.id].enabled).length + ' enabled of ' + accs.length], ['Privileged', String(accs.filter((x: Any) => a.acc[x.id].enabled && a.acc[x.id].privileged).length)],
      ['Roles', <Recs ids={by(up, 'role')} none="None" />], ['Entitlements', <Recs ids={by(up, 'entitlement')} none="None" />],
      ['Last review', V.latest ? <><Lnk id={V.latest.id} text={V.latest.name} />, {A.fmtD(V.latest.completed)}; due {A.fmtD(V.due)}</> : <span className="bad">Never reviewed</span>]]} />; })()}
      {!print ? <p><a className="lnk" onClick={() => openForm('account', null, r.id)}>+ Add an account on {r.name}</a></p> : null}</Sec> : null}
    {r.kind === 'rule' ? <Sec n="2" title="Breaks">{(() => { const l = a.sod.filter((x: Any) => x.rule.id === r.id); return l.length ? <Recs ids={l.map((x: Any) => x.person.id)} /> : <p className="good">No one breaks it.</p>; })()}</Sec> : null}
    {sods.length ? <Sec n="!" title="Segregation of duties">{sods.map((x: Any) => <p key={x.key}><SevTag s={x.rule.severity} /> <Lnk id={x.rule.id} text={x.rule.name} />: <Recs ids={x.a} /> with <Recs ids={x.b} />.</p>)}</Sec> : null}
    {F.length ? <Sec n="!" title="Findings">{F.map((f: Any) => <div key={f.key} className="fnd"><div><SevTag s={f.sev} /> <b>{f.title}</b></div><div className="mono-muted">{f.detail}</div>{print ? null : <AccLine f={f} />}</div>)}</Sec> : null}
    {print || A.LAYER[r.kind] == null ? null : <p className="mono-muted"><a className="lnk" onClick={() => { st.reach = r.id; go('reach'); }}>Reach</a> · <a className="lnk" onClick={() => { st.msys = ''; go('map'); }}>Show on the map</a></p>}
  </>;
  function by(l: Any[], k: string) { return l.filter(x => x.kind === k).map(x => x.id); }
}
