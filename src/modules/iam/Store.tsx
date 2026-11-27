// Sheet A, register data, and Sheet 12, revisions: the kit's, with this atlas's schema.
import { DataSheet as KitData, RevisionsSheet as KitRevisions } from '../app/Store';
import { useAA } from './ui';

function Schema() {
  const { A } = useAA();
  return (
    <dl>
      <dt>meta</dt><dd><code>title</code>, <code>org</code>, <code>preparedBy</code>, <code>note</code>, <code>revision</code>.</dd>
      <dt>schemaVersion</dt><dd>Always <code>1</code>.</dd>
      <dt>records[]</dt><dd><code>id</code> (a kind's prefix and a number: {A.kinds.map((k: string) => A.PREFIX[k] + '-001').join(', ')}), <code>kind</code> ({A.kinds.join(', ')}), <code>name</code>, and the kind's own fields.</dd>
      <dt className="sub">People</dt><dd><code>title</code>, <code>department</code>, <code>employment</code> (Employee, Contractor, Vendor), <code>status</code> (Active, On leave, Leaver), <code>leftOn</code>, <code>manager</code>, <code>email</code>.</dd>
      <dt className="sub">Accounts</dt><dd><code>system</code>, <code>person</code>, <code>type</code> (User, Privileged, Service, Shared, Break-glass), <code>status</code> (Enabled, Disabled), <code>owner</code>, <code>mfa</code>, <code>lastLogin</code> and <code>created</code> (YYYY-MM-DD), <code>roles[]</code>, <code>entitlements[]</code> (direct grants).</dd>
      <dt className="sub">Roles and entitlements</dt><dd>A role's <code>system</code>, <code>owner</code> and <code>entitlements[]</code>; an entitlement's <code>system</code> and <code>level</code> (Standard, Sensitive, Privileged).</dd>
      <dt className="sub">Systems</dt><dd><code>type</code>, <code>tier</code>, <code>owner</code>, <code>mfa</code> (every sign-in needs MFA). Shared with the other atlases, as are people.</dd>
      <dt className="sub">Rules and reviews</dt><dd>A segregation of duties rule's <code>a[]</code> and <code>b[]</code> (entitlements) and <code>severity</code>; a review's <code>systems[]</code>, <code>reviewer</code>, <code>completed</code> and <code>cycleMonths</code>.</dd>
      <dt>dormantDays, reviewMonths</dt><dd>Days unused before an enabled account is dormant, and the default review cycle.</dd>
      <dt>acceptances[]</dt><dd>Risk acceptances: <code>key</code>, <code>owner</code>, <code>reason</code>, <code>expires</code>.</dd>
      <dt>Links</dt><dd>Every person, system, role and entitlement named must be a record of that kind.</dd>
    </dl>);
}

export function DataSheet() {
  const { A } = useAA();
  const decode = async (t: string) => { const o = JSON.parse(t); if (o && typeof o === 'object' && !o.meta) o.meta = A.clone(A.DB.meta); return JSON.stringify(o); };
  return <KitData schema={<Schema />} title="Choose an Identity and Access Atlas register" decode={decode}
    summary={D => A.plural(D.records.filter((r: { kind: string }) => r.kind === 'person').length, 'person', 'people') + ', ' + A.plural(D.records.filter((r: { kind: string }) => r.kind === 'account').length, 'account') + ', ' + A.plural(D.records.length, 'record') + ' in all'} />;
}
export const RevisionsSheet = () => <KitRevisions n="12" />;
