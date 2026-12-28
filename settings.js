'use strict';
/* ==========================================================================
   Control Hub v2 — نافذة الإعدادات: الحساب، الحدود، الشكل، البيانات، حول.
   ========================================================================== */
(function () {
  const CH = window.CH;
  const DB = window.CHDB;

  const S = CH.Views.settings = { tab: 'account', authMode: 'login', busy: false, msg: null, err: null };

  const svcIcon = key => {
    const svc = CH.svc(key);
    return '<span class="app-icon glyph" style="--c:' + (svc ? svc.color : '#556') + '">' + CH.esc(svc ? svc.glyph : '?') + '</span>';
  };

  /* ================================ الحساب ================================ */
  function accountTab() {
    const cfg = window.CH_CONFIG || {};
    const stored = (() => { try { return JSON.parse(localStorage.getItem('controlhub.cfg') || '{}'); } catch (e) { return {}; } })();
    const url = stored.url || cfg.url || '';
    const key = stored.anonKey || cfg.anonKey || '';

    if (!DB.configured) {
      return '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('notConfigured') + '</div>' +
        '<span class="pill warn">' + CH.t('localMode') + '</span></div>' +
        '<div class="card-sub" style="margin-bottom:10px">' + CH.t('configureHint') + '</div>' +
        '<form data-form="cfg">' +
          '<div class="field"><label>' + CH.t('urlLabel') + '</label><input class="input" name="url" placeholder="https://xxxx.supabase.co" value="' + CH.esc(url) + '" dir="ltr"></div>' +
          '<div class="field"><label>' + CH.t('anonLabel') + '</label><input class="input" name="anonKey" placeholder="eyJhbGciOi…" value="' + CH.esc(key) + '" dir="ltr"></div>' +
          '<div class="hint">المفتاح ده عام (anon) وبيتحمّل في المتصفح بطبيعته. ممنوع تحط service_role هنا.</div>' +
          '<button class="btn primary" type="submit">' + CH.t('saveConfig') + '</button>' +
        '</form></div>';
    }

    if (!DB.user) {
      const mode = S.authMode;
      return '<div class="card">' +
        '<div class="tabs">' +
          '<button data-act="auth:mode" data-v="login" class="' + (mode === 'login' ? 'on' : '') + '">' + CH.t('signIn') + '</button>' +
          '<button data-act="auth:mode" data-v="signup" class="' + (mode === 'signup' ? 'on' : '') + '">' + CH.t('signUp') + '</button>' +
          '<button data-act="auth:mode" data-v="reset" class="' + (mode === 'reset' ? 'on' : '') + '">' + CH.t('resetTitle') + '</button>' +
        '</div>' +
        (S.err ? '<div class="err">' + CH.esc(S.err) + '</div>' : '') +
        (S.msg ? '<div class="okmsg">' + CH.esc(S.msg) + '</div>' : '') +
        (mode === 'login' ? '<form data-form="login">' +
          '<div class="field"><label>' + CH.t('email') + '</label><input class="input" name="email" type="email" required dir="ltr" autocomplete="email"></div>' +
          '<div class="field"><label>' + CH.t('password') + '</label><input class="input" name="password" type="password" required autocomplete="current-password"></div>' +
          '<button class="btn primary" type="submit" ' + (S.busy ? 'disabled' : '') + '>' + (S.busy ? CH.t('loading') : CH.t('signIn')) + '</button>' +
          '<button type="button" class="linkbtn" style="margin-inline-start:10px" data-act="auth:mode" data-v="reset">' + CH.t('forgot') + '</button>' +
        '</form>' : '') +
        (mode === 'signup' ? '<form data-form="signup">' +
          '<div class="field"><label>' + CH.t('displayName') + '</label><input class="input" name="name" autocomplete="name"></div>' +
          '<div class="field"><label>' + CH.t('email') + '</label><input class="input" name="email" type="email" required dir="ltr" autocomplete="email"></div>' +
          '<div class="field"><label>' + CH.t('password') + '</label><input class="input" name="password" type="password" required minlength="6" autocomplete="new-password"></div>' +
          '<div class="field"><label>' + CH.t('confirmPassword') + '</label><input class="input" name="confirm" type="password" required minlength="6" autocomplete="new-password"></div>' +
          '<button class="btn primary" type="submit" ' + (S.busy ? 'disabled' : '') + '>' + (S.busy ? CH.t('loading') : CH.t('createAccount')) + '</button>' +
        '</form>' : '') +
        (mode === 'reset' ? '<form data-form="reset">' +
          '<div class="field"><label>' + CH.t('email') + '</label><input class="input" name="email" type="email" required dir="ltr"></div>' +
          '<button class="btn primary" type="submit" ' + (S.busy ? 'disabled' : '') + '>' + CH.t('resetTitle') + '</button>' +
        '</form>' : '') +
        '<div class="hint" style="margin-top:10px">' + CH.t('authNeeded') + '</div>' +
      '</div>' +
      '<div class="card tight"><div class="card-title">' + CH.t('localMode') + '</div>' +
        '<div class="tiny" style="margin-top:4px">' + CH.t('localNote') + '</div></div>';
    }

    const u = DB.user;
    return '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('account') + '</div><span class="pill ok">' + CH.t('cloudOn') + '</span></div>' +
      '<div class="row between" style="padding:6px 0"><div class="name" dir="ltr">' + CH.esc(u.email || '') + '</div>' +
      '<button class="btn sm danger" data-act="auth:signout">' + CH.t('signOut') + '</button></div>' +
      '<div class="divider"></div>' +
      '<div class="row between"><div><div class="name">' + CH.t('deviceLabel') + '</div><div class="meta">' + CH.esc(CH.state.device.label) + '</div></div>' +
        '<div class="name mono">' + CH.esc(CH.state.device.id.slice(0, 8)) + '</div></div>' +
      '<div class="row between" style="margin-top:8px"><div><div class="name">' + CH.t('lastSync') + '</div>' +
        '<div class="meta">' + (CH.state.sync.lastAt ? CH.fmtClock(new Date(CH.state.sync.lastAt)) : '—') + '</div></div>' +
        '<div class="name">' + (CH.state.sync.status === 'ok' ? CH.t('synced') : CH.state.sync.status === 'pending' ? CH.t('pendingSync') : CH.t('syncing')) + '</div></div>' +
      '<div class="row between" style="margin-top:8px"><div class="name">' + CH.t('queue') + '</div><div class="name mono">' + DB.pendingWrites() + '</div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn sm primary" data-act="sync:now">' + CH.t('refresh') + '</button>' +
        '<button class="btn sm" data-act="sync:flush">' + CH.t('syncing') + '</button></div></div>' +

      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('newPassword') + '</div></div>' +
      (S.err ? '<div class="err">' + CH.esc(S.err) + '</div>' : '') +
      (S.msg ? '<div class="okmsg">' + CH.esc(S.msg) + '</div>' : '') +
      '<form data-form="newpass"><div class="field"><label>' + CH.t('newPassword') + '</label>' +
      '<input class="input" name="password" type="password" minlength="6" required autocomplete="new-password"></div>' +
      '<button class="btn" type="submit" ' + (S.busy ? 'disabled' : '') + '>' + CH.t('save') + '</button></form></div>';
  }

  /* ================================ الحدود ================================ */
  function limitsTab() {
    const st = CH.state;
    const dt = CH.dayType();
    return '<div class="view">' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('sharedLimit') + '</div>' +
        '<div class="card-sub">' + CH.t('dayType') + ': ' + (dt === 'holiday' ? CH.t('holidayDay') : CH.t('studyDay')) + ' · ' +
        CH.t('totalToday') + ': ' + CH.fmtDur(CH.totalToday()) + '</div></div>' +
        '<div class="row" style="gap:10px;flex-wrap:wrap">' +
          '<div class="field" style="margin:0;flex:1;min-width:150px"><label>' + CH.t('sharedStudy') + '</label>' +
            '<input class="input" type="number" min="0" step="5" value="' + (st.limits.study == null ? '' : st.limits.study) + '" data-change="lim:study" placeholder="' + CH.t('noLimitPlaceholder') + '"></div>' +
          '<div class="field" style="margin:0;flex:1;min-width:150px"><label>' + CH.t('sharedHoliday') + '</label>' +
            '<input class="input" type="number" min="0" step="5" value="' + (st.limits.holiday == null ? '' : st.limits.holiday) + '" data-change="lim:holiday" placeholder="' + CH.t('noLimitPlaceholder') + '"></div>' +
          '<div class="field" style="margin:0;flex:0 0 110px"><label>' + CH.t('grace') + '</label>' +
            '<input class="input" type="number" min="0" max="30" step="1" value="' + (st.limits.grace || 0) + '" data-change="lim:grace"></div>' +
        '</div><div class="hint">' + CH.t('limitsSavedNote') + ' ' + CH.t('localOnlyNote') + '</div></div>' +

      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('perApp') + '</div>' +
        '<div class="card-sub">' + CH.t('minutesShort') + ' · ' + CH.t('grace') + '</div></div>' +
        st.services.map(s => {
          const used = CH.usedToday(s.key), lim = CH.limitOf(s);
          const p = lim ? CH.clamp(used / (lim * 60) * 100, 0, 100) : 0;
          return '<div class="item" data-svc-row="' + s.key + '" style="align-items:flex-start;flex-wrap:wrap">' + svcIcon(s.key) +
            '<div class="spread"><div class="row between"><div class="name">' + CH.esc(CH.svcName(s)) + '</div>' +
            '<div class="meta mono">' + CH.fmtDur(used) + ' / ' + (lim == null ? '∞' : lim + ' ' + CH.t('minutesShort')) + '</div></div>' +
            '<div class="bar ' + (p >= 100 ? 'full' : p >= 80 ? 'warn' : '') + '"><i style="width:' + p + '%"></i></div>' +
            '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">' +
              '<input class="input" style="width:96px;height:30px" type="number" min="0" step="5" value="' + (s.limit == null ? '' : s.limit) + '" data-change="lim:app" data-key="' + s.key + '" placeholder="∞">' +
              '<input class="input" style="width:80px;height:30px" type="number" min="0" max="30" value="' + (s.grace || 0) + '" data-change="lim:graceApp" data-key="' + s.key + '" title="' + CH.t('grace') + '">' +
              '<button class="btn sm" data-act="win:open-svc" data-key="' + s.key + '">' + CH.t('open') + '</button>' +
              (s.local ? '<span class="pill">' + CH.t('localOnlyNote') + '</span>' : '') +
            '</div></div></div>';
        }).join('') + '</div>' +
    '</div>';
  }

  /* ================================ الشكل ================================ */
  function appearanceTab() {
    const st = CH.state;
    return '<div class="view">' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('theme') + '</div></div>' +
        '<div class="seg"><button data-act="pref:theme" data-v="dark" class="' + (st.prefs.theme === 'dark' ? 'on' : '') + '">' + CH.t('dark') + '</button>' +
        '<button data-act="pref:theme" data-v="light" class="' + (st.prefs.theme === 'light' ? 'on' : '') + '">' + CH.t('light') + '</button></div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('language') + '</div></div>' +
        '<div class="seg"><button data-act="pref:lang" data-v="ar" class="' + (st.prefs.lang === 'ar' ? 'on' : '') + '">العربية</button>' +
        '<button data-act="pref:lang" data-v="en" class="' + (st.prefs.lang === 'en' ? 'on' : '') + '">English</button></div>' +
        '<div class="hint">العربي RTL افتراضي، والإنجليزي بيقلب الاتجاه LTR تلقائيًا.</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('wallpaper') + '</div></div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' + CH.wallpapers.map(w =>
          '<button data-act="pref:wall" data-v="' + w.id + '" style="width:74px;height:46px;border-radius:10px;border:1px solid var(--line-strong);background:' + CH.wallpaperCss(w, CH.state.prefs.theme).replace(/"/g, "'") + ';cursor:pointer"></button>').join('') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
          '<input class="input" id="wallUrl" placeholder="' + CH.t('pasteUrl') + '" style="flex:1;min-width:160px" dir="ltr">' +
          '<button class="btn sm" data-act="wall:url">' + CH.t('customImage') + '</button>' +
          '<label class="btn sm" style="cursor:pointer">' + CH.t('chooseFile') + '<input type="file" accept="image/*" id="wallFile" style="display:none"></label>' +
          '<button class="btn sm ghost" data-act="pref:wall" data-v="aurora">' + CH.t('wallpaperReset') + '</button>' +
        '</div></div>' +
    '</div>';
  }

  /* ================================ البيانات ================================ */
  function dataTab() {
    return '<div class="view">' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('dataTab') + '</div>' +
        '<span class="pill">' + CH.t('deviceLabel') + ': ' + CH.esc(CH.state.device.label) + '</span></div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          '<button class="btn sm" data-act="data:export">' + CH.t('exportData') + '</button>' +
          '<label class="btn sm" style="cursor:pointer">' + CH.t('importData') + '<input type="file" accept="application/json" id="importFile" style="display:none"></label>' +
          '<button class="btn sm danger" data-act="data:clear">' + CH.t('clearData') + '</button>' +
        '</div>' +
        '<div class="hint">التصدير بيطلع ملف JSON فيه الخدمات والحدود وأوضاع التركيز والجلسات. الاستيراد بيستبدل بيانات الجهاز.</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('sync') + '</div></div>' +
        '<div class="row between"><div class="name">' + CH.t('account') + '</div><div class="meta">' + (DB.user ? CH.esc(DB.user.email) : CH.t('localMode')) + '</div></div>' +
        '<div class="row between" style="margin-top:6px"><div class="name">' + CH.t('queue') + '</div><div class="meta mono">' + DB.pendingWrites() + '</div></div>' +
        '<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" data-act="sync:now">' + CH.t('refresh') + '</button></div></div>' +
    '</div>';
  }

  /* ================================= حول ================================= */
  const EMBED_ROWS = [
    ['Facebook', 'external', 'X-Frame-Options: DENY'],
    ['Instagram', 'external', 'X-Frame-Options: DENY'],
    ['TikTok', 'external', 'X-Frame-Options: SAMEORIGIN + CSP frame-ancestors'],
    ['WhatsApp Web', 'external', 'X-Frame-Options: DENY'],
    ['Telegram Web', 'external', 'X-Frame-Options: DENY'],
    ['X', 'external', 'X-Frame-Options: SAMEORIGIN + CSP frame-ancestors'],
    ['متصفح داخلي', 'supported', 'حسب سياسة كل موقع']
  ];
  function aboutTab() {
    return '<div class="view">' +
      '<div class="card"><div class="row" style="gap:10px"><span class="app-icon glyph" style="--c:#6C8CFF;width:44px;height:44px;font-size:19px">◈</span>' +
        '<div><div class="name">Control Hub</div><div class="meta">' + CH.t('tagline') + ' · v' + CH.VERSION + '</div></div></div>' +
        '<div class="tiny" style="margin-top:10px;line-height:1.8">' + CH.t('aboutText') + '</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('servicesTab') + ' · iframe</div></div>' +
        '<table class="tbl"><thead><tr><th>' + CH.t('appCol') + '</th><th>' + CH.t('kindCol') + '</th><th>السبب</th></tr></thead><tbody>' +
        EMBED_ROWS.map(r => '<tr><td>' + r[0] + '</td><td>' + (r[1] === 'external' ? '<span class="pill bad">' + CH.t('embedExternal') + '</span>' : '<span class="pill ok">' + CH.t('embedSupported') + '</span>') + '</td>' +
          '<td class="tiny" dir="ltr">' + CH.esc(r[2]) + '</td></tr>').join('') +
        '</tbody></table><div class="hint">اتأكدنا من الهيدرز دي من نفس المواقع بتاريخ ٢٨ ديسمبر ٢٠٢٦. المواقع بتغيّر سياستها، فالحالة بتتحدّث مع كل مراجعة.</div></div>' +
      '<div class="card"><div class="card-head"><div class="card-title">' + CH.t('schemaVersion') + '</div></div>' +
        '<div class="row between"><div class="name">' + CH.t('version') + '</div><div class="meta mono">' + CH.VERSION + '</div></div>' +
        '<div class="row between" style="margin-top:6px"><div class="name">schema</div><div class="meta mono">' + CH.SCHEMA_VERSION + '</div></div>' +
        '<div class="row between" style="margin-top:6px"><div class="name">' + CH.t('storageNote') + '</div><div class="meta">localStorage + Supabase (RLS)</div></div>' +
      '</div>' +
    '</div>';
  }

  /* =============================== الرسم =============================== */
  const TABS = ['account', 'limits', 'appearance', 'data', 'about'];

  CH.Views.settings = Object.assign(S, {
    title: () => CH.t('settings'),
    render() {
      const tab = S.tab || 'account';
      const body = tab === 'account' ? '<div class="view">' + accountTab() + '</div>'
        : tab === 'limits' ? limitsTab()
        : tab === 'appearance' ? appearanceTab()
        : tab === 'data' ? dataTab()
        : aboutTab();
      return '<div class="view view-tight" style="padding:12px">' +
        '<div class="tabs" style="margin-bottom:12px">' + TABS.map(t =>
          '<button data-act="set:tab" data-v="' + t + '" class="' + (tab === t ? 'on' : '') + '">' + CH.t(t === 'account' ? 'accountTab' : t === 'limits' ? 'limitsTab' : t === 'appearance' ? 'appearanceTab' : t === 'data' ? 'dataTab' : 'aboutTab') + '</button>').join('') +
        '</div>' + body + '</div>';
    },
    mount(el) {
      const f = el.querySelector('#wallFile');
      if (f) f.addEventListener('change', () => {
        const file = f.files && f.files[0]; if (!file) return;
        if (file.size > 2.2 * 1024 * 1024) { CH.Desktop.toast('الصورة كبيرة — أقل من ٢ ميجا.', 'warn'); return; }
        const r = new FileReader();
        r.onload = () => { CH.state.prefs.wallpaper = { type: 'image', value: r.result }; CH.applyPrefs(); CH.save(); CH.scheduleSync('prefs'); CH.Desktop.toast(CH.t('saved')); };
        r.readAsDataURL(file);
      });
      const imp = el.querySelector('#importFile');
      if (imp) imp.addEventListener('change', () => {
        const file = imp.files && imp.files[0]; if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const data = JSON.parse(String(r.result));
            CH.state = Object.assign(CH.state, data, { user: CH.state.user, device: CH.state.device });
            CH.applyPrefs(); CH.save(); CH.Desktop.refreshAll(); CH.Desktop.toast(CH.t('saved'));
          } catch (e) { CH.Desktop.toast('ملف غير صالح', 'bad'); }
        };
        r.readAsText(file);
      });
    }
  });

  /* ================================ أفعال ================================ */
  CH.action('set:tab', el => { S.tab = el.dataset.v; S.msg = null; S.err = null; CH.Desktop.refresh('settings'); });
  CH.action('auth:mode', el => { S.authMode = el.dataset.v; S.msg = null; S.err = null; CH.Desktop.refresh('settings'); });
  CH.action('win:open-svc', el => { CH.Desktop.open(el.dataset.key); });

  CH.action('form:login', async form => {
    const email = form.email.value.trim(), password = form.password.value;
    S.busy = true; S.err = null; S.msg = null; CH.Desktop.refresh('settings');
    const res = await DB.signIn(email, password);
    S.busy = false;
    if (!res.ok) { S.err = res.error; CH.Desktop.refresh('settings'); return; }
    await CH.pullWorkspace();
    DB.registerDevice(CH.state.device);
    CH.state.user = { id: DB.user.id, email: DB.user.email };
    CH.save(); CH.Desktop.refreshAll(); CH.Desktop.toast(CH.t('welcomeBack'));
    CH.notify('ok', CH.t('welcomeBack'), email);
  });

  CH.action('form:signup', async form => {
    const email = form.email.value.trim(), password = form.password.value, confirm = form.confirm.value, name = form.name.value.trim();
    S.err = null; S.msg = null;
    if (password !== confirm) { S.err = 'كلمتين السر مش زي بعض.'; CH.Desktop.refresh('settings'); return; }
    if (password.length < 6) { S.err = 'كلمة السر لازم ٦ حروف على الأقل.'; CH.Desktop.refresh('settings'); return; }
    S.busy = true; CH.Desktop.refresh('settings');
    const res = await DB.signUp(email, password, name);
    S.busy = false;
    if (!res.ok) { S.err = res.error; CH.Desktop.refresh('settings'); return; }
    if (res.needsConfirm) {
      S.msg = CH.t('confirmSent') + ' ' + CH.t('confirmEmailNote');
      S.authMode = 'login';
    } else {
      await CH.pullWorkspace();
      CH.state.user = { id: DB.user.id, email: DB.user.email };
      CH.save(); CH.Desktop.refreshAll();
    }
    CH.Desktop.refresh('settings');
  });

  CH.action('form:reset', async form => {
    const email = form.email.value.trim();
    S.busy = true; S.err = null; S.msg = null; CH.Desktop.refresh('settings');
    const res = await DB.resetPassword(email);
    S.busy = false;
    if (!res.ok) S.err = res.error; else { S.msg = CH.t('resetSent'); S.authMode = 'login'; }
    CH.Desktop.refresh('settings');
  });

  CH.action('form:newpass', async form => {
    const pw = form.password.value;
    S.busy = true; S.err = null; S.msg = null;
    const res = await DB.updatePassword(pw);
    S.busy = false;
    if (!res.ok) S.err = res.error; else S.msg = CH.t('saved');
    CH.Desktop.refresh('settings');
  });

  CH.action('form:cfg', form => {
    const url = form.url.value.trim().replace(/\/$/, '');
    const key = form.anonKey.value.trim();
    if (!/^https?:\/\//.test(url) || !key) { S.err = 'لازم Project URL صحيح و anon key.'; CH.Desktop.refresh('settings'); return; }
    localStorage.setItem('controlhub.cfg', JSON.stringify({ url, anonKey: key }));
    CH.Desktop.toast(CH.t('configSaved'));
    setTimeout(() => location.reload(), 600);
  });

  CH.action('auth:signout', async () => {
    await DB.signOut();
    CH.state.user = null; CH.save();
    CH.Desktop.refreshAll(); CH.Desktop.toast(CH.t('signOut'));
  });

  CH.action('sync:now', async () => {
    await CH.pullWorkspace();
    await CH.pushSync();
    CH.Desktop.refreshAll(); CH.Desktop.toast(CH.t('synced'));
  });
  CH.action('sync:flush', async () => {
    const r = await DB.flushQueue();
    CH.Desktop.toast(r.pending ? CH.t('pendingSync') + ': ' + r.pending : CH.t('synced'));
    CH.Desktop.refreshAll();
  });

  /* الحدود */
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (!el) return;
    const what = el.dataset.change;
    const num = () => (el.value === '' ? null : Math.max(0, Number(el.value)));
    if (what === 'lim:study') {
      CH.state.limits.study = num(); CH.save(); CH.scheduleSync('limits');
      CH.Desktop.refresh('settings'); CH.Desktop.refresh('control');
    } else if (what === 'lim:holiday') {
      CH.state.limits.holiday = num(); CH.save(); CH.scheduleSync('limits');
      CH.Desktop.refresh('settings'); CH.Desktop.refresh('control');
    } else if (what === 'lim:grace') {
      CH.state.limits.grace = Math.max(0, Number(el.value) || 0); CH.save(); CH.scheduleSync('limits');
    } else if (what === 'lim:app') {
      const svc = CH.svc(el.dataset.key); if (!svc) return;
      svc.limit = num();
      CH.save(); CH.scheduleSync('limits');
      CH.Desktop.refresh('settings'); CH.Desktop.refresh('control');
    } else if (what === 'lim:graceApp') {
      const svc = CH.svc(el.dataset.key); if (!svc) return;
      svc.grace = Math.max(0, Number(el.value) || 0);
      CH.save(); CH.scheduleSync('limits');
    }
  });

  CH.action('wall:url', () => {
    const inp = document.getElementById('wallUrl');
    if (!inp || !inp.value.trim()) return;
    CH.state.prefs.wallpaper = { type: 'image', value: inp.value.trim() };
    CH.applyPrefs(); CH.save(); CH.scheduleSync('prefs'); CH.Desktop.toast(CH.t('saved'));
  });

  CH.action('data:export', () => {
    const blob = new Blob([JSON.stringify(CH.state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'control-hub-' + CH.dateKey() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
  CH.action('data:clear', () => {
    if (!confirm(CH.t('deleteConfirm'))) return;
    const uid = DB.user && DB.user.id;
    try {
      localStorage.removeItem(uid ? 'controlhub.v2.user.' + uid : 'controlhub.v2.local');
      localStorage.removeItem('controlhub.v2.local');
    } catch (e) {}
    location.reload();
  });
})();

/* ابدأ المساحة بعد تحميل كل الشاشات */
if (window.CH && CH.boot) CH.boot();
