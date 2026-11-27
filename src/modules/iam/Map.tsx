// Fig. 1.1, the string diagram the Identity and Access Atlas opens on: every person, by
// department, on the left; the accounts they hold, the roles those carry, the entitlements the
// roles and direct grants give, and the systems the entitlements reach, left to right. Accounts
// no one holds sit at the foot of their column. A pick lights everything a record reaches and
// everything that reaches it.
import { Fragment, useEffect } from 'react';
import { MapFind } from '../kit/MapFind';
import { Btn, Page, SHEET_NO, useAA, type Any } from './ui';

const P = 36, NW = 204, NH = 40, GAP = 86, ROW = 50, TOP = 76, GRPGAP = 22;
const HEAD = ['PEOPLE', 'ACCOUNTS', 'ROLES', 'ENTITLEMENTS', 'SYSTEMS'];
const COL: Record<string, number> = { person: 0, account: 1, role: 2, entitlement: 3, system: 4 };

/** where every record sits, and the lines between them; only limits it to a set of IDs */
export function mapLayout(A: Any, only?: Set<string> | null) {
  const sys = A.st.msys ? new Set<string>(A.sysSet(A.st.msys)) : null;
  const keep = (r: Any) => COL[r.kind] != null && (!only || only.has(r.id)) && (!sys || sys.has(r.id));
  const recs = A.DB.records.filter(keep);
  const cols: Any[][] = [[], [], [], [], []];
  recs.forEach((r: Any) => cols[COL[r.kind]].push(r));
  const at: Record<string, { x: number; y: number }> = {}, heads: { label: string; y: number }[] = [];
  let H = TOP;
  cols.forEach((list, c) => {
    const x = P + c * (NW + GAP);
    if (c === 0) {
      list.sort((a, b) => (a.department || '~').localeCompare(b.department || '~') || a.name.localeCompare(b.name));
      let y = TOP, last: string | null = null;
      list.forEach(r => { if (r.department !== last) { if (last !== null) y += GRPGAP; heads.push({ label: r.department || 'No department', y: y + 10 }); y += 16; last = r.department; } at[r.id] = { x, y }; y += ROW; });
      H = Math.max(H, y);
      return;
    }
    // under what holds them, to keep the lines short; what nothing holds goes to the foot
    const bary = (r: Any) => { const ys = A.up(r.id).filter((u: Any) => u && at[u.id]).map((u: Any) => at[u.id].y); return ys.length ? ys.reduce((a: number, b: number) => a + b, 0) / ys.length : 1e6; };
    list.sort((a, b) => bary(a) - bary(b) || a.id.localeCompare(b.id, 'en', { numeric: true }));
    let y = TOP + 16;
    list.forEach(r => { const want = bary(r); if (want < 1e6 && want > y) y = Math.min(want, y + ROW * 2); at[r.id] = { x, y }; y += ROW; });
    H = Math.max(H, y);
  });
  const edges: { a: string; b: string; t: string }[] = [];
  recs.forEach((r: Any) => A.down(r.id).forEach((d: Any) => {
    if (!d || !at[d.id]) return;
    const span = COL[d.kind] - COL[r.kind];
    edges.push({ a: r.id, b: d.id, t: d.kind === 'system' && span > 1 ? 'xw' : r.kind === 'account' && d.kind === 'entitlement' ? 'dg' : '' });
  }));
  return { recs, cols, at, edges, heads, W: P * 2 + 5 * NW + 4 * GAP, H: H + 60 };
}

/** the zoom a map opens at, and Fit returns to: 100%, so its text stays at the 10px standard; a
 *  map wider than the sheet scrolls rather than shrinks (you can still zoom out by hand) */
export function fitZoom(_A?: Any) { return 1; }
export const zoomOf = (A: Any) => A.st.gz == null ? fitZoom(A) : A.st.gz;

function flagOf(A: Any, r: Any): [string, string] | null {
  const a = A.an();
  if (r.kind === 'person') {
    if (r.status === 'Leaver' && a.per[r.id].live.length) return ['LEAVER, ACTIVE', 'bad'];
    if (a.sod.some((s: Any) => s.person.id === r.id)) return ['SOD BREAK', 'bad'];
    if (r.status === 'Leaver') return ['LEAVER', 'na'];
    return a.per[r.id].privileged.length ? ['PRIVILEGED', 'warn'] : null;
  }
  if (r.kind === 'account') {
    const x = a.acc[r.id];
    if (!x.enabled) return ['DISABLED', 'na'];
    if (x.leaver) return ['LEAVER', 'bad'];
    if (x.ownerless) return ['NO OWNER', 'bad'];
    if (x.privileged && !x.mfaOk) return ['NO MFA', 'bad'];
    if (x.dormant) return ['DORMANT', 'warn'];
    if (x.shared && x.privileged) return ['SHARED', 'warn'];
    return ['', 'ok'];
  }
  if (r.kind === 'role') {
    if (a.toxic.some((t: Any) => t.role.id === r.id)) return ['TOXIC', 'bad'];
    if (!A.up(r.id).length) return ['UNUSED', 'na'];
    return null;
  }
  if (r.kind === 'entitlement') return r.level === 'Privileged' ? ['PRIVILEGED', 'warn'] : r.level === 'Sensitive' ? ['SENSITIVE', 'na'] : null;
  if (r.kind === 'system') {
    const v = a.review[r.id];
    if (A.accountsOn(r.id).length && v.overdue) return [v.never ? 'NEVER REVIEWED' : 'REVIEW OVERDUE', 'bad'];
    return r.mfa ? ['', 'ok'] : ['NO MFA', 'warn'];
  }
  return null;
}
function topLine(A: Any, r: Any) {
  if (r.kind === 'person') return (r.title || r.id) + (r.employment !== 'Employee' ? ' · ' + r.employment.toUpperCase() : '');
  if (r.kind === 'account') return r.id + ' · ' + String(r.type).toUpperCase() + (A.obj(r.system) ? ' · ' + A.obj(r.system).name.toUpperCase() : '');
  if (r.kind === 'role' || r.kind === 'entitlement') return r.id + (A.obj(r.system) ? ' · ' + A.obj(r.system).name.toUpperCase() : '');
  return r.id + ' · ' + String(r.tier).toUpperCase();
}

export function StringMap({ only, hi, caption }: { only?: Set<string> | null; hi?: string; caption?: string }) {
  const { A, st, select, print } = useAA();
  const L = mapLayout(A, only);
  if (!L.recs.length) return <p className="mono-muted">No records yet. Add a person or a system with + Add, or load the example register from Settings.</p>;
  const z = print || only ? 1 : zoomOf(A);
  const focus = hi || (st.sel && L.at[st.sel] ? st.sel : '');
  const lit = new Set<string>();
  if (focus && A.obj(focus)) { lit.add(focus); A.closure(focus, 'up').forEach((x: string) => lit.add(x)); A.closure(focus, 'down').forEach((x: string) => lit.add(x)); }
  const showXw = st.xw || !!only;
  return (
    <svg xmlns="http://www.w3.org/2000/svg" id="iamap" className={'pmap' + (lit.size ? ' focus' : '')} viewBox={`0 0 ${L.W} ${L.H}`} width={L.W * z} height={L.H * z} style={print || only ? { maxWidth: '100%', height: 'auto' } : undefined}
      onClick={() => { if (!print && !only && st.sel) select(null); }}>
      <rect className="bg" x={0} y={0} width={L.W} height={L.H} />
      <text className="figcap" x={P} y={22}>{caption || 'FIG. 1.1 · PEOPLE TO SYSTEMS · ' + String(A.DB.meta.org || '').toUpperCase() + (A.st.msys ? ' · ' + String(A.label(A.st.msys)).toUpperCase() : '') + ' · REV. ' + A.DB.meta.revision}</text>
      <text className="figcap t" x={L.W - P} y={22} textAnchor="end">Each line runs from who holds it to what it gives; dashed lines are direct grants{showXw ? ' and account or role links to a system' : ''}</text>
      {L.cols.map((l, c) => <Fragment key={c}><text className="ghd" x={P + c * (NW + GAP)} y={TOP - 20}>{HEAD[c]} · {l.length}</text><line className="colrule" x1={P + c * (NW + GAP)} y1={TOP - 14} x2={P + c * (NW + GAP) + NW} y2={TOP - 14} /></Fragment>)}
      {L.heads.map(h => <text key={h.label} className="fwhd" x={P} y={h.y}>{h.label.toUpperCase()}</text>)}
      {L.edges.map((e, i) => {
        const on = lit.has(e.a) && lit.has(e.b);
        if (e.t === 'xw' && !showXw && !on) return null;
        const ra = A.obj(e.a), off = ra.kind === 'account' && !A.acc(ra.id).enabled || A.obj(e.b).kind === 'account' && !A.acc(e.b).enabled;
        const a = L.at[e.a], b = L.at[e.b], sx = a.x + NW, sy = a.y + NH / 2, tx = b.x, ty = b.y + NH / 2, mx = (sx + tx) / 2 + ((i % 5) - 2) * 4;
        return <path key={i} className={'pedge' + (e.t ? ' ' + e.t : '') + (off ? ' off' : '') + (on ? ' on' : '')} d={`M${sx} ${sy}C${mx} ${sy} ${mx} ${ty} ${tx} ${ty}`} />;
      })}
      {L.recs.map((r: Any) => {
        const p = L.at[r.id], fl = flagOf(A, r), off = r.kind === 'account' && !A.acc(r.id).enabled || r.kind === 'person' && r.status === 'Leaver' && !A.per(r.id).live.length;
        const x = r.kind === 'account' ? A.acc(r.id) : null;
        const tip = '<b>' + A.esc(r.id + ' ' + r.name) + '</b><br>' + A.esc(A.singular[r.kind]) + (r.kind === 'person' ? ' · ' + A.esc([r.title, r.department, r.status].filter(Boolean).join(', ')) : '')
          + (x ? '<br>' + A.esc((x.person ? x.person.name : x.owner ? 'Owned by ' + x.owner.name : 'No owner') + ' · ' + r.status + ' · MFA ' + (x.mfaOk ? 'yes' : 'no') + (r.lastLogin ? ' · last sign-in ' + A.fmtD(r.lastLogin) : '')) : '')
          + (r.kind === 'entitlement' ? '<br>' + A.esc(r.level) : '') + (r.kind === 'system' ? '<br>' + A.esc(r.tier + ' · owner ' + (A.personName(r.owner) || 'none')) : '');
        return <g key={r.id} className={'pnode k-' + r.kind + (off ? ' off' : '') + (focus === r.id ? ' sel' : '') + (lit.has(r.id) ? ' lit' : '') + (r.kind === 'account' && x.ownerless ? ' orph' : '')} data-sel={r.id} data-tip={A.esc(tip)}
          onClick={print ? undefined : e => { e.stopPropagation(); select(r.id); }} style={print ? undefined : { cursor: 'pointer' }}>
          <rect className="nb" x={p.x} y={p.y} width={NW} height={NH} />
          {fl ? <rect className={'sbar sb-' + fl[1]} x={p.x} y={p.y} width={4} height={NH} /> : null}
          <text className="nid" x={p.x + 10} y={p.y + 15}>{A.trunc(topLine(A, r), fl && fl[0] ? Math.floor((176 - fl[0].length * 6.7) / 6.4) : 28)}</text>
          <text className="nname" x={p.x + 10} y={p.y + 31}>{A.trunc(r.name, 28)}</text>
          {fl && fl[0] ? <text className={'nflag f-' + fl[1]} x={p.x + NW - 8} y={p.y + 15} textAnchor="end">{fl[0]}</text> : null}
        </g>;
      })}
      <g className="mlegend" transform={`translate(${P} ${L.H - 30})`}>
        <rect className="sbar sb-ok" x={0} y={0} width={4} height={12} /><text x={10} y={10}>clean, or MFA enforced</text>
        <rect className="sbar sb-warn" x={170} y={0} width={4} height={12} /><text x={180} y={10}>privileged, dormant, shared or no MFA on the system</text>
        <rect className="sbar sb-bad" x={500} y={0} width={4} height={12} /><text x={510} y={10}>SoD break, leaver, no owner, no MFA on privilege, toxic role or review overdue</text>
        <path className="pedge dg" d="M1000 6h28" /><text x={1036} y={10}>direct grant</text>
      </g>
    </svg>);
}

export function MapSheet() {
  const { A, st, redraw, openForm, print } = useAA();
  useEffect(() => { if (st.gz == null) redraw(); }, []);
  useEffect(() => { if (st.msys && !A.obj(st.msys)) { st.msys = ''; redraw(); } }, [st.msys]);
  const zoom = (f: number | null) => { st.gz = f == null ? null : Math.max(0.4, Math.min(1.7, Math.round(zoomOf(A) * f * 100) / 100)); redraw(); };
  const K = A.kpiData();
  return (
    <Page n={SHEET_NO.map} title="People to systems" wide lede={<>Every person, the accounts they hold, the roles those accounts carry, the entitlements the roles and direct grants give, and the systems those reach. {A.plural(K.enabled, 'enabled account')} for {A.plural(K.people, 'person', 'people')}; {A.plural(K.sod, 'segregation of duties break')}, {A.plural(K.ownerless, 'account')} no one owns. Pick any record to light up what it reaches and what reaches it.</>}>
      {print ? null : <div className="mapbar bar">
        <label className="fl inl"><span>View</span><select id="imview" value={st.msys || ''} onChange={e => { st.msys = e.target.value; st.gz = null; redraw(); }}><option value="">Every system</option>{A.recs('system').map((s: Any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="ck"><input type="checkbox" id="imxw" checked={!!st.xw} onChange={e => { st.xw = e.target.checked; redraw(); }} /> <span>System links</span></label>
        <MapFind records={A.DB.records.filter((r: Any) => r.kind !== 'rule' && r.kind !== 'review')} /><span className="tabsp" /><Btn cls="sm" tip="Zoom out" onClick={() => zoom(1 / 1.15)}>−</Btn><span className="mono-muted" id="imzoom">{Math.round(zoomOf(A) * 100)}%</span><Btn cls="sm" tip="Zoom in" onClick={() => zoom(1.15)}>+</Btn><Btn cls="sm" tip="Back to 100%, where text is at its standard size" onClick={() => zoom(null)}>100%</Btn>
        <Btn cls="sm" onClick={() => openForm('person', null)}>+ Person</Btn><Btn cls="sm pri" onClick={() => openForm('account', null)}>+ Account</Btn></div>}
      <div className="fig"><div className="ndwrap"><StringMap /></div></div>
    </Page>);
}
