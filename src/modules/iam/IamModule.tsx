// The Identity and Access Atlas inside The Atlas Series: a client's people, accounts, roles,
// entitlements and systems, with effective access, segregation of duties, account hygiene,
// privileged access, access reviews and the reach of any record, and the people-to-systems map
// up front. People and systems are shared with the other atlases through the spine.
import { createIamAtlas } from './engine';
import './atlas.generated.css';
import { MapSheet } from './Map';
import { Dossier } from './Dossier';
import { AcceptForm, RecordForm } from './Forms';
import { ImportDialog } from './Import';
import { ExportDialog } from './Report';
import { SettingsSheet } from './Settings';
import { analysisSheets, OverviewSheet, RegisterSheet } from './Sheets';
import { DataSheet, RevisionsSheet } from './Store';
import { Shell, type AtlasConfig, type ShellProps } from '../kit/Shell';
import { SHEET_NO, TAB_NAME, useAA, type Any } from './ui';

function Filters({ set }: { set(k: string, v: Any): void }) {
  const { A, st } = useAA();
  return <>
    <label>Kind <select id="fkind" value={st.kind || 'account'} onChange={e => set('kind', e.target.value)}>{A.kinds.map((k: string) => <option key={k} value={k}>{A.labels[k]}</option>)}</select></label>
    <label>System <select id="fsys" value={st.sys || ''} onChange={e => set('sys', e.target.value)}><option value="">All systems</option>{A.recs('system').map((s: Any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
  </>;
}

export const iamAtlas: AtlasConfig = {
  id: 'iam', dom: 'iam', create: (reg: unknown) => createIamAtlas(reg), plateKey: 'iamatlas.plate',
  views: ([['map', 'Map'], ['overview', 'Overview'], ['register', 'Register'], ...Object.keys(TAB_NAME).map(k => [k, TAB_NAME[k]]), ['revisions', 'Revisions']] as [string, string][])
    .map(v => [v[0], SHEET_NO[v[0]], v[1]] as [string, string, string]).concat([['settings', 'S', 'Settings'], ['data', 'A', 'Data']]),
  lbl: 'Client', sub: 'people, accounts and entitlements',
  kpis: A => {
    const K = A.kpiData();
    return [
      ['sod', 'SoD breaks', K.sod, A.plural(K.sodPeople, 'person', 'people'), K.sod > 0, 'People who hold both sides of a segregation of duties rule' + (K.toxic ? '; ' + A.plural(K.toxic, 'role') + ' break one by itself' : '')],
      ['own', 'No owner', K.ownerless, 'accounts', K.ownerless > 0, 'Enabled accounts that belong to no person and name no accountable owner'],
      ['lvr', 'Leaver access', K.leaver, 'accounts', K.leaver > 0, 'Enabled accounts held by people who have left'],
      ['dor', 'Dormant', K.dormant, 'accounts', K.dormant > 0, 'Enabled accounts unused for ' + A.DB.dormantDays + ' days or more'],
      ['mfa', 'Privileged, no MFA', K.nomfa, 'of ' + K.priv, K.nomfa > 0, 'Privileged accounts that neither the account nor the system protects with MFA'],
      ['rev', 'Reviews overdue', K.overdue, 'of ' + K.sys + ' systems', K.overdue > 0, 'Systems whose access has not been reviewed within its cycle, or ever'],
      ['open', 'Open findings', K.open, K.high + ' high', K.high > 0, 'Findings not covered by a live risk acceptance']];
  },
  kpi: (_A, k) => ({ sod: 'sod', own: 'accounts', lvr: 'accounts', dor: 'accounts', mfa: 'privilege', rev: 'reviews', open: 'findings' } as Record<string, string>)[k] || 'overview',
  clearFilters: st => { st.q = ''; st.sys = ''; st.flag = false; },
  Filters,
  count: A => { const k = A.st.kind || 'account', n = A.recs(k).length, v = A.visible(k).length; return (v === n ? n : v + ' of ' + n) + ' ' + A.labels[k].toLowerCase(); },
  addKinds: [['person', 'Person'], ['account', 'Account'], ['role', 'Role'], ['entitlement', 'Entitlement'], ['system', 'System'], ['rule', 'Segregation of duties rule'], ['review', 'Access review']],
  importLabel: 'Import', findHint: 'name, ID, title, department or owner', flag: ['flag', 'High findings only'],
  noFilter: ['map', 'overview', 'sod', 'reach'],
  sheets: { map: MapSheet, overview: OverviewSheet, register: RegisterSheet, ...analysisSheets, revisions: RevisionsSheet, settings: SettingsSheet, data: DataSheet },
  Dossier, RecordForm, AcceptForm, ImportDialog, ExportDialog
};

export function IamModule(p: ShellProps) { return <Shell cfg={iamAtlas} {...p} />; }
