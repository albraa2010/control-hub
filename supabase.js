'use strict';
/* ==========================================================================
   الطبقة الوحيدة للاتصال بقاعدة البيانات (Supabase).
   كل قراءة/كتابة في المشروع بتمر من هنا — عشان توصيل المشروع بالـ
   Project URL والـ anon key يحصل في مكان واحد.

   قواعد الأمان:
   - anon / publishable key فقط (بيظهر في المتصفح بطبيعته).
   - مفيش service_role ولا أي مفتاح سري في الواجهة.
   - كل الجداول عليها RLS على auth.uid() = user_id، فالعميل ما يقدرش يقرا
     أو يكتب بيانات مستخدم تاني حتى لو عدّل الكود في المتصفح.
   - user_id بيتحدد من الجلسة نفسها، مش من أي قيمة جاية من الواجهة.
   ========================================================================== */
window.CHDB = (function () {
  const base = window.CH_CONFIG || {};
  let override = {};
  try { override = JSON.parse(localStorage.getItem('controlhub.cfg') || '{}') || {}; } catch (e) {}
  const CFG = Object.assign({ url: '', anonKey: '', schemaVersion: 2 }, base, override);

  const CDNS = [
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm',
    'https://esm.sh/@supabase/supabase-js@2'
  ];
  const QUEUE_KEY = 'controlhub.queue.v2';

  let client = null;
  let ready = false;
  let initError = null;
  let initPromise = null;
  let user = null;
  const authListeners = [];

  const nowISO = () => new Date().toISOString();
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8); return v.toString(16);
      }));

  const configured = () => !!(CFG.url && CFG.anonKey);

  function readQueue() {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch (e) { return []; }
  }
  function writeQueue(q) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-400))); } catch (e) {}
  }
  function enqueue(table, row, onConflict, mode) {
    const q = readQueue();
    q.push({ table, row, onConflict: onConflict || null, mode: mode || 'upsert', at: Date.now() });
    writeQueue(q);
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      if (!configured()) { initError = 'no-config'; return { ok: false, reason: 'no-config' }; }
      let mod = null, lastErr = null;
      for (const url of CDNS) {
        try { mod = await import(url); if (mod && mod.createClient) break; } catch (e) { lastErr = e; }
      }
      if (!mod || !mod.createClient) { initError = 'cdn'; return { ok: false, reason: 'cdn', error: lastErr }; }
      client = mod.createClient(CFG.url, CFG.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      });
      ready = true;
      initError = null;
      try {
        const { data } = await client.auth.getSession();
        user = data && data.session ? data.session.user : null;
      } catch (e) { user = null; }
      client.auth.onAuthStateChange((event, session) => {
        user = session ? session.user : null;
        authListeners.forEach(fn => { try { fn(event, user); } catch (e) {} });
      });
      if (user) flushQueue();
      window.addEventListener('online', () => { if (user) flushQueue(); });
      return { ok: true };
    })();
    return initPromise;
  }

  /* ------------------------------- auth --------------------------------- */
  function mapAuthError(err) {
    const m = String((err && (err.message || err.error_description || err.msg)) || '').toLowerCase();
    if (m.includes('invalid login credentials')) return 'الإيميل أو كلمة السر غلط.';
    if (m.includes('email not confirmed')) return 'لازم تأكد الإيميل الأول من الرسالة اللي اتبعتتلك.';
    if (m.includes('user already registered')) return 'الإيميل ده عليه حساب بالفعل. جرّب تسجيل الدخول.';
    if (m.includes('password should be at least')) return 'كلمة السر قصيرة — لازم ٦ حروف على الأقل.';
    if (m.includes('rate limit') || m.includes('too many')) return 'محاولات كتير في وقت قصير. استنى شوية وجرّب تاني.';
    if (m.includes('unable to validate email') || m.includes('invalid email')) return 'صيغة الإيميل مش صحيحة.';
    if (m.includes('signup is disabled')) return 'التسجيل مقفول في المشروع ده حاليًا.';
    if (m.includes('network') || m.includes('fetch') || m.includes('failed to fetch')) return 'مش قادر أوصل للسيرفر. اتأكد من النت وجرّب تاني.';
    return (err && (err.message || err.error_description)) || 'حصل خطأ غير متوقع.';
  }

  async function signUp(email, password, displayName) {
    if (!ready) return { ok: false, error: 'الاتصال بقاعدة البيانات مش متظبط.' };
    const { data, error } = await client.auth.signUp({
      email, password,
      options: { data: { display_name: displayName || '' }, emailRedirectTo: location.origin + location.pathname }
    });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true, needsConfirm: !data.session, user: data.user };
  }

  async function signIn(email, password) {
    if (!ready) return { ok: false, error: 'الاتصال بقاعدة البيانات مش متظبط.' };
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: mapAuthError(error) };
    user = data.user;
    return { ok: true, user: data.user };
  }

  async function signOut() {
    if (!ready) return { ok: true };
    try { await client.auth.signOut(); } catch (e) {}
    user = null;
    return { ok: true };
  }

  async function resetPassword(email) {
    if (!ready) return { ok: false, error: 'الاتصال بقاعدة البيانات مش متظبط.' };
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  }

  async function updatePassword(password) {
    if (!ready) return { ok: false, error: 'الاتصال بقاعدة البيانات مش متظبط.' };
    const { error } = await client.auth.updateUser({ password });
    if (error) return { ok: false, error: mapAuthError(error) };
    return { ok: true };
  }

  function onAuth(cb) { authListeners.push(cb); }

  /* --------------------------- workspace read ---------------------------- */
  async function loadWorkspace() {
    if (!ready || !user) return { ok: false, reason: 'no-user' };
    const uid = user.id;
    const out = { ok: true, errors: {} };
    const safe = async (key, fn) => {
      try {
        const r = await fn();
        if (r.error) { out.errors[key] = r.error.message; return null; }
        return r.data;
      } catch (e) { out.errors[key] = e.message; return null; }
    };
    const since = new Date(Date.now() - 30 * 864e5).toISOString();

    const [profile, services, limits, focus, sessions, restrictions, reports] = await Promise.all([
      safe('profile', () => client.from('profiles').select('*').eq('id', uid).maybeSingle()),
      safe('services', () => client.from('managed_services').select('*').eq('user_id', uid).order('created_at')),
      safe('limits', () => client.from('usage_limits').select('*').eq('user_id', uid).maybeSingle()),
      safe('focus', () => client.from('focus_schedules').select('*').eq('user_id', uid).order('created_at')),
      safe('sessions', () => client.from('usage_sessions').select('*').eq('user_id', uid).gte('started_at', since).order('started_at', { ascending: false }).limit(500)),
      safe('restrictions', () => client.from('restriction_events').select('*').eq('user_id', uid).gte('at', since).order('at', { ascending: false }).limit(200)),
      safe('reports', () => client.from('daily_reports').select('*').eq('user_id', uid).order('day', { ascending: false }).limit(60))
    ]);

    return Object.assign(out, {
      profile: profile || null,
      services: services || [],
      limits: limits || null,
      focus: focus || [],
      sessions: sessions || [],
      restrictions: restrictions || [],
      reports: reports || []
    });
  }

  /* --------------------------- workspace write --------------------------- */
  async function upsert(table, row, onConflict) {
    if (!ready || !user) { enqueue(table, row, onConflict, 'upsert'); return { ok: false, queued: true }; }
    try {
      const payload = Object.assign({}, row, { user_id: user.id });
      const { error } = await client.from(table).upsert(payload, onConflict ? { onConflict } : undefined);
      if (error) { enqueue(table, row, onConflict, 'upsert'); return { ok: false, error: error.message, queued: true }; }
      return { ok: true };
    } catch (e) { enqueue(table, row, onConflict, 'upsert'); return { ok: false, error: e.message, queued: true }; }
  }

  async function insert(table, row) {
    if (!ready || !user) { enqueue(table, row, null, 'insert'); return { ok: false, queued: true }; }
    try {
      const payload = Object.assign({}, row, { user_id: user.id });
      const { error } = await client.from(table).insert(payload);
      if (error) { enqueue(table, row, null, 'insert'); return { ok: false, error: error.message, queued: true }; }
      return { ok: true };
    } catch (e) { enqueue(table, row, null, 'insert'); return { ok: false, error: e.message, queued: true }; }
  }

  /* تحديث صفوف موجودة بس (بدون إنشاء) — مستخدم في الخدمات والحدود */
  async function updateWhere(table, filters, patch) {
    if (!ready || !user) return { ok: false, queued: true };
    try {
      let q = client.from(table).update(patch);
      Object.keys(filters).forEach(k => { q = q.eq(k, filters[k]); });
      const { data, error } = await q.select();
      return error ? { ok: false, error: error.message } : { ok: true, rows: data ? data.length : 0 };
    } catch (e) { return { ok: false, error: e.message }; }
  }

  async function update(table, id, patch) {
    if (!ready || !user) return { ok: false, queued: true };
    try {
      const { error } = await client.from(table).update(patch).eq('id', id).eq('user_id', user.id);
      return error ? { ok: false, error: error.message } : { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  }

  async function remove(table, id) {
    if (!ready || !user) return { ok: false, queued: true };
    try {
      const { error } = await client.from(table).delete().eq('id', id).eq('user_id', user.id);
      return error ? { ok: false, error: error.message } : { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  }

  async function flushQueue() {
    if (!ready || !user) return { ok: false };
    const q = readQueue();
    if (!q.length) return { ok: true, flushed: 0, pending: 0 };
    const keep = [];
    for (const job of q) {
      try {
        let res;
        const payload = Object.assign({}, job.row, { user_id: user.id });
        if (job.mode === 'insert') res = await client.from(job.table).insert(payload);
        else res = await client.from(job.table).upsert(payload, job.onConflict ? { onConflict: job.onConflict } : undefined);
        if (res.error) keep.push(job);
      } catch (e) { keep.push(job); }
    }
    writeQueue(keep);
    return { ok: true, flushed: q.length - keep.length, pending: keep.length };
  }

  async function registerDevice(device) {
    if (!ready || !user) return { ok: false };
    const row = {
      id: device.id, user_id: user.id, name: device.label, platform: device.platform,
      last_seen: nowISO(), revoked: false
    };
    try {
      const { error } = await client.from('registered_devices').upsert(row, { onConflict: 'id' });
      return error ? { ok: false, error: error.message } : { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  }

  return {
    get configured() { return configured(); },
    get ready() { return ready; },
    get initError() { return initError; },
    get user() { return user; },
    init, onAuth, signUp, signIn, signOut, resetPassword, updatePassword,
    loadWorkspace, upsert, insert, update, updateWhere, remove, flushQueue, registerDevice,
    uuid, nowISO, pendingWrites: () => readQueue().length
  };
})();
