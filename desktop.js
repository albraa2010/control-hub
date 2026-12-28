'use strict';
/* ==========================================================================
   Control Hub v2 — سطح المكتب: النوافذ، الدوك، قائمة التطبيقات، الإشعارات،
   الإعدادات السريعة، الساعة، وحالة الاتصال.
   ========================================================================== */
(function () {
  const CH = window.CH;
  const DB = window.CHDB;

  const wins = new Map();   // key -> {key, el, body, minimized, maximized, prev, z, blocked}
  let zTop = 40;
  let cascade = 0;

  const DESK = () => document.querySelector('.desk');

  /* ------------------------------ toast --------------------------------- */
  function toast(text, kind) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind === 'warn' ? 'warn' : kind === 'bad' ? 'bad' : '');
    el.textContent = text;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 3200);
  }

  /* ------------------------------ windows ------------------------------- */
  function viewFor(key) {
    return (CH.Views && CH.Views[key]) || null;
  }

  function titleFor(key) {
    const v = viewFor(key);
    if (v && v.title) return v.title();
    const svc = CH.svc(key);
    return svc ? CH.svcName(svc) : key;
  }

  function iconHTML(key, size) {
    const svc = CH.svc(key);
    const sys = CH.SYSTEM_DEFS.find(s => s.key === key);
    const color = svc ? svc.color : (sys ? sys.color : '#556');
    const glyph = svc ? svc.glyph : (sys ? sys.glyph : '?');
    return '<span class="app-icon glyph" style="--c:' + color + '" aria-hidden="true">' + CH.esc(glyph) + '</span>';
  }

  function createWindow(key) {
    const el = document.createElement('div');
    el.className = 'win';
    el.dataset.key = key;
    el.style.zIndex = ++zTop;

    const n = cascade++ % 6;
    const vw = window.innerWidth, vh = window.innerHeight;
    const isMobile = vw < 760;
    let w = Math.min(880, vw - 120), h = Math.min(620, vh - 190);
    if (key === 'browser') { w = Math.min(980, vw - 100); h = Math.min(660, vh - 170); }
    let x = Math.max(12, (vw - w) / 2 + (n - 2) * 26);
    let y = Math.max(50, 56 + n * 22);
    if (!isMobile) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; }
    else { el.classList.add('max'); el.style.left = '0'; el.style.top = '0'; el.style.width = '100%'; el.style.height = '100%'; }
    el.style.zIndex = ++zTop;

    el.innerHTML =
      '<div class="win-head" data-drag="1">' +
        iconHTML(key) +
        '<div class="win-title">' + CH.esc(titleFor(key)) + '</div>' +
        '<div class="win-tools">' +
          '<button class="win-btn" data-act="win:min" data-key="' + key + '" title="' + CH.t('minimize') + '" aria-label="' + CH.t('minimize') + '">–</button>' +
          '<button class="win-btn" data-act="win:max" data-key="' + key + '" title="' + CH.t('maximize') + '" aria-label="' + CH.t('maximize') + '">▢</button>' +
          '<button class="win-btn close" data-act="win:close" data-key="' + key + '" title="' + CH.t('close') + '" aria-label="' + CH.t('close') + '">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="win-body" data-body="1"></div>' +
      '<div class="win-resize se" data-rs="se"></div>' +
      '<div class="win-resize sw" data-rs="sw"></div>' +
      '<div class="win-resize e" data-rs="e"></div>' +
      '<div class="win-resize w" data-rs="w"></div>' +
      '<div class="win-resize s" data-rs="s"></div>';

    document.getElementById('winLayer').appendChild(el);
    const rec = { key, el, body: el.querySelector('[data-body]'), minimized: false, maximized: !!isMobile, prev: null, z: ++zTop, blocked: false, mobile: !!isMobile };
    wins.set(key, rec);
    if (!isMobile) bindDrag(rec);
    el.addEventListener('pointerdown', () => focus(key), true);
    return rec;
  }

  function focus(key) {
    const rec = wins.get(key);
    if (!rec) return;
    rec.el.style.zIndex = ++zTop;
    rec.z = zTop;
    if (rec.minimized) restore(key);
    renderDock();
  }

  function bindDrag(rec) {
    const head = rec.el.querySelector('[data-drag]');
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      if (rec.maximized) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = rec.el.getBoundingClientRect();
      const sx = e.clientX, sy = e.clientY, ox = r.left, oy = r.top;
      try { head.setPointerCapture(e.pointerId); } catch (err) {}
      const move = ev => {
        const nx = CH.clamp(ox + (ev.clientX - sx), -r.width + 80, window.innerWidth - 80);
        const ny = CH.clamp(oy + (ev.clientY - sy), 40, window.innerHeight - 60);
        rec.el.style.left = nx + 'px';
        rec.el.style.top = ny + 'px';
      };
      const up = () => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up);
    });

    rec.el.querySelectorAll('[data-rs]').forEach(h => {
      h.addEventListener('pointerdown', e => {
        if (rec.maximized || rec.mobile || window.innerWidth < 768) return;
        e.stopPropagation();
        const dir = h.dataset.rs;
        const r = rec.el.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY;
        try { h.setPointerCapture(e.pointerId); } catch (err) {}
        const move = ev => {
          const dx = ev.clientX - sx, dy = ev.clientY - sy;
          let w = r.width, hgt = r.height, l = r.left, t = r.top;
          if (dir.indexOf('e') !== -1) { w = Math.max(280, r.width - dx); l = r.left + (r.width - w); }
          if (dir.indexOf('w') !== -1) { w = Math.max(280, r.width + dx); }
          if (dir.indexOf('s') !== -1) { hgt = Math.max(200, r.height + dy); }
          rec.el.style.width = w + 'px';
          rec.el.style.height = hgt + 'px';
          rec.el.style.left = l + 'px';
          rec.el.style.top = t + 'px';
        };
        const up = () => { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); };
        h.addEventListener('pointermove', move);
        h.addEventListener('pointerup', up);
      });
    });
  }

  function setMax(rec) {
    if (rec.mobile) return;
    if (!rec.maximized) {
      rec.prev = { left: rec.el.style.left, top: rec.el.style.top, width: rec.el.style.width, height: rec.el.style.height };
      rec.el.classList.add('max');
      rec.el.style.left = '0'; rec.el.style.top = '0'; rec.el.style.width = '100%'; rec.el.style.height = '100%';
      rec.maximized = true;
    } else {
      rec.el.classList.remove('max');
      if (rec.prev) Object.assign(rec.el.style, rec.prev);
      rec.maximized = false;
    }
  }

  function minimize(key) {
    const rec = wins.get(key); if (!rec) return;
    rec.minimized = true; rec.el.classList.add('min'); renderDock();
  }
  function restore(key) {
    const rec = wins.get(key); if (!rec) return;
    rec.minimized = false; rec.el.classList.remove('min'); focus(key); renderDock();
  }

  function closeWindow(key) {
    const rec = wins.get(key); if (!rec) return;
    if (CH.isRunning(key)) {
      const s = CH.active.get(key);
      if (s && s.win && !s.win.closed) { try { s.win.close(); } catch (e) {} }
      CH.endSession(key, 'closed');
    }
    rec.el.remove(); wins.delete(key); renderDock();
  }

  /* --------------------------- open / render ---------------------------- */
  function open(key, opts) {
    opts = opts || {};
    if (!CH.isSystem(key)) {
      const gate = CH.gate(key);
      if (!gate.ok && !opts.force) {
        openBlocked(key, gate);
        return;
      }
    }
    let rec = wins.get(key);
    if (!rec) rec = createWindow(key);
    rec.blocked = false;
    renderInto(key);
    focus(key);
    renderDock();
    return rec;
  }

  function openBlocked(key, gate) {
    let rec = wins.get(key);
    if (!rec) rec = createWindow(key);
    rec.blocked = true;
    const svc = CH.svc(key);
    const reasonMap = {
      appLimit: CH.t('blockedAppLimit'), sharedLimit: CH.t('blockedSharedLimit'),
      focus: CH.t('blockedFocus') + (gate.focus ? ' · ' + CH.focusLabel(gate.focus.schedule) : ''),
      window: CH.t('blockedWindow'), disabled: CH.t('blockedTitle')
    };
    const reason = reasonMap[gate.reason] || CH.t('blockedTitle');
    const until = gate.nextAt ? new Date(gate.nextAt) : null;
    rec.body.innerHTML =
      '<div class="block">' +
        '<div class="b-icon">⏳</div>' +
        '<div class="b-title">' + CH.esc(reason) + '</div>' +
        (until ? '<div class="b-time">' + CH.esc(CH.fmtClock(until)) + '</div><div class="tiny">' + CH.t('nextAllowed') + ' · ' + CH.esc(CH.fmtDate(until)) + '</div>' : '') +
        '<div class="b-text">' + CH.esc(CH.svcName(svc || { ar: key, en: key })) + ' مش هيفتح جوه Control Hub لحد ما الوقت ده. ' +
        'الحد اليومي: ' + (CH.limitOf(svc) == null ? CH.t('unlimited') : CH.limitOf(svc) + ' ' + CH.t('minutesShort')) + ' · ' +
        CH.t('used') + ': ' + CH.fmtDurLong(CH.usedToday(key)) + '</div>' +
        '<div class="b-actions">' +
          '<button class="btn" data-act="win:close" data-key="' + key + '">' + CH.t('close') + '</button>' +
          '<button class="btn ghost" data-act="nav:settings">' + CH.t('openSettings') + '</button>' +
        '</div>' +
      '</div>';
    focus(key);
    renderDock();
    CH.logRestriction(key, gate.reason, gate.nextAt);
    CH.notify('warn', CH.esc(CH.svcName(svc || { ar: key, en: key })) + ' — ' + reason, CH.t('nextAllowed') + (until ? ': ' + CH.fmtClock(until) : ''));
  }

  function renderInto(key) {
    const rec = wins.get(key);
    if (!rec) return;
    const v = viewFor(key);
    if (v && v.render) {
      rec.body.innerHTML = v.render();
      if (v.mount) { try { v.mount(rec.body); } catch (e) { console.error(e); } }
    } else {
      rec.body.innerHTML = '<div class="view"><div class="empty">' + CH.t('error') + '</div></div>';
    }
  }

  function refresh(key) {
    const rec = wins.get(key);
    if (!rec) return;
    if (rec.blocked) { const g = CH.gate(key); if (!g.ok) { openBlocked(key, g); return; } rec.blocked = false; }
    renderInto(key);
  }

  CH.Desktop = {
    open, close: closeWindow, focus, minimize, restore, setMax, refresh, toast,
    windows: wins,
    refreshAll: () => wins.forEach((rec, key) => { if (!rec.blocked) refresh(key); }),
    iconHTML
  };

  /* ------------------------------ panels -------------------------------- */
  function togglePanel(id) {
    const p = document.getElementById(id);
    if (!p) return;
    const openNow = p.classList.contains('open');
    ['panelStart', 'panelNotif', 'panelQuick'].forEach(x => { const el = document.getElementById(x); if (el) el.classList.remove('open'); });
    if (!openNow) p.classList.add('open');
  }
  function closePanels() {
    ['panelStart', 'panelNotif', 'panelQuick'].forEach(x => { const el = document.getElementById(x); if (el) el.classList.remove('open'); });
  }

  /* ------------------------------ dock ---------------------------------- */
  function pinnedKeys() {
    return CH.state.services.filter(s => s.enabled !== false).map(s => s.key);
  }
  function renderDock() {
    const dock = document.getElementById('dock');
    if (!dock) return;
    const running = Array.from(wins.keys());
    const pinned = pinnedKeys();
    const items = [];
    pinned.forEach(k => items.push({ key: k, pinned: true }));
    if (window.innerWidth >= 768) {
      ['control', 'reports', 'focus', 'settings'].forEach(k => { if (running.indexOf(k) !== -1 && items.every(i => i.key !== k)) items.push({ key: k, pinned: false }); });
    }

    dock.innerHTML =
      '<button class="dock-start" data-act="panel:start" title="' + CH.t('start') + '" aria-label="' + CH.t('start') + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="7" cy="7" r="2.4"/><circle cx="17" cy="7" r="2.4"/><circle cx="7" cy="17" r="2.4"/><circle cx="17" cy="17" r="2.4"/></svg>' +
      '</button><div class="dock-sep"></div>' +
      items.map(i => {
        const rec = wins.get(i.key);
        return '<button class="dock-item" data-act="dock:open" data-key="' + i.key + '" title="' + CH.esc(titleFor(i.key)) + '">' +
          iconHTML(i.key) + (rec ? '<span class="run"></span>' : '') + '</button>';
      }).join('');
  }

  /* ------------------------------ start --------------------------------- */
  function renderStart() {
    const p = document.getElementById('panelStart');
    if (!p) return;
    const q = (CH._startQuery || '').trim().toLowerCase();
    const all = CH.state.services.filter(s => s.enabled !== false).map(s => ({ key: s.key, name: CH.svcName(s), color: s.color, glyph: s.glyph, sub: '' }))
      .concat(CH.SYSTEM_DEFS.map(s => ({ key: s.key, name: CH.state.prefs.lang === 'en' ? s.en : s.ar, color: s.color, glyph: s.glyph, sub: '' })));
    const list = all.filter(a => !q || a.name.toLowerCase().indexOf(q) !== -1 || a.key.indexOf(q) !== -1);
    const user = DB.user;
    p.innerHTML =
      '<div class="search"><span style="color:var(--text-faint)">⌕</span><input id="startSearch" placeholder="' + CH.t('searchApps') + '" value="' + CH.esc(CH._startQuery || '') + '"></div>' +
      '<div class="panel-head"><div class="panel-title">' + CH.t('apps') + '</div><div class="panel-sub">' + list.length + '</div></div>' +
      (list.length ? '<div class="app-grid">' + list.map(a =>
        '<button class="app-tile" data-act="dock:open" data-key="' + a.key + '">' +
          '<span class="app-icon glyph" style="--c:' + a.color + '">' + CH.esc(a.glyph) + '</span><span>' + CH.esc(a.name) + '</span>' +
        '</button>').join('') + '</div>' : '<div class="empty">' + CH.t('noData') + '</div>') +
      '<div class="divider"></div>' +
      '<div class="row between">' +
        '<button class="btn ghost sm" data-act="nav:account">' + (user ? CH.esc(user.email || CH.t('account')) : CH.t('localMode')) + '</button>' +
        '<div class="row" style="gap:6px">' +
          '<button class="btn sm" data-act="nav:control">' + CH.t('controlCenter') + '</button>' +
          '<button class="btn sm" data-act="nav:settings">' + CH.t('settings') + '</button>' +
        '</div>' +
      '</div>';
    const inp = p.querySelector('#startSearch');
    if (inp) {
      inp.addEventListener('input', () => { CH._startQuery = inp.value; renderStart(); const i2 = p.querySelector('#startSearch'); if (i2) { i2.focus(); i2.setSelectionRange(i2.value.length, i2.value.length); } });
    }
  }

  /* --------------------------- notifications ---------------------------- */
  function renderNotif() {
    const p = document.getElementById('panelNotif');
    if (!p) return;
    const list = CH.state.notifications || [];
    const unread = list.filter(n => !n.read).length;
    p.innerHTML =
      '<div class="panel-head"><div><div class="panel-title">' + CH.t('notifications') + '</div>' +
      '<div class="panel-sub">' + (unread ? unread + ' ' + CH.t('unreadCount') : '') + '</div></div>' +
      '<button class="btn ghost sm" data-act="notif:read">' + CH.t('markAllRead') + '</button></div>' +
      (list.length ? list.slice(0, 40).map(n =>
        '<div class="notif ' + (n.read ? '' : 'unread') + '">' +
          '<div class="n-icon">' + (n.kind === 'warn' ? '⏳' : n.kind === 'bad' ? '⚠' : n.kind === 'focus' ? '◐' : '•') + '</div>' +
          '<div class="n-body"><div class="n-title">' + CH.esc(n.title) + '</div><div class="n-text">' + CH.esc(n.text || '') + '</div>' +
          '<div class="n-time">' + CH.fmtClock(new Date(n.at)) + ' · ' + CH.fmtDate(new Date(n.at)) + '</div></div>' +
        '</div>').join('') : '<div class="empty">' + CH.t('noNotifications') + '</div>');
  }

  /* --------------------------- quick settings --------------------------- */
  function renderQuick() {
    const p = document.getElementById('panelQuick');
    if (!p) return;
    const st = CH.state;
    const fn = CH.focusNow();
    const net = navigator.onLine;
    p.innerHTML =
      '<div class="panel-head"><div class="panel-title">' + CH.t('quickSettings') + '</div>' +
        '<span class="pill ' + (net ? 'ok' : 'bad') + '">' + (net ? CH.t('online') : CH.t('offline')) + '</span></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('theme') + '</div></div>' +
        '<div class="seg"><button data-act="pref:theme" data-v="dark" class="' + (st.prefs.theme === 'dark' ? 'on' : '') + '">' + CH.t('dark') + '</button>' +
        '<button data-act="pref:theme" data-v="light" class="' + (st.prefs.theme === 'light' ? 'on' : '') + '">' + CH.t('light') + '</button></div></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('language') + '</div></div>' +
        '<div class="seg"><button data-act="pref:lang" data-v="ar" class="' + (st.prefs.lang === 'ar' ? 'on' : '') + '">عربي</button>' +
        '<button data-act="pref:lang" data-v="en" class="' + (st.prefs.lang === 'en' ? 'on' : '') + '">EN</button></div></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('wallpaper') + '</div><div class="qs-hint">' + CH.t('wallpaperPresets') + '</div></div>' +
        '<div class="row" style="gap:5px">' + CH.wallpapers.map(w =>
          '<button data-act="pref:wall" data-v="' + w.id + '" title="' + w.id + '" style="width:22px;height:22px;border-radius:7px;border:1px solid var(--line-strong);background:' + CH.wallpaperCss(w, CH.state.prefs.theme).replace(/"/g, "'") + ';cursor:pointer"></button>').join('') + '</div></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('focusNow') + '</div>' +
        '<div class="qs-hint">' + (fn ? CH.esc(CH.focusLabel(fn.schedule)) + ' · ' + CH.t('endsIn') + ' ' + CH.fmtDur((fn.endAt - Date.now()) / 1000) : CH.t('noFocus')) + '</div></div>' +
        '<button class="btn sm" data-act="nav:focus">' + CH.t('openSettings') + '</button></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('account') + '</div>' +
        '<div class="qs-hint">' + (DB.user ? CH.esc(DB.user.email) : CH.t('localMode')) + '</div></div>' +
        '<button class="btn sm" data-act="nav:account">' + (DB.user ? CH.t('account') : CH.t('signIn')) + '</button></div>' +
      '<div class="qs-row"><div><div class="qs-label">' + CH.t('totalToday') + '</div>' +
        '<div class="qs-hint">' + CH.t('used') + ' ' + CH.fmtDurLong(CH.totalToday()) + ' · ' + CH.t('remainingShared') + ' ' + (CH.sharedLimit() == null ? CH.t('unlimited') : CH.fmtDurLong(Math.max(0, CH.sharedLimit() * 60 - CH.totalToday()))) + '</div></div></div>';
  }

  /* ------------------------------ topbar -------------------------------- */
  function renderTopbar() {
    const bar = document.getElementById('topbar');
    if (!bar) return;
    const st = CH.state;
    const fn = CH.focusNow();
    const unread = (st.notifications || []).filter(n => !n.read).length;
    const net = navigator.onLine;
    const syncTxt = (!DB.ready || !DB.user) ? CH.t('localMode')
      : (st.sync.status === 'syncing' ? CH.t('syncing') : st.sync.status === 'pending' ? CH.t('pendingSync') : CH.t('synced'));
    bar.innerHTML =
      '<div class="tb-group">' +
        '<button class="tb-item" data-act="panel:start"><b style="color:var(--accent)">◈</b> Control Hub</button>' +
        '<button class="tb-item opt" data-act="nav:control">' + CH.t('controlCenter') + '</button>' +
        '<button class="tb-item opt" data-act="nav:reports">' + CH.t('reports') + '</button>' +
      '</div>' +
      '<div class="tb-group">' +
        (fn ? '<button class="tb-item focus-on" data-act="nav:focus">◐ ' + CH.esc(CH.focusLabel(fn.schedule)) + ' · ' + CH.fmtDur((fn.endAt - Date.now()) / 1000) + '</button>' : '') +
        '<button class="tb-item opt" data-act="nav:sync"><span class="dot ' + (net ? '' : 'off') + '"></span>' + CH.esc(syncTxt) + '</button>' +
        '<button class="tb-item" data-act="panel:notif" title="' + CH.t('notifications') + '">🔔' + (unread ? '<span class="badge">' + unread + '</span>' : '') + '</button>' +
        '<button class="tb-item" data-act="panel:quick" title="' + CH.t('quickSettings') + '">⚙</button>' +
        '<button class="tb-item clock" data-act="nav:control">' + CH.fmtClock() + '<span style="color:var(--text-dim);font-weight:600"> · ' + CH.fmtDate() + '</span></button>' +
      '</div>';
  }

  /* --------------------------- desktop icons ---------------------------- */
  function renderIcons() {
    const host = document.getElementById('deskIcons');
    if (!host) return;
    const items = CH.state.services.filter(s => s.enabled !== false).map(s => ({ key: s.key, name: CH.svcName(s), color: s.color, glyph: s.glyph }))
      .concat(CH.SYSTEM_DEFS.filter(s => s.key !== 'settings').map(s => ({ key: s.key, name: CH.state.prefs.lang === 'en' ? s.en : s.ar, color: s.color, glyph: s.glyph })));
    host.innerHTML = items.map(a =>
      '<button class="desk-icon" data-act="dock:open" data-key="' + a.key + '">' +
        '<span class="app-icon glyph" style="--c:' + a.color + '">' + CH.esc(a.glyph) + '</span><span>' + CH.esc(a.name) + '</span>' +
      '</button>').join('');
  }

  /* ------------------------------- mount -------------------------------- */
  function mount() {
    const shell = document.getElementById('shell');
    shell.innerHTML =
      '<div class="desk">' +
        '<div id="deskIcons" class="desk-icons"></div>' +
      '</div>' +
      '<div id="topbar" class="topbar"></div>' +
      '<div class="dock-wrap"><div id="dock" class="dock"></div></div>' +
      '<div id="panelStart" class="panel panel-start"></div>' +
      '<div id="panelNotif" class="panel panel-notif"></div>' +
      '<div id="panelQuick" class="panel panel-quick"></div>';
    CH.paintWallpaper(DESK());
    renderIcons(); renderTopbar(); renderDock(); renderStart(); renderNotif(); renderQuick();

    setInterval(() => { renderTopbar(); }, 10000);
    setInterval(() => { const q = document.getElementById('panelQuick'); if (q && q.classList.contains('open')) renderQuick(); }, 10000);

    // إعادة الرسم عند التغيير
    CH.on('change', () => { renderIcons(); renderDock(); renderStart(); });
    CH.on('notifications', () => { renderNotif(); renderTopbar(); });
    CH.on('prefs', () => { renderIcons(); renderTopbar(); renderStart(); renderQuick(); });
    CH.on('sync', renderTopbar);
    CH.on('tick', () => { const q = document.getElementById('panelQuick'); if (q && q.classList.contains('open')) renderQuick(); });
    CH.on('limit', payload => {
      if (!payload || !payload.key) return;
      closeWindow(payload.key);
      openBlocked(payload.key, payload.gate);
      toast(CH.t('blockedTitle'), 'warn');
    });
    CH.on('session', () => { wins.forEach((rec, key) => { if (!CH.isSystem(key) && !rec.blocked) refresh(key); }); renderDock(); });

    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('.panel') && !e.target.closest('[data-act^="panel:"]')) closePanels();
    });
  }

  /* ------------------------------ actions ------------------------------- */
  CH.action('panel:start', () => { togglePanel('panelStart'); renderStart(); });
  CH.action('panel:notif', () => { togglePanel('panelNotif'); renderNotif(); });
  CH.action('panel:quick', () => { togglePanel('panelQuick'); renderQuick(); });
  CH.action('win:close', el => { closeWindow(el.dataset.key); });
  CH.action('win:min', el => { minimize(el.dataset.key); });
  CH.action('win:max', el => { const r = wins.get(el.dataset.key); if (r) setMax(r); });
  CH.action('dock:open', el => { closePanels(); open(el.dataset.key); });
  CH.action('nav:control', () => { closePanels(); open('control'); });
  CH.action('nav:reports', () => { closePanels(); open('reports'); });
  CH.action('nav:focus', () => { closePanels(); open('focus'); });
  CH.action('nav:settings', () => { closePanels(); open('settings'); });
  CH.action('nav:account', () => { closePanels(); CH.Views.settings.tab = 'account'; open('settings'); });
  CH.action('nav:sync', () => { closePanels(); CH.Views.settings.tab = 'account'; open('settings'); });
  CH.action('notif:read', () => {
    CH.state.notifications.forEach(n => { n.read = true; });
    CH.save(true); renderNotif(); renderTopbar();
  });
  CH.action('pref:theme', el => {
    CH.state.prefs.theme = el.dataset.v; CH.applyPrefs(); CH.save(true);
    CH.scheduleSync('prefs'); renderQuick(); renderTopbar();
  });
  CH.action('pref:lang', el => {
    CH.state.prefs.lang = el.dataset.v; CH.applyPrefs(); CH.save(true);
    CH.scheduleSync('prefs'); renderQuick(); renderTopbar(); CH.Desktop.refreshAll();
  });
  CH.action('pref:wall', el => {
    CH.state.prefs.wallpaper = { type: 'preset', value: el.dataset.v };
    CH.applyPrefs(); CH.save(true); CH.scheduleSync('prefs'); renderQuick();
  });

  /* --------------------------- global delegation ------------------------ */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act.indexOf('panel:') === 0) { CH.run(act, el, e); return; }
    e.preventDefault();
    CH.run(act, el, e);
  });

  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    CH.run('form:' + f.dataset.form, f, e);
  });

  /* ---------------------- عزل النص اللاتيني (bidi) ----------------------- */
  const LATIN = /[A-Za-z][A-Za-z0-9@._:\/\-]*(?:[ \u00A0]+[A-Za-z][A-Za-z0-9@._:\/\-]*)*/g;
  const BIDI_SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, OPTION: 1, BDI: 1, CODE: 1, PRE: 1 };

  function isolateBidi(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      const v = n.nodeValue;
      if (!v || !/[A-Za-z]/.test(v)) continue;
      const p = n.parentElement;
      if (!p || BIDI_SKIP[p.tagName]) continue;
      nodes.push(n);
    }
    nodes.forEach(node => {
      const text = node.nodeValue;
      let m, last = 0, frag = null;
      LATIN.lastIndex = 0;
      while ((m = LATIN.exec(text))) {
        if (!frag) frag = document.createDocumentFragment();
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const b = document.createElement('bdi');
        b.textContent = m[0];
        frag.appendChild(b);
        last = m.index + m[0].length;
      }
      if (!frag) return;
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  CH.isolateBidi = isolateBidi;
  CH.bidiWatch = function () {
    ['#shell', '#winLayer', '#toastRoot'].forEach(sel => {
      const el = document.querySelector(sel);
      if (!el || el.__bidiWatched) return;
      el.__bidiWatched = true;
      isolateBidi(el);
      let queued = false;
      new MutationObserver(() => {
        if (queued) return;
        queued = true;
        setTimeout(() => { queued = false; isolateBidi(el); }, 60);
      }).observe(el, { childList: true, subtree: true, characterData: true });
    });
  };

  /* ------------------------------- boot --------------------------------- */
  CH.boot = async function () {
    CH.load();
    mount();
    CH.bidiWatch();
    const bootEl = document.getElementById('boot');
    if (bootEl) { bootEl.classList.add('hide'); setTimeout(() => bootEl.remove(), 500); }
    setInterval(CH.tick, 1000);

    CH.state.sessions.forEach(s => {
      if (!s.ended_at && s.started_at && Date.now() - new Date(s.started_at).getTime() > 120000) {
        s.ended_at = new Date(new Date(s.started_at).getTime() + (s.duration_sec || 0) * 1000).toISOString();
      }
    });

    if (!CH.state.prefs.introSeen) {
      CH.state.prefs.introSeen = true;
      CH.save(true);
      setTimeout(() => open('control'), 300);
    } else {
      open('control');
    }

    window.addEventListener('beforeunload', () => { Array.from(CH.active.keys()).forEach(k => CH.endSession(k)); CH.save(true); });
    window.addEventListener('online', () => { renderTopbar(); toast(CH.t('online')); });
    window.addEventListener('offline', () => { renderTopbar(); toast(CH.t('offline'), 'warn'); });

    DB.init().then(async res => {
      if (!res || !res.ok) { CH.state.sync.status = 'local'; CH.emit('sync'); return; }
      if (DB.user) {
        CH.state.user = { id: DB.user.id, email: DB.user.email };
        await CH.pullWorkspace();
        await DB.registerDevice(CH.state.device);
        CH.Desktop.refreshAll();
        CH.emit('change');
      }
      DB.onAuth(async (event, user) => {
        if (user) {
          CH.state.user = { id: user.id, email: user.email };
          await CH.pullWorkspace();
          await DB.registerDevice(CH.state.device);
          CH.save(true);
          CH.Desktop.refreshAll();
          CH.emit('change');
        } else {
          CH.state.user = null;
          CH.save(true);
          CH.Desktop.refreshAll();
        }
      });
    }).catch(e => { console.error('db init', e); CH.state.sync.status = 'local'; CH.emit('sync'); });
  };

  window.addEventListener('resize', () => {
    const nowMobile = window.innerWidth < 768;
    wins.forEach(rec => {
      if (nowMobile && !rec.maximized) { rec.prev = { left: rec.el.style.left, top: rec.el.style.top, width: rec.el.style.width, height: rec.el.style.height }; setMax(rec); }
      if (!nowMobile && rec.mobile && rec.maximized) { /* يفضل مكبّر لحد ما المستخدم يصغّره */ }
      rec.mobile = nowMobile;
      if (rec.maximized) return;
      const r = rec.el.getBoundingClientRect();
      if (r.right > window.innerWidth) rec.el.style.left = Math.max(8, window.innerWidth - r.width - 8) + 'px';
      if (r.bottom > window.innerHeight) rec.el.style.top = Math.max(44, window.innerHeight - r.height - 70) + 'px';
    });
  });
})();
