// Sheet S, the Identity and Access Atlas's settings: the title block, how long an account may
// sit unused before it is dormant, the default access review cycle, and starting over.
import { useRef, useState } from 'react';
import { Fld, Modal } from '../app/Forms';
import { emptyRegister } from './engine';
import sample from './sample.json';
import { Tab, useAA } from './ui';

export function SettingsSheet() {
  const { A, st, changed, flash } = useAA();
  const m = A.DB.meta;
  const form = useRef<HTMLFormElement>(null);
  const [gen, setGen] = useState(0), [err, setErr] = useState('');
  const [ask, setAsk] = useState<{ title: string; body: string; ok: string; run(): void } | null>(null);
  const reset = () => { setGen(g => g + 1); setErr(''); };
  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    const f = new FormData(form.current!), days = Number(f.get('dormantDays')), months = Number(f.get('reviewMonths'));
    if (!Number.isFinite(days) || days < 1 || days % 1) { setErr('The dormancy threshold is a whole number of days, one or more.'); return; }
    if (!Number.isFinite(months) || months < 1 || months % 1) { setErr('The review cycle is a whole number of months, one or more.'); return; }
    Object.assign(A.DB.meta, { title: String(f.get('title') || '').trim() || 'Identity and Access Atlas', org: String(f.get('org') || '').trim(), preparedBy: String(f.get('preparedBy') || '').trim(), note: String(f.get('note') || '').trim() });
    A.DB.dormantDays = days; A.DB.reviewMonths = months;
    A.commit(); changed(); reset(); flash('Settings applied. Save a revision to keep them.');
  };
  return (
    <div className="page">
      <div className="sheethd"><div className="sn">SHEET S</div><h1>Settings</h1><p>Register-wide settings. Apply writes them as unsaved changes, so they show on Sheet 12 and are kept when you save a revision.</p></div>
      <form id="setf" noValidate ref={form} onSubmit={apply} key={gen}>
        <div className="fig"><Tab n="S.1" title="Identification" cap="Printed in the title block and on every report." /><div className="fg sfg">
          <Fld label="Register title"><input name="title" type="text" defaultValue={m.title} /></Fld><Fld label="Organisation or client"><input name="org" type="text" defaultValue={m.org} /></Fld>
          <Fld label="Prepared by"><input name="preparedBy" type="text" defaultValue={m.preparedBy} /></Fld><Fld label="Note" wide={4}><input name="note" type="text" defaultValue={m.note} /></Fld></div></div>
        <div className="fig"><Tab n="S.2" title="Dormant accounts" cap="An enabled account unused this long is dormant, on Sheet 06 and in the findings. Break-glass accounts are left out." /><div className="fg sfg">
          <Fld label="Dormant after (days)"><input name="dormantDays" id="sdorm" type="number" min={1} step={1} defaultValue={A.DB.dormantDays} /></Fld></div></div>
        <div className="fig"><Tab n="S.3" title="Access reviews" cap="The cycle for a review that does not set its own." /><div className="fg sfg">
          <Fld label="Default review cycle (months)"><input name="reviewMonths" id="srev" type="number" min={1} step={1} defaultValue={A.DB.reviewMonths} /></Fld></div></div>
        <div className="ferr">{err}</div><div className="acts"><button className="btn pri" type="submit">Apply settings</button><button className="btn" type="button" onClick={reset}>Reset form</button></div>
      </form>
      <div className="fig" style={{ marginTop: 22 }}><Tab n="S.4" title="Start over" cap="Replace the register contents as unsaved changes. Nothing is lost until you save, and every saved revision stays in the history." />
        <div className="acts"><button className="btn danger" type="button" id="goBlank" onClick={() => setAsk({ title: 'Start a new register?', body: 'Every record and risk acceptance is removed, as unsaved changes. Settings stay.', ok: 'Create empty register', run: () => {
          A.DB = A.normalise({ ...emptyRegister(), meta: A.clone(A.DB.meta), dormantDays: A.DB.dormantDays, reviewMonths: A.DB.reviewMonths }); A.bust(); st.sel = null; changed(); reset(); flash('New register created. Save a revision to keep it.'); } })}>Start a new register</button>
          <button className="btn" type="button" id="goSample" onClick={() => setAsk({ title: 'Load the example register?', body: 'The current contents are replaced by the illustrative example, as unsaved changes.', ok: 'Load example', run: () => {
            A.DB = A.normalise({ ...A.clone(sample), meta: A.clone(A.DB.meta) }); A.bust(); st.sel = null; changed(); reset(); flash('Example register loaded as unsaved changes.'); } })}>Load the example register</button></div></div>
      {ask ? <Modal sm><div className="mhd"><h3>{ask.title}</h3></div><p>{ask.body}</p><div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={() => setAsk(null)}>Cancel</button><button className="btn pri" type="button" id="cbOk" onClick={() => { const r = ask.run; setAsk(null); r(); }}>{ask.ok}</button></div></Modal> : null}
    </div>);
}
