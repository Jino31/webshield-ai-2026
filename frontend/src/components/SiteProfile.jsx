// Detailed profile of the scanned website: what it is, what it asks for, where data goes, who hosts it.

/**
 * Turns ANY value into text React can render. Prevents "React error #31"
 * (objects are not valid as a React child) when the backend sends objects
 * such as { domain, links } instead of plain strings.
 */
function txt(v) {
  if (v == null || v === false) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    if (v.domain) {
      const n = Array.isArray(v.links) ? v.links.length : typeof v.links === 'number' ? v.links : null;
      return n === null ? String(v.domain) : `${v.domain} (${n} link${n === 1 ? '' : 's'})`;
    }
    const known = v.name ?? v.label ?? v.text ?? v.platform ?? v.url ?? v.value ?? v.email ?? v.phone;
    if (known != null) return txt(known);
    try { return JSON.stringify(v); } catch { return ''; }
  }
  return String(v);
}

const Row = ({ k, children }) => (
  <div className="flex gap-3 border-b border-line/60 py-2 text-sm last:border-0"><dt className="w-36 shrink-0 text-slate-500">{k}</dt><dd className="min-w-0 break-words text-slate-200">{children}</dd></div>
);

const Chips = ({ items, tone = 'bg-white/5 text-slate-300' }) => {
  const list = (Array.isArray(items) ? items : []).map(txt).filter(Boolean);
  return list.length
    ? <div className="flex flex-wrap gap-1.5">{list.map((label, idx) => <span key={`${label}-${idx}`} className={`rounded-full px-2.5 py-0.5 text-xs ${tone}`}>{label}</span>)}</div>
    : <span className="text-slate-500">None found</span>;
};

const Box = ({ title, icon, children }) => (<section className="card p-5"><h4 className="mb-2 flex items-center gap-2 font-semibold text-white"><span>{icon}</span>{title}</h4><dl>{children}</dl></section>);

export default function SiteProfile({ profile: p }) {
  if (!p) return null;
  const st = p.siteType;
  const adNames = Array.isArray(p.adNetworks) ? p.adNetworks.map((a) => a?.name || a) : [];
  const forms = Array.isArray(p.sendsDataTo) ? p.sendsDataTo : [];

  return (
    <section className="space-y-4" aria-label="Website profile">
      <div className={`card p-6 ${st?.risky ? 'border-amber-500/40' : ''}`}>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Website profile</p>
        <h3 className="mt-1 text-xl font-bold text-white">{st ? txt(st.label) : 'Type not determined'}{st?.confidence ? <span className="ml-2 text-sm font-normal text-slate-400">({txt(st.confidence)} confidence)</span> : null}</h3>
        {p.title && <p className="mt-1 text-sm text-slate-300">“{txt(p.title)}”</p>}
        {st?.explanation && <p className="mt-3 text-sm text-slate-300">{txt(st.explanation)}</p>}
        {p.description && <p className="mt-2 text-sm text-slate-400">{txt(p.description)}</p>}
        {Array.isArray(st?.keywords) && st.keywords.length > 0 && <div className="mt-3"><Chips items={st.keywords.slice(0, 8)} /></div>}
        {!p.readable && <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-300">The page could not be opened, so this profile is based on the address only.</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Box title="What it asks for" icon="📝">
          <Row k="Sensitive requests">{Array.isArray(p.asks) && p.asks.length ? <Chips items={p.asks} tone="bg-red-500/15 text-red-300" /> : <span className="text-emerald-400">No passwords, OTP, card or ID requests found</span>}</Row>
          <Row k="Sends form data to">{forms.length ? (
            <ul className="space-y-1">{forms.map((f, i) => (<li key={i}>{txt(f?.to) || 'this page'} {f?.otherSite && <b className="text-red-300">(another website!)</b>}<span className="block text-xs text-slate-500">{txt(f?.method)} · fields: {txt(f?.fields) || 'none'}</span></li>))}</ul>
          ) : <span className="text-slate-500">No forms on the page</span>}</Row>
        </Box>

        <Box title="Domain and hosting" icon="🌐">
          <Row k="Domain">{txt(p.domain?.name)}</Row>
          <Row k="Domain age">{p.domain?.ageDays != null ? `${p.domain.ageDays} days${p.domain.ageDays < 90 ? ' (very new)' : ''}` : 'Unknown'}</Row>
          <Row k="Registrar">{txt(p.domain?.registrar) || 'Unknown'}</Row>
          <Row k="Server IP">{txt(p.hosting?.ip) || 'Not resolved'}</Row>
          <Row k="Server software">{txt(p.hosting?.server) || 'Hidden'}</Row>
          <Row k="HTTPS">{p.ssl?.valid ? `Valid certificate${p.ssl.issuer ? ` (${txt(p.ssl.issuer)})` : ''}${p.ssl.daysLeft != null ? `, ${p.ssl.daysLeft} days left` : ''}` : <span className="text-red-300">No valid certificate</span>}</Row>
        </Box>

        <Box title="Built with and tracking" icon="🧩">
          <Row k="Technologies"><Chips items={p.technologies} /></Row>
          <Row k="Trackers"><Chips items={p.trackers} /></Row>
          <Row k="Ad networks"><Chips items={adNames} tone="bg-amber-500/15 text-amber-300" /></Row>
          <Row k="Cookies set">{p.cookieCount ?? 'Unknown'}</Row>
        </Box>

        <Box title="Contact and connections" icon="🔗">
          <Row k="Emails"><Chips items={p.contacts?.emails} /></Row>
          <Row k="Phones"><Chips items={p.contacts?.phones} /></Row>
          <Row k="Social links"><Chips items={p.contacts?.social} /></Row>
          <Row k="Loads content from"><Chips items={p.externalDomains} /></Row>
          {p.stats && <Row k="Page size">{txt(p.stats.words)} words · {txt(p.stats.links)} links · {txt(p.stats.scripts)} scripts · {txt(p.stats.forms)} forms · {txt(p.stats.images)} images</Row>}
        </Box>
      </div>
    </section>
  );
}