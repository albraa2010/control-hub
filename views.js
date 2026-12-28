'use strict';
/* ==========================================================================
   Control Hub v2 — شاشات التطبيقات: مركز التحكم، التقارير، التركيز،
   نوافذ الخدمات، والمتصفح الداخلي.
   ========================================================================== */
(function () {
  const CH = window.CH;
  const DB = window.CHDB;
  CH.Views = CH.Views || {};

  const svcIcon = (key, cls) => {
    const svc = CH.svc(key);
    const sys = CH.SYSTEM_DEFS.find(s => s.key === key);
    const color = svc ? svc.color : (sys ? sys.color : '#556');
    const glyph = svc ? svc.glyph : (sys ? sys.glyph : '?');
    return '<span class="app-icon glyph ' + (cls || '') + '" style="--c:' + color + '">' + CH.esc(glyph) + '</span>';
  };

  const pct = (used, limit) => {
    if (limit == null || !limit) return 0;
    return CH.clamp((used / (limit * 60)) * 100, 0, 100);
  };
  const barCls = p => p >= 100 ? 'full' : p >= 80 ? 'warn' : '';

  /* ============================ مركز التحكم ============================ */
  function last7() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const dk = CH.dateKey(d);
      out.push({ dk, date: d, secs: CH.totalOn(dk) + (i === 0 ? CH.state.services.reduce((a, s) => a + CH.activeSecs(s.key), 0) : 0) });
    }
    return out;
  }

  function weekChart() {
    const days = last7();
    const max = Math.max(60, ...days.map(d => d.secs));
    const W = 320, H = 130, pad = 18, bw = (W - pad * 2) / 7;
    const lang = CH.state.prefs.lang;
    const names = lang === 'en' ? CH.DAYS_EN_SHORT : CH.DAYS_AR_SHORT;
    let bars = '';
    days.forEach((d, i) => {
      const h = Math.max(2, (d.secs / max) * (H - 34));
      const x = pad + i * bw + bw * 0.16;
      const y = H - 22 - h;
      const isToday = i === 6;
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw * 0.68).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="4" fill="' + (isToday ? 'url(#gToday)' : 'rgba(140,160,255,.35)') + '"></rect>';
      bars += '<text x="' + (x + bw * 0.34).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + names[d.date.getDay()] + '</text>';
      if (d.secs > 0) bars += '<text x="' + (x + bw * 0.34).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle" style="fill:var(--text-dim)">' + Math.round(d.secs / 60) + '</text>';
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' +
      '<defs><linearGradient id="gToday" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6C8CFF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient></defs>' +
      bars + '</svg>';
  }

  CH.Views.control = {
    title: () => CH.t('controlCenter'),
    render() {
      const st = CH.state;
      const total = CH.totalToday();
      const shared = CH.sharedLimit();
      const left = shared == null ? null : Math.max(0, shared * 60 - total);
      const fn = CH.focusNow();
      const svcs = st.services.filter(s => s.enabled !== false);
      const rows = svcs.slice().sort((a, b) => CH.usedToday(b.key) - CH.usedToday(a.key));
      const most = rows.filter(r => CH.usedToday(r.key) > 0)[0];
      const weekTotal = last7().reduce((a, d) => a + d.secs, 0);

      return '<div class="view">' +
        '<div class="v-head"><div><div class="v-title">' + CH.t('controlCenter') + '</div>' +
          '<div class="v-sub">' + CH.t('today') + ' · ' + CH.fmtDate() + ' · ' + CH.t('storageNote') + '</div></div>' +
          '<div class="v-actions"><button class="btn sm" data-act="nav:reports">' + CH.t('reports') + '</button>' +
          '<button class="btn sm" data-act="nav:settings">' + CH.t('settings') + '</button></div></div>' +

        '<div class="kpis">' +
          '<div class="kpi"><div class="k-label">' + CH.t('totalToday') + '</div><div class="k-value">' + CH.fmtDur(total) + '</div>' +
            '<div class="k-sub">' + (shared == null ? CH.t('unlimited') : CH.t('limit') + ' ' + CH.fmtDur(shared * 60)) + '</div></div>' +
          '<div class="kpi"><div class="k-label">' + CH.t('remainingShared') + '</div><div class="k-value">' + (left == null ? '∞' : CH.fmtDur(left)) + '</div>' +
            '<div class="k-sub">' + (left == null ? CH.t('unlimited') : Math.round(pct(total, shared)) + '%') + '</div></div>' +
          '<div class="kpi"><div class="k-label">' + CH.t('mostUsed') + '</div><div class="k-value">' + (most ? CH.esc(CH.svcName(most)) : '—') + '</div>' +
            '<div class="k-sub">' + (most ? CH.fmtDurLong(CH.usedToday(most.key)) : CH.t('noData')) + '</div></div>' +
          '<div class="kpi"><div class="k-label">' + CH.t('focusNow') + '</div><div class="k-value">' + (fn ? CH.esc(CH.focusLabel(fn.schedule)) : '—') + '</div>' +
            '<div class="k-sub">' + (fn ? CH.t('endsIn') + ' ' + CH.fmtDur((fn.endAt - Date.now()) / 1000) : CH.t('noFocus')) + '</div></div>' +
        '</div>' +

        '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('perApp') + '</div>' +
          '<div class="card-sub">' + CH.t('used') + ' / ' + CH.t('limit') + '</div></div>' +
          '<div class="list">' + rows.map(s => {
            const used = CH.usedToday(s.key), lim = CH.limitOf(s);
            const p = pct(used, lim);
            const running = CH.isRunning(s.key);
            return '<div class="item">' + svcIcon(s.key) +
              '<div class="spread"><div class="row between"><div class="name">' + CH.esc(CH.svcName(s)) + (running ? ' <span class="pill acc">' + CH.t('sessionRunning') + '</span>' : '') + '</div>' +
              '<div class="meta mono">' + CH.fmtDur(used) + (lim == null ? ' / ∞' : ' / ' + lim + ' ' + CH.t('minutesShort')) + '</div></div>' +
              '<div class="bar ' + barCls(p) + '"><i style="width:' + p + '%"></i></div></div>' +
              '<button class="btn sm" data-act="dock:open" data-key="' + s.key + '">' + CH.t('open') + '</button></div>';
          }).join('') + '</div></div>' +

        '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('weeklySummary') + '</div>' +
          '<div class="card-sub">' + CH.t('totalWeek') + ': ' + CH.fmtDur(weekTotal) + '</div></div>' + weekChart() +
          '<div class="tiny center">' + CH.t('compareDays') + ' · ' + last7().map(d => CH.DAYS_AR_SHORT[d.date.getDay()] + ' ' + Math.round(d.secs / 60)).join(' · ') + '</div></div>' +

        '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('focusNow') + '</div>' +
          '<button class="btn sm" data-act="nav:focus">' + CH.t('focusTab') + '</button></div>' +
          (fn ? '<div class="row between"><div><div class="name">' + CH.esc(CH.focusLabel(fn.schedule)) + ' · ' + CH.t('activeNow') + '</div>' +
            '<div class="meta">' + CH.t('endsIn') + ' ' + CH.fmtDur((fn.endAt - Date.now()) / 1000) + ' · ' + CH.t('allowedApps') + ': ' +
            (fn.schedule.allowed && fn.schedule.allowed.length ? fn.schedule.allowed.map(k => CH.esc((CH.svc(k) && CH.svcName(CH.svc(k))) || k)).join('، ') : '—') + '</div></div>' +
            '<span class="pill ok">' + CH.t('activeNow') + '</span></div>'
            : '<div class="empty">' + CH.t('noFocus') + '</div>') +
        '</div>' +
      '</div>';
    }
  };

  /* =============================== التقارير =============================== */
  CH.Views.reports = { tab: 'day', title: () => CH.t('reports') };

  function daySessions(dk) {
    return CH.state.sessions.filter(s => CH.dateKey(new Date(s.started_at)) === dk);
  }
  function perAppFor(days) {
    const map = {};
    CH.state.services.forEach(s => { map[s.key] = { svc: s, secs: 0, sessions: 0 }; });
    days.forEach(dk => {
      const day = CH.state.usage[dk] || {};
      Object.keys(day).forEach(k => {
        if (!map[k]) map[k] = { svc: CH.svc(k) || { key: k, ar: k, en: k, color: '#556', glyph: '?' }, secs: 0, sessions: 0 };
        map[k].secs += day[k].secs || 0;
        map[k].sessions += day[k].opens || 0;
      });
    });
    if (days.indexOf(CH.dateKey()) !== -1) {
      CH.state.services.forEach(s => { map[s.key].secs += CH.activeSecs(s.key); });
    }
    return Object.keys(map).map(k => map[k]).filter(x => x.secs > 0).sort((a, b) => b.secs - a.secs);
  }

  function compareChart() {
    const today = CH.dateKey();
    const anyData = CH.state.services.some(s => CH.usedToday(s.key) > 0) || CH.totalOn(CH.dateKey(new Date(Date.now() - 864e5))) > 0;
    if (!anyData) return '<div class="empty">' + CH.t('noData') + '</div>';
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yk = CH.dateKey(y);
    const rows = CH.state.services.filter(s => s.enabled !== false);
    const max = Math.max(60, ...rows.map(s => Math.max(CH.dayRec(s.key, today).secs, CH.dayRec(s.key, yk).secs)));
    const H = 140, W = 330, pad = 16, rowH = (H - 24) / Math.max(1, rows.length);
    let out = '';
    rows.forEach((s, i) => {
      const t = CH.dayRec(s.key, today).secs, yy = CH.dayRec(s.key, yk).secs;
      const yPos = 8 + i * rowH;
      const wT = (t / max) * (W - 110), wY = (yy / max) * (W - 110);
      out += '<text x="' + (W - 4) + '" y="' + (yPos + 9) + '" text-anchor="end">' + CH.esc(CH.svcName(s).slice(0, 8)) + '</text>';
      out += '<rect x="' + (W - 108 - wY) + '" y="' + (yPos + 1) + '" width="' + Math.max(1, wY) + '" height="6" rx="3" fill="rgba(140,160,255,.30)"></rect>';
      out += '<rect x="' + (W - 108 - wT) + '" y="' + (yPos + 9) + '" width="' + Math.max(1, wT) + '" height="6" rx="3" fill="#6C8CFF"></rect>';
    });
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' + out + '</svg>' +
      '<div class="row" style="gap:14px;margin-top:6px"><span class="pill acc">' + CH.t('today') + '</span><span class="pill">' + CH.t('yesterday') + '</span></div>';
  }

  function sessionsTable(list) {
    if (!list.length) return '<div class="empty">' + CH.t('noData') + '</div>';
    return '<table class="tbl"><thead><tr><th>' + CH.t('appCol') + '</th><th>' + CH.t('startCol') + '</th><th>' + CH.t('endCol') + '</th><th>' + CH.t('durationCol') + '</th><th>' + CH.t('kindCol') + '</th></tr></thead><tbody>' +
      list.slice(0, 40).map(s => {
        const svc = CH.svc(s.service_key);
        return '<tr><td>' + CH.esc(svc ? CH.svcName(svc) : s.service_key) + '</td>' +
          '<td class="mono">' + CH.fmtTime(s.started_at) + '</td>' +
          '<td class="mono">' + (s.ended_at ? CH.fmtTime(s.ended_at) : '—') + '</td>' +
          '<td class="mono">' + CH.fmtDur(s.seconds || 0) + '</td>' +
          '<td>' + (s.kind === 'external' ? CH.t('external') : CH.t('embedded')) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  CH.Views.reports.render = function () {
    const tab = CH.Views.reports.tab;
    const today = CH.dateKey();
    let days = [];
    if (tab === 'day') days = [today];
    else { for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(CH.dateKey(d)); } }
    const rows = perAppFor(days);
    const total = rows.reduce((a, r) => a + r.secs, 0);
    const sessions = CH.state.sessions.filter(s => days.indexOf(CH.dateKey(new Date(s.started_at))) !== -1);

    return '<div class="view">' +
      '<div class="v-head"><div><div class="v-title">' + CH.t('reports') + '</div>' +
        '<div class="v-sub">' + (tab === 'day' ? CH.t('today') + ' · ' + CH.fmtDate() : CH.t('week') + ' · ' + days.length + ' ' + CH.t('days')) + '</div></div>' +
        '<div class="v-actions"><div class="seg">' +
          '<button data-act="rep:tab" data-v="day" class="' + (tab === 'day' ? 'on' : '') + '">' + CH.t('today') + '</button>' +
          '<button data-act="rep:tab" data-v="week" class="' + (tab === 'week' ? 'on' : '') + '">' + CH.t('week') + '</button>' +
        '</div><button class="btn sm" data-act="rep:csv">CSV</button></div></div>' +

      '<div class="kpis">' +
        '<div class="kpi"><div class="k-label">' + (tab === 'day' ? CH.t('totalToday') : CH.t('totalWeek')) + '</div><div class="k-value">' + CH.fmtDur(total) + '</div></div>' +
        '<div class="kpi"><div class="k-label">' + CH.t('sessionsCount') + '</div><div class="k-value">' + sessions.length + '</div></div>' +
        '<div class="kpi"><div class="k-label">' + CH.t('avgPerDay') + '</div><div class="k-value">' + CH.fmtDur(days.length ? total / days.length : 0) + '</div></div>' +
        '<div class="kpi"><div class="k-label">' + CH.t('mostUsed') + '</div><div class="k-value">' + (rows[0] ? CH.esc(CH.svcName(rows[0].svc)) : '—') + '</div>' +
          '<div class="k-sub">' + (rows[0] ? CH.fmtDurLong(rows[0].secs) : CH.t('noData')) + '</div></div>' +
      '</div>' +

      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('perApp') + '</div>' +
        '<div class="card-sub">' + (tab === 'day' ? CH.t('today') : CH.t('week')) + '</div></div>' +
        (rows.length ? '<table class="tbl"><thead><tr><th>' + CH.t('appCol') + '</th><th>' + CH.t('durationCol') + '</th><th>' + CH.t('sessionsCount') + '</th><th></th></tr></thead><tbody>' +
          rows.map(r => '<tr><td>' + CH.esc(CH.svcName(r.svc)) + '</td><td class="mono">' + CH.fmtDur(r.secs) + '</td><td class="mono">' + r.sessions + '</td>' +
            '<td style="width:38%"><div class="bar"><i style="width:' + (total ? Math.round(r.secs / total * 100) : 0) + '%"></i></div></td></tr>').join('') +
          '</tbody></table>' : '<div class="empty">' + CH.t('noData') + '</div>') + '</div>' +

      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('compareDays') + '</div>' +
        '<div class="card-sub">' + CH.t('today') + ' vs ' + CH.t('yesterday') + '</div></div>' + compareChart() + '</div>' +

      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('sessionsLog') + '</div>' +
        '<div class="card-sub">' + sessions.length + '</div></div>' + sessionsTable(sessions) + '</div>' +
    '</div>';
  };

  CH.action('rep:tab', el => { CH.Views.reports.tab = el.dataset.v; CH.Desktop.refresh('reports'); });
  CH.action('rep:csv', () => {
    const rows = [['service', 'day', 'seconds', 'opens']];
    Object.keys(CH.state.usage).forEach(dk => {
      Object.keys(CH.state.usage[dk]).forEach(k => {
        rows.push([k, dk, CH.state.usage[dk][k].secs || 0, CH.state.usage[dk][k].opens || 0]);
      });
    });
    CH.state.sessions.forEach(s => rows.push(['session:' + s.service_key, CH.dateKey(new Date(s.started_at)), s.seconds || 0, s.kind || '']));
    const csv = rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'control-hub-report-' + CH.dateKey() + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });

  /* =============================== التركيز =============================== */
  CH.Views.focus = {
    title: () => CH.t('focus'),
    render() {
      const fn = CH.focusNow();
      const next = CH.nextFocus();
      const lang = CH.state.prefs.lang;
      const svcs = CH.state.services.filter(s => s.enabled !== false);

      return '<div class="view">' +
        '<div class="v-head"><div><div class="v-title">' + CH.t('focus') + '</div>' +
          '<div class="v-sub">' + (fn ? CH.esc(CH.focusLabel(fn.schedule)) + ' · ' + CH.t('endsIn') + ' ' + CH.fmtDur((fn.endAt - Date.now()) / 1000)
            : next ? CH.t('startsIn') + ' ' + CH.fmtDur((next.at - Date.now()) / 1000) + ' · ' + CH.esc(CH.focusLabel(next.schedule)) : CH.t('noFocus')) + '</div></div>' +
          '<div class="v-actions"><button class="btn sm primary" data-act="focus:add">' + CH.t('addSchedule') + '</button></div></div>' +

        (fn ? '<div class="card" style="border-color:rgba(108,140,255,.4)"><div class="row between">' +
          '<div><div class="name">◐ ' + CH.esc(CH.focusLabel(fn.schedule)) + '</div><div class="meta">' + CH.t('allowedApps') + ': ' +
          (fn.schedule.allowed.length ? fn.schedule.allowed.map(k => CH.esc((CH.svc(k) && CH.svcName(CH.svc(k))) || k)).join('، ') : '—') + '</div></div>' +
          '<div class="center"><div class="k-value mono">' + CH.fmtDur((fn.endAt - Date.now()) / 1000) + '</div><div class="tiny">' + CH.t('endsIn') + '</div></div>' +
          '</div></div>' : '') +

        CH.state.focus.map(f => {
          return '<div class="card"><div class="card-head">' +
            '<div class="row" style="gap:8px"><div class="switch ' + (f.enabled ? 'on' : '') + '" data-act="focus:toggle" data-id="' + f.id + '"></div>' +
            '<div class="name">' + CH.esc(CH.focusLabel(f)) + ' <span class="pill">' + CH.t('kind' + f.kind.charAt(0).toUpperCase() + f.kind.slice(1)) + '</span></div></div>' +
            '<button class="btn sm danger" data-act="focus:del" data-id="' + f.id + '">' + CH.t('deleteSchedule') + '</button></div>' +

            '<div class="row" style="gap:8px;flex-wrap:wrap">' +
              '<div class="field" style="margin:0;flex:1;min-width:110px"><label>' + CH.t('from') + '</label>' +
                '<input class="input" type="time" value="' + CH.hm(f.start) + '" data-change="focus:start" data-id="' + f.id + '"></div>' +
              '<div class="field" style="margin:0;flex:1;min-width:110px"><label>' + CH.t('to') + '</label>' +
                '<input class="input" type="time" value="' + CH.hm(f.end) + '" data-change="focus:end" data-id="' + f.id + '"></div>' +
            '</div>' +
            '<div class="field" style="margin-top:8px"><label>' + CH.t('days') + '</label><div class="row" style="gap:4px;flex-wrap:wrap">' +
              CH.DAYS_AR.map((d, i) => '<button class="btn sm ' + (f.days.indexOf(i) !== -1 ? 'primary' : '') + '" data-act="focus:day" data-id="' + f.id + '" data-day="' + i + '">' +
                (lang === 'en' ? CH.DAYS_EN_SHORT[i] : CH.DAYS_AR_SHORT[i]) + '</button>').join('') + '</div></div>' +
            '<div class="field" style="margin:0"><label>' + CH.t('allowedApps') + '</label><div class="row" style="gap:4px;flex-wrap:wrap">' +
              '<button class="btn sm ' + (f.allowed.length === 0 ? 'primary' : '') + '" data-act="focus:allow" data-id="' + f.id + '" data-key="*">' + CH.t('focusAll') + '</button>' +
              svcs.map(s => '<button class="btn sm ' + (f.allowed.indexOf(s.key) !== -1 ? 'primary' : '') + '" data-act="focus:allow" data-id="' + f.id + '" data-key="' + s.key + '">' + CH.esc(CH.svcName(s)) + '</button>').join('') +
            '</div><div class="hint">' + CH.t('focusAll') + ' = مفيش تطبيق مسموح. اختار التطبيقات اللي مسموحة أثناء الوضع.</div></div>' +
          '</div>';
        }).join('') +
      '</div>';
    }
  };

  const fById = id => CH.state.focus.find(f => f.id === id);
  CH.action('focus:add', () => {
    CH.state.focus.push({ id: CH.uid('f'), kind: 'custom', days: [0, 1, 2, 3, 4], start: '15:00', end: '17:00', allowed: [], enabled: false });
    CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
  });
  CH.action('focus:del', el => {
    CH.state.focus = CH.state.focus.filter(f => f.id !== el.dataset.id);
    CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
  });
  CH.action('focus:toggle', el => {
    const f = fById(el.dataset.id); if (!f) return;
    f.enabled = !f.enabled; CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
    CH.notify('focus', CH.t('focusNow'), CH.focusLabel(f) + (f.enabled ? ' · ' + CH.t('activeNow') : ' · ' + CH.t('close')));
  });
  CH.action('focus:day', el => {
    const f = fById(el.dataset.id); if (!f) return;
    const d = Number(el.dataset.day);
    const i = f.days.indexOf(d);
    if (i === -1) f.days.push(d); else f.days.splice(i, 1);
    CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
  });
  CH.action('focus:allow', el => {
    const f = fById(el.dataset.id); if (!f) return;
    const k = el.dataset.key;
    if (k === '*') f.allowed = [];
    else {
      const i = f.allowed.indexOf(k);
      if (i === -1) f.allowed.push(k); else f.allowed.splice(i, 1);
    }
    CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const id = el.dataset.id;
    const f = fById(id);
    if (!f) return;
    if (el.dataset.change === 'focus:start') f.start = el.value;
    if (el.dataset.change === 'focus:end') f.end = el.value;
    CH.save(); CH.Desktop.refresh('focus'); CH.scheduleSync('focus');
  });

  /* ============================ نوافذ الخدمات ============================ */
  function embedPill(svc) {
    if (svc.embed === 'supported') return '<span class="pill ok">' + CH.t('embedSupported') + '</span>';
    if (svc.embed === 'limited') return '<span class="pill warn">' + CH.t('embedLimited') + '</span>';
    return '<span class="pill bad">' + CH.t('embedExternal') + '</span>';
  }

  function serviceView(key) {
    return {
      title: () => CH.svcName(CH.svc(key) || { ar: key, en: key }),
      render() {
        const svc = CH.svc(key);
        if (!svc) return '<div class="view"><div class="empty">' + CH.t('error') + '</div></div>';
        const used = CH.usedToday(key), lim = CH.limitOf(svc);
        const running = CH.active.get(key);
        const fn = CH.focusNow();
        const allowed = !fn || fn.schedule.allowed.indexOf(key) !== -1 || fn.schedule.allowed.indexOf('*') !== -1;

        return '<div class="svc">' +
          '<div class="svc-top">' + svcIcon(key) +
            '<div class="spread"><div class="svc-name">' + CH.esc(CH.svcName(svc)) + '</div>' +
            '<div class="svc-url">' + CH.esc(svc.url || '—') + '</div></div>' + embedPill(svc) + '</div>' +

          '<div class="svc-stats">' +
            '<div class="svc-stat"><div class="l">' + CH.t('used') + '</div><div class="v">' + CH.fmtDur(used) + '</div></div>' +
            '<div class="svc-stat"><div class="l">' + CH.t('limit') + '</div><div class="v">' + (lim == null ? '∞' : lim + ' ' + CH.t('minutesShort')) + '</div></div>' +
            '<div class="svc-stat"><div class="l">' + CH.t('remaining') + '</div><div class="v">' + (lim == null ? '∞' : CH.fmtDur(Math.max(0, lim * 60 - used))) + '</div></div>' +
            '<div class="svc-stat"><div class="l">' + CH.t('grace') + '</div><div class="v">' + (svc.grace || 0) + ' ' + CH.t('minutesShort') + '</div></div>' +
          '</div>' +

          '<div class="svc-note">' +
            (svc.embed === 'external'
              ? '<b>' + CH.t('embedExternal') + '.</b> ' + CH.t('externalNote')
              : '<b>' + CH.t('embedSupported') + '.</b> ' + CH.t('embedInsideNote')) +
          '</div>' +

          (allowed ? '' : '<div class="err">' + CH.t('blockedFocus') + (fn ? ' · ' + CH.esc(CH.focusLabel(fn.schedule)) : '') + '</div>') +

          '<div class="row" style="gap:8px;flex-wrap:wrap">' +
            (svc.embed === 'external'
              ? '<button class="btn primary" data-act="svc:openExt" data-key="' + key + '">' + (running ? '↗ ' + CH.t('sessionRunning') : '↗ ' + CH.t('openExternal')) + '</button>'
              : '<button class="btn primary" data-act="svc:embed" data-key="' + key + '">' + CH.t('openInside') + '</button>') +
            (running ? '<button class="btn danger" data-act="svc:end" data-key="' + key + '">' + CH.t('endSession') + '</button>' : '') +
            '<button class="btn ghost" data-act="svc:limits" data-key="' + key + '">' + CH.t('limit') + '</button>' +
          '</div>' +

          (running ? '<div class="card tight"><div class="row between"><div><div class="name">' + CH.t('sessionRunning') + '</div>' +
            '<div class="meta">' + (running.external ? CH.t('sessionExternalNote') : CH.t('embedded')) + '</div></div>' +
            '<div class="k-value mono" data-live-timer="' + key + '">' + CH.fmtDur(running.secs) + '</div></div></div>' : '') +

          '<div class="tiny">' + CH.t('limitsSavedNote') + '</div>' +
        '</div>';
      },
      mount(el) {
        const t = el.querySelector('[data-live-timer]');
        if (!t) return;
        const id = setInterval(() => {
          const s = CH.active.get(key);
          if (!s || !document.body.contains(t)) { clearInterval(id); return; }
          t.textContent = CH.fmtDur(s.secs);
        }, 1000);
      }
    };
  }

  CH.SERVICE_DEFS.forEach(d => { CH.Views[d.key] = serviceView(d.key); });

  CH.action('svc:openExt', el => {
    const key = el.dataset.key, svc = CH.svc(key);
    const g = CH.gate(key);
    if (!g.ok) { CH.Desktop.open(key); return; }
    const w = window.open(svc.url, 'chapp_' + key, 'width=1280,height=860,noopener=0');
    if (!w) { CH.Desktop.toast('المتصفح منع النافذة — اسمح بالنوافذ المنبثقة للموقع ده.', 'warn'); return; }
    CH.startSession(key, { external: true, win: w });
    CH.Desktop.toast(CH.t('sessionRunning') + ' · ' + CH.svcName(svc));
    CH.Desktop.refresh(key);
  });
  CH.action('svc:end', el => { CH.endSession(el.dataset.key, 'manual'); CH.Desktop.refresh(el.dataset.key); });
  CH.action('svc:embed', el => {
    const key = el.dataset.key;
    CH.startSession(key, { external: false });
    CH.Desktop.refresh(key);
    CH.Desktop.toast(CH.t('sessionRunning'));
  });
  CH.action('svc:limits', el => {
    CH.Views.settings.tab = 'limits';
    CH.Desktop.open('settings');
    setTimeout(() => {
      const row = document.querySelector('[data-svc-row="' + el.dataset.key + '"]');
      if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  });

  /* ============================ المتصفح الداخلي ============================ */
  const BLOCKED_HOSTS = ['facebook.com', 'instagram.com', 'tiktok.com', 'whatsapp.com', 'telegram.org', 'x.com', 'twitter.com', 'youtube.com', 'google.com', 'netflix.com', 'discord.com'];
  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  CH.Views.browser = {
    title: () => CH.t('browserHome'),
    render() {
      const cur = CH.Views.browser.url || '';
      return '<div class="brw">' +
        '<div class="brw-bar">' +
          '<button class="btn sm" data-act="brw:home">⌂</button>' +
          '<input id="brwUrl" placeholder="' + CH.t('browserUrl') + '" value="' + CH.esc(cur) + '">' +
          '<button class="btn sm primary" data-act="brw:go">' + CH.t('go') + '</button>' +
        '</div>' +
        '<div class="brw-body" id="brwBody">' + (cur ? '' : browserHome()) + '</div>' +
        (CH.isRunning('browser') ? '' : '<div style="padding:8px;border-top:1px solid var(--line)"><button class="btn sm primary" data-act="brw:start">' + CH.t('startSession') + '</button></div>') +
      '</div>';
    },
    mount(el) {
      const cur = CH.Views.browser.url;
      if (cur) loadUrl(cur, el);
      const inp = el.querySelector('#brwUrl');
      if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') { CH.Views.browser.url = inp.value; CH.Desktop.refresh('browser'); } });
    }
  };

  function browserHome() {
    const links = ['https://www.wikipedia.org', 'https://ar.wikipedia.org', 'https://www.openstreetmap.org', 'https://developer.mozilla.org'];
    return '<div class="brw-home"><div class="v-title">' + CH.t('browserHome') + '</div>' +
      '<div class="tiny" style="margin-top:6px">' + CH.t('browserNote') + '</div>' +
      '<div class="brw-links">' + links.map(l => '<button class="btn sm" data-act="brw:go-url" data-url="' + l + '">' + hostOf(l) + '</button>').join('') + '</div></div>';
  }

  function loadUrl(url, root) {
    root = root || document;
    const body = root.querySelector('#brwBody');
    if (!body) return;
    const full = /^https?:\/\//i.test(url) ? url : 'https://' + url;
    const host = hostOf(full);
    const blocked = BLOCKED_HOSTS.some(h => host === h || host.endsWith('.' + h));
    if (blocked) {
      body.innerHTML = '<div class="svc-fallback"><div style="font-size:26px">⛔</div><b>' + CH.t('blockedSiteTitle') + '</b>' +
        '<div>' + CH.esc(host) + ' بيمنع العرض جوه إطار (X-Frame-Options / CSP). الوقت اللي هتقضيه بره Control Hub مش بيتحسب ومش بنقدر نشوفه.</div>' +
        '<a class="btn sm" href="' + CH.esc(full) + '" target="_blank" rel="noopener">' + CH.t('openExternal') + '</a></div>';
      return;
    }
    body.innerHTML = '<iframe src="' + CH.esc(full) + '" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe>' +
      '<div class="svc-fallback" id="brwFallback" style="display:none"><div style="font-size:26px">⛔</div><b>' + CH.t('blockedSiteTitle') + '</b>' +
      '<div>' + CH.esc(host) + ' مش راضي يفتح جوه نافذة.</div>' +
      '<a class="btn sm" href="' + CH.esc(full) + '" target="_blank" rel="noopener">' + CH.t('openExternal') + '</a></div>';
    const iframe = body.querySelector('iframe');
    let loaded = false;
    iframe.addEventListener('load', () => { loaded = true; });
    setTimeout(() => {
      if (!loaded) { const f = body.querySelector('#brwFallback'); if (f) f.style.display = 'flex'; }
    }, 6000);
  }

  CH.action('brw:home', () => { CH.Views.browser.url = ''; CH.Desktop.refresh('browser'); });
  CH.action('brw:go', () => {
    const inp = document.getElementById('brwUrl');
    if (!inp) return;
    CH.Views.browser.url = inp.value.trim();
    CH.Desktop.refresh('browser');
  });
  CH.action('brw:go-url', el => { CH.Views.browser.url = el.dataset.url; CH.Desktop.refresh('browser'); });
  CH.action('brw:start', () => {
    if (!CH.isRunning('browser')) CH.startSession('browser', { external: false });
    CH.Desktop.refresh('browser');
  });
})();
