// Klassisches, blockierendes Script (kein import/export): Schluessel und ID-Regex
// entsprechen src/app/auth/session.js und muessen synchron bleiben.
(() => {
  const ID_RE = /^[a-z0-9-]{1,64}$/;
  const read = (st) => {
    try {
      const v = JSON.parse(st.getItem('join.session'));
      return v && typeof v.accountId === 'string' && ID_RE.test(v.accountId);
    } catch {
      return false;
    }
  };
  const hasMarker = () => {
    let ok = false;
    try { ok = read(sessionStorage); } catch { /* gesperrt */ }
    if (!ok) {
      try { ok = read(localStorage); } catch { /* gesperrt */ }
    }
    return ok;
  };
  const run = () => {
    const meta = document.querySelector('meta[name="guard"]');
    const mode = meta && meta.content;
    const root = document.documentElement;
    const marker = hasMarker();
    if (mode === 'protected') {
      if (marker) {
        root.dataset.guard = 'pending';
      } else {
        root.dataset.guard = 'redirect';
        location.replace('/login?next=' + encodeURIComponent(location.pathname + location.search));
      }
    } else if (mode === 'public-only') {
      if (marker) location.replace('/dashboard');
    } else if (mode === 'root') {
      location.replace(marker ? '/dashboard' : '/login');
    }
  };
  run();
  // bfcache: nach Logout darf die Zurueck-Taste keine geschuetzte Seite zeigen.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) run();
  });
})();
