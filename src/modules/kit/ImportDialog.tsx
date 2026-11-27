// Import: a CSV or JSON list for one kind of record, each field mapped to a column, matched
// by name or label to start with. Every row is checked and shown before anything is saved,
// and only the valid rows are taken. A row with a matching ID updates its record; linked IDs
// are separated by semicolons. Shared by the Policy and the Identity and Access Atlases.
import { useMemo, useRef, useState } from 'react';
import { Modal } from '../app/Forms';
import { jsonGrid, parseCSV } from './register';
import { useAA, type Any } from './ui';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export function ImportDialog({ close, first, order }: { close(): void; /** the kind it opens on */ first: string; /** the order to import kinds in, so each can name the last */ order: string }) {
  const { A, st, changed, flash, openText, desktop, go } = useAA();
  const [kind, setKind] = useState<string>(st.kind || first);
  const [grid, setGrid] = useState<string[][]>([]), [mapping, setMapping] = useState<Record<string, number>>({});
  const [name, setName] = useState(''), [err, setErr] = useState(''), [paste, setPaste] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const fields: [string, string][] = [['id', 'ID'], ...A.FIELDS[kind].map((f: Any) => [f[0], f[1]] as [string, string])];
  const preview = useMemo(() => grid.length ? A.importPreview(kind, grid, mapping) : [], [grid, mapping, kind]);
  const valid = preview.filter((r: Any) => !r.errors.length), headers = grid[0] ?? [];
  const take = (text: string, fname: string) => {
    try {
      if (text.length > 5 * 1024 * 1024) throw new Error('The largest file this takes is 5 MB. Split it into smaller batches.');
      const g = fname.toLowerCase().endsWith('.json') || /^\s*\[/.test(text) ? jsonGrid(text) : parseCSV(text);
      if (g.length > 10001) throw new Error('The most this takes is 10,000 rows. Split it into smaller batches.');
      if (g.length < 2) throw new Error('No rows under the header.');
      const h = (g[0] ?? []).map(norm);
      setGrid(g); setName(fname); setErr('');
      setMapping(Object.fromEntries(fields.map(([k, label]) => [k, h.findIndex(c => c === norm(k) || c === norm(label))])));
    } catch (e) { setErr(e instanceof Error ? e.message : 'Unable to read this file.'); }
  };
  const choose = async () => {
    if (desktop) { const t = await openText('Choose a CSV or JSON list of ' + A.labels[kind].toLowerCase(), '*.csv;*.tsv;*.json'); if (t != null) take(t, 'chosen file'); return; }
    file.current?.click();
  };
  const run = () => {
    const r = A.applyImport(preview); close(); changed(); st.kind = kind; go('register');
    flash(r.saved + ' ' + A.labels[kind].toLowerCase() + ' saved; ' + A.plural(r.skipped, 'row') + ' skipped. Save a revision to keep them.');
  };
  return (
    <Modal>
      <div className="mhd"><span className="sn">IMPORT / {A.labels[kind].toUpperCase()}</span><h3>{grid.length ? 'Map fields and review' : 'Import records'}</h3></div>
      <div className="subtabs" id="ikinds">{A.kinds.map((k: string) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setGrid([]); setMapping({}); setErr(''); }}>{A.labels[k]}</button>)}</div>
      <input ref={file} type="file" accept=".csv,.tsv,.json" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) take(await f.text(), f.name); e.target.value = ''; }} />
      {!grid.length ? <>
        <p className="mono-muted">CSV or a JSON list, up to 5 MB or 10,000 rows. Columns are matched to fields by name; change any mapping before importing. {order}</p>
        <div className="acts"><button className="btn pri" type="button" onClick={choose}>Choose file</button></div>
        <label className="fl wide"><span>Or paste CSV or a JSON list</span><textarea id="ipaste" rows={7} spellCheck={false} value={paste} onChange={e => setPaste(e.target.value)} /></label>
        <div className="acts"><button className="btn" type="button" id="iread" disabled={!paste.trim()} onClick={() => take(paste, 'pasted text')}>Read pasted text</button></div>
      </> : <>
        <p className="mono-muted">{name}</p>
        <div className="mapg">{fields.map(([k, label]) => <label key={k} className="fl"><span>{label}{k === 'name' ? ' *' : ''}</span>
          <select data-f={k} value={mapping[k] ?? -1} onChange={e => setMapping(m => ({ ...m, [k]: Number(e.target.value) }))}><option value={-1}>Not mapped</option>{headers.map((h, i) => <option key={i} value={i}>{i + 1} · {h}</option>)}</select></label>)}</div>
        <p className="icounts"><span>{preview.length} rows</span> <span className="good">{valid.length} valid</span> <span className="bad">{preview.length - valid.length} with problems</span> <span className="mono-muted">{preview.filter((r: Any) => r.update).length} update a record already here</span></p>
        <table className="t"><thead><tr><th>Row</th><th>ID</th><th>Name</th><th>Check</th></tr></thead>
          <tbody>{preview.slice(0, 20).map((r: Any) => <tr key={r.row}><td>{r.row}</td><td className="nw">{r.rec.id}{r.update ? <span className="mono-muted"> (update)</span> : null}</td><td>{r.rec.name || '·'}</td><td>{r.errors.length ? <span className="bad">{r.errors.join('; ')}</span> : <span className="good">Valid</span>}</td></tr>)}</tbody></table>
        <p className="mono-muted">The first {Math.min(20, preview.length)} of {preview.length} rows. Every valid row is saved.</p>
      </>}
      <div className="ferr" id="ferr">{err}</div>
      <div className="macts">{grid.length ? <button className="btn" type="button" onClick={() => { setGrid([]); setPaste(''); }}>Choose another file</button> : null}<span className="tabsp" />
        <button className="btn" type="button" onClick={close}>Cancel</button><button className="btn pri" type="button" id="irun" disabled={!valid.length} onClick={run}>Import {A.plural(valid.length, 'record')}</button></div>
    </Modal>);
}
