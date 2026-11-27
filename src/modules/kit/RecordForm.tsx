// The generic add and edit form, drawn from an engine's field list (the Policy and the
// Identity and Access Atlases). A rename reaches every record that points at the old ID; a
// delete takes the links with it. Each module says how a new record starts and how links read.
import { useRef, useState } from 'react';
import { Fld, Modal, Sel } from '../app/Forms';
import { Combo, Multi, RefSel } from './forms';
import { useAA, type Any } from './ui';

export interface RecordFormOpts {
  /** a new record's starting values, from what it was opened on (pre) and the view */
  seed?(A: Any, x: Any, kind: string, pre?: string): void;
  /** how a record reads in a multi-select of links */
  optLabel?(A: Any, k: string, x: Any): string;
  /** the fields on other records that name a person or record by ID, beyond the map's links */
  refFields?: string[];
}

export function RecordForm({ kind, id, pre, close, opts: o0 = {} }: { kind: string; id: string | null; pre?: string; close(): void; opts?: RecordFormOpts }) {
  const { A, changed, select } = useAA();
  const form = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState(''), [armed, setArmed] = useState(false);
  const old = id ? A.obj(id) : null;
  const [o] = useState<Any>(() => {
    const x = old ? A.clone(old) : A.blank(kind, A.nextId(kind));
    if (!old && o0.seed) o0.seed(A, x, kind, pre);
    return x;
  });
  const opts = (k: string) => A.recs(k).map((x: Any) => [x.id, o0.optLabel ? o0.optLabel(A, k, x) : x.id + ' <em>' + A.esc(x.name) + '</em>']);
  const plain = (k: string) => A.recs(k).map((x: Any) => [x.id, x.id + ' ' + x.name]);
  const field = (f: Any) => {
    const [k, label, type, extra, hint] = f, v = o[k];
    if (type === 'sel') return <Fld key={k} label={label} hint={hint} wide={2}><Sel name={k} opts={extra.map((x: string) => [x, x])} val={v || extra[0]} /></Fld>;
    if (type === 'combo') return <Fld key={k} label={label} hint={hint} wide={2}><Combo kind={kind} k={k} opts={extra || []} val={v} /></Fld>;
    if (type === 'ref') return <RefSel key={k} name={k} label={label} hint={hint} wide={2} opts={[['', '(none)']].concat(plain(extra))} val={v || ''} />;
    if (type === 'refs') return <Multi key={k} name={k} label={label + (hint ? ', ' + hint : '')} items={opts(extra)} cur={v || []} none={'No ' + A.KIND_NAME[extra][1] + ' yet.'} />;
    if (type === 'bool') return <div key={k} className="fl w2"><span>{label}</span><label className="ck"><input type="checkbox" name={k} data-bool="1" defaultChecked={!!v} /> <span>Yes</span></label></div>;
    if (type === 'date') return <Fld key={k} label={label} hint={hint} wide={2}><input name={k} type="date" defaultValue={v || ''} /></Fld>;
    if (type === 'area') return <Fld key={k} label={label} hint={hint} wide={4}><textarea name={k} rows={3} defaultValue={v || ''} /></Fld>;
    if (type === 'num') return <Fld key={k} label={label} hint={hint} wide={2}><input name={k} type="number" min={0} step="any" defaultValue={v == null ? '' : String(v)} /></Fld>;
    return <Fld key={k} label={label + (k === 'name' ? ' *' : '')} hint={hint} wide={k === 'name' ? 4 : 2}><input name={k} type="text" defaultValue={v || ''} autoFocus={k === 'name' && !old} required={k === 'name'} /></Fld>;
  };
  const remove = () => { if (!armed) { setArmed(true); return; } A.remove(id); close(); select(null); changed(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const { rec, errs } = A.fromForm(kind, A.formVals(form.current), id);
    if (errs.length) { setErr(errs.join(' ')); return; }
    A.upsert(kind, rec, id); close(); changed(); select(rec.id);
  };
  const users = old ? A.down(old.id).length + A.up(old.id).length + A.DB.records.filter((x: Any) => (o0.refFields || ['owner']).some(f => x[f] === old.id)).length : 0;
  return (
    <Modal>
      <div className="mhd"><span className="sn">{old ? 'EDIT' : 'ADD'} / {A.singular[kind].toUpperCase()}</span><h3>{old ? A.label(id) : 'New ' + A.singular[kind].toLowerCase()}</h3></div>
      <form id="frm" ref={form} onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
        <div className="fg">
          <Fld label="ID" wide={2} hint={'stable; ' + A.PREFIX[kind] + '- and a number'}><input name="id" type="text" defaultValue={o.id} /></Fld>
          {A.FIELDS[kind].map(field)}
        </div>
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts">{old ? <button className="btn danger" type="button" data-armed={armed ? '1' : undefined} onClick={remove}>{armed ? (users ? 'Delete it and its ' + A.plural(users, 'link') + ': click again' : 'Delete: click again') : 'Delete'}</button> : null}
          <span className="tabsp" /><button className="btn" type="button" id="fcan" onClick={close}>Cancel</button><button className="btn pri" type="submit">Save</button></div>
      </form>
    </Modal>);
}
