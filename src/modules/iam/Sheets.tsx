// Sheets 02 to 11: the overview, the register, effective access, segregation of duties,
// account hygiene, privileged access, access reviews, findings, reach and owners.
import { Fragment, type ReactNode } from 'react';
import { StringMap } from './Map';
import { AccFlags, AccLine, Btn, Go, Left, Level, Lnk, Page, Person, Rec, Recs, RevTag, SevTag, SHEET_NO, SortTable, Tab, Tone, useAA, Via, type Any, type Col } from './ui';

const s = (v: Any) => String(v ?? '').toLowerCase();
const SEVN: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
const issues = (x: Any) => !x.enabled ? 0 : (x.leaver ? 8 : 0) + (x.ownerless ? 4 : 0) + (x.privileged && !x.mfaOk ? 4 : 0) + (x.dormant ? 2 : 0) + (x.shared && x.privileged ? 1 : 0);

export function OverviewSheet() {
  const { A, go, openForm, print } = useAA();
  const K = A.kpiData(), F = A.activeFindings(), a = A.an();
  const hygiene = K.ownerless + K.leaver + K.dormant;
  const metric = (m: Any[]) => { const inner = <><span className="lbl">{m[0]}</span><span className="mval">{m[1]}</span><span className="mfoot"><span className="mono-muted">{m[2]}</span><Tone tone={m[4]} text={m[3]} /></span></>;
    return print ? <div key={m[0]} className="metric">{inner}</div> : <button key={m[0]} type="button" className="metric" onClick={() => go(m[5])}>{inner}</button>; };
  return (
    <Page n={SHEET_NO.overview} title="Access overview" wide lede="Who can reach what, where duties meet in one person, and which accounts need attention.">
      {print ? null : <div className="abar"><span className="tabsp" /><Btn cls="sm" onClick={() => go('findings')}>Findings</Btn><Btn cls="sm" onClick={() => go('access')}>Effective access</Btn><Btn cls="sm pri" onClick={() => openForm('account', null)}>+ Add account</Btn></div>}
      <div className="metrics">{[
        ['SoD breaks', K.sod, A.plural(K.sodPeople, 'person', 'people') + (K.toxic ? ', ' + A.plural(K.toxic, 'toxic role') : ''), K.sod ? 'Action required' : 'None', K.sod ? 'danger' : 'success', 'sod'],
        ['Account hygiene', hygiene, K.ownerless + ' no owner · ' + K.leaver + ' leaver · ' + K.dormant + ' dormant', hygiene ? A.plural(hygiene, 'issue') : 'Clean', hygiene ? 'danger' : 'success', 'accounts'],
        ['Privileged without MFA', K.nomfa, 'of ' + A.plural(K.priv, 'privileged account'), K.nomfa ? 'Action required' : 'All covered', K.nomfa ? 'danger' : 'success', 'privilege'],
        ['Systems reviewed', K.reviewPct + '%', K.reviewed + ' of ' + K.sys + ' within cycle', K.overdue ? K.overdue + ' overdue' : 'Up to date', K.overdue ? 'warning' : 'success', 'reviews']].map(metric)}</div>
      <div className="fig"><Tab n="2.1" title="By system" cap={<>Accounts, privilege and review state on each system. <Go view="reviews">Every review</Go></>} />
        <SortTable k="ovsys" rows={A.recs('system')} rowAttrs={r => ({ id: r.id })} def={{ k: 'iss', d: -1 }} cols={[
          ['name', 'System', '', r => s(r.name), r => <Rec id={r.id} sub={r.tier + (r.mfa ? ' · MFA enforced' : ' · no MFA enforced')} />],
          ['acc', 'Enabled accounts', 'r', r => A.accountsOn(r.id).filter((x: Any) => a.acc[x.id].enabled).length, r => A.accountsOn(r.id).filter((x: Any) => a.acc[x.id].enabled).length],
          ['priv', 'Privileged', 'r', r => A.accountsOn(r.id).filter((x: Any) => a.acc[x.id].enabled && a.acc[x.id].privileged).length, r => A.accountsOn(r.id).filter((x: Any) => a.acc[x.id].enabled && a.acc[x.id].privileged).length],
          ['iss', 'Account issues', 'r', r => A.accountsOn(r.id).filter((x: Any) => issues(a.acc[x.id])).length, r => { const n = A.accountsOn(r.id).filter((x: Any) => issues(a.acc[x.id])).length; return n ? <span className="bad">{n}</span> : <span className="mono-muted">0</span>; }],
          ['own', 'Owner', 'nw', r => s(A.personName(r.owner)), r => <Person id={r.owner} />],
          ['rev', 'Last review', 'nw', r => a.review[r.id].latest?.completed || '', r => a.review[r.id].latest ? A.fmtD(a.review[r.id].latest.completed) : <span className="mono-muted">Never</span>],
          ['rs', 'Review', 'nw', r => a.review[r.id].overdue ? 0 : 1, r => A.accountsOn(r.id).length ? <RevTag r={a.review[r.id]} /> : <span className="mono-muted">No accounts</span>]]} /></div>
      <div className="ovgrid">
        <div className="fig"><Tab n="2.2" title="Highest findings" cap={<>Open findings, most severe first. <Go view="findings">All {F.length}</Go></>} />
          {F.length ? <div className="lst">{F.slice(0, 8).map((f: Any) => <div key={f.key} className="frow"><SevTag s={f.sev} /> <Lnk id={f.id} text={f.title} /> <span className="mono-muted">{A.label(f.id)}</span></div>)}</div> : <p className="good">Nothing open.</p>}</div>
        <div className="fig"><Tab n="2.3" title="Segregation of duties breaks" cap={<>People who hold both sides of a rule. <Go view="sod">Every rule</Go></>} />
          {a.sod.length ? <table className="t"><tbody>{a.sod.map((x: Any) => <tr key={x.key}><td><Rec id={x.person.id} /></td><td>{x.rule.name}{x.cross ? <span className="mono-muted"> · across systems</span> : null}</td><td className="nw"><SevTag s={x.rule.severity} /></td></tr>)}</tbody></table> : <p className="good">No breaks.</p>}</div>
        <div className="fig"><Tab n="2.4" title="Leavers and dormant accounts" cap={<>Enabled accounts that should probably not be. <Go view="accounts">Every account</Go></>} />
          {(() => { const l = A.recs('account').filter((r: Any) => a.acc[r.id].leaver || a.acc[r.id].dormant);
            return l.length ? <table className="t"><tbody>{l.map((r: Any) => <tr key={r.id}><td><Rec id={r.id} /></td><td className="nw">{a.acc[r.id].person ? a.acc[r.id].person.name : <span className="bad">No one</span>}</td><td className="nw">{r.lastLogin ? A.fmtD(r.lastLogin) : 'Never'}</td><td><AccFlags id={r.id} /></td></tr>)}</tbody></table> : <p className="good">None.</p>; })()}</div>
        <div className="fig"><Tab n="2.5" title="Privileged access" cap={<>People with privileged entitlements, and on how many systems. <Go view="privilege">The detail</Go></>} />
          {(() => { const l = A.recs('person').filter((p: Any) => a.per[p.id].privileged.length).sort((x: Any, y: Any) => a.per[y.id].privileged.length - a.per[x.id].privileged.length);
            return l.length ? <table className="t"><tbody>{l.map((p: Any) => <tr key={p.id}><td><Rec id={p.id} /></td><td className="r nw">{A.plural(a.per[p.id].privileged.length, 'entitlement')}</td><td className="r nw">{A.plural(A.uniq(a.per[p.id].privileged.map((e: string) => A.obj(e).system)).length, 'system')}</td></tr>)}</tbody></table> : <p className="mono-muted">No one holds privileged access.</p>; })()}</div>
      </div>
    </Page>);
}

/** the register: one kind at a time */
export function RegisterSheet() {
  const { A, st, redraw, openForm, importCSV, exportDialog, print } = useAA();
  const kind = st.kind || 'account', rows = A.visible(kind), all = A.recs(kind), a = A.an();
  const C: Record<string, Col> = {
    id: ['id', 'ID', 'nw mono-muted', r => r.id, r => r.id], name: ['name', A.FIELDS[kind][0][1], '', r => s(r.name), r => <Lnk id={r.id} text={r.name} />],
    title: ['title', 'Title', '', r => s(r.title), r => r.title || '·'], dept: ['dept', 'Department', 'nw', r => s(r.department), r => r.department || '·'],
    pst: ['pst', 'Status', 'nw', r => r.status, r => <Tone tone={r.status === 'Leaver' ? (a.per[r.id].live.length ? 'danger' : '') : r.status === 'On leave' ? 'warning' : 'success'} text={r.status + (r.status === 'Leaver' && a.per[r.id].live.length ? ', ' + A.plural(a.per[r.id].live.length, 'account') + ' enabled' : '')} />],
    nacc: ['nacc', 'Accounts', 'r', r => a.per[r.id].live.length, r => a.per[r.id].live.length], nsys: ['nsys', 'Systems', 'r', r => a.per[r.id].systems.length, r => a.per[r.id].systems.length],
    sys: ['sys', 'System', 'nw', r => s(A.label(r.system)), r => r.system ? <Lnk id={r.system} text={A.label(r.system)} /> : <span className="mono-muted">Several</span>],
    holder: ['holder', 'Belongs to', 'nw', r => s(A.personName(r.person) || A.personName(r.owner)), r => r.person ? <Person id={r.person} /> : r.owner ? <span>{A.personName(r.owner)} <span className="mono-muted">(owner)</span></span> : <span className="bad">No one</span>],
    type: ['type', 'Type', 'nw', r => r.type, r => r.type || '·'], last: ['last', 'Last sign-in', 'nw', r => r.lastLogin, r => r.lastLogin ? A.fmtD(r.lastLogin) : <span className="mono-muted">Never</span>],
    flags: ['flags', 'State', '', r => issues(a.acc[r.id]), r => <AccFlags id={r.id} />],
    own: ['own', 'Owner', 'nw', r => s(A.personName(r.owner)), r => <Person id={r.owner} />],
    ents: ['ents', 'Gives', '', r => r.entitlements.length, r => <Recs ids={r.entitlements} />], held: ['held', 'Held by', 'r', r => A.up(r.id).filter((x: Any) => x.kind === 'account').length, r => A.up(r.id).filter((x: Any) => x.kind === 'account').length || <span className="mono-muted">0</span>],
    lvl: ['lvl', 'Level', 'nw', r => ['Privileged', 'Sensitive', 'Standard'].indexOf(r.level), r => <Level l={r.level} />],
    tier: ['tier', 'Criticality', 'nw', r => r.tier, r => r.tier], mfa: ['mfa', 'MFA', 'nw', r => r.mfa ? 1 : 0, r => r.mfa ? <Tone tone="success" text="Enforced" /> : <Tone tone="warning" text="Not enforced" />],
    ra: ['ra', 'Side A', '', r => r.a.length, r => <Recs ids={r.a} />], rb: ['rb', 'Side B', '', r => r.b.length, r => <Recs ids={r.b} />], sev: ['sev', 'Severity', 'nw', r => SEVN[r.severity], r => <SevTag s={r.severity} />],
    brk: ['brk', 'Breaks', 'r', r => a.sod.filter((x: Any) => x.rule.id === r.id).length, r => { const n = a.sod.filter((x: Any) => x.rule.id === r.id).length; return n ? <span className="bad">{n}</span> : <span className="mono-muted">0</span>; }],
    rsys: ['rsys', 'Systems', '', r => r.systems.length, r => <Recs ids={r.systems} />], rvw: ['rvw', 'Reviewer', 'nw', r => s(A.personName(r.reviewer)), r => <Person id={r.reviewer} />],
    done: ['done', 'Completed', 'nw', r => r.completed, r => r.completed ? A.fmtD(r.completed) : <span className="mono-muted">Not yet</span>]
  };
  const COLS: Record<string, string[]> = { person: ['id', 'name', 'title', 'dept', 'pst', 'nacc', 'nsys'], account: ['id', 'name', 'sys', 'holder', 'type', 'last', 'flags'], role: ['id', 'name', 'sys', 'ents', 'held', 'own'],
    entitlement: ['id', 'name', 'sys', 'lvl', 'held'], system: ['id', 'name', 'tier', 'mfa', 'own'], rule: ['id', 'name', 'ra', 'rb', 'sev', 'brk'], review: ['id', 'name', 'rsys', 'rvw', 'done'] };
  return (
    <Page n={SHEET_NO.register} title="Register" wide lede="Every record, one kind at a time. Pick a row to open its file.">
      <div className="subtabs abar" id="ikindtabs">{A.kinds.map((k: string) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { st.kind = k; redraw(); }}>{A.labels[k]} <span className="mono-muted">{A.recs(k).length}</span></button>)}
        {print ? null : <><span className="tabsp" /><Btn cls="sm" onClick={importCSV}>Import</Btn><Btn cls="sm" onClick={() => exportDialog('csv:' + kind)}>CSV</Btn><Btn cls="sm pri" onClick={() => openForm(kind, null)}>+ {A.singular[kind]}</Btn></>}</div>
      {rows.length !== all.length ? <p className="mono-muted">{rows.length} of {all.length} shown by the filters.</p> : null}
      <SortTable k={'reg-' + kind} cols={COLS[kind].map(c => C[c])} rows={rows} rowAttrs={r => ({ id: r.id })} def={{ k: 'id', d: 1 }} />
    </Page>);
}

/** Sheet 04: people down, systems across */
export function AccessSheet() {
  const { A, st, select, print } = useAA();
  const a = A.an(), people = A.visible('person').filter((p: Any) => a.per[p.id].live.length || p.status !== 'Leaver');
  const systems = A.recs('system').filter((x: Any) => !st.sys || x.id === st.sys);
  return (
    <Page n={SHEET_NO.access} title="Effective access" wide lede="What each person can do on each system through every enabled account they hold, directly or through a role. A privileged entitlement is marked; a red cell is a leaver's.">
      <div className="fig"><Tab n="4.1" title="People by system" cap="Entitlements held, by system. Pick a person to open their file; export the full list for a certification from Export, Effective access." />
        <div className="ndwrap"><table className="t xwt acct"><thead><tr><th>Person</th>{systems.map((x: Any) => <th key={x.id}>{x.name}</th>)}<th className="r">Privileged</th></tr></thead>
          <tbody>{people.map((p: Any) => { const P0 = a.per[p.id];
            return <tr key={p.id} className={'row' + (st.sel === p.id ? ' sel' : '')} onClick={print ? undefined : () => select(p.id)}>
              <td><Rec id={p.id} /></td>
              {systems.map((x: Any) => { const ents = Object.keys(P0.ents).filter(e => A.obj(e).system === x.id).map(A.obj);
                return <td key={x.id} className={ents.length ? (p.status === 'Leaver' ? 'hit bad' : 'hit') : ''}>{ents.map((e: Any, k: number) => <Fragment key={e.id}>{k ? <br /> : null}<span className={e.level === 'Privileged' ? 'privn' : e.level === 'Sensitive' ? 'sensn' : ''}>{A.trunc(e.name, 26)}</span></Fragment>)}</td>; })}
              <td className="r">{P0.privileged.length || <span className="mono-muted">0</span>}</td></tr>; })}</tbody></table></div></div>
      <div className="fig"><Tab n="4.2" title="Accounts held by no person" cap="Service, shared, break-glass and orphaned accounts, with what they can do." />
        <SortTable k="nobody" rows={A.recs('account').filter((r: Any) => !r.person && (!st.sys || r.system === st.sys))} rowAttrs={r => ({ id: r.id })} def={{ k: 'name', d: 1 }} cols={[
          ['name', 'Account', '', r => s(r.name), r => <Rec id={r.id} />], ['type', 'Type', 'nw', r => r.type, r => r.type], ['own', 'Accountable owner', 'nw', r => s(A.personName(r.owner)), r => <Person id={r.owner} />],
          ['ents', 'Can do', '', r => a.acc[r.id].ents.length, r => <Recs ids={a.acc[r.id].ents.map((e: Any) => e.id)} none="Nothing" />], ['st', 'State', '', r => issues(a.acc[r.id]), r => <AccFlags id={r.id} />]]} /></div>
    </Page>);
}

/** Sheet 05: the rules, the people who break them and the roles that do */
export function SodSheet() {
  const { A, print } = useAA();
  const a = A.an(), held = (p: string, ids: string[]) => ids.map(e => ({ e, h: a.per[p].ents[e] })).filter(x => x.h);
  const how = (p: string, ids: string[]) => held(p, ids).map(x => <div key={x.e}><Lnk id={x.e} text={A.label(x.e)} /> <span className="mono-muted">via</span> {x.h.map((h: Any, k: number) => <span key={h.acc.id}>{k ? '; ' : ''}<Lnk id={h.acc.id} text={h.acc.name} /> (<Via via={h.via} />)</span>)}</div>);
  return (
    <Page n={SHEET_NO.sod} title="Segregation of duties" wide lede="A rule names entitlements that must never meet in one person. A break is a person who holds an entitlement on each side, through any enabled account on any system; a toxic role gives both sides by itself.">
      <div className="fig"><Tab n="5.1" title="Rules" />
        <SortTable k="rules" rows={A.recs('rule')} rowAttrs={r => ({ id: r.id })} def={{ k: 'sev', d: 1 }} cols={[
          ['name', 'Rule', '', r => s(r.name), r => <><Lnk id={r.id} text={r.name} />{r.summary ? <><br /><span className="mono-muted">{r.summary}</span></> : null}</>],
          ['a', 'Side A', '', r => r.a.length, r => <Recs ids={r.a} />], ['b', 'Side B', '', r => r.b.length, r => <Recs ids={r.b} />], ['sev', 'Severity', 'nw', r => SEVN[r.severity], r => <SevTag s={r.severity} />],
          ['n', 'Breaks', 'r', r => a.sod.filter((x: Any) => x.rule.id === r.id).length, r => { const n = a.sod.filter((x: Any) => x.rule.id === r.id).length; return n ? <span className="bad">{n}</span> : <span className="good">0</span>; }]]} /></div>
      <div className="fig"><Tab n="5.2" title="Breaks" cap="Each person who holds both sides, and how." />
        {a.sod.length ? a.sod.map((x: Any) => { const f = A.findings().find((y: Any) => y.key === 'sod:' + x.key);
          return <div key={x.key} className={'fnd' + (f && f.accLive ? ' acc' : '')} data-key={'sod:' + x.key}>
            <div className="fhd"><SevTag s={x.rule.severity} /> <Lnk id={x.person.id} text={x.person.name} /> <span className="mono-muted">{x.person.title}</span> · <Lnk id={x.rule.id} text={x.rule.name} />{x.cross ? <Tone tone="warning" text="Across systems" /> : null}</div>
            <div className="sodg"><div><span className="mono-muted">SIDE A</span>{how(x.person.id, x.a)}</div><div><span className="mono-muted">SIDE B</span>{how(x.person.id, x.b)}</div></div>
            {f && !print ? <AccLine f={f} /> : null}</div>; }) : <p className="good">No one breaks a rule.</p>}</div>
      <div className="fig"><Tab n="5.3" title="Toxic roles" cap="Roles that give both sides of a rule. Everyone given one breaks the rule." />
        {a.toxic.length ? <table className="t"><tbody>{a.toxic.map((t: Any) => <tr key={t.rule.id + t.role.id}><td><Rec id={t.role.id} /></td><td>{t.rule.name}</td><td><Recs ids={[...t.a, ...t.b]} /></td><td className="r nw">{A.plural(A.up(t.role.id).filter((x: Any) => x.kind === 'account').length, 'account')}</td><td><SevTag s={t.rule.severity} /></td></tr>)}</tbody></table> : <p className="good">No role breaks a rule by itself.</p>}</div>
    </Page>);
}

/** Sheet 06: every account's hygiene */
export function AccountsSheet() {
  const { A } = useAA();
  const a = A.an();
  return (
    <Page n={SHEET_NO.accounts} title="Account hygiene" wide lede={<>Every account: who it belongs to, when it was last used, whether it needs MFA and has it, and what is wrong with it. An enabled account unused for {A.DB.dormantDays} days is dormant (set it in Settings); break-glass accounts are expected to sit unused.</>}>
      <SortTable k="hyg" rows={A.visible('account')} rowAttrs={r => ({ id: r.id, cls: a.acc[r.id].enabled ? '' : 'dim' })} def={{ k: 'st', d: -1 }} cols={[
        ['name', 'Account', '', r => s(r.name), r => <Rec id={r.id} />], ['type', 'Type', 'nw', r => r.type, r => r.type],
        ['who', 'Belongs to', 'nw', r => s(A.personName(r.person) || A.personName(r.owner)), r => r.person ? <><Person id={r.person} />{A.obj(r.person).status !== 'Active' ? <><br /><span className="mono-muted">{A.obj(r.person).status}</span></> : null}</> : r.owner ? <><Person id={r.owner} /><br /><span className="mono-muted">accountable owner</span></> : <span className="bad">No one</span>],
        ['priv', 'Privileged', 'nw', r => a.acc[r.id].privileged ? 1 : 0, r => a.acc[r.id].privileged ? <Tone tone="warning" text="Yes" /> : <span className="mono-muted">No</span>],
        ['mfa', 'MFA', 'nw', r => a.acc[r.id].mfaOk ? 1 : 0, r => a.acc[r.id].mfaOk ? (r.mfa ? 'Account' : 'System') : <span className={a.acc[r.id].privileged ? 'bad' : 'mono-muted'}>None</span>],
        ['last', 'Last sign-in', 'nw', r => r.lastLogin || '0', r => r.lastLogin ? <>{A.fmtD(r.lastLogin)}<br /><span className="mono-muted">{A.plural(a.acc[r.id].since, 'day')} ago</span></> : <span className="mono-muted">Never</span>],
        ['st', 'State', '', r => issues(a.acc[r.id]), r => <AccFlags id={r.id} />]]} />
    </Page>);
}

/** Sheet 07: privileged entitlements and who holds them */
export function PrivilegeSheet() {
  const { A, st } = useAA();
  const a = A.an(), priv = A.recs('entitlement').filter((e: Any) => e.level === 'Privileged' && (!st.sys || e.system === st.sys));
  const holders = (e: string) => A.recs('account').filter((r: Any) => a.acc[r.id].via[e] && a.acc[r.id].enabled);
  return (
    <Page n={SHEET_NO.privilege} title="Privileged access" wide lede="Every privileged entitlement and each enabled account that holds it: whose it is, whether MFA guards it, and when it was last used.">
      {priv.map((e: Any, i: number) => <div key={e.id} className="fig"><Tab n={'7.' + (i + 1)} title={e.name} cap={<>{A.label(e.system)}. {e.summary}</>} />
        <SortTable k={'priv-' + e.id} rows={holders(e.id)} rowAttrs={r => ({ id: r.id })} def={{ k: 'who', d: 1 }} cols={[
          ['acc', 'Account', '', r => s(r.name), r => <Rec id={r.id} sub={r.type} />], ['who', 'Belongs to', 'nw', r => s(A.personName(r.person) || A.personName(r.owner)), r => r.person ? <Person id={r.person} /> : r.owner ? <>{A.personName(r.owner)} <span className="mono-muted">(owner)</span></> : <span className="bad">No one</span>],
          ['via', 'Granted by', '', r => a.acc[r.id].via[e.id].join(), r => <Via via={a.acc[r.id].via[e.id]} />], ['mfa', 'MFA', 'nw', r => a.acc[r.id].mfaOk ? 1 : 0, r => a.acc[r.id].mfaOk ? <Tone tone="success" text="Yes" /> : <Tone tone="danger" text="No" />],
          ['last', 'Last sign-in', 'nw', r => r.lastLogin, r => r.lastLogin ? A.fmtD(r.lastLogin) : <span className="mono-muted">Never</span>], ['st', 'State', '', r => issues(a.acc[r.id]), r => <AccFlags id={r.id} />]]} /></div>)}
      {!priv.length ? <p className="mono-muted">No privileged entitlements in the register.</p> : null}
    </Page>);
}

/** Sheet 08: access reviews by system */
export function ReviewsSheet() {
  const { A, st } = useAA();
  const a = A.an(), rows = A.recs('system').filter((x: Any) => !st.sys || x.id === st.sys);
  return (
    <Page n={SHEET_NO.reviews} title="Access reviews" wide lede={<>When access to each system was last certified, by whom, and when it is due again, on the review's own cycle or the default of {A.DB.reviewMonths} months.</>}>
      <div className="fig"><Tab n="8.1" title="Systems" />
        <SortTable k="rvs" rows={rows} rowAttrs={r => ({ id: r.id })} def={{ k: 'left', d: 1 }} cols={[
          ['name', 'System', '', r => s(r.name), r => <Rec id={r.id} sub={r.tier} />], ['acc', 'Accounts', 'r', r => A.accountsOn(r.id).length, r => A.accountsOn(r.id).length],
          ['last', 'Last review', '', r => a.review[r.id].latest?.completed || '', r => a.review[r.id].latest ? <><Lnk id={a.review[r.id].latest.id} text={a.review[r.id].latest.name} /><br /><span className="mono-muted">{A.fmtD(a.review[r.id].latest.completed)} · {A.personName(a.review[r.id].latest.reviewer) || 'no reviewer'}</span></> : <span className="bad">Never</span>],
          ['cyc', 'Cycle', 'r nw', r => a.review[r.id].months, r => a.review[r.id].months + ' mo.'], ['due', 'Due', 'nw', r => a.review[r.id].due || '', r => a.review[r.id].due ? A.fmtD(a.review[r.id].due) : '·'],
          ['left', 'Left', 'r nw', r => a.review[r.id].left ?? -1e6, r => <Left n={a.review[r.id].left} />], ['rs', 'State', 'nw', r => a.review[r.id].overdue ? 0 : a.review[r.id].soon ? 1 : 2, r => A.accountsOn(r.id).length ? <RevTag r={a.review[r.id]} /> : <span className="mono-muted">No accounts</span>]]} /></div>
      <div className="fig"><Tab n="8.2" title="Review log" />
        <SortTable k="rvlog" rows={A.visible('review')} rowAttrs={r => ({ id: r.id })} def={{ k: 'done', d: -1 }} cols={[
          ['name', 'Review', '', r => s(r.name), r => <Lnk id={r.id} text={r.name} />], ['sys', 'Systems', '', r => r.systems.length, r => <Recs ids={r.systems} />], ['rvw', 'Reviewer', 'nw', r => s(A.personName(r.reviewer)), r => <Person id={r.reviewer} />],
          ['done', 'Completed', 'nw', r => r.completed, r => r.completed ? A.fmtD(r.completed) : <span className="mono-muted">Not yet</span>], ['out', 'Outcome', '', r => s(r.summary), r => <span className="mono-muted">{r.summary}</span>]]} /></div>
    </Page>);
}

/** Sheet 09: every finding, by area, with risk acceptance */
export function FindingsSheet() {
  const { A, st, print } = useAA();
  const all = A.findings(), q = s(st.q), inSys = st.sys ? new Set(A.sysSet(st.sys)) : null;
  const F = all.filter((f: Any) => (!st.flag || SEVN[f.sev] <= 1) && (!q || s(f.title + ' ' + f.detail + ' ' + f.id + ' ' + A.label(f.id)).includes(q)) && (!inSys || inSys.has(f.id)));
  const cats = Object.keys(A.CAT_NAME).filter(c => F.some((f: Any) => f.cat === c));
  const n = (sev: string) => all.filter((f: Any) => f.sev === sev && !f.accLive).length;
  return (
    <Page n={SHEET_NO.findings} title="Findings" wide lede={<>{A.plural(all.filter((f: Any) => !f.accLive).length, 'open finding')}: {n('High')} high, {n('Medium')} medium, {n('Low')} low; {all.filter((f: Any) => f.accLive).length} accepted.</>}>
      {cats.map((c, i) => <div key={c} className="fig"><Tab n={'9.' + (i + 1)} title={A.CAT_NAME[c]} />
        {F.filter((f: Any) => f.cat === c).map((f: Any) => <div key={f.key} className={'fnd' + (f.accLive ? ' acc' : '')} data-key={f.key}>
          <div className="fhd"><SevTag s={f.sev} /> <b>{f.title}</b> <span className="mono-muted">{f.ref}</span></div>
          <div><Lnk id={f.id} text={A.label(f.id)} /> <span className="mono-muted">{f.id}</span>. {f.detail}</div>
          {print ? (f.accLive ? <div className="good">Accepted by {f.acc.owner} until {A.fmtD(f.acc.expires)}: {f.acc.reason}</div> : null) : <AccLine f={f} />}
        </div>)}</div>)}
      {!F.length ? <p className="good">{all.length ? 'No findings match the filters.' : 'No findings.'}</p> : null}
    </Page>);
}

/** Sheet 10: what a record reaches, and what reaches it */
export function ReachSheet() {
  const { A, st, redraw, print } = useAA();
  const pick = A.DB.records.filter((r: Any) => r.kind !== 'rule' && r.kind !== 'review');
  const id = (st.reach && A.obj(st.reach)) ? st.reach : (st.sel && A.obj(st.sel) && A.LAYER[A.kindOf(st.sel)] != null ? st.sel : (A.recs('person')[0] || pick[0] || {}).id);
  const b = id ? A.reach(id) : null;
  if (!b) return <Page n={SHEET_NO.reach} title="Reach"><p className="mono-muted">Nothing in the register yet.</p></Page>;
  const by = (l: Any[], k: string) => l.filter(x => x.kind === k).map(x => x.id);
  const set = new Set<string>([b.r.id, ...b.up.map((x: Any) => x.id), ...b.down.map((x: Any) => x.id)]);
  const Box = ({ title, children }: { title: string; children: ReactNode }) => <div className="bbox"><h5>{title}</h5>{children}</div>;
  const outward = b.r.kind === 'person' || b.r.kind === 'account' || b.r.kind === 'role';
  return (
    <Page n={SHEET_NO.reach} title="Reach" wide lede="Pick a record. For a person, account or role: everything it can get to if it is misused or compromised. For an entitlement or a system: everyone and everything that can get to it. Disabled accounts reach nothing.">
      {print ? null : <div className="mapbar bar"><label className="fl inl"><span>Record</span><select id="irpick" value={id} onChange={e => { st.reach = e.target.value; redraw(); }}>
        {A.kinds.filter((k: string) => A.LAYER[k] != null).map((k: string) => <optgroup key={k} label={A.labels[k]}>{A.recs(k).map((r: Any) => <option key={r.id} value={r.id}>{r.id} · {A.trunc(r.name, 50)}{r.system && A.obj(r.system) ? ' · ' + A.obj(r.system).name : ''}</option>)}</optgroup>)}</select></label></div>}
      <div className="asum"><b>{outward ? b.systems.length : b.people.length}</b><div><p><Lnk id={b.r.id} text={b.r.name} /> <span className="mono-muted">{A.singular[b.r.kind]} · {b.r.id}</span></p>
        <p className="mono-muted">{outward ? <>{A.plural(b.systems.length, 'system')} reached · {A.plural(b.down.filter((x: Any) => x.kind === 'entitlement').length, 'entitlement')}, {b.privileged.length} privileged · {A.plural(b.sod.length, 'SoD rule')} touched · {A.plural(b.findings.length, 'open finding')}</>
          : <>{A.plural(b.people.length, 'person', 'people')} can reach it · {A.plural(b.up.filter((x: Any) => x.kind === 'account').length, 'enabled account')} · {A.plural(b.findings.length, 'open finding')}</>}</p></div></div>
      <div className="fig"><Tab n="10.1" title="The chain" cap="The map, cut down to this record's reach." /><div className="ndwrap"><StringMap only={set} hi={b.r.id} caption={'FIG. 10.1 · REACH · ' + b.r.id + ' ' + String(b.r.name).toUpperCase()} /></div></div>
      <div className="bgrid">
        <Box title={outward ? 'Held by' : 'Reached by'}>{b.up.length ? A.kinds.map((k: string) => by(b.up, k).length ? <p key={k}><span className="mono-muted">{A.labels[k]}</span><br /><Recs ids={by(b.up, k)} /></p> : null) : <p className="mono-muted">Nothing.</p>}</Box>
        <Box title={outward ? 'Reaches' : 'Gives'}>{b.down.length ? A.kinds.map((k: string) => by(b.down, k).length ? <p key={k}><span className="mono-muted">{A.labels[k]}</span><br /><Recs ids={by(b.down, k)} /></p> : null) : <p className="mono-muted">Nothing.</p>}</Box>
        <Box title="Privileged">{b.privileged.length ? <Recs ids={b.privileged.map((e: Any) => e.id)} /> : <p className="mono-muted">None.</p>}</Box>
        <Box title="SoD rules touched">{b.sod.length ? <Recs ids={b.sod.map((r: Any) => r.id)} /> : <p className="mono-muted">None.</p>}</Box>
      </div>
      {b.findings.length ? <div className="fig"><Tab n="10.2" title="Open findings in reach" />{b.findings.map((f: Any) => <div key={f.key} className="frow"><SevTag s={f.sev} /> <Lnk id={f.id} text={f.title} /> <span className="mono-muted">{A.label(f.id)}</span></div>)}</div> : null}
    </Page>);
}

/** Sheet 11: who is accountable for what */
export function OwnersSheet() {
  const { A } = useAA();
  const F = A.activeFindings(), cnt = (p: string, k: string, f = 'owner') => A.recs(k).filter((r: Any) => r[f] === p).length;
  const owns = (p: Any) => cnt(p.id, 'system') + cnt(p.id, 'role') + cnt(p.id, 'account') + cnt(p.id, 'review', 'reviewer');
  const less = A.DB.records.filter((r: Any) => (r.kind === 'system' || r.kind === 'role') && (!r.owner || !A.obj(r.owner)));
  return (
    <Page n={SHEET_NO.owners} title="Owners" wide lede="Who approves access to each system and role, who answers for each account no person holds, who certifies access, and the open findings on what they own. People are shared with the other atlases.">
      <div className="fig"><Tab n="11.1" title="Accountability" />
        <SortTable k="own" rows={A.visible('person').filter((p: Any) => owns(p))} rowAttrs={r => ({ id: r.id })} def={{ k: 'f', d: -1 }} cols={[
          ['name', 'Person', '', r => s(r.name), r => <Rec id={r.id} />], ['sys', 'Systems', 'r', r => cnt(r.id, 'system'), r => cnt(r.id, 'system') || <span className="mono-muted">0</span>],
          ['rol', 'Roles', 'r', r => cnt(r.id, 'role'), r => cnt(r.id, 'role') || <span className="mono-muted">0</span>], ['acc', 'Accounts owned', 'r', r => cnt(r.id, 'account'), r => cnt(r.id, 'account') || <span className="mono-muted">0</span>],
          ['rev', 'Reviews', 'r', r => cnt(r.id, 'review', 'reviewer'), r => cnt(r.id, 'review', 'reviewer') || <span className="mono-muted">0</span>],
          ['rep', 'Reports', 'r', r => cnt(r.id, 'person', 'manager'), r => cnt(r.id, 'person', 'manager') || <span className="mono-muted">0</span>],
          ['f', 'Open findings', 'r', r => F.filter((f: Any) => A.obj(f.id)?.owner === r.id).length, r => { const n = F.filter((f: Any) => A.obj(f.id)?.owner === r.id); return n.length ? <span className={n.some((f: Any) => f.sev === 'High') ? 'bad' : ''}>{n.length}</span> : <span className="mono-muted">0</span>; }]]} /></div>
      <div className="fig"><Tab n="11.2" title="Systems and roles with no owner" />
        {less.length ? <table className="t"><tbody>{less.map((r: Any) => <tr key={r.id}><td className="nw mono-muted">{A.singular[r.kind]}</td><td><Rec id={r.id} /></td></tr>)}</tbody></table> : <p className="good">Every system and role has an owner.</p>}</div>
    </Page>);
}

export const analysisSheets = { access: AccessSheet, sod: SodSheet, accounts: AccountsSheet, privilege: PrivilegeSheet, reviews: ReviewsSheet, findings: FindingsSheet, reach: ReachSheet, owners: OwnersSheet };
