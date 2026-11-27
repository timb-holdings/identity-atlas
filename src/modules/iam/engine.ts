// The Identity and Access Atlas engine. A client's people, the accounts they hold on each
// system, the roles those accounts carry, the entitlements the roles and direct grants give,
// the systems the entitlements reach, the segregation of duties rules that say which
// entitlements must never meet in one person, and the access reviews that certify it all.
//
// It works out, from the register alone: each person's effective access across every system,
// each segregation of duties break (a person who holds both sides of a rule, on one system or
// across several) and each role that breaks a rule by itself, accounts no one owns, leavers
// whose accounts are still enabled, dormant accounts, privileged access without MFA, shared
// privileged accounts, access reviews overdue or never done, and the reach of any one record:
// what a person, account or role can get to, and who can get to a system or an entitlement.
// Findings carry the family's risk acceptances.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;
import { formVals, parseCSV, toCSV } from '../kit/register';
export { jsonGrid, parseCSV } from '../kit/register';
export type IamAtlas = Record<string, Any>;

export const KINDS = ['person', 'account', 'role', 'entitlement', 'system', 'rule', 'review'] as const;
export type Kind = typeof KINDS[number];
export const PREFIX: Record<string, string> = { person: 'PSN', account: 'ACC', role: 'ROL', entitlement: 'ENT', system: 'SYS', rule: 'SOD', review: 'REV' };
export const KIND_NAME: Record<string, [string, string]> = {
  person: ['Person', 'people'], account: ['Account', 'accounts'], role: ['Role', 'roles'], entitlement: ['Entitlement', 'entitlements'], system: ['System', 'systems'],
  rule: ['Segregation of duties rule', 'segregation of duties rules'], review: ['Access review', 'access reviews'] };
export const LABELS: Record<string, string> = { person: 'People', account: 'Accounts', role: 'Roles', entitlement: 'Entitlements', system: 'Systems', rule: 'SoD rules', review: 'Reviews' };
/** where each kind sits, left to right: a person holds accounts, accounts carry roles, roles give entitlements, entitlements reach systems */
export const LAYER: Record<string, number> = { person: 0, account: 1, role: 2, entitlement: 3, system: 4 };
export const SEV = ['Critical', 'High', 'Medium', 'Low'];
export const CAT_NAME: Record<string, string> = { sod: 'Segregation of duties', accounts: 'Account hygiene', privilege: 'Privileged access', review: 'Access reviews', owner: 'Ownership' };
export const TIERS = ['Tier 1', 'Tier 2', 'Tier 3', 'Tier 4'];

/** [key, label, type, extra, hint]: types text, area, sel, combo, ref, refs, date, num, bool */
export type Field = [string, string, string, Any?, string?];
export const FIELDS: Record<string, Field[]> = {
  person: [['name', 'Name', 'text'], ['title', 'Job title', 'combo', []], ['department', 'Department', 'combo', []], ['employment', 'Employment', 'sel', ['Employee', 'Contractor', 'Vendor']],
    ['status', 'Status', 'sel', ['Active', 'On leave', 'Leaver']], ['leftOn', 'Left on', 'date', null, 'for a leaver'], ['manager', 'Manager', 'ref', 'person'], ['email', 'Email', 'text']],
  account: [['name', 'Account name', 'text'], ['system', 'System', 'ref', 'system'], ['person', 'Belongs to', 'ref', 'person', 'the person who uses it'],
    ['type', 'Type', 'sel', ['User', 'Privileged', 'Service', 'Shared', 'Break-glass']], ['status', 'Status', 'sel', ['Enabled', 'Disabled']],
    ['owner', 'Accountable owner', 'ref', 'person', 'for a service, shared or break-glass account'], ['mfa', 'MFA on this account', 'bool'],
    ['lastLogin', 'Last sign-in', 'date'], ['created', 'Created', 'date'], ['roles', 'Roles', 'refs', 'role'], ['entitlements', 'Direct grants', 'refs', 'entitlement', 'entitlements given outside a role'],
    ['summary', 'Notes', 'area']],
  role: [['name', 'Role', 'text'], ['system', 'System', 'ref', 'system', 'empty for a business role across systems'], ['owner', 'Owner', 'ref', 'person'],
    ['entitlements', 'Gives', 'refs', 'entitlement'], ['summary', 'What it is for', 'area']],
  entitlement: [['name', 'Entitlement', 'text'], ['system', 'System', 'ref', 'system'], ['level', 'Level', 'sel', ['Standard', 'Sensitive', 'Privileged']], ['summary', 'What it allows', 'area']],
  system: [['name', 'System', 'text'], ['type', 'Type', 'combo', ['SaaS', 'Cloud', 'On premises', 'Database', 'Directory']], ['tier', 'Criticality', 'sel', TIERS], ['owner', 'Owner', 'ref', 'person'],
    ['mfa', 'Enforces MFA', 'bool', null, 'every sign-in needs MFA, through SSO or the system itself'], ['summary', 'Description', 'area']],
  rule: [['name', 'Rule', 'text'], ['a', 'Side A', 'refs', 'entitlement'], ['b', 'Side B', 'refs', 'entitlement'], ['severity', 'Severity', 'sel', ['High', 'Medium', 'Low']], ['summary', 'Why they conflict', 'area']],
  review: [['name', 'Review', 'text'], ['systems', 'Systems in scope', 'refs', 'system'], ['reviewer', 'Reviewer', 'ref', 'person'], ['completed', 'Completed', 'date'],
    ['cycleMonths', 'Cycle (months)', 'num', null, 'leave empty for the default'], ['summary', 'Outcome', 'area']]
};
export const DEFAULT_META = { title: 'Identity and Access Atlas', org: '', preparedBy: '', updated: '', revision: 1, note: '' };
const MON = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];

export function emptyRegister() { return { schemaVersion: 1, records: [], dormantDays: 90, reviewMonths: 12, updatedAt: '', sample: false, acceptances: [] }; }

const EMPTY: any[] = Object.freeze([]) as any; // shared and frozen: a caller that tries to change it fails loudly

export function createIamAtlas(register: unknown, today?: string): IamAtlas {
  const A: IamAtlas = {};
  const NOW = today ? new Date(today + 'T12:00:00Z') : new Date();
  const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
  const uniq = <T,>(l: T[]): T[] => Array.from(new Set(l));
  const plural = (n: number, w: string, p?: string) => n + ' ' + (n === 1 ? w : (p || w + 's'));
  const esc = (s: Any) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[c]);
  const pad = (n: number) => String(n).padStart(2, '0');
  const isoToday = () => NOW.getUTCFullYear() + '-' + pad(NOW.getUTCMonth() + 1) + '-' + pad(NOW.getUTCDate());
  const parseD = (s: Any) => { if (!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return null; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getMonth() === +m[2] - 1 ? d : null; };
  const iso = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const TODAY = parseD(isoToday()) as Date;
  const fmtDate = (d: Date | null) => d ? MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : 'Not recorded';
  const fmtD = (s: Any) => fmtDate(parseD(s));
  const daysTo = (s: Any) => { const d = parseD(s); return d ? Math.round((+d - +TODAY) / 864e5) : null; };
  const addMonths = (s: string, n: number) => { const d = parseD(s); if (!d) return null; const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
  const trunc = (s: Any, n: number) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s; };
  const num = (v: Any) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  Object.assign(A, { clone, uniq, plural, esc, parseD, iso, fmtDate, fmtD, daysTo, addMonths, isoToday, trunc, num, NOW, TODAY, KIND_NAME, FIELDS, LABELS, PREFIX, KINDS, SEV, CAT_NAME, LAYER, TIERS,
    APP_NAME: 'Identity and Access Atlas' });
  A.kinds = KINDS.slice();
  A.labels = LABELS;
  A.singular = Object.fromEntries(KINDS.map(k => [k, KIND_NAME[k][0]]));

  A.st = { view: 'map', sel: null, q: '', kind: 'account', sys: '', flag: false, plate: 'paper', draft: null, msg: null, sort: {}, gz: null, xw: false, reach: '', msys: '' };

  /* the register */
  const blank = (kind: string, id: string): Any => {
    const r: Any = { id, kind, name: '' };
    FIELDS[kind].forEach(f => { if (f[0] === 'name') return; r[f[0]] = f[2] === 'refs' ? [] : f[2] === 'bool' ? false : f[2] === 'num' ? null : f[2] === 'sel' ? f[3][0] : ''; });
    if (kind === 'rule') r.severity = 'High';
    if (kind === 'system') r.tier = 'Tier 2';
    return r;
  };
  A.blank = blank;
  A.normalise = (o: Any) => {
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    o.meta = Object.assign(clone(DEFAULT_META), o.meta && typeof o.meta === 'object' ? o.meta : {});
    o.schemaVersion = 1;
    if (!Array.isArray(o.records)) o.records = [];
    o.records = o.records.filter((r: Any) => r && typeof r === 'object' && (KINDS as readonly string[]).includes(r.kind) && r.id).map((r: Any) => {
      const m: Any = { ...blank(r.kind, String(r.id)), ...r, id: String(r.id) };
      FIELDS[r.kind].forEach(([k, , t]) => {
        if (t === 'refs') m[k] = Array.isArray(m[k]) ? uniq(m[k].map(String).filter(Boolean)) : [];
        else if (t === 'bool') m[k] = !!m[k];
        else if (t === 'num') m[k] = num(m[k]);
        else m[k] = m[k] == null ? '' : String(m[k]);
      });
      return m;
    });
    o.dormantDays = Number(o.dormantDays) > 0 ? Number(o.dormantDays) : 90;
    o.reviewMonths = Number(o.reviewMonths) > 0 ? Number(o.reviewMonths) : 12;
    if (typeof o.updatedAt !== 'string') o.updatedAt = '';
    o.sample = o.sample === true;
    if (!Array.isArray(o.acceptances)) o.acceptances = [];
    return o;
  };
  A.DB = A.normalise(clone(register));
  A.BASE = A.normalise(clone(register));
  const sig = (o: Any) => JSON.stringify(Object.assign({}, o, { history: [], updatedAt: '' }));
  A.isDirty = () => sig(A.BASE) !== sig(A.DB);

  let C: Any = null;
  A.bust = () => { C = null; };
  const cache = () => {
    // rebuilt after any edit (bust), and if the record list was swapped or grown behind the engine's back
    if (C && C.src === A.DB.records && C.n === A.DB.records.length) return C;
    const ix: Record<string, Any> = {}, byKind: Record<string, Any[]> = {};
    A.DB.records.forEach((r: Any) => { ix[r.id] = r; (byKind[r.kind] = byKind[r.kind] || []).push(r); });
    // the links, both ways: up is toward the person, down is toward the system
    const up: Record<string, string[]> = {}, down: Record<string, string[]> = {};
    A.DB.records.forEach((r: Any) => { up[r.id] = []; down[r.id] = []; });
    const join = (a: string, b: string) => {
      if (!ix[a] || !ix[b] || a === b || LAYER[ix[a].kind] == null || LAYER[ix[b].kind] == null || LAYER[ix[a].kind] === LAYER[ix[b].kind]) return;
      const [hi, lo] = LAYER[ix[a].kind] < LAYER[ix[b].kind] ? [a, b] : [b, a];
      if (!down[hi].includes(lo)) down[hi].push(lo);
      if (!up[lo].includes(hi)) up[lo].push(hi);
    };
    A.DB.records.forEach((r: Any) => {
      if (r.kind === 'account') { if (r.person) join(r.id, r.person); if (r.system) join(r.id, r.system); r.roles.forEach((x: string) => join(r.id, x)); r.entitlements.forEach((x: string) => join(r.id, x)); }
      if (r.kind === 'role') { if (r.system) join(r.id, r.system); r.entitlements.forEach((x: string) => join(r.id, x)); }
      if (r.kind === 'entitlement' && r.system) join(r.id, r.system);
    });
    C = { ix, up, down, byKind, by: {}, an: null, src: A.DB.records, n: A.DB.records.length };
    return C;
  };
  A.kindOf = (id: string) => { const r = cache().ix[id]; return r ? r.kind : null; };
  A.obj = (id: string) => cache().ix[id] || null;
  A.anyObj = A.obj; A.item = A.obj;
  A.label = (id: string) => { const r = cache().ix[id]; return r ? r.name : id; };
  A.nameOf = A.label;
  A.personName = (id: string) => { const o = id ? cache().ix[id] : null; return o ? o.name : ''; };
  /** the records of a kind, from the index: read-only, so copy before sorting */
  A.recs = (kind?: string) => kind ? (cache().byKind[kind] || EMPTY) : A.DB.records;
  /** the records of a kind whose field (a single ID or a list of them) names a value, indexed on first use */
  A.where = (kind: string, field: string, value: string): Any[] => {
    const c = cache(), key = kind + '.' + field;
    let m: Map<string, Any[]> = c.by[key];
    if (!m) {
      m = new Map();
      for (const r of c.byKind[kind] || EMPTY) for (const v of Array.isArray(r[field]) ? r[field] : [r[field]]) if (v != null && v !== '') { const l = m.get(v); if (l) l.push(r); else m.set(v, [r]); }
      c.by[key] = m;
    }
    return m.get(value) || EMPTY;
  };
  A.up = (id: string) => (cache().up[id] || []).map((x: string) => cache().ix[x]);
  A.down = (id: string) => (cache().down[id] || []).map((x: string) => cache().ix[x]);
  const closure = (id: string, dir: 'up' | 'down') => {
    const seen = new Set<string>(), L = cache()[dir], stack = [...(L[id] || [])];
    while (stack.length) { const x = stack.pop() as string; if (seen.has(x) || x === id) continue; seen.add(x); (L[x] || []).forEach((y: string) => stack.push(y)); }
    return Array.from(seen);
  };
  A.closure = closure;
  A.nextId = (kind: string) => { const p = PREFIX[kind]; let n = 0; A.DB.records.forEach((r: Any) => { const m = String(r.id).match(new RegExp('^' + p + '-(\\d+)$')); if (m) n = Math.max(n, +m[1]); }); return p + '-' + String(n + 1).padStart(3, '0'); };
  A.usedValues = (kind: string, k: string) => uniq(A.recs(kind).map((r: Any) => r[k]).filter(Boolean));
  A.optName = (x: string) => x;

  /* the analysis */
  const analyse = () => {
    const acc: Record<string, Any> = {}, per: Record<string, Any> = {};
    A.recs('account').forEach((a: Any) => {
      const via: Record<string, string[]> = {}; // entitlement -> 'direct' or the role IDs that give it
      a.entitlements.forEach((e: string) => { if (A.obj(e)) (via[e] = via[e] || []).push('direct'); });
      a.roles.forEach((rid: string) => { const r = A.obj(rid); if (r) r.entitlements.forEach((e: string) => { if (A.obj(e)) (via[e] = via[e] || []).push(rid); }); });
      const ents = Object.keys(via).map(A.obj), sys = A.obj(a.system), person = A.obj(a.person), owner = A.obj(a.owner);
      const enabled = a.status === 'Enabled', privileged = ents.some((e: Any) => e.level === 'Privileged') || a.type === 'Privileged' || a.type === 'Break-glass';
      const since = a.lastLogin ? -(daysTo(a.lastLogin) as number) : null, age = a.created ? -(daysTo(a.created) as number) : null;
      const dormant = enabled && a.type !== 'Break-glass' && (since != null ? since > A.DB.dormantDays : (age == null || age > A.DB.dormantDays));
      acc[a.id] = { a, via, ents, sys, person, owner, enabled, privileged, since, dormant, mfaOk: !!a.mfa || !!(sys && sys.mfa),
        ownerless: !person && !owner, leaver: enabled && !!person && person.status === 'Leaver', shared: a.type === 'Shared' };
    });
    // each person's effective access: every entitlement their enabled accounts hold, and how
    A.recs('person').forEach((p: Any) => {
      const accounts = A.where('account', 'person', p.id).slice(), live = accounts.filter((a: Any) => acc[a.id].enabled);
      const ents: Record<string, Any[]> = {};
      live.forEach((a: Any) => Object.keys(acc[a.id].via).forEach(e => (ents[e] = ents[e] || []).push({ acc: a, via: acc[a.id].via[e] })));
      const systems = uniq(live.map((a: Any) => a.system).filter((s: string) => A.obj(s)));
      per[p.id] = { p, accounts, live, ents, systems, privileged: Object.keys(ents).filter(e => A.obj(e).level === 'Privileged') };
    });
    // segregation of duties: a person holding both sides, and a role that gives both by itself
    const sod: Any[] = [], toxic: Any[] = [];
    // who holds each entitlement, and each person's place, so a rule only visits the people and roles it can touch
    const people = A.recs('person'), place = new Map<string, number>(people.map((p: Any, i: number) => [p.id, i]));
    const holders: Record<string, string[]> = {};
    people.forEach((p: Any) => Object.keys(per[p.id].ents).forEach(e => (holders[e] = holders[e] || []).push(p.id)));
    A.recs('rule').forEach((r: Any) => {
      const a = r.a.filter((x: string) => A.obj(x)), b = r.b.filter((x: string) => A.obj(x));
      const onB = new Set<string>(b.flatMap((x: string) => holders[x] || []));
      const both = uniq<string>(a.flatMap((x: string) => holders[x] || []).filter((id: string) => onB.has(id))).sort((x: string, y: string) => (place.get(x) as number) - (place.get(y) as number));
      both.forEach((pid: string) => {
        const p = per[pid].p, ha = a.filter((x: string) => per[pid].ents[x]), hb = b.filter((x: string) => per[pid].ents[x]);
        const sysA = uniq(ha.flatMap((x: string) => per[pid].ents[x].map((h: Any) => h.acc.system))), sysB = uniq(hb.flatMap((x: string) => per[pid].ents[x].map((h: Any) => h.acc.system)));
        sod.push({ rule: r, person: p, a: ha, b: hb, cross: sysA.join() !== sysB.join() || sysA.length > 1, key: r.id + ':' + p.id });
      });
      const onRoleB = new Set<Any>(b.flatMap((x: string) => A.where('role', 'entitlements', x)));
      const roleOrder = A.recs('role');
      uniq(a.flatMap((x: string) => A.where('role', 'entitlements', x)).filter((ro: Any) => onRoleB.has(ro))).sort((x: Any, y: Any) => roleOrder.indexOf(x) - roleOrder.indexOf(y))
        .forEach((ro: Any) => { const ha = a.filter((x: string) => ro.entitlements.includes(x)), hb = b.filter((x: string) => ro.entitlements.includes(x)); toxic.push({ rule: r, role: ro, a: ha, b: hb }); });
    });
    const review: Record<string, Any> = {};
    A.recs('system').forEach((s: Any) => {
      const done = A.where('review', 'systems', s.id).filter((v: Any) => parseD(v.completed)).sort((x: Any, y: Any) => y.completed.localeCompare(x.completed));
      const latest = done[0] || null, months = latest && latest.cycleMonths > 0 ? latest.cycleMonths : A.DB.reviewMonths;
      const due = latest ? addMonths(latest.completed, months) : null, left = due ? daysTo(due) : null;
      review[s.id] = { s, latest, months, due, left, never: !latest, overdue: !latest || (left as number) < 0, soon: !!latest && (left as number) >= 0 && (left as number) <= 30, done };
    });
    return { acc, per, sod, toxic, review };
  };
  A.an = () => { const c = cache(); return c.an || (c.an = analyse()); };
  A.acc = (id: string) => A.an().acc[id];
  A.per = (id: string) => A.an().per[id];
  A.accountsOn = (sysId: string) => A.where('account', 'system', sysId).slice();

  /* the findings, with the family's risk acceptances */
  A.findings = () => {
    const c = cache();
    if (c.findings) return c.findings;
    const a = A.an(), out: Any[] = [];
    const add = (key: string, code: string, cat: string, sev: string, id: string, title: string, detail: string) => out.push({ key, code, cat, sev, id, title, detail });
    const names = (ids: string[]) => ids.map(A.label).join(', ');
    a.sod.forEach((s: Any) => add('sod:' + s.key, 'sod', 'sod', s.rule.severity, s.person.id, 'Segregation of duties break: ' + s.rule.name,
      s.person.name + ' holds ' + names(s.a) + ' and ' + names(s.b) + (s.cross ? ', across systems.' : '.')));
    a.toxic.forEach((t: Any) => add('toxic:' + t.rule.id + ':' + t.role.id, 'toxic', 'sod', t.rule.severity, t.role.id, 'Role breaks a segregation of duties rule', t.role.name + ' gives ' + names(t.a) + ' and ' + names(t.b) + ' together, so everyone given it breaks ' + t.rule.name + '.'));
    A.recs('account').forEach((r: Any) => {
      const x = a.acc[r.id]; if (!x.enabled) return;
      const where = x.sys ? ' on ' + x.sys.name : '';
      if (x.leaver) add('leaver:' + r.id, 'leaver', 'accounts', 'High', r.id, 'Leaver with an enabled account', x.person.name + ' left' + (x.person.leftOn ? ' on ' + fmtD(x.person.leftOn) : '') + '; ' + r.name + where + ' is still enabled' + (x.since != null && x.person.leftOn && r.lastLogin > x.person.leftOn ? ' and was used after they left.' : '.'));
      if (x.ownerless) add('ownerless:' + r.id, 'ownerless', 'accounts', x.privileged ? 'High' : 'Medium', r.id, x.privileged ? 'Privileged account no one owns' : 'Account no one owns', r.name + where + ' belongs to no person and names no accountable owner.');
      if (x.dormant) add('dormant:' + r.id, 'dormant', 'accounts', x.privileged ? 'High' : 'Medium', r.id, x.privileged ? 'Dormant privileged account' : 'Dormant account', r.name + where + (x.since != null ? ' last signed in ' + fmtD(r.lastLogin) + ', ' + plural(x.since, 'day') + ' ago' : ' has no sign-in recorded') + '; the threshold is ' + A.DB.dormantDays + ' days.');
      if (x.privileged && !x.mfaOk) add('nomfa:' + r.id, 'nomfa', 'privilege', 'High', r.id, 'Privileged access without MFA', r.name + where + ' holds privileged access, and neither the account nor the system requires MFA.');
      if (x.shared && x.privileged) add('shared:' + r.id, 'shared', 'privilege', 'Medium', r.id, 'Shared account with privileged access', r.name + where + ' is shared, so what is done with it cannot be tied to one person.');
    });
    A.recs('system').forEach((s: Any) => {
      const v = a.review[s.id], sev = s.tier === 'Tier 1' || s.tier === 'Tier 2' ? 'Medium' : 'Low';
      if (!A.accountsOn(s.id).length) return;
      if (v.never) add('review:' + s.id, 'review', 'review', sev, s.id, 'Access never reviewed', 'No completed access review covers ' + s.name + '.');
      else if (v.overdue) add('review:' + s.id, 'review', 'review', sev, s.id, 'Access review overdue', 'Last reviewed ' + fmtD(v.latest.completed) + ' (' + v.latest.name + ') on a ' + v.months + '-month cycle; due ' + fmtD(v.due) + '.');
      if (!s.owner || !A.obj(s.owner)) add('owner:' + s.id, 'owner', 'owner', 'Low', s.id, 'System with no owner', 'No one is named to approve access to ' + s.name + '.');
    });
    A.recs('role').forEach((r: Any) => {
      if (!A.recs('account').some((x: Any) => x.roles.includes(r.id))) add('unused:' + r.id, 'unused', 'owner', 'Low', r.id, 'Role no account holds', 'Retire it or assign it; an unused role is easy to grant by mistake.');
      if (!r.owner || !A.obj(r.owner)) add('owner:' + r.id, 'owner', 'owner', 'Low', r.id, 'Role with no owner', 'No one decides who should have it.');
    });
    const today = isoToday();
    out.forEach(f => { f.acc = (A.DB.acceptances || []).find((x: Any) => x.key === f.key) || null; f.accLive = !!f.acc && (!f.acc.expires || f.acc.expires >= today); f.ref = 'IAA-' + f.key.replace(/[^A-Za-z0-9]+/g, '-').toUpperCase(); });
    out.sort((x, y) => SEV.indexOf(x.sev) - SEV.indexOf(y.sev) || Object.keys(CAT_NAME).indexOf(x.cat) - Object.keys(CAT_NAME).indexOf(y.cat) || x.id.localeCompare(y.id, 'en', { numeric: true }));
    return (c.findings = out);
  };
  A.activeFindings = () => A.findings().filter((f: Any) => !f.accLive);
  A.findingsOf = (id: string) => A.findings().filter((f: Any) => f.id === id);
  A.accepted = (key: string) => { const f = A.findings().find((x: Any) => x.key === key); return f && f.accLive ? f.acc : null; };

  /** what a record reaches, and what can reach it */
  A.reach = (id: string) => {
    const r = A.obj(id); if (!r) return null;
    if (r.kind === 'rule' || r.kind === 'review') return { r, down: [], up: [], privileged: [], people: [], systems: [], sod: [], findings: A.activeFindings().filter((f: Any) => f.id === id) };
    const live = (x: Any) => x.kind !== 'account' || A.acc(x.id).enabled;
    // a disabled account reaches nothing, and nothing reaches through it
    const walk = (dir: 'up' | 'down') => { const seen = new Set<string>(), stack = [id]; while (stack.length) { const x = stack.pop() as string; (cache()[dir][x] || []).forEach((y: string) => { const o = A.obj(y); if (!seen.has(y) && y !== id && live(o)) { seen.add(y); stack.push(y); } }); } return Array.from(seen).map(A.obj); };
    const down = r.kind === 'account' && !A.acc(id).enabled ? [] : walk('down'), up = walk('up');
    const ents = r.kind === 'entitlement' ? [r] : down.filter((x: Any) => x.kind === 'entitlement');
    const people = r.kind === 'person' ? [r] : up.filter((x: Any) => x.kind === 'person');
    const all = new Set([id, ...down.map((x: Any) => x.id), ...up.map((x: Any) => x.id)]);
    return { r, down, up, privileged: ents.filter((e: Any) => e.level === 'Privileged'), people, systems: r.kind === 'system' ? [r] : down.filter((x: Any) => x.kind === 'system'),
      sod: A.recs('rule').filter((ru: Any) => ents.some((e: Any) => ru.a.includes(e.id) || ru.b.includes(e.id))), findings: A.activeFindings().filter((f: Any) => all.has(f.id)) };
  };

  /** the counts in the title block and the overview */
  A.kpiData = () => {
    const a = A.an(), accs = Object.values(a.acc) as Any[], en = accs.filter(x => x.enabled), F = A.activeFindings();
    const sys = A.recs('system').filter((s: Any) => A.accountsOn(s.id).length), rv = sys.filter((s: Any) => !a.review[s.id].overdue).length;
    return { people: A.recs('person').length, accounts: accs.length, enabled: en.length, sod: a.sod.length, sodPeople: uniq(a.sod.map((s: Any) => s.person.id)).length, toxic: a.toxic.length,
      ownerless: en.filter(x => x.ownerless).length, leaver: en.filter(x => x.leaver).length, dormant: en.filter(x => x.dormant).length, priv: en.filter(x => x.privileged).length,
      nomfa: en.filter(x => x.privileged && !x.mfaOk).length, sys: sys.length, reviewed: rv, overdue: sys.length - rv, reviewPct: sys.length ? Math.round(rv / sys.length * 100) : 0,
      open: F.length, high: F.filter((f: Any) => f.sev === 'High' || f.sev === 'Critical').length };
  };
  /** the register sheet's rows: the kind picked, the search, the system filter */
  A.visible = (kind: string) => {
    const st = A.st, q = String(st.q || '').toLowerCase(), sys = st.sys;
    const inSys = sys ? new Set(A.sysSet(sys)) : null;
    return A.recs(kind).filter((r: Any) => (!q || [r.id, r.name, r.title, r.department, r.type, A.personName(r.person), A.personName(r.owner), r.summary].join(' ').toLowerCase().includes(q))
      && (!inSys || inSys.has(r.id) || kind === 'rule' || kind === 'review' && r.systems.includes(sys)));
  };
  /** every record on one system: its accounts, roles and entitlements, and the people who hold them */
  A.sysSet = (sys: string) => { const s = new Set<string>([sys]); closure(sys, 'up').forEach(x => s.add(x)); return Array.from(s); };
  A.filtersOn = () => !!(A.st.q || A.st.sys || A.st.flag);

  /* editing */
  A.commit = () => { A.DB.updatedAt = new Date().toISOString(); A.DB.sample = false; A.bust(); };
  A.upsert = (kind: string, rec: Any, oldId: string | null) => {
    rec.kind = kind;
    if (oldId && oldId !== rec.id) { // a rename reaches every record that points at the old ID
      A.DB.records.forEach((r: Any) => FIELDS[r.kind].forEach(([k, , t]) => {
        if (t === 'refs') r[k] = r[k].map((x: string) => x === oldId ? rec.id : x);
        if (t === 'ref' && r[k] === oldId) r[k] = rec.id;
      }));
      A.DB.acceptances.forEach((a: Any) => { if (a.id === oldId) a.id = rec.id; });
    }
    const i = A.DB.records.findIndex((r: Any) => r.id === (oldId || rec.id));
    const m = A.normalise({ records: [rec] }).records[0];
    if (i >= 0) A.DB.records[i] = m; else A.DB.records.push(m);
    A.commit();
  };
  A.remove = (id: string) => {
    A.DB.records = A.DB.records.filter((r: Any) => r.id !== id);
    A.DB.records.forEach((r: Any) => FIELDS[r.kind].forEach(([k, , t]) => { if (t === 'refs') r[k] = r[k].filter((x: string) => x !== id); if (t === 'ref' && r[k] === id) r[k] = ''; }));
    if (A.st.sel === id) A.st.sel = null;
    A.commit();
  };
  /** a leaver's offboarding: every enabled account they hold, disabled */
  A.disableAll = (personId: string) => { let n = 0; A.DB.records.forEach((r: Any) => { if (r.kind === 'account' && r.person === personId && r.status === 'Enabled') { r.status = 'Disabled'; n++; } }); A.commit(); return n; };

  /* validation, for the Data sheet */
  A.validate = (o: Any) => {
    const errs: string[] = [];
    if (!o || typeof o !== 'object' || Array.isArray(o)) return ['Top level must be an object.'];
    if (o.schemaVersion != null && o.schemaVersion !== 1) errs.push('schemaVersion must be 1.');
    if (!Array.isArray(o.records)) return errs.concat('records must be a list.');
    const ids = new Map<string, string>();
    o.records.forEach((r: Any, i: number) => {
      if (!r || typeof r !== 'object') { errs.push('Record ' + (i + 1) + ' is not an object.'); return; }
      if (!(KINDS as readonly string[]).includes(r.kind)) { errs.push((r.id || 'Record ' + (i + 1)) + ': kind must be one of ' + KINDS.join(', ') + '.'); return; }
      if (!r.id || !new RegExp('^' + PREFIX[r.kind] + '-\\d+$').test(r.id)) errs.push((r.id || 'Record ' + (i + 1)) + ': a ' + r.kind + ' ID is ' + PREFIX[r.kind] + '- and a number.');
      if (ids.has(r.id)) errs.push('Duplicate ID ' + r.id + '.'); ids.set(r.id, r.kind);
      if (!String(r.name || '').trim()) errs.push(r.id + ': a name is needed.');
    });
    o.records.forEach((r: Any) => {
      if (!r || !FIELDS[r.kind]) return;
      FIELDS[r.kind].forEach(([k, label, t, target]) => {
        const vals = t === 'refs' ? (Array.isArray(r[k]) ? r[k] : r[k] == null ? [] : null) : t === 'ref' ? (r[k] ? [r[k]] : []) : null;
        if (t === 'refs' && vals === null) errs.push(r.id + ': ' + label + ' must be a list of IDs.');
        (vals || []).forEach((x: string) => { if (ids.get(x) !== target) errs.push(r.id + ': ' + label + ' names ' + x + ', which is not ' + (target === 'entitlement' ? 'an entitlement' : target === 'account' ? 'an account' : 'a ' + KIND_NAME[target][0].toLowerCase()) + ' in the register.'); });
        if (t === 'date' && r[k] && !parseD(r[k])) errs.push(r.id + ': ' + label + ' must be a date (YYYY-MM-DD).');
        if (t === 'sel' && r[k] && !target.includes(r[k])) errs.push(r.id + ': ' + label + ' must be one of ' + target.join(', ') + '.');
        if (t === 'num' && r[k] != null && r[k] !== '' && !(Number(r[k]) >= 0)) errs.push(r.id + ': ' + label + ' must be a number, zero or more.');
      });
    });
    return errs;
  };

  /* the change list, for the save bar and the revisions */
  const short = (v: Any) => { let s = typeof v === 'string' ? v : JSON.stringify(v); if (s === undefined || s === '' || s === 'null') s = '(none)'; return s.length > 60 ? s.slice(0, 59) + '…' : s; };
  const flabel = (kind: string, f: string) => (FIELDS[kind]?.find(x => x[0] === f) || [f, f])[1];
  A.diffLines = (a: Any, b: Any) => {
    const out: Any[] = [], X: Record<string, Any> = {}, Y: Record<string, Any> = {};
    (a.records || []).forEach((x: Any) => { X[x.id] = x; }); (b.records || []).forEach((x: Any) => { Y[x.id] = x; });
    Object.keys(Y).forEach(id => {
      const y = Y[id], x = X[id];
      if (!x) { out.push({ t: 'add', text: (KIND_NAME[y.kind] || [y.kind])[0] + ' ' + id + ' added: ' + y.name }); return; }
      uniq(Object.keys(x).concat(Object.keys(y))).forEach(f => { if (JSON.stringify(x[f] ?? null) !== JSON.stringify(y[f] ?? null)) out.push({ t: 'chg', text: id + ' ' + flabel(y.kind, f) + ': ' + short(x[f]) + ' → ' + short(y[f]) }); });
    });
    Object.keys(X).forEach(id => { if (!Y[id]) out.push({ t: 'del', text: (KIND_NAME[X[id].kind] || [X[id].kind])[0] + ' ' + id + ' removed: ' + X[id].name }); });
    if (a.dormantDays !== b.dormantDays) out.push({ t: 'chg', text: 'Dormant after: ' + a.dormantDays + ' → ' + b.dormantDays + ' days' });
    if (a.reviewMonths !== b.reviewMonths) out.push({ t: 'chg', text: 'Default review cycle: ' + a.reviewMonths + ' → ' + b.reviewMonths + ' months' });
    if (!!a.sample !== !!b.sample) out.push({ t: 'chg', text: b.sample ? 'Example register loaded' : 'Now a single-client register' });
    if (JSON.stringify(a.acceptances || []) !== JSON.stringify(b.acceptances || [])) out.push({ t: 'chg', text: 'Risk acceptances changed' });
    const ma = a.meta || {}, mb = b.meta || {};
    uniq(Object.keys(ma).concat(Object.keys(mb))).forEach(k => { if (k === 'revision' || k === 'updated') return; if (JSON.stringify(ma[k]) !== JSON.stringify(mb[k])) out.push({ t: 'chg', text: 'Settings ' + k + ': ' + short(ma[k]) + ' → ' + short(mb[k]) }); });
    return out;
  };
  A.fileStem = () => (String(A.DB.meta.org || 'identity').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'identity') + '-identity-atlas-rev' + A.DB.meta.revision + (A.isDirty() ? '-draft' : '') + '-' + isoToday();

  /* forms */
  A.formVals = formVals;
  /** a record from the form's values, with its problems */
  A.fromForm = (kind: string, v: Any, oldId: string | null) => {
    const errs: string[] = [], id = String(v.id || '').trim().toUpperCase();
    if (!new RegExp('^' + PREFIX[kind] + '-\\d+$').test(id)) errs.push('A ' + KIND_NAME[kind][0].toLowerCase() + ' ID is ' + PREFIX[kind] + '- and a number.');
    else if (id !== oldId && A.obj(id)) errs.push(id + ' is already used.');
    const rec: Any = { ...(oldId ? clone(A.obj(oldId)) : blank(kind, id)), id, kind };
    FIELDS[kind].forEach(([k, label, t]) => {
      let x = v[k];
      if (t === 'refs') x = x || [];
      else if (t === 'bool') x = !!x;
      else if (t === 'num') { x = String(x ?? '').trim(); if (x === '') x = null; else { const n = num(x); if (n == null || n < 0) errs.push(label + ' must be a number, zero or more.'); x = n; } }
      else if (t === 'date') { x = String(x || '').trim(); if (x && !parseD(x)) errs.push(label + ' must be a date.'); else if (x && x > isoToday() && k !== 'leftOn') errs.push(label + ' cannot be in the future.'); }
      else x = String(x ?? '').trim();
      rec[k] = x;
    });
    if (!rec.name) errs.push(FIELDS[kind][0][1] + ' is needed.');
    if ((kind === 'account' || kind === 'entitlement') && !rec.system) errs.push('Say which system it is on.');
    if (kind === 'rule' && (!rec.a.length || !rec.b.length)) errs.push('A rule needs an entitlement on each side.');
    if (kind === 'rule' && rec.a.some((x: string) => rec.b.includes(x))) errs.push('An entitlement cannot be on both sides of a rule.');
    if (kind === 'person' && rec.manager && rec.manager === id) errs.push('A person cannot manage themselves.');
    if (kind === 'account' && rec.system) { const bad = [...rec.entitlements, ...rec.roles].filter((x: string) => A.obj(x) && A.obj(x).system && A.obj(x).system !== rec.system); if (bad.length) errs.push(bad.join(', ') + (bad.length === 1 ? ' is' : ' are') + ' on another system.'); }
    return { rec, errs };
  };

  /* CSV */
  A.toCSV = toCSV;
  A.parseCSV = parseCSV;
  A.kindCSV = (kind: string) => A.toCSV([['id', ...FIELDS[kind].map(f => f[0])]].concat(A.recs(kind).map((r: Any) => [r.id, ...FIELDS[kind].map(([k, , t]) => t === 'refs' ? r[k].join('; ') : t === 'bool' ? (r[k] ? 'yes' : 'no') : r[k] ?? '')])));
  A.findingsCSV = () => A.toCSV([['Reference', 'Severity', 'Area', 'Record', 'Name', 'Finding', 'Detail', 'Accepted by', 'Review by']].concat(A.findings().map((f: Any) => [f.ref, f.sev, CAT_NAME[f.cat], f.id, A.label(f.id), f.title, f.detail, f.accLive ? f.acc.owner : '', f.accLive ? f.acc.expires : ''])));
  /** effective access, one row per person, account and entitlement: the sheet a reviewer certifies */
  A.accessCSV = () => {
    const a = A.an(), rows: Any[][] = [['Person', 'Status', 'Department', 'System', 'Account', 'Account type', 'Entitlement', 'Level', 'Granted by', 'Last sign-in', 'MFA']];
    A.recs('person').forEach((p: Any) => a.per[p.id].live.forEach((acc: Any) => { const x = a.acc[acc.id]; Object.keys(x.via).forEach(e => { const en = A.obj(e);
      rows.push([p.name, p.status, p.department, x.sys ? x.sys.name : '', acc.name, acc.type, en.name, en.level, x.via[e].map((v: string) => v === 'direct' ? 'Direct grant' : A.label(v)).join('; '), acc.lastLogin, x.mfaOk ? 'Yes' : 'No']); }); }));
    return A.toCSV(rows);
  };

  /* import: a CSV or JSON list for one kind, mapped field by field */
  A.importPreview = (kind: string, grid: string[][], mapping: Record<string, number>) => {
    const rows = grid.slice(1).filter(r => r.some(c => String(c).trim()));
    const batch = new Map<string, string>(), out: Any[] = [];
    let next = +(A.nextId(kind).split('-')[1]);
    const known = (target: string, x: string) => (A.obj(x) && A.obj(x).kind === target) || batch.get(x) === target;
    rows.forEach((row, i) => {
      const val = (k: string) => mapping[k] >= 0 ? String(row[mapping[k]] ?? '').trim() : '';
      let id = val('id').toUpperCase();
      if (!new RegExp('^' + PREFIX[kind] + '-\\d+$').test(id)) id = PREFIX[kind] + '-' + String(next++).padStart(3, '0');
      batch.set(id, kind);
      out.push({ row: i + 2, id, val });
    });
    const byName = (target: string, x: string) => A.recs(target).find((r: Any) => r.name.toLowerCase() === x.toLowerCase() || (target === 'person' && r.email && r.email.toLowerCase() === x.toLowerCase()));
    return out.map(({ row, id, val }) => {
      const errs: string[] = [], rec: Any = { ...(A.obj(id) && A.obj(id).kind === kind ? clone(A.obj(id)) : blank(kind, id)), id, kind };
      FIELDS[kind].forEach(([k, label, t, target]) => {
        if (mapping[k] == null || mapping[k] < 0) return;
        let x: Any = val(k);
        if (t === 'refs') { x = x.split(/\s*[;|]\s*/).filter(Boolean).map((s: string) => { const u = s.trim().toUpperCase(); if (known(target, u)) return u; const n = byName(target, s.trim()); if (n) return n.id; errs.push(label + ': ' + s.trim() + ' is not in the register'); return u; }); }
        else if (t === 'ref') { if (x) { const u = x.toUpperCase(); if (known(target, u)) x = u; else { const n = byName(target, x); if (n) x = n.id; else errs.push(label + ': ' + x + ' is not in the register'); } } }
        else if (t === 'bool') x = /^(yes|y|true|1|on|enabled|required)$/i.test(x);
        else if (t === 'num') { if (x === '') x = null; else { const n = num(x); if (n == null || n < 0) errs.push(label + ' must be a number'); x = n; } }
        else if (t === 'date') { if (x && !parseD(x)) errs.push(label + ' must be YYYY-MM-DD'); }
        else if (t === 'sel') { const m = target.find((s: string) => s.toLowerCase() === x.toLowerCase()); if (x && !m) errs.push(label + ' must be one of ' + target.join(', ')); x = m || (x ? x : rec[k]); }
        rec[k] = x;
      });
      if (!String(rec.name || '').trim()) errs.push(FIELDS[kind][0][1] + ' is needed');
      return { row, rec, errors: errs, update: !!(A.obj(id) && A.obj(id).kind === kind) };
    });
  };
  A.applyImport = (preview: Any[]) => {
    const ok = preview.filter(p => !p.errors.length);
    const at = new Map<string, number>(A.DB.records.map((r: Any, i: number) => [r.id, i]));
    ok.forEach(p => { const m = A.normalise({ records: [p.rec] }).records[0]; const i = at.get(m.id); if (i != null) A.DB.records[i] = m; else { at.set(m.id, A.DB.records.length); A.DB.records.push(m); } });
    A.commit();
    return { saved: ok.length, skipped: preview.length - ok.length };
  };
  return A;
}
