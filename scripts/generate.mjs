// Awesome Live MCP Servers — generator.
// Rebuilds README.md from the Serverdex live index (anon key, least-privilege, RLS-safe).
// Credentials come from env (SUPABASE_URL / SUPABASE_ANON_KEY, or the NEXT_PUBLIC_* names).
// For local runs it falls back to ../.env.local or the serverdex repo's .env.local if present.
// No secrets are written to disk or printed.
import fs from 'node:fs';
import path from 'node:path';

function fromEnvFile(p) {
  const out = {};
  if (!p || !fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

// env first, then optional local .env.local fallbacks (never committed)
const localCandidates = [
  path.resolve(process.cwd(), '.env.local'),
  path.resolve(process.cwd(), '..', '.env.local'),
  'C:/Users/Andrei/mcp-directory/.env.local',
];
let fileEnv = {};
for (const c of localCandidates) { const e = fromEnvFile(c); if (e.NEXT_PUBLIC_SUPABASE_URL || e.SUPABASE_URL) { fileEnv = e; break; } }

const SUPA_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || fileEnv.SUPABASE_ANON_KEY || fileEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!SUPA_URL || !ANON) { console.error('Missing SUPABASE_URL / SUPABASE_ANON_KEY (or NEXT_PUBLIC_* equivalents).'); process.exit(1); }

const H = { apikey: ANON, Authorization: `Bearer ${ANON}` };
const REST = `${SUPA_URL.replace(/\/$/, '')}/rest/v1`;
const LISTABLE = 'published=eq.true&is_indexable=eq.true&registry_status=eq.active';

async function rows(qs) {
  const r = await fetch(`${REST}/${qs}`, { headers: H });
  if (!r.ok) throw new Error(`${r.status} ${qs} :: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
async function count(qs) {
  const r = await fetch(`${REST}/${qs}`, { headers: { ...H, Prefer: 'count=exact', Range: '0-0' } });
  const cr = r.headers.get('content-range') || '';
  const total = cr.split('/')[1];
  return total && total !== '*' ? parseInt(total, 10) : null;
}
const nf = (n) => (n == null ? null : n.toLocaleString('en-US'));
function cleanDesc(d) {
  if (!d) return '';
  let s = String(d).replace(/\s+/g, ' ').trim().replace(/[\u0000-\u001f]/g, '');
  s = s.replace(/[|]/g, '/').replace(/\]/g, ')').replace(/\[/g, '(');
  if (s.length > 100) s = s.slice(0, 99).trimEnd() + '…';
  s = s.replace(/[.．]+$/, '');
  return s;
}
function cleanName(n, slug) {
  const s = String(n || slug || '').replace(/\s+/g, ' ').trim().replace(/[\[\]]/g, '');
  return s || slug;
}

(async () => {
  const liveCount = await count(`servers?select=slug&${LISTABLE}&probe_status=eq.working&remotes=not.is.null`);
  const listedCount = await count(`servers?select=slug&${LISTABLE}`);
  let toolDefs = null, listedTotal = null;
  try {
    const stats = await rows(`directory_stats?select=key,value`);
    const byKey = Object.fromEntries(stats.map((s) => [s.key, s.value]));
    const pick = (k) => (byKey[k] == null ? null : (typeof byKey[k] === 'object' ? byKey[k] : Number(byKey[k])));
    listedTotal = pick('listed_total');
    const pi = byKey['probe_insights'];
    if (pi && typeof pi === 'object' && pi.tools_total) toolDefs = Number(pi.tools_total);
  } catch (e) { /* stats optional */ }
  const serversListed = listedTotal || listedCount;

  let lastCheck = new Date().toISOString().slice(0, 10);
  try {
    const lc = await rows(`servers?select=probe_checked_at&probe_checked_at=not.is.null&order=probe_checked_at.desc&limit=1`);
    if (lc[0]?.probe_checked_at) lastCheck = lc[0].probe_checked_at.slice(0, 10);
  } catch (e) {}

  const cats = await rows(`categories?select=slug,name&order=name.asc`);
  const sel = 'slug,title,name,description,gh_stars,gh_language,probe_status,probe_checked_at,category_slug,owner_id';
  const catData = [];
  for (const c of cats) {
    const liveN = await count(`servers?select=slug&${LISTABLE}&probe_status=eq.working&category_slug=eq.${encodeURIComponent(c.slug)}`);
    const top = await rows(`servers?select=${sel}&${LISTABLE}&probe_status=eq.working&category_slug=eq.${encodeURIComponent(c.slug)}&order=gh_stars.desc.nullslast&limit=10`);
    catData.push({ ...c, liveN: liveN || 0, top });
  }
  const shown = catData.filter((c) => c.top.length > 0);

  const L = [];
  const sh = (s) => encodeURIComponent(String(s).replace(/_/g, '__').replace(/-/g, '--').replace(/ /g, '_'));
  const badge = (label, val, color) => `[![${label}](https://img.shields.io/badge/${sh(label)}-${sh(val)}-${color})](https://serverdex.io)`;
  L.push('# Awesome Live MCP Servers 🟢', '');
  L.push('> A curated list of **Model Context Protocol (MCP) servers that are actually alive** — every entry is verified answering a live request, rebuilt daily from the [Serverdex](https://serverdex.io) index.', '');
  L.push('**Bottom line:** Most MCP "awesome" lists age into link rot. This one only ships servers that responded to a real live check — so every entry is a server you can connect to today.', '');
  L.push([
    badge('servers listed', nf(serversListed), '2563eb'),
    badge('live-verified', nf(liveCount), '16a34a'),
    toolDefs ? badge('tool definitions', nf(toolDefs), '7c3aed') : null,
    badge('categories', String(cats.length), '0891b2'),
    badge('last live check', lastCheck, '334155'),
  ].filter(Boolean).join(' '), '');
  L.push(`*Figure: ${nf(serversListed)} MCP servers tracked, of which ${nf(liveCount)} answered a live check${toolDefs ? `; ${nf(toolDefs)} tool definitions` : ''} across ${cats.length} categories. Counts are a daily snapshot and shift slightly as servers are re-checked. Source: [Serverdex](https://serverdex.io) live index, read ${lastCheck}.*`, '');
  L.push('---', '');
  L.push('## Why this list is different', '');
  L.push('Anyone can scrape a few thousand repos and call it "awesome." The hard part is knowing which servers **still work**. This list filters on the thing most lists skip: **liveness**. Every server here was pinged and confirmed answering — not just "has a README," not "had stars in 2024," but *responding right now*. When a server goes dark, it drops off on the next rebuild, so the ✓ next to an entry is a promise: connect to it today and it answers.', '');
  L.push('---', '');
  L.push('## How it\'s generated', '');
  L.push('This list is **auto-rebuilt daily** from the [Serverdex](https://serverdex.io) live MCP index — no stale hand edits, no manual curation drift.', '');
  L.push('- **verified live ✓** means Serverdex opened a real MCP connection to the server\'s remote endpoint and it responded within the check window. The date on each row is that server\'s own last successful check.');
  L.push('- Servers that stop answering are moved out automatically on the next rebuild, so the list only grows more trustworthy over time.');
  L.push('- Stars, language, categories and descriptions come from the same index that powers each server\'s [Serverdex](https://serverdex.io) page, where you can see its full Report Card grade, tool list and live-check history.', '');
  L.push(`Last rebuild: **${lastCheck}** · Next rebuild: daily.`, '');
  L.push('---', '');
  L.push('## Contents', '');
  L.push('Jump to a category (each links to its full, filterable page on Serverdex):', '');
  for (const c of shown) L.push(`- [${c.name}](https://serverdex.io/category/${c.slug}) — ${nf(c.liveN)} live`);
  L.push('', '---', '');
  L.push('## The list', '');
  for (const c of shown) {
    L.push(`### [${c.name}](https://serverdex.io/category/${c.slug})`, '');
    for (const s of c.top) {
      const name = cleanName(s.title || s.name, s.slug);
      const desc = cleanDesc(s.description);
      // Skip placeholder rows that announce they've moved — live badge reads oddly on them.
      if (/\(moved\)/i.test(name) || /^moved to\b/i.test(desc)) continue;
      const stars = (s.gh_stars != null && s.gh_stars !== '') ? ` · ★${Number(s.gh_stars).toLocaleString('en-US')}` : '';
      const lang = s.gh_language ? ` · ${s.gh_language}` : '';
      const claim = !s.owner_id ? ` · ⟶ [claim it](https://serverdex.io/server/${s.slug})` : '';
      const checkedOn = s.probe_checked_at ? String(s.probe_checked_at).slice(0, 10) : lastCheck;
      const badgeTxt = `🟢 verified live ✓ (checked ${checkedOn})`;
      const d = desc ? ` — ${desc}` : '';
      L.push(`- [${name}](https://serverdex.io/server/${s.slug}) ${badgeTxt}${d}${stars}${lang}${claim}`);
    }
    L.push('', `> Green ✓ = answered our last live check. Run a server here and don't see the ✓ on your page? [See it on Serverdex →](https://serverdex.io/category/${c.slug})`, '');
  }
  L.push('---', '');
  L.push('## Own one of these servers?', '');
  L.push('Your server made the live list because it answered — nice work. Make the most of it:', '');
  L.push('- **Claim your page** so the listing shows *you* as the maintainer, not a question mark: open your server on [Serverdex](https://serverdex.io) and claim it.');
  L.push('- Keep the **verified live ✓** next to your name — it\'s the signal developers scan for when choosing between two servers that do the same thing.');
  L.push('- Want your page checked more often, reviewed faster, and surfaced first? That\'s what **Priority Review** on your [Serverdex](https://serverdex.io) server page is for.', '');
  L.push('No forms to chase here — everything happens on your server\'s Serverdex page. Claim it, and the ✓ is yours to keep.', '');
  L.push('---', '');
  L.push('## Contributing', '');
  L.push('Run or know an MCP server that isn\'t here yet? It gets added the moment it\'s in the index and passes a live check. **[Submit it on Serverdex →](https://serverdex.io/submit)**', '');
  L.push('---', '');
  L.push(`*Data from **[Serverdex](https://serverdex.io)** — the live MCP server directory. ${nf(serversListed)} servers tracked · ${nf(liveCount)} live-verified${toolDefs ? ` · ${nf(toolDefs)} tool definitions` : ''} · ${cats.length} categories · last live check ${lastCheck}.*`, '');

  const outPath = path.resolve(process.cwd(), 'README.md');
  fs.writeFileSync(outPath, L.join('\n'));
  const entries = shown.reduce((a, c) => a + c.top.length, 0);
  console.log(JSON.stringify({
    serversListed, liveCount, toolDefs, categories: cats.length, categoriesShown: shown.length,
    totalEntries: entries, lastCheck, bytes: fs.statSync(outPath).size,
  }, null, 2));
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
