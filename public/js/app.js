// Shared helpers used by every page.
const $ = (sel, root = document) => root.querySelector(sel);
let currentUser = null;

async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await res.json(); } catch (e) { /* no body */ }
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDate(d, t) {
  const dt = new Date(`${d}T${t}`);
  if (isNaN(dt)) return `${d} ${t}`;
  return dt.toLocaleDateString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) +
    ' at ' + dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
function fmtStamp(iso) {
  return iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
}
function money(n) { return Number(n) === 0 ? 'Free' : '$' + Number(n).toFixed(2); }
function notice(el, msg, type = 'error') { el.className = 'notice ' + type; el.textContent = msg; el.hidden = false; }
function clearNotice(el) { el.hidden = true; el.textContent = ''; }

function seatStatus(e) {
  if (e.seats_left === 0) return { text: 'Full', cls: 'bad' };
  if (e.deadline_passed) return { text: 'Registration closed', cls: 'bad' };
  return { text: `${e.seats_left} of ${e.capacity} seats left`, cls: 'ok' };
}
function eventCard(e) {
  const s = seatStatus(e);
  const pct = Math.round((e.registered_count / e.capacity) * 100);
  return `<article class="card">
    <h3><a href="/event?id=${e.id}">${esc(e.title)}</a></h3>
    <p class="meta">${esc(fmtDate(e.event_date, e.event_time))}<br>${esc(e.venue)}</p>
    <div class="meter" aria-hidden="true"><span style="width:${pct}%"></span></div>
    <p class="row"><span class="tag ${s.cls}">${s.text}</span><strong>${money(e.fee)}</strong></p>
  </article>`;
}

// Loads the logged-in user and draws the nav. Pass { role } to protect a page.
async function init(opts = {}) {
  try { currentUser = (await api('/api/auth/me')).user; } catch (e) { currentUser = null; }
  if (opts.role && !currentUser) {
    location.href = '/login?next=' + encodeURIComponent(location.pathname + location.search);
    return null;
  }
  if (opts.role && currentUser.role !== opts.role && !(opts.role === 'organizer' && currentUser.role === 'admin')) { location.href = '/'; return null; }
  renderNav();
  return currentUser;
}

function renderNav() {
  const nav = $('#nav');
  const here = location.pathname;
  const link = (href, text) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${text}</a>`;
  let html = link('/events', 'Browse events');
  if (!currentUser) {
    html += link('/login', 'Log in') + link('/register', 'Sign up');
  } else {
    html += currentUser.role !== 'participant' ? link('/dashboard', 'Dashboard') : link('/my-registrations', 'My registrations');
    html += `<span class="who">${esc(currentUser.name)} <span class="role-badge ${currentUser.role}">${currentUser.role}</span></span><button class="small alt" id="logout" type="button">Log out</button>`;
  }
  nav.innerHTML = html;
  const out = $('#logout');
  if (out) out.addEventListener('click', async () => { await api('/api/auth/logout', 'POST'); location.href = '/'; });
}
