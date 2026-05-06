/**
 * app.js — Super Admin SPA
 * Endpoints: /superadmin/api/*
 */

const API_BASE = (window.ENV && window.ENV.SUPERADMIN_API_BASE_URL) || 'http://127.0.0.1:5000/superadmin/api';
let _token = localStorage.getItem('sa:token') || null;
let _admin = JSON.parse(localStorage.getItem('sa:admin') || 'null');

// ── API client ──────────────────────────────────────────────────────────────

async function apiFetch(method, path, body = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (_token) headers['Authorization'] = 'Bearer ' + _token;
  console.log('[DEBUG] apiFetch', method, path, 'Authorization', headers['Authorization']);
  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: data.error || 'Erreur serveur' };
  return { data };
}

const Api = {
  login: (email, pwd) => apiFetch('POST', '/auth/login', { email, password: pwd }),
  dashboard: () => apiFetch('GET', '/dashboard'),
  plans: () => apiFetch('GET', '/plans'),
  createPlan: (d) => apiFetch('POST', '/plans', d),
  updatePlan: (id, d) => apiFetch('PATCH', `/plans/${id}`, d),
  deletePlan: (id) => apiFetch('DELETE', `/plans/${id}`),
  tenants: () => apiFetch('GET', '/tenants'),
  createTenant: (d) => apiFetch('POST', '/tenants', d),
  updateTenant: (id, d) => apiFetch('PATCH', `/tenants/${id}`, d),
  paymentProviders: () => apiFetch('GET', '/payments/providers'),
  updatePaymentProvider: (name, d) => apiFetch('PATCH', `/payments/providers/${name}`, d),
};

// ── Toast ───────────────────────────────────────────────────────────────────

function toast(msg, type = '') {
  const wrap = document.getElementById('sa-toast');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = `sa-toast-item${type ? ' is-' + type : ''}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Router ───────────────────────────────────────────────────────────────────

const _routes = {};
function route(path, fn) { _routes[path] = fn; }

function navigate(path, replace = false) {
  if (replace) history.replaceState({}, '', path);
  else history.pushState({}, '', path);
  _dispatch(path);
}

function _dispatch(path) {
  const handler = _routes[path] || _routes['*'];
  if (handler) handler();
}

window.addEventListener('popstate', () => _dispatch(location.pathname));

// ── Auth guard ───────────────────────────────────────────────────────────────

function requireAuth() {
  if (!_token || !_admin) { navigate('/super-admin/login', true); return false; }
  return true;
}

// ── Shell ────────────────────────────────────────────────────────────────────

const NAV = [
  { path: '/super-admin/dashboard', label: 'Dashboard', icon: '📊' },
  { path: '/super-admin/plans', label: 'Plans', icon: '💳' },
  { path: '/super-admin/tenants', label: 'Tenants', icon: '🏢' },
  { path: '/super-admin/payments', label: 'Paiements', icon: '💰' },
];

function mountShell(title, contentHTML) {
  const app = document.getElementById('app');
  const navItems = NAV.map(n => `
    <button class="sa-nav-item${location.pathname === n.path ? ' is-active' : ''}"
            onclick="navigate('${n.path}')">
      <span>${n.icon}</span> ${n.label}
    </button>`).join('');

  const initials = (_admin?.full_name || 'SA').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();

  app.innerHTML = `
    <div class="sa-shell">
      <aside class="sa-sidebar">
        <div class="sa-logo">
          <div class="sa-logo-badge">SA</div>
          <div>
            <div class="sa-logo-text">izimes</div>
            <div class="sa-logo-sub">Super Admin</div>
          </div>
        </div>
        <nav class="sa-nav">${navItems}</nav>
        <div class="sa-user-bar">
          <div class="sa-user-avatar">${initials}</div>
          <div class="sa-user-name">${_admin?.email || ''}</div>
          <button class="sa-logout" onclick="logout()">⏻</button>
        </div>
      </aside>
      <div class="sa-main">
        <div class="sa-topbar">
          <div class="sa-topbar-title">${title}</div>
        </div>
        <div class="sa-content" id="sa-view">${contentHTML}</div>
      </div>
    </div>`;
}

window.navigate = navigate;
window.logout = () => {
  _token = null; _admin = null;
  localStorage.removeItem('sa:token');
  localStorage.removeItem('sa:admin');
  navigate('/super-admin/login', true);
};

// ── Login view ────────────────────────────────────────────────────────────────

function renderLogin() {
  document.getElementById('app').innerHTML = `
    <div class="sa-login">
      <div class="sa-login-card">
        <div class="sa-login-logo">
          <div class="sa-login-logo-mark">SA</div>
          <div>
            <div class="sa-login-title">Super Admin</div>
            <div class="sa-login-sub">izimes Platform</div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Email</label>
          <input id="sa-email" class="form-input" type="email" placeholder="admin@izimes.io" autocomplete="email" />
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe</label>
          <input id="sa-pwd" class="form-input" type="password" placeholder="••••••••" autocomplete="current-password" />
        </div>
        <div id="sa-login-err" style="color:#DC2626;font-size:12px;margin-bottom:12px;display:none;"></div>
        <button class="btn btn-primary" style="width:100%;" id="sa-login-btn">Se connecter</button>
      </div>
    </div>`;

  const doLogin = async () => {
    const email = document.getElementById('sa-email').value.trim();
    const pwd = document.getElementById('sa-pwd').value;
    const errEl = document.getElementById('sa-login-err');
    errEl.style.display = 'none';
    if (!email || !pwd) { errEl.textContent = 'Champs requis.'; errEl.style.display = 'block'; return; }
    const { data, error } = await Api.login(email, pwd);
    if (error) { errEl.textContent = error; errEl.style.display = 'block'; return; }
    console.log('[DEBUG] Login response token:', data.token);
    _token = data.token; _admin = data.admin;
    localStorage.setItem('sa:token', _token);
    localStorage.setItem('sa:admin', JSON.stringify(_admin));
    console.log('[DEBUG] Stored token from localStorage:', localStorage.getItem('sa:token'));
    navigate('/super-admin/dashboard', true);
  };

  document.getElementById('sa-login-btn').addEventListener('click', doLogin);
  document.getElementById('sa-pwd').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
}

// ── Dashboard view ────────────────────────────────────────────────────────────

async function renderDashboard() {
  if (!requireAuth()) return;
  mountShell('Dashboard', '<div class="page-center"><div class="spinner"></div></div>');
  const { data, error } = await Api.dashboard();
  if (error) { toast(error, 'error'); return; }

  const dist = (data.plans_distribution || []).map(p =>
    `<div class="flex items-center justify-between" style="padding:8px 0;border-bottom:1px solid var(--gray-100)">
      <span>${p.name}</span><strong>${p.count} tenant(s)</strong>
    </div>`).join('') || '<p class="text-muted text-sm">Aucune distribution</p>';

  document.getElementById('sa-view').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Tenants</div><div class="kpi-value">${data.tenants}</div></div>
      <div class="kpi-box"><div class="kpi-label">Utilisateurs</div><div class="kpi-value">${data.users}</div></div>
      <div class="kpi-box"><div class="kpi-label">Conversations</div><div class="kpi-value">${data.conversations?.total || 0}</div><div class="kpi-sub">${data.conversations?.open || 0} ouvertes</div></div>
    </div>
    <div class="sa-card">
      <div class="sa-card-title">Répartition par plan</div>
      <div class="sa-card-desc">Nombre de tenants par formule</div>
      ${dist}
    </div>`;
}

// ── Plans view ────────────────────────────────────────────────────────────────

const ALL_CHANNELS = ['email', 'widget', 'whatsapp', 'sms', 'meta'];
const CHANNEL_LABELS = { email: 'Email', widget: 'Widget Web', whatsapp: 'WhatsApp', sms: 'SMS', meta: 'Meta' };

async function renderPlans() {
  if (!requireAuth()) return;
  mountShell('Gestion des plans', '<div class="page-center"><div class="spinner"></div></div>');
  const { data, error } = await Api.plans();
  if (error) { toast(error, 'error'); return; }

  const plans = data?.items || [];
  const rows = plans.map(p => {
    const price = p.prices?.EUR ? p.prices.EUR + ' €' : '—';
    const channels = ALL_CHANNELS.filter(c => p.channels?.[c]).map(c => `<span class="badge badge-info">${CHANNEL_LABELS[c]}</span>`).join(' ');
    return `
      <tr>
        <td><strong>${_cap(p.name)}</strong></td>
        <td>${price}/mois</td>
        <td>${p.max_conversations}</td>
        <td>${p.max_users}</td>
        <td>${channels || '<span class="text-muted">—</span>'}</td>
        <td><span class="badge ${p.is_active ? 'badge-active' : 'badge-inactive'}">${p.is_active ? 'Actif' : 'Inactif'}</span></td>
        <td>
          <div class="flex gap-2">
            <button class="btn btn-secondary btn-sm js-edit-plan" data-id="${p.id}">Modifier</button>
            <button class="btn btn-danger btn-sm js-del-plan" data-id="${p.id}">Supprimer</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  document.getElementById('sa-view').innerHTML = `
    <div class="flex items-center justify-between mb-4">
      <div></div>
      <button class="btn btn-primary" id="btn-new-plan">+ Nouveau plan</button>
    </div>
    <div class="sa-card sa-table-wrap">
      <table>
        <thead><tr><th>Nom</th><th>Prix</th><th>Conv/mois</th><th>Users max</th><th>Canaux</th><th>Statut</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;color:var(--gray-500)">Aucun plan</td></tr>'}</tbody>
      </table>
    </div>`;

  document.getElementById('btn-new-plan').addEventListener('click', () => _openPlanModal(null, plans));
  document.querySelectorAll('.js-edit-plan').forEach(btn => {
    const plan = plans.find(p => String(p.id) === btn.dataset.id);
    btn.addEventListener('click', () => _openPlanModal(plan, plans));
  });
  document.querySelectorAll('.js-del-plan').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Supprimer ce plan ?')) return;
      const { error } = await Api.deletePlan(btn.dataset.id);
      if (error) toast(error, 'error'); else { toast('Plan supprimé', 'success'); renderPlans(); }
    });
  });
}

function _openPlanModal(plan, allPlans) {
  const isNew = !plan;
  const channels = plan?.channels || {};

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;';

  const ch_toggles = ALL_CHANNELS.map(c => `
    <div class="channel-toggle">
      <label style="font-size:13px">${CHANNEL_LABELS[c]}</label>
      <label class="toggle-switch">
        <input type="checkbox" name="ch_${c}" ${channels[c] ? 'checked' : ''} />
        <span class="toggle-slider"></span>
      </label>
    </div>`).join('');

  overlay.innerHTML = `
    <div class="sa-card" style="width:100%;max-width:560px;max-height:90vh;overflow-y:auto;">
      <div class="flex items-center justify-between mb-4">
        <div class="sa-card-title">${isNew ? 'Nouveau plan' : 'Modifier — ' + _cap(plan.name)}</div>
        <button class="btn btn-secondary btn-sm" id="modal-close">✕</button>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Nom</label>
          <input id="p-name" class="form-input" value="${plan?.name || ''}" placeholder="basic" />
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <input id="p-desc" class="form-input" value="${plan?.description || ''}" placeholder="Plan de base" />
        </div>
      </div>
      <div style="margin-bottom:12px;font-size:12px;font-weight:600;color:var(--gray-700)">Prix par devise</div>
      <div class="grid-2">
        ${['EUR', 'USD', 'MAD'].map(cur => `
          <div class="form-group">
            <label class="form-label">${cur}</label>
            <input id="p-price-${cur}" class="form-input" type="number" min="0" value="${plan?.prices?.[cur] || ''}" placeholder="0" />
          </div>`).join('')}
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Conversations / mois</label>
          <input id="p-max-conv" class="form-input" type="number" min="0" value="${plan?.max_conversations || 500}" />
        </div>
        <div class="form-group">
          <label class="form-label">Utilisateurs max</label>
          <input id="p-max-users" class="form-input" type="number" min="1" value="${plan?.max_users || 5}" />
        </div>
      </div>
      <div style="margin-bottom:8px;font-size:12px;font-weight:600;color:var(--gray-700)">Canaux autorisés</div>
      <div class="sa-card" style="margin-bottom:16px;padding:12px;">${ch_toggles}</div>
      <div class="form-group">
        <label class="form-label">Ordre d'affichage</label>
        <input id="p-sort" class="form-input" type="number" min="0" value="${plan?.sort_order || 0}" />
      </div>
      <div class="flex" style="justify-content:flex-end;gap:8px">
        <button class="btn btn-secondary" id="modal-cancel">Annuler</button>
        <button class="btn btn-primary" id="modal-confirm">${isNew ? 'Créer' : 'Enregistrer'}</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#modal-close').addEventListener('click', close);
  overlay.querySelector('#modal-cancel').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  overlay.querySelector('#modal-confirm').addEventListener('click', async () => {
    const prices = {};
    ['EUR', 'USD', 'MAD'].forEach(cur => {
      const v = parseFloat(overlay.querySelector(`#p-price-${cur}`).value);
      if (!isNaN(v) && v > 0) prices[cur] = v;
    });
    const channelsData = {};
    ALL_CHANNELS.forEach(c => { channelsData[c] = overlay.querySelector(`[name="ch_${c}"]`).checked; });
    const payload = {
      name: overlay.querySelector('#p-name').value.trim(),
      description: overlay.querySelector('#p-desc').value.trim(),
      prices,
      channels: channelsData,
      max_conversations: parseInt(overlay.querySelector('#p-max-conv').value) || 500,
      max_users: parseInt(overlay.querySelector('#p-max-users').value) || 5,
      sort_order: parseInt(overlay.querySelector('#p-sort').value) || 0,
      is_active: true,
    };
    const { error } = isNew ? await Api.createPlan(payload) : await Api.updatePlan(plan.id, payload);
    if (error) toast(error, 'error');
    else { toast(isNew ? 'Plan créé' : 'Plan mis à jour', 'success'); close(); renderPlans(); }
  });
}

// ── Tenants view ──────────────────────────────────────────────────────────────

async function renderTenants() {
  if (!requireAuth()) return;
  mountShell('Gestion des tenants', '<div class="page-center"><div class="spinner"></div></div>');

  const [tenantsRes, plansRes] = await Promise.all([Api.tenants(), Api.plans()]);
  if (tenantsRes.error) { toast(tenantsRes.error, 'error'); return; }

  const tenants = tenantsRes.data?.items || [];
  const plans = plansRes.data?.items || [];

  const rows = tenants.map(t => {
    const planName = t.subscription?.plan?.name || '—';
    const subStatus = t.subscription?.status || '—';
    return `
      <tr>
        <td>
          <div style="font-weight:600">${t.name}</div>
          <div class="text-muted text-sm">${t.slug}</div>
        </td>
        <td>${t.user_count || 0}</td>
        <td>${_cap(planName)}</td>
        <td><span class="badge ${subStatus === 'active' ? 'badge-active' : 'badge-inactive'}">${subStatus}</span></td>
        <td><span class="badge ${t.is_active ? 'badge-active' : 'badge-inactive'}">${t.is_active ? 'Actif' : 'Bloqué'}</span></td>
        <td style="font-size:12px;color:var(--gray-500)">${new Date(t.created_at).toLocaleDateString('fr-FR')}</td>
        <td>
          <button class="btn btn-secondary btn-sm js-edit-tenant"
                  data-id="${t.id}" data-name="${t.name}"
                  data-active="${t.is_active}"
                  data-plan="${t.subscription?.plan?.id || ''}"
                  data-sub-status="${subStatus}">
            Gérer
          </button>
        </td>
      </tr>`;
  }).join('');

  document.getElementById('sa-view').innerHTML = `
    <div class="flex items-center justify-between mb-4">
      <div></div>
      <button class="btn btn-primary" id="btn-new-tenant">+ Nouveau tenant</button>
    </div>
    <div class="sa-card sa-table-wrap">
      <table>
        <thead><tr><th>Tenant</th><th>Utilisateurs</th><th>Plan</th><th>Abonnement</th><th>Accès</th><th>Créé le</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;color:var(--gray-500)">Aucun tenant</td></tr>'}</tbody>
      </table>
    </div>`;

  document.getElementById('btn-new-tenant').addEventListener('click', () => _openNewTenantModal(plans));

  document.querySelectorAll('.js-edit-tenant').forEach(btn => {
    const d = btn.dataset;
    btn.addEventListener('click', () => _openTenantModal(parseInt(d.id), d.name, d.active === 'true', d.plan, d.subStatus, plans));
  });
}

function _openTenantModal(id, name, isActive, currentPlanId, subStatus, plans) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;';

  const planOpts = [{ value: '', label: '— Aucun plan —' }, ...plans.map(p => ({ value: String(p.id), label: _cap(p.name) }))];
  const planSelect = planOpts.map(o => `<option value="${o.value}" ${String(currentPlanId) === o.value ? 'selected' : ''}>${o.label}</option>`).join('');
  const subOpts = ['active', 'suspended', 'cancelled'].map(s => `<option value="${s}" ${subStatus === s ? 'selected' : ''}>${s}</option>`).join('');

  overlay.innerHTML = `
    <div class="sa-card" style="width:100%;max-width:400px;">
      <div class="flex items-center justify-between mb-4">
        <div class="sa-card-title">Gérer — ${name}</div>
        <button class="btn btn-secondary btn-sm" id="t-close">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Accès plateforme</label>
        <select id="t-active" class="form-input">
          <option value="true"  ${isActive ? 'selected' : ''}>Actif</option>
          <option value="false" ${!isActive ? 'selected' : ''}>Bloqué / Banni</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Plan actif</label>
        <select id="t-plan" class="form-input">${planSelect}</select>
      </div>
      <div class="form-group">
        <label class="form-label">Statut abonnement</label>
        <select id="t-sub-status" class="form-input">${subOpts}</select>
      </div>
      <div class="flex" style="justify-content:flex-end;gap:8px;margin-top:8px">
        <button class="btn btn-secondary" id="t-cancel">Annuler</button>
        <button class="btn btn-primary" id="t-save">Enregistrer</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#t-close').addEventListener('click', close);
  overlay.querySelector('#t-cancel').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  overlay.querySelector('#t-save').addEventListener('click', async () => {
    const payload = {
      is_active: overlay.querySelector('#t-active').value === 'true',
      subscription_status: overlay.querySelector('#t-sub-status').value,
    };
    const planId = overlay.querySelector('#t-plan').value;
    if (planId) payload.plan_id = parseInt(planId);
    const { error } = await Api.updateTenant(id, payload);
    if (error) toast(error, 'error');
    else { toast('Tenant mis à jour', 'success'); close(); renderTenants(); }
  });
}

// ── New Tenant Modal ──────────────────────────────────────────────────────────

function _openNewTenantModal(plans) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;';

  const planOpts = plans.map(p => `<option value="${p.id}">${_cap(p.name)}</option>`).join('');

  overlay.innerHTML = `
    <div class="sa-card" style="width:100%;max-width:500px;max-height:90vh;overflow-y:auto;">
      <div class="flex items-center justify-between mb-4">
        <div class="sa-card-title">Nouveau Tenant</div>
        <button class="btn btn-secondary btn-sm" id="nt-close">✕</button>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Nom de l'entreprise</label>
          <input id="nt-name" class="form-input" placeholder="Acme Corp" />
        </div>
        <div class="form-group">
          <label class="form-label">Slug (URL)</label>
          <input id="nt-slug" class="form-input" placeholder="acme" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Plan initial</label>
        <select id="nt-plan" class="form-input">${planOpts}</select>
      </div>
      <div style="margin-top:16px;margin-bottom:8px;font-size:12px;font-weight:600;color:var(--gray-700)">Compte Administrateur</div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Email de connexion</label>
          <input id="nt-email" class="form-input" type="email" placeholder="admin@acme.com" />
        </div>
        <div class="form-group">
          <label class="form-label">Mot de passe provisoire</label>
          <input id="nt-pwd" class="form-input" type="text" placeholder="Pass1234!" />
        </div>
      </div>
      <div class="flex" style="justify-content:flex-end;gap:8px;margin-top:16px">
        <button class="btn btn-secondary" id="nt-cancel">Annuler</button>
        <button class="btn btn-primary" id="nt-save">Créer le tenant</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#nt-close').addEventListener('click', close);
  overlay.querySelector('#nt-cancel').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  overlay.querySelector('#nt-name').addEventListener('input', e => {
    overlay.querySelector('#nt-slug').value = e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  });

  overlay.querySelector('#nt-save').addEventListener('click', async () => {
    const payload = {
      name: overlay.querySelector('#nt-name').value.trim(),
      slug: overlay.querySelector('#nt-slug').value.trim(),
      admin_email: overlay.querySelector('#nt-email').value.trim(),
      admin_password: overlay.querySelector('#nt-pwd').value,
      plan_id: parseInt(overlay.querySelector('#nt-plan').value)
    };
    if (!payload.name || !payload.slug || !payload.admin_email || !payload.admin_password) {
      toast('Remplissez tous les champs', 'error'); return;
    }
    const { error } = await Api.createTenant(payload);
    if (error) toast(error, 'error');
    else { toast('Tenant et Administrateur créés !', 'success'); close(); renderTenants(); }
  });
}

// ── Payments view ─────────────────────────────────────────────────────────────

async function renderPayments() {
  if (!requireAuth()) return;
  mountShell('Fournisseurs de paiement', '<div class="page-center"><div class="spinner"></div></div>');
  const { data, error } = await Api.paymentProviders();
  if (error) { toast(error, 'error'); return; }

  const providers = data?.items || [];
  const listHTML = providers.map(p => `
    <div class="sa-card flex items-center justify-between" style="margin-bottom:8px">
      <div class="flex items-center gap-4">
        <div style="font-size:24px;width:40px;text-align:center">${p.name === 'stripe' ? '💳' : (p.name === 'cinetpay' ? '📱' : '🏦')}</div>
        <div>
          <div style="font-weight:600">${_cap(p.name)}</div>
          <div style="font-size:12px;color:var(--gray-500)">Priorité : ${p.priority}</div>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <span class="badge ${p.is_active ? 'badge-active' : 'badge-inactive'}">${p.is_active ? 'Actif' : 'Inactif'}</span>
        <button class="btn btn-secondary btn-sm js-conf-payment" data-name="${p.name}">Configurer</button>
      </div>
    </div>`).join('');

  document.getElementById('sa-view').innerHTML = `
    <div style="max-width:600px;margin:0 auto">
      <p style="color:var(--gray-500);margin-bottom:16px;">Configurez les clés API et activez les prestataires mondiaux (Stripe) et locaux (CinetPay, Monetbil) pour le checkout des abonnements.</p>
      ${listHTML}
    </div>`;

  document.querySelectorAll('.js-conf-payment').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = providers.find(x => x.name === btn.dataset.name);
      _openPaymentModal(p);
    });
  });
}

function _openPaymentModal(provider) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;';

  const cfg = provider.config || {};
  const configFields = Object.keys(cfg).map(k => `
    <div class="form-group">
      <label class="form-label">${_cap(k.replace('_', ' '))}</label>
      <input class="form-input js-cfg-input" data-key="${k}" value="${cfg[k]}" />
    </div>`).join('');

  overlay.innerHTML = `
    <div class="sa-card" style="width:100%;max-width:400px;">
      <div class="flex items-center justify-between mb-4">
        <div class="sa-card-title">${_cap(provider.name)}</div>
        <button class="btn btn-secondary btn-sm" id="pm-close">✕</button>
      </div>
      <div class="form-group">
        <label class="form-label">Statut</label>
        <select id="pm-active" class="form-input">
          <option value="true" ${provider.is_active ? 'selected' : ''}>Actif (Disponible au checkout)</option>
          <option value="false" ${!provider.is_active ? 'selected' : ''}>Inactif</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Ordre d'affichage (Priorité)</label>
        <input id="pm-priority" type="number" class="form-input" value="${provider.priority}" />
      </div>
      <div style="margin-top:16px;margin-bottom:8px;font-size:12px;font-weight:600;color:var(--gray-700)">Clés API</div>
      ${configFields}
      <div class="flex" style="justify-content:flex-end;gap:8px;margin-top:16px">
        <button class="btn btn-secondary" id="pm-cancel">Annuler</button>
        <button class="btn btn-primary" id="pm-save">Enregistrer</button>
      </div>
    </div>`;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#pm-close').addEventListener('click', close);
  overlay.querySelector('#pm-cancel').addEventListener('click', close);

  overlay.querySelector('#pm-save').addEventListener('click', async () => {
    const newCfg = {};
    overlay.querySelectorAll('.js-cfg-input').forEach(inp => { newCfg[inp.dataset.key] = inp.value.trim(); });

    const payload = {
      is_active: overlay.querySelector('#pm-active').value === 'true',
      priority: parseInt(overlay.querySelector('#pm-priority').value) || 0,
      config: newCfg
    };
    const { error } = await Api.updatePaymentProvider(provider.name, payload);
    if (error) toast(error, 'error');
    else { toast('Configuration enregistrée', 'success'); close(); renderPayments(); }
  });
}

// ── Utils ─────────────────────────────────────────────────────────────────────

function _cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

// ── Routes ────────────────────────────────────────────────────────────────────

route('/super-admin/login', renderLogin);
route('/super-admin/dashboard', renderDashboard);
route('/super-admin/plans', renderPlans);
route('/super-admin/tenants', renderTenants);
route('/super-admin/payments', renderPayments);
route('*', () => {
  const path = location.pathname;
  if (path === '/super-admin/' || path === '/super-admin') {
    navigate(_token ? '/super-admin/dashboard' : '/super-admin/login', true);
  } else {
    navigate(_token ? '/super-admin/dashboard' : '/super-admin/login', true);
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────

_dispatch(location.pathname);
