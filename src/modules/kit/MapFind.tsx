// Find on the map: type part of a name or ID, press Enter, and the first match is picked,
// its chain lit, and its node scrolled into view. Enter again moves to the next match.
import { useRef, useState } from 'react';
import { useAA, type Any } from './ui';

export function MapFind({ records, placeholder }: { records: Any[]; placeholder?: string }) {
  const { select } = useAA();
  const [q, setQ] = useState('');
  const at = useRef(-1);
  const go = () => {
    const s = q.trim().toLowerCase(); if (!s) return;
    const hits = records.filter(r => (r.id + ' ' + (r.name || '') + ' ' + (r.reference || '')).toLowerCase().includes(s));
    if (!hits.length) { at.current = -1; return; }
    at.current = (at.current + 1) % hits.length;
    const id = hits[at.current].id;
    select(id);
    setTimeout(() => document.querySelector(`#view svg [data-sel="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }), 30);
  };
  return <label className="fl inl"><span>Find</span><input type="search" className="mapfind" aria-label="Find on the map" placeholder={placeholder || 'Name or ID, then Enter'} value={q}
    onChange={e => { setQ(e.target.value); at.current = -1; }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }} /></label>;
}
