// The Identity and Access Atlas's add and edit forms: the kit's generic form, with how a new
// record starts here. A new account opened from a person's or a system's file starts on it.
import { RecordForm as Generic, type RecordFormOpts } from '../kit/RecordForm';
import type { Any } from './ui';
export { AcceptForm } from '../app/Forms';

const opts: RecordFormOpts = {
  seed(A, x, kind, pre) {
    if (kind === 'account') { x.created = A.isoToday(); x.mfa = true; if (pre && A.kindOf(pre) === 'person') x.person = pre; if (pre && A.kindOf(pre) === 'system') x.system = pre; }
    if (pre && (kind === 'role' || kind === 'entitlement') && A.kindOf(pre) === 'system') x.system = pre;
    if (kind !== 'person' && kind !== 'system' && kind !== 'rule' && kind !== 'review' && A.st.sys && !x.system) x.system = A.st.sys;
  },
  optLabel: (A, _k, x: Any) => x.id + ' ' + A.esc(x.name) + (x.system && A.obj(x.system) ? ' <em>' + A.esc(A.obj(x.system).name) + (x.level && x.level !== 'Standard' ? ', ' + x.level.toLowerCase() : '') + '</em>' : ''),
  refFields: ['owner', 'reviewer', 'manager'],
};

export function RecordForm(p: { kind: string; id: string | null; pre?: string; close(): void }) { return <Generic {...p} opts={opts} />; }
