// Import for the Identity and Access Atlas: an HR extract of people, or an account export from a
// directory or application, through the kit's dialog. A person, system, role or entitlement can be named by ID or by name.
import { ImportDialog as Generic } from '../kit/ImportDialog';
export function ImportDialog({ close }: { close(): void }) {
  return <Generic close={close} first="account" order="Import people and systems first, then entitlements and roles, then accounts, so each can name the last." />;
}
