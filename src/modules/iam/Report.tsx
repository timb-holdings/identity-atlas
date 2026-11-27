// Export: the access report as PDF or print-ready HTML with the map up front, effective
// access (one row per person, account and entitlement, for a certification) and the findings
// as CSV, the register as JSON, and CSV for each kind of record.
import { useState, type ReactElement } from 'react';
import { fonts, renderOff } from '../app/Report';
import { Fld, Modal } from '../app/Forms';
import { REPORT_CSS } from '../net/report.css';
import { ATLAS_CSS } from './atlas.css.generated';
import { MapSheet } from './Map';
import { AccessSheet, AccountsSheet, FindingsSheet, OverviewSheet, OwnersSheet, PrivilegeSheet, ReviewsSheet, SodSheet } from './Sheets';
import { type Any, type Ctx, useAA } from './ui';

export const REPORT_SECTIONS: [string, string, boolean][] = [['map', 'Fig. 1 People to systems', true], ['overview', 'Overview', true], ['access', 'Effective access', true], ['sod', 'Segregation of duties', true],
  ['accounts', 'Account hygiene', true], ['privilege', 'Privileged access', true], ['reviews', 'Access reviews', true], ['findings', 'Findings', true], ['owners', 'Owners', false], ['history', 'Revision history', false]];
const EL: Record<string, () => ReactElement> = { map: () => <MapSheet />, overview: () => <OverviewSheet />, access: () => <AccessSheet />, sod: () => <SodSheet />, accounts: () => <AccountsSheet />,
  privilege: () => <PrivilegeSheet />, reviews: () => <ReviewsSheet />, findings: () => <FindingsSheet />, owners: () => <OwnersSheet /> };

export async function buildReport(ctx: Ctx, opts: Any) {
  const { A, st } = ctx;
  const keep = { q: st.q, sys: st.sys, flag: st.flag, sel: st.sel, sort: st.sort, gz: st.gz, msys: st.msys, xw: st.xw };
  Object.assign(st, { q: '', sys: '', flag: false, sel: null, sort: {}, gz: null, msys: '', xw: false });
  const body: string[] = [], draft = A.isDirty(), esc = A.esc, m = A.DB.meta;
  A.bust();
  try {
    body.push('<section class="rcover"><div class="page"><div class="rtb"><div class="rt"><div class="lbl">Report · ' + esc(opts.forOrg || m.org) + '</div><div class="ttl">' + esc(m.title || 'Identity and Access Atlas') + ' <i>access position</i></div><div>' + esc(A.plural(A.recs('person').length, 'person', 'people') + ' · ' + A.plural(A.recs('system').length, 'system') + ' · ' + A.plural(A.recs('account').length, 'account')) + '</div></div>' +
      '<div><div class="lbl">Revision</div><div class="v">' + esc(m.revision) + (draft ? ' draft' : '') + '</div></div><div><div class="lbl">Dated</div><div class="v">' + esc(A.fmtD(m.updated || A.isoToday())) + '</div></div><div><div class="lbl">Prepared by</div><div class="v">' + esc(m.preparedBy) + '</div></div><div><div class="lbl">Marking</div><div class="v">' + esc(opts.mark || 'None') + '</div></div></div></div></section>');
    opts.sections.forEach((s: string) => { if (EL[s]) body.push('<section class="rsec">' + renderOff(ctx, EL[s]()) + '</section>'); });
    if (opts.sections.indexOf('history') >= 0) {
      const H = (ctx.history || []).slice(0, 25);
      body.push('<section class="rsec"><div class="page"><div class="sheethd"><div class="sn">APPENDIX A</div><h1>Revision history</h1></div>' + (H.length ? H.map((r: Any) => '<div class="rev"><div class="revh"><b>Rev. ' + esc(r.rev) + '</b> · ' + esc(A.fmtD(String(r.date).slice(0, 10))) + (r.by ? ' · ' + esc(r.by) : '') + (r.note ? ' · <i>' + esc(r.note) + '</i>' : '') + '</div>' +
        ((r.changes || []).length ? '<ul class="chg">' + r.changes.slice(0, 30).map((c: string) => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '') + '</div>').join('') : '<p class="mono-muted">No revisions recorded.</p>') + '</div></section>');
    }
  } finally { Object.assign(st, keep); A.bust(); }
  const title = esc((opts.forOrg || m.org) + ' · Identity and Access Atlas · Rev. ' + m.revision + (draft ? ' draft' : '')), mark = esc(opts.mark || '');
  return '<!DOCTYPE html>\n<html lang="en-GB" data-plate="paper">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + '</title>\n' + (await fonts()) + '\n<style>' + ATLAS_CSS + REPORT_CSS + '</style>\n</head>\n<body class="report">\n' +
    '<div class="screen-note">Print or save as PDF from your browser (Cmd+P or Ctrl+P). Landscape and background graphics are set for you.</div>' +
    body.map(b => b.replace(/^<section class="(rsec|rcover[^"]*)">/, x => x + '<div class="rfoot"><span>' + title + '</span><span>' + mark + '</span><span>Generated ' + esc(A.fmtD(A.isoToday())) + '</span></div>')).join('\n') + '\n</body>\n</html>\n';
}

export function ExportDialog({ close, vendor }: { close(): void; vendor?: string }) {
  const ctx = useAA();
  const { A, desktop, saveFile, flash } = ctx;
  const [fmt, setFmt] = useState(() => { const v = vendor === 'report' || !vendor ? (desktop ? 'pdf' : 'html') : vendor; return !desktop && v === 'pdf' ? 'html' : v; });
  const [secs, setSecs] = useState<string[]>(REPORT_SECTIONS.filter(s => s[2]).map(s => s[0]));
  const [mark, setMark] = useState('Confidential'), [forOrg, setFor] = useState(A.DB.meta.org || '');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const EXPORTS: [string, [string, string, string?][]][] = [
    ['Report', [['pdf', 'Access report: PDF', 'desk'], ['html', 'Access report: print-ready HTML']]],
    ['Tables', [['access', 'Effective access: CSV'], ['findings', 'Findings: CSV']]],
    ['Register', [['json', 'JSON register']]],
    ['CSV by kind', A.kinds.map((k: string) => ['csv:' + k, A.labels[k] + ': CSV'])]];
  const rep = fmt === 'pdf' || fmt === 'html';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stem = A.fileStem();
    let out: { name: string; text: string; pdf?: boolean; html?: boolean };
    try {
      if (fmt === 'json') { const o = A.clone(A.DB); delete o.history; out = { name: stem + '.json', text: JSON.stringify(o, null, 2) }; }
      else if (fmt === 'access') out = { name: stem + '-effective-access.csv', text: A.accessCSV() };
      else if (fmt === 'findings') out = { name: stem + '-findings.csv', text: A.findingsCSV() };
      else if (fmt.indexOf('csv:') === 0) { const k = fmt.slice(4); out = { name: stem + '-' + k + '.csv', text: A.kindCSV(k) }; }
      else { if (!secs.length) { setErr('Pick at least one section.'); return; } setBusy(true); out = { name: stem + '-report.' + fmt, text: await buildReport(ctx, { sections: secs, mark: mark.trim(), forOrg: forOrg.trim() }), pdf: fmt === 'pdf', html: fmt !== 'pdf' }; }
    } catch (x) { setBusy(false); setErr('Could not build the export: ' + ((x as Error)?.message || x)); return; }
    try {
      if (out.pdf) flash('Building the PDF…');
      const p = await saveFile(out.name, out.text, { html: out.html, pdf: out.pdf });
      setBusy(false);
      if (!p) { setErr('Export cancelled.'); return; }
      close(); flash(desktop ? (out.pdf ? 'Saved ' + p + '.' : 'Exported to ' + p + (out.html ? '. Opened in your browser: print to save as PDF.' : '.')) : 'Exported ' + p + '.', 'ok');
    } catch (x) { setBusy(false); setErr(out.pdf ? 'PDF failed: ' + x + '. Choose the HTML report instead and print it from your browser.' : 'Export failed: ' + x); }
  };
  return (
    <Modal>
      <div className="mhd"><span className="sn">EXPORT</span><h3>Export, rev. {A.DB.meta.revision}</h3></div>
      <form id="exf" onSubmit={submit}>
        <div className="fg">
          <Fld label="Format" wide={2}><select name="fmt" value={fmt} onChange={e => setFmt(e.target.value)}>{EXPORTS.map(g => <optgroup key={g[0]} label={g[0]}>{g[1].filter(o => o[2] !== 'desk' || desktop).map(o => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</optgroup>)}</select></Fld>
          {rep ? <div className="fl wide"><span>Report sections</span><div className="cks">{REPORT_SECTIONS.map(s => <label key={s[0]} className="ck"><input type="checkbox" checked={secs.indexOf(s[0]) >= 0} onChange={e => setSecs(x => e.target.checked ? REPORT_SECTIONS.map(y => y[0]).filter(y => y === s[0] || x.indexOf(y) >= 0) : x.filter(y => y !== s[0]))} /> <span>{s[1]}</span></label>)}</div></div> : null}
          {rep ? <><Fld label="Classification marking" wide={2} hint="printed on every page"><input type="text" value={mark} onChange={e => setMark(e.target.value)} /></Fld>
            <Fld label="Prepared for" wide={2}><input type="text" value={forOrg} onChange={e => setFor(e.target.value)} /></Fld></> : null}
        </div>
        {fmt === 'access' ? <p className="mono-muted">One row for each person, enabled account and entitlement, with how it is granted, the last sign-in and MFA: the list a reviewer certifies.</p> : null}
        {A.isDirty() ? <p className="bad">You have unsaved changes. The export includes them{rep ? ' and is labelled a draft' : ''}.</p> : null}
        <div className="ferr" id="ferr">{err}</div>
        <div className="macts"><span className="tabsp" /><button className="btn" type="button" onClick={close}>Cancel</button><button className="btn pri" type="submit" disabled={busy}>{busy ? 'Working…' : 'Export'}</button></div>
      </form>
    </Modal>);
}
