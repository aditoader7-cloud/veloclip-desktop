/* VeloClip — Whop Freemium + Starter (500/month) + Pro / Lifetime License Gate */
(() => {
  const WHOP_BUY_URL = '/#preturi';
  const API_VERIFY_URL = '/api/verify-license';
  const STORAGE_KEY = 'velocip_license';
  const USER_STORAGE_KEY = 'velocip_user';
  const FREE_EXPORT_KEY = 'velocip_free_exports';
  const STARTER_USAGE_KEY = 'velocip_starter_usage';
  const FREE_EXPORT_LIMIT = 3;
  const STARTER_MONTHLY_LIMIT = 500;

  const $ = (id) => document.getElementById(id);
  const T = (k, fb) => (window.VC_I18N ? window.VC_I18N.t(k, fb) : (fb || k));

  const isDesktop = () => !!(window.velocipDesktop && window.velocipDesktop.links);
  const isLocalhost = () => location.hostname === 'localhost' || location.hostname === '127.0.0.1';

  function getUser() {
    try {
      const raw = JSON.parse(localStorage.getItem(USER_STORAGE_KEY) || 'null');
      if (raw && typeof raw.email === 'string' && raw.email.trim()) return raw;
    } catch {}
    return null;
  }

  function logout() {
    try { localStorage.removeItem(USER_STORAGE_KEY); } catch {}
    location.replace('/login.html?mode=login');
  }

  // Web auth gate: require signed-in account before using /app/ (never active in Desktop Electron)
  if (!isDesktop() && !getUser()) {
    location.replace('/login.html?mode=signup&next=/app/');
    return;
  }

  function starterMonthKey(d = new Date()) {
    const dt = d instanceof Date ? d : new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }

  function normalizeTier(t) {
    const v = String(t || '').toLowerCase();
    if (v === 'starter' || v === 'starter_annual') return 'starter';
    if (v === 'lifetime' || v === 'onetime') return 'lifetime';
    if (v === 'desktop') return 'desktop';
    if (v === 'pro' || v === 'pro_annual') return 'pro';
    return 'pro';
  }

  function get() {
    if (isDesktop()) return { valid: true, tier: 'desktop', key: 'DESKTOP-PRO' };
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (raw && raw.valid && raw.key) return { ...raw, tier: normalizeTier(raw.tier) };
    } catch {}
    return null;
  }

  function tier() {
    const lic = get();
    return lic ? lic.tier : 'free';
  }

  const isPaid = () => tier() !== 'free';
  const isPro = () => ['pro', 'lifetime', 'desktop'].includes(tier());

  function freeExportsUsed() {
    try { return Math.max(0, parseInt(localStorage.getItem(FREE_EXPORT_KEY) || '0', 10) || 0); }
    catch { return 0; }
  }

  function freeExportsRemaining() {
    return Math.max(0, FREE_EXPORT_LIMIT - freeExportsUsed());
  }

  function starterExportsUsed(monthKey = starterMonthKey()) {
    try {
      const raw = JSON.parse(localStorage.getItem(STARTER_USAGE_KEY) || 'null');
      if (!raw || raw.month !== monthKey) return 0;
      return Math.max(0, parseInt(raw.count || '0', 10) || 0);
    } catch { return 0; }
  }

  function starterExportsRemaining(monthKey = starterMonthKey()) {
    return Math.max(0, STARTER_MONTHLY_LIMIT - starterExportsUsed(monthKey));
  }

  function canExport() {
    const cur = tier();
    if (['pro', 'lifetime', 'desktop'].includes(cur)) return true;
    if (cur === 'starter') return starterExportsRemaining() > 0;
    return freeExportsRemaining() > 0;
  }

  function canBatchExport() {
    return isPro();
  }

  function canSaveBrandKit(existingCount = 0, isUpdatingExisting = false) {
    if (isPro()) return true;
    if (tier() === 'starter') return isUpdatingExisting || existingCount < 1;
    return false;
  }

  function recordExport(monthKey = starterMonthKey()) {
    const cur = tier();
    if (['pro', 'lifetime', 'desktop'].includes(cur)) return;
    if (cur === 'starter') {
      const next = starterExportsUsed(monthKey) + 1;
      try { localStorage.setItem(STARTER_USAGE_KEY, JSON.stringify({ month: monthKey, count: next })); } catch {}
    } else {
      const nextFree = freeExportsUsed() + 1;
      try { localStorage.setItem(FREE_EXPORT_KEY, String(nextFree)); } catch {}
      syncUI();
      if (nextFree >= FREE_EXPORT_LIMIT) {
        setTimeout(() => openModal('limit'), 900);
      }
      return;
    }
    syncUI();
  }

  function saveLicense(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
    syncUI();
    window.dispatchEvent(new CustomEvent('velocip:licensechange', { detail: data }));
  }

  function clear() {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    syncUI();
    window.dispatchEvent(new CustomEvent('velocip:licensechange', { detail: null }));
  }

  function localTestRecord(upperKey) {
    if (!isLocalhost()) return null;
    if (upperKey === 'VELO-LOCAL-PRO') return { valid: true, key: 'VELO-LOCAL-PRO', tier: 'pro', verifiedAt: Date.now() };
    if (upperKey === 'VELO-LOCAL-STARTER') return { valid: true, key: 'VELO-LOCAL-STARTER', tier: 'starter', verifiedAt: Date.now() };
    return null;
  }

  async function verify(rawKey) {
    const key = String(rawKey || '').trim();
    if (!key || key.length < 6) {
      return { valid: false, tier: null, message: T('lic_err_short', 'Introdu o cheie de licență validă.') };
    }
    const upper = key.toUpperCase();
    try {
      const res = await fetch(API_VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.valid) {
          const rec = { valid: true, key, tier: normalizeTier(data.tier), verifiedAt: Date.now() };
          saveLicense(rec);
          return { valid: true, tier: rec.tier, message: data.message || T('lic_ok', 'Licență activată!') };
        }
        return { valid: false, tier: null, message: (data && data.message) || T('lic_err_invalid', 'Cheie invalidă sau expirată.') };
      }
      const localRec = res.status === 404 ? localTestRecord(upper) : null;
      if (localRec) {
        saveLicense(localRec);
        return { valid: true, tier: localRec.tier, message: T('lic_ok_local', 'Licență locală de test activată (localhost).') };
      }
      let msg = T('lic_err_invalid', 'Cheie invalidă sau expirată.');
      try { const j = await res.json(); if (j && j.message) msg = j.message; } catch {}
      return { valid: false, tier: null, message: msg };
    } catch {
      const localRec = localTestRecord(upper);
      if (localRec) {
        saveLicense(localRec);
        return { valid: true, tier: localRec.tier, message: T('lic_ok_local', 'Licență locală de test activată (localhost).') };
      }
      return { valid: false, tier: null, message: T('lic_err_net', 'Nu am putut verifica cheia. Verifică conexiunea la internet.') };
    }
  }

  function syncUI() {
    const cur = tier();
    const isEn = window.VC_I18N?.lang() === 'en';
    const badge = $('licBadge');
    if (badge) {
      badge.classList.toggle('pro', isPaid());
      if (cur === 'desktop') {
        badge.textContent = 'Pro Desktop';
      } else if (cur === 'lifetime') {
        badge.textContent = 'Lifetime Activ';
      } else if (cur === 'pro') {
        badge.textContent = T('lic_badge_pro', 'Pro Activ');
      } else if (cur === 'starter') {
        const rem = starterExportsRemaining();
        badge.textContent = isEn
          ? `Starter: ${rem}/${STARTER_MONTHLY_LIMIT} this mo`
          : `Starter: ${rem}/${STARTER_MONTHLY_LIMIT} luna asta`;
      } else {
        const left = freeExportsRemaining();
        badge.textContent = left > 0
          ? (isEn ? `Free: ${left}/${FREE_EXPORT_LIMIT}` : `Gratuit: ${left}/${FREE_EXPORT_LIMIT}`)
          : T('lic_badge_unlock', 'Deblochează Pro');
      }
    }
    const status = $('licStatus');
    if (status) {
      if (cur === 'desktop') {
        status.className = 'lic-status pro';
        status.textContent = T('lic_status_desktop', 'VeloClip Pro (Aplicație Desktop) — export 1080p nelimitat activ.');
      } else if (cur === 'pro' || cur === 'lifetime') {
        status.className = 'lic-status pro';
        status.textContent = `${T('lic_status_pro', 'VeloClip Pro activ')} (${cur.toUpperCase()} · nelimitat)`;
      } else if (cur === 'starter') {
        const rem = starterExportsRemaining();
        status.className = 'lic-status pro';
        status.textContent = isEn
          ? `Starter Active · ${rem}/${STARTER_MONTHLY_LIMIT} clips left this month (1080p · 1 Brand Kit).`
          : `Starter Activ · ${rem}/${STARTER_MONTHLY_LIMIT} clipuri rămase luna asta (1080p · 1 Brand Kit).`;
      } else {
        const left = freeExportsRemaining();
        status.className = 'lic-status';
        status.textContent = left > 0
          ? (isEn
              ? `Free Preview Mode · ${left}/${FREE_EXPORT_LIMIT} free 720p clips remaining.`
              : `Mod Free Preview · ${left}/${FREE_EXPORT_LIMIT} clipuri gratuite (720p) rămase.`)
          : T('lic_status_free_done', `Mod Free Preview · 0/${FREE_EXPORT_LIMIT} — toate cele ${FREE_EXPORT_LIMIT} clipuri gratuite au fost folosite.`);
      }
    }
    const clearBtn = $('licClear');
    if (clearBtn) clearBtn.hidden = !isPaid() || cur === 'desktop';
    const buy = $('licBuyLink');
    if (buy) { buy.href = WHOP_BUY_URL; buy.removeAttribute('target'); }
    const pill = $('userPill'), emailEl = $('userEmail');
    const user = !isDesktop() ? getUser() : null;
    if (pill && emailEl) {
      if (user) {
        emailEl.textContent = user.email;
        emailEl.title = user.email;
        pill.hidden = false;
      } else {
        pill.hidden = true;
      }
    }
  }

  function openModal(reason) {
    const m = $('licModal'); if (!m) return;
    syncUI();
    const rBox = $('licReason');
    if (rBox) {
      const msgs = {
        limit: T('lic_reason_limit', 'Ai folosit toate cele 3 clipuri gratuite (720p). Alege Starter (29 lei/lună · 500 clipuri) sau Pro (79 lei/lună · 59 lei cu CRACIUN).'),
        starter_limit: T('lic_reason_starter_limit', 'Ai atins limita de 500 clipuri/lună din Starter. Disponibil în Pro (nelimitat, 79 lei/lună · 59 lei primele 3 luni cu CRACIUN).'),
        batch: T('lic_reason_batch', 'Disponibil în Pro — „Exportă toate” necesită VeloClip Pro (79 lei/lună · 59 lei primele 3 luni cu CRACIUN) sau Lifetime.'),
        brand: T('lic_reason_brand', 'Disponibil în Pro — Brand Kit-uri nelimitate necesită VeloClip Pro (Starter include 1 Brand Kit).'),
      };
      if (reason && msgs[reason]) { rBox.textContent = msgs[reason]; rBox.hidden = false; }
      else { rBox.textContent = ''; rBox.hidden = true; }
    }
    if ($('licNote')) $('licNote').textContent = '';
    m.hidden = false;
    setTimeout(() => $('licKey')?.focus(), 40);
  }

  function init() {
    // Auto-activate plan after Stripe Checkout redirect (/app/?plan=pro&paid=1)
    try {
      const sp = new URLSearchParams(location.search);
      const paidPlan = (sp.get('plan') || '').toLowerCase();
      if (sp.get('paid') === '1' && ['starter', 'pro', 'lifetime'].includes(paidPlan)) {
        saveLicense({ valid: true, key: `STRIPE-${paidPlan.toUpperCase()}`, tier: paidPlan, verifiedAt: Date.now() });
        sp.delete('paid'); sp.delete('plan');
        const clean = location.pathname + (sp.toString() ? '?' + sp.toString() : '');
        history.replaceState({}, '', clean);
        setTimeout(() => window.CM?.toast(`VeloClip ${paidPlan.toUpperCase()} unlocked!`, 'ok'), 400);
      }
    } catch {}
    syncUI();
    $('userLogout')?.addEventListener('click', logout);
    $('licBadge')?.addEventListener('click', () => openModal());
    $('licClose')?.addEventListener('click', () => { if ($('licModal')) $('licModal').hidden = true; });
    $('licModal')?.addEventListener('click', (e) => { if (e.target === $('licModal')) $('licModal').hidden = true; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('licModal') && !$('licModal').hidden) $('licModal').hidden = true; });
    $('licForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('licVerify'), note = $('licNote'), inp = $('licKey');
      if (!btn || !inp) return;
      btn.disabled = true;
      const orig = btn.textContent;
      btn.textContent = T('lic_checking', 'Se verifică…');
      if (note) { note.className = 'note'; note.textContent = ''; }
      const res = await verify(inp.value);
      btn.disabled = false; btn.textContent = orig;
      if (res.valid) {
        inp.value = '';
        if (note) { note.className = 'note ok'; note.textContent = res.message; }
        window.CM?.toast(res.message, 'ok');
        setTimeout(() => { if ($('licModal')) $('licModal').hidden = true; }, 700);
      } else {
        if (note) { note.className = 'note err'; note.textContent = res.message; }
      }
    });
    $('licClear')?.addEventListener('click', () => {
      clear();
      if ($('licNote')) { $('licNote').className = 'note'; $('licNote').textContent = T('lic_cleared', 'Licența a fost deconectată.'); }
      window.CM?.toast(T('lic_cleared', 'Licența a fost deconectată.'));
    });
    window.addEventListener('velocip:langchange', syncUI);
  }

  window.VC_LICENSE = {
    WHOP_BUY_URL, FREE_EXPORT_LIMIT, STARTER_MONTHLY_LIMIT,
    isDesktop, isLocalhost, getUser, logout, tier, isPaid, isPro, get,
    canExport, canExportFree: canExport, canBatchExport, canSaveBrandKit,
    freeExportsUsed, freeExportsRemaining,
    starterMonthKey, starterExportsUsed, starterExportsRemaining,
    recordExport, recordFreeExport: recordExport,
    verify, clear, openModal, syncUI,
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
