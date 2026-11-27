// The Identity and Access Atlas's small renderers, with the kit's shared ones.
import type { ReactNode } from 'react';
import { Lnk, useAA, type Any } from '../kit/ui';
export * from '../kit/ui';

/** sheet numbers: the map first, as every atlas opens on its map */
export const SHEET_NO: Record<string, string> = { map: '01', overview: '02', register: '03', access: '04', sod: '05', accounts: '06', privilege: '07', reviews: '08', findings: '09', reach: '10', owners: '11', revisions: '12' };
export const TAB_NAME: Record<string, string> = { access: 'Access', sod: 'SoD', accounts: 'Accounts', privilege: 'Privilege', reviews: 'Reviews', findings: 'Findings', reach: 'Reach', owners: 'Owners' };

export function Page({ n, title, lede, wide, children }: { n: string; title: string; lede?: ReactNode; wide?: boolean; children: ReactNode }) {
  return <div className="page" style={wide ? { maxWidth: 'none' } : undefined}><div className="sheethd"><div className="sn">SHEET {n}</div><h1>{title}</h1>{lede ? <p>{lede}</p> : null}</div>{children}</div>;
}
export function Tone({ text, tone, tip }: { text: ReactNode; tone?: string; tip?: string }) {
  return <span className={'tone' + (tone ? ' t-' + tone : '')} data-tip={tip}>{text}</span>;
}
/** an entitlement's level */
export function Level({ l }: { l: string }) {
  return <Tone tone={l === 'Privileged' ? 'danger' : l === 'Sensitive' ? 'warning' : ''} text={l} />;
}
/** an account's problems, or that it is clean */
export function AccFlags({ id }: { id: string }) {
  const { A } = useAA();
  const x = A.acc(id); if (!x) return null;
  if (!x.enabled) return <Tone text="Disabled" />;
  const f: ReactNode[] = [];
  if (x.leaver) f.push(<Tone key="l" tone="danger" text="Leaver" />);
  if (x.ownerless) f.push(<Tone key="o" tone="danger" text="No owner" />);
  if (x.privileged && !x.mfaOk) f.push(<Tone key="m" tone="danger" text="No MFA" />);
  if (x.dormant) f.push(<Tone key="d" tone="warning" text="Dormant" />);
  if (x.shared && x.privileged) f.push(<Tone key="s" tone="warning" text="Shared" />);
  return f.length ? <span className="tones">{f}</span> : <Tone tone="success" text="Clean" />;
}
/** a review's state */
export function RevTag({ r }: { r: Any }) {
  if (!r) return null;
  if (r.never) return <Tone tone="danger" text="Never reviewed" />;
  if (r.overdue) return <Tone tone="danger" text="Overdue" />;
  if (r.soon) return <Tone tone="warning" text="Due soon" />;
  return <Tone tone="success" text="Current" />;
}
/** a record by name, a line of context muted below */
export function Rec({ id, sub }: { id: string; sub?: ReactNode }) {
  const { A } = useAA();
  const r = A.obj(id);
  if (!r) return <span className="bad">{id} (missing)</span>;
  const ctx = sub ?? (r.kind === 'account' || r.kind === 'role' || r.kind === 'entitlement' ? (A.obj(r.system) ? A.obj(r.system).name + ' · ' : '') + id : r.kind === 'person' ? (r.title || id) : id);
  return <span className="reccell"><Lnk id={id} text={r.name} /><span className="mono-muted">{ctx}</span></span>;
}
export function Recs({ ids, none }: { ids: string[]; none?: ReactNode }) {
  const { A } = useAA();
  const l = ids.filter(id => A.obj(id));
  if (!l.length) return <span className="mono-muted">{none ?? '·'}</span>;
  return <span className="recs">{l.map((id, k) => <span key={id}>{k ? ', ' : ''}<Lnk id={id} text={A.obj(id).name} /></span>)}</span>;
}
export function Person({ id, none }: { id: string; none?: ReactNode }) {
  const { A } = useAA();
  const o = id ? A.obj(id) : null;
  return o ? <Lnk id={id} text={o.name} /> : <>{none ?? <span className="bad">No one</span>}</>;
}
/** how an account holds an entitlement: directly, or through which roles */
export function Via({ via }: { via: string[] }) {
  const { A } = useAA();
  return <span className="mono-muted">{via.map((v, k) => <span key={v}>{k ? ', ' : ''}{v === 'direct' ? 'direct grant' : <Lnk id={v} text={A.label(v)} />}</span>)}</span>;
}
export function Progress({ value, tip }: { value: number; tip?: string }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return <span className="prog" data-tip={tip}><i style={{ width: v + '%' }} /></span>;
}
export function Left({ n }: { n: number | null }) {
  if (n == null) return <span className="mono-muted">·</span>;
  return n < 0 ? <span className="bad">{-n} over</span> : <span>{n} left</span>;
}
export type { Any };
