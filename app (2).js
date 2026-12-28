'use strict';
/* ==========================================================================
   Control Hub — منصة واحدة لكل وسائل التواصل، بحدود ووضع مذاكرة ونوم وتقارير.
   البيانات كلها محفوظة على الجهاز نفسه (localStorage). مفيش سيرفر ولا حساب.
   ========================================================================== */

const STORE_KEY = 'controlhub.v1';

const DEFAULT_APPS = [
  { id:'facebook',  name:'فيسبوك',   url:'https://www.facebook.com',    color:'#1877F2', glyph:'f',  limit:30, essential:false },
  { id:'instagram', name:'إنستجرام', url:'https://www.instagram.com',   color:'#E1306C', glyph:'IG', limit:20, essential:false },
  { id:'youtube',   name:'يوتيوب',   url:'https://www.youtube.com',     color:'#FF0033', glyph:'▶',  limit:45, essential:false },
  { id:'tiktok',    name:'تيك توك',  url:'https://www.tiktok.com',      color:'#00E0D5', glyph:'♪',  limit:20, essential:false },
  { id:'whatsapp',  name:'واتساب',   url:'https://web.whatsapp.com',    color:'#25D366', glyph:'✆',  limit:null, essential:true },
  { id:'telegram',  name:'تيليجرام', url:'https://web.telegram.org',    color:'#2AABEE', glyph:'✈',  limit:30, essential:true },
  { id:'x',         name:'إكس',      url:'https://x.com',               color:'#8A90A6', glyph:'X',  limit:15, essential:false },
  { id:'reddit',    name:'ريديت',    url:'https://www.reddit.com',      color:'#FF4500', glyph:'r',  limit:null, essential:false }
];

const DAY_SHORT = ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
const DAY_LONG  = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

const REASONS = {
  study:       { title:'وضع المذاكرة شغّال',       icon:'📚' },
  sleep:       { title:'وقت النوم',                icon:'🌙' },
  break:       { title:'فترة راحة مجدولة',         icon:'☕' },
  appLimit:    { title:'خلص حد التطبيق النهاردة',  icon:'⏳' },
  sharedLimit: { title:'خلص الحد المشترك النهاردة',icon:'🚫' }
};

function defaultState(){
  return {
    v: 1,
    createdAt: Date.now(),
    introSeen: false,
    pin: null,                 // sha-256 hex
    apps: DEFAULT_APPS.map(a => Object.assign({}, a)),
    limits: {
      shared:  { study: 160, vacation: 240 },
      perApp:  { study:{}, vacation:{} },
      study:   { enabled:true, start:'08:00', end:'14:00' },
      sleep:   { enabled:true, start:'23:00', end:'06:00' },
      breaks:  []
    },
    overrides: {},             // 'YYYY-MM-DD' -> 'study' | 'vacation'
    usage:     {},             // 'YYYY-MM-DD' -> { appId: {secs, opens} }
    attempts:  {},             // 'YYYY-MM-DD' -> { appId: n }
    log:       [],
    emergencyUntil: null,
    bypass:    {},             // appId -> timestamp
    session:   null,           // { appId, start }
    lastSeen:  Date.now()
  };
}

/* ----------------------------- helpers ---------------------------------- */
const pad2 = n => String(n).padStart(2,'0');
const dateKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate());
const hmToMin = s => { const [h,m] = String(s||'00:00').split(':').map(Number); return (h||0)*60 + (m||0); };
const minutesOfDay = d => d.getHours()*60 + d.getMinutes();
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const uid = p => (p||'id') + '-' + Math.random().toString(36).slice(2,8);

function inWindow(nowMin, startS, endS){
  const a = hmToMin(startS), b = hmToMin(endS);
  if (a === b) return false;
  return a < b ? (nowMin >= a && nowMin < b) : (nowMin >= a || nowMin < b);
}
function windowEnd(now, startS, endS){
  const a = hmToMin(startS), b = hmToMin(endS);
  const d = new Date(now);
  d.setHours(Math.floor(b/60), b%60, 0, 0);
  if (a < b) { if (d <= now) d.setDate(d.getDate()+1); return d; }
  if (minutesOfDay(now) < b) return d;      // إحنا في الجزء الأخير من الليل
  d.setDate(d.getDate()+1); return d;
}
const tomorrowStart = (d = new Date()) => { const x = new Date(d); x.setHours(24,0,0,0); return x; };

function fmtDur(secs){
  const m = Math.round((secs||0)/60);
  if (m < 60) return m + ' دقيقة';
  const h = Math.floor(m/60), r = m % 60;
  return r ? h + ' ساعة و' + r + ' دقيقة' : h + ' ساعة';
}
function fmtShort(secs){
  const m = Math.round((secs||0)/60);
  if (m < 60) return m + 'د';
  const h = Math.floor(m/60), r = m % 60;
  return r ? h + 'س ' + r + 'د' : h + 'س';
}
function fmtSession(secs){
  const n = Math.max(0, Math.round(secs || 0));
  if (n < 60) return n + ' ثانية';
  return fmtShort(n);
}
function fmtClock(d){
  let h = d.getHours() % 12; if (h === 0) h = 12;
  return h + ':' + pad2(d.getMinutes()) + ' ' + (d.getHours() < 12 ? 'ص' : 'م');
}
function fmtCountdown(ms){
  if (ms <= 0) return '0:00';
  const total = Math.floor(ms/1000);
  const h = Math.floor(total/3600), m = Math.floor((total%3600)/60), s = total%60;
  return (h ? h + ':' + pad2(m) : m) + ':' + pad2(s);
}
function fmtHM(hm){
  const parts = String(hm || '00:00').split(':');
  let h = Number(parts[0]); const m = Number(parts[1] || 0);
  const suffix = h < 12 ? 'ص' : 'م';
  h = h % 12; if (h === 0) h = 12;
  return h + ':' + pad2(m) + ' ' + suffix;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ----------------------------- storage ---------------------------------- */
let storageOK = true;
let S = null;

function normalize(raw){
  const d = defaultState();
  if (!raw || typeof raw !== 'object') return d;
  const out = Object.assign({}, d, raw);
  out.limits = Object.assign({}, d.limits, raw.limits || {});
  out.limits.shared = Object.assign({}, d.limits.shared, (raw.limits && raw.limits.shared) || {});
  out.limits.perApp = Object.assign({}, d.limits.perApp, (raw.limits && raw.limits.perApp) || {});
  out.limits.study  = Object.assign({}, d.limits.study,  (raw.limits && raw.limits.study)  || {});
  out.limits.sleep  = Object.assign({}, d.limits.sleep,  (raw.limits && raw.limits.sleep)  || {});
  if (!Array.isArray(out.limits.breaks)) out.limits.breaks = [];
  if (!Array.isArray(out.apps) || !out.apps.length) out.apps = d.apps;
  if (!Array.isArray(out.log)) out.log = [];
  if (typeof out.usage !== 'object' || !out.usage) out.usage = {};
  if (typeof out.attempts !== 'object' || !out.attempts) out.attempts = {};
  if (typeof out.bypass !== 'object' || !out.bypass) out.bypass = {};
  if (typeof out.overrides !== 'object' || !out.overrides) out.overrides = {};
  return out;
}

function loadState(){
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { storageOK = false; }
  return defaultState();
}
function save(){
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
  catch (e) { storageOK = false; }
}

/* ----------------------------- day type / limits ------------------------- */
function dayType(d = new Date()){
  const k = dateKey(d);
  if (S.overrides[k]) return S.overrides[k];
  const wd = d.getDay();
  return (wd === 5 || wd === 6) ? 'vacation' : 'study';
}
function dayTypeLabel(t){ return t === 'vacation' ? 'إجازة' : 'يوم دراسة'; }

function appLimit(app, d = new Date()){
  const t = dayType(d);
  const map = S.limits.perApp[t] || {};
  if (Object.prototype.hasOwnProperty.call(map, app.id)) {
    const v = map[app.id];
    return (v === null || v === undefined || v === '') ? null : Number(v);
  }
  return (app.limit === null || app.limit === undefined) ? null : Number(app.limit);
}
function sharedLimit(d = new Date()){
  const v = S.limits.shared[dayType(d)];
  return (v === null || v === undefined) ? null : Number(v);
}

/* ----------------------------- usage ------------------------------------ */
function ensureDay(k){
  if (!S.usage[k]) S.usage[k] = {};
  return S.usage[k];
}
function usageOf(id, d = new Date()){
  const rec = S.usage[dateKey(d)];
  return rec && rec[id] ? (rec[id].secs || 0) : 0;
}
function totalUsage(d = new Date()){
  const rec = S.usage[dateKey(d)] || {};
  return Object.keys(rec).reduce((s,k) => s + (rec[k].secs || 0), 0);
}
function opensOf(id, d = new Date()){
  const rec = S.usage[dateKey(d)];
  return rec && rec[id] ? (rec[id].opens || 0) : 0;
}
function sessionSecs(){
  if (!S.session) return 0;
  const s = S.session;
  const beatSecs = Math.max(0, Math.min((Date.now() - (s.last || s.start)) / 1000, 600));
  return Math.max(0, Math.floor((s.accrued || 0) + beatSecs));
}

// نبضة: بتضيف الوقت اللي عدّ من آخر نبضة على accrued، وبتتجاهل الساعة لو رجعت لورا
function beat(){
  if (!S.session) return;
  const s = S.session, now = Date.now();
  const d = (now - (s.last || s.start)) / 1000;
  if (d > 0) s.accrued = (s.accrued || 0) + Math.min(d, 600);
  s.last = now;
  if (now - (s.savedAt || 0) >= 10000) { s.savedAt = now; save(); }
}
function sessionInDay(d = new Date()){
  return !!S.session && dateKey(new Date(S.session.start)) === dateKey(d);
}
function appUsageLive(id, d = new Date()){
  let s = usageOf(id, d);
  if (S.session && S.session.appId === id && sessionInDay(d)) s += sessionSecs();
  return s;
}
function totalUsageLive(d = new Date()){
  let t = totalUsage(d);
  if (sessionInDay(d)) t += sessionSecs();
  return t;
}
function addUsage(id, secs, when){
  if (!secs || secs < 0) return;
  const k = dateKey(new Date(when || Date.now()));
  const day = ensureDay(k);
  if (!day[id]) day[id] = { secs:0, opens:0 };
  day[id].secs = (day[id].secs || 0) + Math.round(secs);
}
function attemptsOf(id, d = new Date()){
  const rec = S.attempts[dateKey(d)];
  return rec && rec[id] ? rec[id] : 0;
}
function bumpAttempt(id){
  const k = dateKey();
  if (!S.attempts[k]) S.attempts[k] = {};
  S.attempts[k][id] = (S.attempts[k][id] || 0) + 1;
  save();
}

/* ----------------------------- log -------------------------------------- */
function logEvent(kind, appId, reason, note){
  S.log.unshift({ t: Date.now(), kind: kind, appId: appId || null, reason: reason || null, note: note || null });
  if (S.log.length > 400) S.log.length = 400;
  save();
}

/* ----------------------------- gate ------------------------------------- */
function getApp(id){ return S.apps.find(a => a.id === id) || null; }

function gate(app, now = new Date()){
  const nm = minutesOfDay(now);

  if (S.emergencyUntil && new Date(S.emergencyUntil) > now && app.essential)
    return { blocked:false, reason:'emergency' };

  const bp = S.bypass[app.id];
  if (bp && bp > now.getTime())
    return { blocked:false, reason:'bypass', until:new Date(bp) };

  const br = (S.limits.breaks || []).find(b => inWindow(nm, b.start, b.end));
  if (br)
    return { blocked:true, reason:'break', label:br.label, until:windowEnd(now, br.start, br.end) };

  if (S.limits.sleep.enabled && inWindow(nm, S.limits.sleep.start, S.limits.sleep.end))
    return { blocked:true, reason:'sleep', until:windowEnd(now, S.limits.sleep.start, S.limits.sleep.end) };

  if (S.limits.study.enabled && !app.essential && inWindow(nm, S.limits.study.start, S.limits.study.end))
    return { blocked:true, reason:'study', until:windowEnd(now, S.limits.study.start, S.limits.study.end) };

  const lim = appLimit(app);
  if (lim !== null && appUsageLive(app.id) >= lim*60)
    return { blocked:true, reason:'appLimit', until:tomorrowStart(now) };

  const sh = sharedLimit();
  if (sh !== null && totalUsageLive() >= sh*60)
    return { blocked:true, reason:'sharedLimit', until:tomorrowStart(now) };

  return { blocked:false };
}

function currentStatus(){
  const now = new Date();
  if (S.emergencyUntil && new Date(S.emergencyUntil) > now)
    return { key:'emergency', label:'وضع طوارئ', until:new Date(S.emergencyUntil) };
  const nm = minutesOfDay(now);
  const br = (S.limits.breaks || []).find(b => inWindow(nm, b.start, b.end));
  if (br) return { key:'break', label:'فترة راحة', until:windowEnd(now, br.start, br.end) };
  if (S.limits.sleep.enabled && inWindow(nm, S.limits.sleep.start, S.limits.sleep.end))
    return { key:'sleep', label:'وضع النوم', until:windowEnd(now, S.limits.sleep.start, S.limits.sleep.end) };
  if (S.limits.study.enabled && inWindow(nm, S.limits.study.start, S.limits.study.end))
    return { key:'study', label:'وضع المذاكرة', until:windowEnd(now, S.limits.study.start, S.limits.study.end) };
  const sh = sharedLimit();
  if (sh !== null && totalUsageLive() >= sh*60)
    return { key:'limit', label:'الحد خلص', until:tomorrowStart(now) };
  return { key:'free', label:'وقت حر', until:null };
}

function nextBlockStart(){
  const now = new Date();
  const nm = minutesOfDay(now);
  const cands = [];
  if (S.limits.study.enabled && nm < hmToMin(S.limits.study.start)) cands.push({ t:hmToMin(S.limits.study.start), label:'وضع المذاكرة' });
  if (S.limits.sleep.enabled) cands.push({ t:hmToMin(S.limits.sleep.start), label:'وضع النوم' });
  (S.limits.breaks || []).forEach(b => { if (nm < hmToMin(b.start)) cands.push({ t:hmToMin(b.start), label:b.label || 'راحة' }); });
  const upcoming = cands.filter(c => c.t > nm).sort((a,b) => a.t - b.t)[0];
  if (!upcoming) return null;
  const d = new Date(now); d.setHours(Math.floor(upcoming.t/60), upcoming.t%60, 0, 0);
  return { at:d, label:upcoming.label };
}

/* ==========================================================================
   الرسم
   ========================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const ICONS = {
  home:   '<path d="M3.6 10.4 12 3.4l8.4 7v9.2a1.2 1.2 0 0 1-1.2 1.2h-4.4v-6h-5.6v6H4.8a1.2 1.2 0 0 1-1.2-1.2z"/>',
  grid:   '<rect x="3.6" y="3.6" width="7" height="7" rx="2"/><rect x="13.4" y="3.6" width="7" height="7" rx="2"/><rect x="3.6" y="13.4" width="7" height="7" rx="2"/><rect x="13.4" y="13.4" width="7" height="7" rx="2"/>',
  sliders:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  chart:  '<path d="M4 20V10M10 20V5M16 20v-7M22 20H2"/>',
  gear:   '<circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
  shield: '<path d="M12 3.2 19 6v5.6c0 4.5-3 7.6-7 9.2-4-1.6-7-4.7-7-9.2V6z"/>',
  list:   '<path d="M8 6h13M8 12h13M8 18h13M3.6 6h.01M3.6 12h.01M3.6 18h.01"/>',
  lock:   '<rect x="4.6" y="10.4" width="14.8" height="10" rx="2.6"/><path d="M8.4 10.4V7.6a3.6 3.6 0 0 1 7.2 0v2.8"/>'
};
function icon(name, size){
  const s = size || 18;
  return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[name]||'')+'</svg>';
}

const NAV = [
  { href:'#/',        key:'home',    label:'الرئيسية',  icon:'home'   },
  { href:'#/apps',    key:'apps',    label:'التطبيقات', icon:'grid'   },
  { href:'#/limits',  key:'limits',  label:'الحدود',    icon:'sliders'},
  { href:'#/reports', key:'reports', label:'التقارير',  icon:'chart'  },
  { href:'#/settings',key:'settings',label:'الإعدادات', icon:'gear'   }
];
const NAV_MORE = [
  { href:'#/log',     key:'log',     label:'السجل',       icon:'list'   },
  { href:'#/outside', key:'outside', label:'حظر بره التطبيق', icon:'shield' }
];

function routeKey(){
  const h = (location.hash || '#/').replace(/^#/, '');
  return h === '' ? '/' : h;
}

function appTile(app){
  const used = appUsageLive(app.id);
  const lim  = appLimit(app);
  const g    = gate(app);
  const pct  = lim ? clamp((used/(lim*60))*100, 0, 100) : (used ? clamp((used/(30*60))*100, 4, 100) : 0);
  const barCls = lim && used >= lim*60 ? 'full' : (lim && used >= lim*60*0.8 ? 'warn' : '');
  const SHORT = { study:'مذاكرة', sleep:'نوم', break:'راحة', appLimit:'الحد خلص', sharedLimit:'الحد المشترك' };
  const statusTxt = g.blocked ? (SHORT[g.reason] || 'مقفول') : 'متاح';
  return ''
  + '<div class="app-tile'+(g.blocked?' is-blocked':'')+'">'
  +   '<div class="tile-top">'
  +     '<div class="ico" style="background:'+esc(app.color)+'22;border-color:'+esc(app.color)+'44;color:'+esc(app.color)+'">'+esc(app.glyph)+'</div>'
  +     '<div class="grow" style="min-width:0">'
  +       '<div class="tile-name">'+esc(app.name)+'</div>'
  +       '<div class="tile-lim">'+(lim ? 'حد '+lim+' د' : 'من غير حد')+' · '+opensOf(app.id)+' فتحة</div>'
  +     '</div>'
  +   '</div>'
  +   '<div class="bar '+barCls+'"><i style="width:'+pct.toFixed(1)+'%"></i></div>'
  +   '<div class="tile-foot">'
  +     '<span data-live-app="'+esc(app.id)+'">'+fmtShort(used)+'</span>'
  +     '<span class="'+(g.blocked?'badge':'badge ok')+'">'+statusTxt+'</span>'
  +   '</div>'
  +   '<button class="btn sm '+(g.blocked?'ghost':'primary')+' wide" data-act="open-app" data-id="'+esc(app.id)+'">'+(g.blocked?'مقفول':'افتح')+'</button>'
  + '</div>';
}

function ringPct(){
  const sh = sharedLimit();
  const used = totalUsageLive();
  if (!sh) return used ? 0 : 0;
  return clamp((used/(sh*60))*100, 0, 100);
}

function viewHome(){
  const now = new Date();
  const st = currentStatus();
  const used = totalUsageLive();
  const sh = sharedLimit();
  const remain = sh === null ? null : Math.max(0, sh*60 - used);
  const totalAttempts = Object.values(S.attempts[dateKey()] || {}).reduce((a,b) => a+b, 0);
  const ranked = S.apps.slice().map(a => ({ app:a, used:appUsageLive(a.id) })).sort((a,b) => b.used - a.used).filter(x => x.used > 0).slice(0,4);
  const nb = nextBlockStart();
  const pct = ringPct();

  let html = '';
  html += '<div class="page-head"><h1>أهلاً براء</h1><p>'+DAY_LONG[now.getDay()]+' · '+dayTypeLabel(dayType(now))+' · '+fmtClock(now)+'</p></div>';

  html += '<section class="card hero">'
    + '<div class="hero-top">'
    +   '<div style="min-width:0">'
    +     '<div class="hero-hello">إجمالي استخدامك النهاردة</div>'
    +     '<div class="hero-num" data-live="used">'+fmtShort(used)+'<small>'+(sh!==null?'من '+fmtShort(sh*60):'من غير حد')+'</small></div>'
    +     '<div class="hero-sub" data-live="remain">'+(remain!==null ? 'الباقي لك النهاردة '+fmtShort(remain) : 'مفيش حد مشترك متحدد')+'</div>'
    +   '</div>'
    +   '<div class="ring" style="--p:'+pct.toFixed(1)+'" data-live="ring">'
    +     '<span data-live="ring-label">'+Math.round(pct)+'%</span>'
    +   '</div>'
    + '</div>'
    + '<div class="hero-grid">'
    +   '<div class="mini"><b>'+S.apps.filter(a => appUsageLive(a.id) > 0).length+'</b><span>تطبيق مستخدم</span></div>'
    +   '<div class="mini"><b>'+S.apps.reduce((s,a) => s + opensOf(a.id), 0)+'</b><span>فتحة النهاردة</span></div>'
    +   '<div class="mini"><b>'+totalAttempts+'</b><span>محاولة متقفلة</span></div>'
    +   '<div class="mini"><b>'+fmtShort(remain===null?0:remain)+'</b><span>وقت متبقي</span></div>'
    + '</div>'
    + '</section>';

  // حالة الحظر
  html += '<section class="card tight">'
    + '<div class="card-head"><h2>حالة الحظر والتركيز</h2><span class="sub">'+(st.until ? 'لحد '+fmtClock(st.until) : 'مفتوح')+'</span></div>'
    + '<div class="row">'
    +   '<div class="ico" style="background:rgba(108,123,255,.14);border-color:rgba(108,123,255,.3);color:#AEB6FF">'+(st.key==='free'?'✓':(st.key==='sleep'?'🌙':(st.key==='study'?'📚':(st.key==='break'?'☕':'⏳'))))+'</div>'
    +   '<div class="grow"><div class="name">'+esc(st.label)+'</div>'
    +     '<div class="meta">'+(st.key==='free' ? 'كل التطبيقات متاحة في حدودها' : 'التطبيقات غير الضرورية مقفولة')+'</div></div>'
    + '</div>'
    + (nb ? '<div class="hint" style="margin-top:11px">أقرب حظر جاي: '+esc(nb.label)+' الساعة '+fmtClock(nb.at)+'</div>' : '')
    + '<div class="btn-row" style="margin-top:13px">'
    +   '<a class="btn sm ghost" href="#/limits">تعديل الموانع</a>'
    +   (S.emergencyUntil && new Date(S.emergencyUntil) > now
          ? '<button class="btn sm danger" data-act="end-emergency">إنهاء الطوارئ</button>'
          : '<button class="btn sm ghost" data-act="start-emergency">وضع طوارئ ١٥ د</button>')
    + '</div>'
    + '</section>';

  // الأكثر استخدامًا
  html += '<section class="card">'
    + '<div class="card-head"><h2>الأكثر استخدامًا النهاردة</h2><a class="sub" href="#/reports">التقرير الكامل</a></div>';
  if (!ranked.length) {
    html += '<div class="empty">لسه مفيش استخدام مسجّل النهاردة. افتح تطبيق من «التطبيقات» والوقت هيتحسب لوحده.</div>';
  } else {
    html += '<div class="stack">';
    ranked.forEach(({app, used}) => {
      const lim = appLimit(app);
      const p = lim ? clamp((used/(lim*60))*100,0,100) : 0;
      html += '<div class="row">'
        + '<div class="ico sm" style="background:'+esc(app.color)+'22;border-color:'+esc(app.color)+'44;color:'+esc(app.color)+'">'+esc(app.glyph)+'</div>'
        + '<div class="grow"><div class="name">'+esc(app.name)+'</div>'
        +   '<div class="bar '+(lim && used>=lim*60?'full':'')+'"><i style="width:'+p.toFixed(1)+'%"></i></div></div>'
        + '<div class="end"><div class="name" style="font-size:12.5px">'+fmtShort(used)+'</div>'
        +   '<div class="meta">'+(lim?'من '+lim+'د':'حر')+'</div></div>'
        + '</div>';
    });
    html += '</div>';
  }
  html += '</section>';

  // اختصارات
  html += '<section class="card tight">'
    + '<div class="card-head"><h2>خطوات سريعة</h2></div>'
    + '<div class="btn-row">'
    +   '<a class="btn sm" href="#/apps">التطبيقات والحدود</a>'
    +   '<a class="btn sm" href="#/reports">تقرير الأسبوع</a>'
    +   '<a class="btn sm" href="#/log">السجل</a>'
    +   '<a class="btn sm" href="#/outside">اقفل التطبيقات على الموبايل</a>'
    + '</div>'
    + '</section>';

  return html;
}

function viewApps(){
  const apps = S.apps;
  let html = '<div class="page-head"><h1>التطبيقات</h1><p>'+apps.length+' تطبيق · الوقت بيتحسب من لحظة الفتح لحد ما تقفل النافذة أو تدوس «خلصت»</p></div>';
  html += '<div class="apps-grid">' + apps.map(appTile).join('') + '</div>';
  html += '<button class="btn primary wide" data-act="add-app" style="margin-top:4px">+ ضيف تطبيق</button>';
  html += '<div class="card tight" style="margin-top:12px"><div class="hint">'
    + 'التطبيقات بتفتح في نافذة منفصلة، لأن فيسبوك وإنستجرام ويوتيوب وغيرهم بيرفضوا يشتغلوا جوه صفحة تانية. '
    + 'الوقت بيتحسب على النافذة دي من لحظة فتحها لحد ما تقفلها أو تدوس «خلصت»، ومفيش إيقاف مؤقت.'
    + '</div></div>';
  html += '<div class="card tight" style="margin-top:14px">'
    + '<div class="card-head"><h2>إدارة</h2><span class="sub">اضغط على تطبيق لتعديله</span></div>'
    + '<div class="chips">'
    + apps.map(a => '<button class="chip" data-act="edit-app" data-id="'+esc(a.id)+'">'+esc(a.name)+'</button>').join('')
    + '</div></div>';
  return html;
}

function viewLimits(){
  const t = dayType();
  const sh = sharedLimit();
  let html = '<div class="page-head"><h1>الحدود والموانع</h1><p>النهاردة '+dayTypeLabel(t)+' — الحدود بتتغير حسب نوع اليوم</p></div>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>نوع اليوم</h2><span class="sub">'+DAY_LONG[new Date().getDay()]+'</span></div>'
    + '<div class="seg">'
    +   '<button class="'+(t==='study'?'on':'')+'" data-act="daytype" data-v="study">يوم دراسة</button>'
    +   '<button class="'+(t==='vacation'?'on':'')+'" data-act="daytype" data-v="vacation">إجازة</button>'
    + '</div>'
    + '<div class="hint" style="margin-top:9px">الجمعة والسبت إجازة تلقائيًا. التغيير هنا بيخص النهاردة بس.</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>الحد المشترك لكل وسائل التواصل</h2></div>'
    + '<div class="grid-2">'
    +   '<div class="field"><label>يوم الدراسة (دقيقة)</label><input class="input" type="number" min="0" step="5" value="'+S.limits.shared.study+'" data-set="shared" data-type="study"></div>'
    +   '<div class="field"><label>الإجازة (دقيقة)</label><input class="input" type="number" min="0" step="5" value="'+S.limits.shared.vacation+'" data-set="shared" data-type="vacation"></div>'
    + '</div>'
    + '<div class="hint" style="margin-top:9px">الحد المشترك بيحسب مجموع كل التطبيقات مع بعض. سيب الخانة فاضية لو مش عايز حد مشترك.</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>حد كل تطبيق — '+dayTypeLabel(t)+'</h2><span class="sub">'+fmtShort(totalUsageLive())+' مستخدم</span></div>'
    + '<div class="stack">';
  S.apps.forEach(a => {
    const lim = appLimit(a);
    const used = appUsageLive(a.id);
    html += '<div class="row">'
      + '<div class="ico sm" style="background:'+esc(a.color)+'22;border-color:'+esc(a.color)+'44;color:'+esc(a.color)+'">'+esc(a.glyph)+'</div>'
      + '<div class="grow"><div class="name">'+esc(a.name)+'</div><div class="meta">'+fmtShort(used)+' من '+(lim!==null?lim+'د':'حر')+'</div></div>'
      + '<div class="end" style="width:96px"><input class="input" type="number" min="0" step="5" placeholder="حر" value="'+(lim!==null?lim:'')+'" data-set="applimit" data-id="'+esc(a.id)+'" style="padding:8px 10px;text-align:center;font-size:13px"></div>'
      + '</div>';
  });
  html += '</div><div class="hint" style="margin-top:10px">سيب الخانة فاضية = من غير حد. القيم دي بتتطبق على '+dayTypeLabel(t)+' بس.</div></section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>وضع المذاكرة</h2>'
    +   '<label class="toggle"><input type="checkbox" data-set="study-enabled" '+(S.limits.study.enabled?'checked':'')+'><span class="track"></span></label>'
    + '</div>'
    + '<div class="grid-2">'
    +   '<div class="field"><label>من</label><input class="input" type="time" value="'+S.limits.study.start+'" data-set="study-start"></div>'
    +   '<div class="field"><label>لحد</label><input class="input" type="time" value="'+S.limits.study.end+'" data-set="study-end"></div>'
    + '</div>'
    + '<div class="hint" style="margin-top:9px">خلال الفترة دي كل التطبيقات مقفولة، ما عدا التطبيقات الضرورية (زي واتساب وتيليجرام) اللي بتفضل بحدها العادي.</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>وضع النوم</h2>'
    +   '<label class="toggle"><input type="checkbox" data-set="sleep-enabled" '+(S.limits.sleep.enabled?'checked':'')+'><span class="track"></span></label>'
    + '</div>'
    + '<div class="grid-2">'
    +   '<div class="field"><label>من</label><input class="input" type="time" value="'+S.limits.sleep.start+'" data-set="sleep-start"></div>'
    +   '<div class="field"><label>لحد</label><input class="input" type="time" value="'+S.limits.sleep.end+'" data-set="sleep-end"></div>'
    + '</div>'
    + '<div class="hint" style="margin-top:9px">كل التطبيقات بتتقفل في الفترة دي — حتى الضرورية. الطوارئ بس هي اللي بتفتحها.</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>فترات راحة مجدولة</h2><span class="sub">حظر كامل</span></div>';
  if (!S.limits.breaks.length) {
    html += '<div class="empty">مفيش فترات. ضيف فترة راحة وسط المذاكرة والتطبيقات كلها تقفل فيها.</div>';
  } else {
    html += '<div class="stack">';
    S.limits.breaks.forEach(b => {
      html += '<div class="row"><div class="grow"><div class="name">'+esc(b.label||'راحة')+'</div>'
        + '<div class="meta">'+fmtHM(b.start)+' → '+fmtHM(b.end)+'</div></div>'
        + '<button class="btn sm danger" data-act="del-break" data-id="'+esc(b.id)+'">حذف</button></div>';
    });
    html += '</div>';
  }
  html += '<div class="btn-row" style="margin-top:12px"><button class="btn sm" data-act="add-break">+ ضيف فترة</button></div>'
    + '</section>';

  html += '<section class="card tight">'
    + '<div class="card-head"><h2>التطبيقات الضرورية</h2><span class="sub">بتفضل شغالة في وضع المذاكرة</span></div>'
    + '<div class="chips">' + S.apps.map(a => '<button class="chip '+(a.essential?'on':'')+'" data-act="toggle-essential" data-id="'+esc(a.id)+'">'+esc(a.name)+'</button>').join('') + '</div>'
    + '<div class="hint" style="margin-top:10px">في وضع النوم كل حاجة بتقفل، الضروري كمان.</div>'
    + '</section>';

  return html;
}

function last7(){
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - i);
    const k = dateKey(d);
    const rec = S.usage[k] || {};
    const total = Object.keys(rec).reduce((s,id) => s + (rec[id].secs||0), 0);
    const att = Object.values(S.attempts[k] || {}).reduce((a,b) => a+b, 0);
    out.push({ d, k, total, att });
  }
  return out;
}

function viewReports(){
  const today = new Date();
  const yest = new Date(); yest.setDate(yest.getDate()-1);
  const tUsed = totalUsageLive();
  const yUsed = totalUsage(yest);
  const week = last7();
  const maxWeek = Math.max.apply(null, week.map(w => w.total).concat([1]));
  const weekTotal = week.reduce((s,w) => s + w.total, 0);
  const activeDays = week.filter(w => w.total > 0).length || 1;
  const avg = weekTotal / activeDays;
  const best = week.slice().sort((a,b) => b.total - a.total)[0];
  const attToday = Object.values(S.attempts[dateKey()] || {}).reduce((a,b) => a+b, 0);
  const attWeek = week.reduce((s,w) => s + w.att, 0);
  const byApp = S.apps.map(a => ({ app:a, used:appUsageLive(a.id) })).sort((a,b) => b.used - a.used);
  const top = byApp[0] && byApp[0].used > 0 ? byApp[0] : null;
  const diff = yUsed > 0 ? Math.round(((tUsed - yUsed)/yUsed)*100) : null;

  let html = '<div class="page-head"><h1>التقارير</h1><p>تقرير النهاردة وتقرير الأسبوع اللي فات</p></div>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>تقرير النهاردة</h2><span class="sub">'+DAY_LONG[today.getDay()]+' · '+dayTypeLabel(dayType(today))+'</span></div>'
    + '<div class="hero-grid" style="margin-top:0">'
    +   '<div class="mini"><b>'+fmtShort(tUsed)+'</b><span>إجمالي الاستخدام</span></div>'
    +   '<div class="mini"><b>'+S.apps.reduce((s,a)=>s+opensOf(a.id),0)+'</b><span>فتحة</span></div>'
    +   '<div class="mini"><b>'+attToday+'</b><span>محاولة متقفلة</span></div>'
    +   '<div class="mini"><b>'+(top?esc(top.app.name):'—')+'</b><span>الأكثر استخدامًا</span></div>'
    + '</div>'
    + (diff !== null ? '<div class="hint" style="margin-top:12px">'+(diff >= 0 ? '▲ زيادة '+Math.abs(diff)+'%' : '▼ نقصان '+Math.abs(diff)+'%')+' مقارنة بإمبارح ('+fmtShort(yUsed)+')</div>' : '<div class="hint" style="margin-top:12px">مفيش بيانات كفاية لإمبارح للمقارنة.</div>')
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>توزيع النهاردة على التطبيقات</h2></div>';
  const used = byApp.filter(x => x.used > 0);
  if (!used.length) {
    html += '<div class="empty">مفيش استخدام مسجّل النهاردة لسه.</div>';
  } else {
    html += '<div class="stack">';
    used.forEach(({app, used:uu}) => {
      const lim = appLimit(app);
      const p = lim ? clamp((uu/(lim*60))*100,0,100) : clamp((uu/(tUsed||1))*100,0,100);
      html += '<div class="row">'
        + '<div class="ico sm" style="background:'+esc(app.color)+'22;border-color:'+esc(app.color)+'44;color:'+esc(app.color)+'">'+esc(app.glyph)+'</div>'
        + '<div class="grow"><div class="name">'+esc(app.name)+'</div>'
        +   '<div class="bar '+(lim && uu>=lim*60?'full':'')+'"><i style="width:'+p.toFixed(1)+'%"></i></div></div>'
        + '<div class="end"><div class="name" style="font-size:12.5px">'+fmtShort(uu)+'</div>'
        +   '<div class="meta">'+opensOf(app.id)+' فتحة</div></div></div>';
    });
    html += '</div>';
  }
  html += '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>الأسبوع</h2><span class="sub">'+fmtShort(weekTotal)+' في '+activeDays+' يوم</span></div>'
    + '<div class="chart">';
  week.forEach(w => {
    const h = Math.max(3, Math.round((w.total/maxWeek)*100));
    const isToday = w.k === dateKey();
    html += '<div class="col '+(isToday?'today':'')+'">'
      + '<b>'+fmtShort(w.total)+'</b>'
      + '<div class="stackbar" style="height:100%"><i style="height:'+h+'%"></i></div>'
      + '<span>'+DAY_SHORT[w.d.getDay()]+'</span>'
      + '</div>';
  });
  html += '</div>'
    + '<div class="grid-2" style="margin-top:14px">'
    +   '<div class="mini"><b>'+fmtShort(avg)+'</b><span>متوسط اليوم</span></div>'
    +   '<div class="mini"><b>'+(best?DAY_SHORT[best.d.getDay()]:'—')+'</b><span>أكتر يوم استخدامًا</span></div>'
    +   '<div class="mini"><b>'+attWeek+'</b><span>محاولات متقفلة</span></div>'
    +   '<div class="mini"><b>'+(top?esc(top.app.name):'—')+'</b><span>الأكثر استخدامًا</span></div>'
    + '</div>'
    + '</section>';

  return html;
}

function viewLog(){
  const kindLabel = { block:'حظر', bypass:'تخطي', emergency:'طوارئ', settings:'إعدادات', session:'جلسة' };
  const items = S.log.slice(0, 120);
  let html = '<div class="page-head"><h1>السجل</h1><p>إمتى الحظر اشتغل واتوقف، ومين اتخطى</p></div>';
  html += '<section class="card tight">';
  if (!items.length) {
    html += '<div class="empty">السجل فاضي. أول ما تحاول تفتح تطبيق وهو مقفول، الحدث هيتسجّل هنا.</div>';
  } else {
    items.forEach(it => {
      const d = new Date(it.t);
      const app = it.appId ? getApp(it.appId) : null;
      const what = it.note || (app ? app.name : '');
      const reason = it.reason && REASONS[it.reason] ? REASONS[it.reason].title : '';
      html += '<div class="log-item">'
        + '<div class="when">'+pad2(d.getHours())+':'+pad2(d.getMinutes())+'<br>'+d.getDate()+'/'+(d.getMonth()+1)+'</div>'
        + '<div class="what"><span class="kind">'+(kindLabel[it.kind]||it.kind)+'</span>'
        +   esc(what || '') + (reason ? ' — ' + esc(reason) : '')
        + '</div></div>';
    });
  }
  html += '</section>';
  return html;
}

function viewSettings(){
  const locked = !!S.pin && !UNLOCKED;
  let html = '<div class="page-head"><h1>الإعدادات</h1><p>الحماية، النسخ الاحتياطي، والبيانات</p></div>';

  if (locked) {
    html += '<section class="card center">'
      + '<div class="ico lg" style="margin:0 auto 12px;background:var(--brand-soft);border-color:rgba(108,123,255,.3);color:#C7CCFF">'+icon('lock',26)+'</div>'
      + '<h2 style="font-size:16px">الإعدادات مقفولة</h2>'
      + '<p class="hint" style="margin:6px 0 14px">اكتب رمز PIN عشان تقدر تغيّر الحدود أو الموانع.</p>'
      + '<button class="btn primary" data-act="unlock">فتح بالـPIN</button>'
      + '</section>';
    return html;
  }

  html += '<section class="card">'
    + '<div class="card-head"><h2>رمز PIN</h2><span class="sub">'+(S.pin?'مفعّل':'مش مفعّل')+'</span></div>'
    + '<div class="hint" style="margin-bottom:12px">الـPIN بيمنع تغيير الإعدادات وتخطي الحظر بسهولة. لو نسيته، الحل الوحيد مسح بيانات التطبيق (تحت).</div>'
    + '<div class="btn-row">'
    +   '<button class="btn sm" data-act="pin-change">'+(S.pin?'تغيير الرمز':'ضع رمز')+'</button>'
    +   (S.pin ? '<button class="btn sm danger" data-act="pin-remove">شيل الرمز</button>' : '')
    + '</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>نسخة احتياطية</h2></div>'
    + '<div class="hint" style="margin-bottom:12px">صدّر الإعدادات والاستخدام كملف JSON، واستوردهم على أي جهاز تاني.</div>'
    + '<div class="btn-row">'
    +   '<button class="btn sm" data-act="export">تصدير ملف الإعدادات</button>'
    +   '<button class="btn sm" data-act="import">استيراد ملف</button>'
    + '</div>'
    + '<input id="importFile" type="file" accept="application/json,.json" style="display:none">'
    + '</section>';

  html += '<section class="card tight">'
    + '<div class="card-head"><h2>صفحات تانية</h2></div>'
    + '<div class="btn-row"><a class="btn sm" href="#/log">السجل</a>'
    + '<a class="btn sm" href="#/outside">الحظر بره التطبيق</a>'
    + '<a class="btn sm" href="#/limits">الحدود والموانع</a></div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>على الموبايل</h2></div>'
    + '<div class="hint">زوّد Control Hub على الشاشة الرئيسية: من كروم دوس على ⋮ ← «إضافة إلى الشاشة الرئيسية». هيفتح زي تطبيق لوحده.</div>'
    + '</section>';

  html += '<section class="card">'
    + '<div class="card-head"><h2>البيانات</h2><span class="sub">'+(storageOK?'محفوظة على الجهاز':'مش بتتحفظ')+'</span></div>'
    + '<div class="hint" style="margin-bottom:12px">كل حاجة متخزنة على جهازك بس. مفيش حساب ولا سيرفر، ولو مسحت بيانات المتصفح بتتمسح.</div>'
    + '<div class="btn-row"><button class="btn sm danger" data-act="reset">مسح كل البيانات</button></div>'
    + '</section>';

  html += '<section class="card tight center">'
    + '<div class="brand-mark" style="margin:0 auto 10px">C</div>'
    + '<div style="font-weight:800">Control Hub</div>'
    + '<div class="hint">نسخة 1.0 · «أنت تتحكم في وقتك، مش التطبيقات تتحكم فيك»</div>'
    + '</section>';

  return html;
}

function viewOutside(){
  let html = '<div class="page-head"><h1>الحظر الحقيقي بره التطبيق</h1><p>خطوات تقفل التطبيقات نفسها من إعدادات الموبايل</p></div>';
  html += '<section class="card">'
    + '<div class="hint">Control Hub بيقفل التطبيقات جواه وبيحسب وقتك، لكن ما يقدرش يقفل تطبيق أندرويد من بره. عشان تقفل تطبيق فعليًا على الموبايل، استخدم ميزة «Digital Wellbeing» اللي جوه أندرويد. المسارات تحت ممكن تختلف شوية حسب الماركة والنسخة.</div>'
    + '</section>';

  html += '<section class="card"><div class="card-head"><h2>أندرويد (Google / سامسونج / أوبو / شاومي)</h2></div>'
    + '<div class="steps">'
    +   '<div class="step"><div class="n">1</div><div class="body"><b>افتح الإعدادات</b><span>ابحث في الإعدادات عن «Digital Wellbeing» أو «الرفاهية الرقمية».</span><span class="path">الإعدادات ← Digital Wellbeing والرقابة الأبوية</span></div></div>'
    +   '<div class="step"><div class="n">2</div><div class="body"><b>ادخل على لوحة التحكم</b><span>هتلاقي قائمة بتطبيقاتك ووقت كل واحد فيهم.</span><span class="path">لوحة التحكم / Dashboard</span></div></div>'
    +   '<div class="step"><div class="n">3</div><div class="body"><b>اختار التطبيق وحدد مؤقت</b><span>اضغط على تيك توك مثلًا ← «مؤقت التطبيق» ← حدد المدة ← تم.</span><span class="path">مؤقت التطبيق / App timer</span></div></div>'
    +   '<div class="step"><div class="n">4</div><div class="body"><b>لما الوقت يخلص التطبيق بيقفل</b><span>الأيقونة بتبهت وبيتفتح تاني تاني يوم. على سامسونج نفس الفكرة من «مؤقتات التطبيقات».</span></div></div>'
    +   '<div class="step"><div class="n">5</div><div class="body"><b>شغّل وضع النوم</b><span>بيحوّل الشاشة رمادي ويقلل الإشعارات في وقت محدد.</span><span class="path">Digital Wellbeing ← وضع النوم / Bedtime mode ← تشغيل كجدول</span></div></div>'
    +   '<div class="step"><div class="n">6</div><div class="body"><b>وضع التركيز</b><span>بيوقف التطبيقات المشتتة مؤقتًا وقت ما تحدد.</span><span class="path">Digital Wellbeing ← وضع التركيز / Focus mode</span></div></div>'
    + '</div></section>';

  html += '<section class="card"><div class="card-head"><h2>سامسونج (One UI)</h2></div>'
    + '<div class="steps">'
    +   '<div class="step"><div class="n">1</div><div class="body"><b>الإعدادات ← Digital Wellbeing والرقابة الأبوية</b><span>ومنها «مؤقتات التطبيقات» لتحديد حد لكل تطبيق.</span></div></div>'
    +   '<div class="step"><div class="n">2</div><div class="body"><b>وضع النوم</b><span>Digital Wellbeing ← وضع النوم ← تشغيل كجدول (11 م – 6 ص).</span></div></div>'
    +   '<div class="step"><div class="n">3</div><div class="body"><b>الأوضاع والروتين</b><span>تقدر تعمل وضع «دراسة» يشغّل «لا تقاطعني» ويقفل تطبيقات معينة أوتوماتيك.</span><span class="path">الإعدادات ← الأوضاع والروتين / Modes and Routines</span></div></div>'
    + '</div></section>';

  html += '<section class="card"><div class="card-head"><h2>آيفون</h2></div>'
    + '<div class="steps">'
    +   '<div class="step"><div class="n">1</div><div class="body"><b>وقت الشاشة</b><span>الإعدادات ← وقت الشاشة ← حدود التطبيقات ← ضيف حد.</span></div></div>'
    +   '<div class="step"><div class="n">2</div><div class="body"><b>وقت التوقف</b><span>الإعدادات ← وقت الشاشة ← وقت التوقف ← جدوله على ساعات نومك.</span></div></div>'
    + '</div></section>';

  html += '<section class="card tight">'
    + '<div class="card-head"><h2>إزاي الاتنين يشتغلوا مع بعض</h2></div>'
    + '<div class="hint">خلي مؤقت التطبيق في الموبايل هو «الحد الأخير» اللي مش بيتخطى، وخلي Control Hub هو اللي بيحسب وقتك ويسجّل محاولاتك ويقفلك وقت المذاكرة والنوم. كده لو حاولت تفتح من Control Hub هتلاقي شاشة منع، ولو حاولت من بره هتلاقي مؤقت النظام.</div>'
    + '</section>';

  return html;
}

/* ==========================================================================
   الهيكل والتنقل
   ========================================================================== */
let UNLOCKED = false;
let liveWin = null;
let pendingNote = null;
let blockState = null;
let pinCb = null;
let lastStatusKey = null;

const VIEWS = {
  '/': viewHome,
  '/apps': viewApps,
  '/limits': viewLimits,
  '/reports': viewReports,
  '/log': viewLog,
  '/settings': viewSettings,
  '/outside': viewOutside
};

function navItem(n, key, mobile){
  const on = key === n.key;
  if (mobile) {
    return '<a href="'+n.href+'" class="'+(on?'on':'')+'"><span class="ti">'+icon(n.icon, on?18:17)+'</span><span>'+n.label+'</span></a>';
  }
  return '<a href="'+n.href+'" class="'+(on?'on':'')+'"><span class="ti">'+icon(n.icon,16)+'</span><span>'+n.label+'</span></a>';
}

function render(){
  const key = routeKey();
  const view = VIEWS[key] || viewHome;
  const st = currentStatus();
  lastStatusKey = st.key;

  const pill = '<span class="status-pill '+(st.key==='study'?'is-study':st.key==='sleep'?'is-sleep':st.key==='emergency'?'is-emergency':st.key==='break'?'is-break':'')+'">'
    + '<span class="dot"></span>'+esc(st.label)+'</span>';

  let sessionHtml = '';
  if (S.session) {
    const app = getApp(S.session.appId);
    if (app) {
      sessionHtml = '<div class="session">'
        + '<div class="ico sm" style="background:'+esc(app.color)+'22;border-color:'+esc(app.color)+'44;color:'+esc(app.color)+'">'+esc(app.glyph)+'</div>'
        + '<div class="grow"><div class="t">مفتوح دلوقتي · '+esc(app.name)+'</div>'
        +   '<div class="v" data-live="session-secs">'+fmtCountdown(sessionSecs()*1000)+'</div>'
        +   '<div class="t" style="font-size:10.5px">بيتحسب من لحظة الفتح لحد ما تقفل النافذة</div></div>'
        + '<button class="btn sm primary" data-act="end-session">خلصت</button>'
        + '</div>';
    }
  }

  const shell = $('#shell');
  shell.innerHTML =
      '<aside class="rail">'
    +   '<div class="brand"><div class="brand-mark">C</div><div class="brand-txt"><b>Control Hub</b><span>أنت تتحكم في وقتك</span></div></div>'
    +   '<nav>'+NAV.map(n => navItem(n,key,false)).join('')+NAV_MORE.map(n => navItem(n,key,false)).join('')+'</nav>'
    +   '<div class="rail-foot">البيانات على جهازك بس<div style="margin-top:6px;opacity:.75">نسخة 1.0</div></div>'
    + '</aside>'
    + '<div class="content">'
    +   '<header class="topbar">'
    +     '<div class="topbar-brand"><div class="brand-mark">C</div><div class="brand-txt"><b>Control Hub</b><span>وقتك في إيدك</span></div></div>'
    +     '<div style="margin-inline-start:auto">'+pill+'</div>'
    +   '</header>'
    +   '<main class="view" id="view"></main>'
    +   sessionHtml
    + '</div>'
    + '<nav class="tabbar">'+NAV.map(n => navItem(n,key,true)).join('')+'</nav>';

  $('#view').innerHTML = view();
  updateLive();
}

function updateLive(){
  const used = totalUsageLive();
  const sh = sharedLimit();
  const remain = sh === null ? null : Math.max(0, sh*60 - used);

  const u = document.querySelector('[data-live="used"]');
  if (u) u.innerHTML = fmtShort(used) + '<small>' + (sh !== null ? 'من ' + fmtShort(sh*60) : 'من غير حد') + '</small>';
  const r = document.querySelector('[data-live="remain"]');
  if (r) r.textContent = remain !== null ? 'الباقي لك النهاردة ' + fmtShort(remain) : 'مفيش حد مشترك متحدد';
  const ring = document.querySelector('[data-live="ring"]');
  const pct = ringPct();
  if (ring) ring.style.setProperty('--p', pct.toFixed(1));
  const rl = document.querySelector('[data-live="ring-label"]');
  if (rl) rl.textContent = Math.round(pct) + '%';
  const ss = document.querySelector('[data-live="session-secs"]');
  if (ss) ss.textContent = fmtCountdown(sessionSecs()*1000);

  document.querySelectorAll('[data-live-app]').forEach(el => {
    const id = el.getAttribute('data-live-app');
    el.textContent = fmtShort(appUsageLive(id));
  });

  if (blockState) {
    const cd = document.querySelector('[data-live="countdown"]');
    if (cd && blockState.g.until) {
      const ms = blockState.g.until.getTime() - Date.now();
      cd.textContent = fmtCountdown(ms);
      if (ms <= 0) { closeBlock(); toast('الحظر خلص — تقدر تفتح دلوقتي'); }
    }
  }
}

/* ==========================================================================
   مودالات
   ========================================================================== */
function openModal(html){
  $('#modalRoot').innerHTML = '<div class="modal-root">'
    + '<div class="modal-back" data-act="close-modal"></div>'
    + '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>'
    + '</div>';
}
function closeModal(){ $('#modalRoot').innerHTML = ''; pinCb = null; }

function askPin(title, sub, cb){
  openModal('<h3>'+esc(title)+'</h3><p class="sub">'+esc(sub)+'</p>'
    + '<input class="pin-input" id="pinIn" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="••••">'
    + '<div class="err" id="pinErr"></div>'
    + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">إلغاء</button>'
    + '<button class="btn primary" data-act="pin-submit">تأكيد</button></div>');
  pinCb = cb;
  setTimeout(() => { const el = $('#pinIn'); if (el) el.focus(); }, 60);
}

function toast(msg){
  const root = $('#toastRoot');
  root.innerHTML = '<div class="toast">'+esc(msg)+'</div>';
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { root.innerHTML = ''; }, 2600);
}

async function hashPin(pin){
  const s = 'controlhub|' + pin;
  if (window.crypto && crypto.subtle && crypto.subtle.digest) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
    } catch (e) {}
  }
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return 'f' + (h >>> 0).toString(16);
}

/* ==========================================================================
   شاشة المنع
   ========================================================================== */
function showBlock(app, g){
  blockState = { appId: app.id, g: g };
  const r = REASONS[g.reason] || { title:'مقفول', icon:'🚫' };
  let detail = '';
  if (g.reason === 'study') detail = 'وضع المذاكرة شغال لحد ' + fmtClock(g.until) + '. ' + (app.essential ? '' : 'التطبيق ده مش من الضروريات.');
  else if (g.reason === 'sleep') detail = 'وقت النوم بدأ. كل التطبيقات مقفولة لحد ' + fmtClock(g.until) + '.';
  else if (g.reason === 'break') detail = 'دلوقتي «' + (g.label || 'راحة') + '» — كل التطبيقات مقفولة لحد ' + fmtClock(g.until) + '.';
  else if (g.reason === 'appLimit') detail = 'خلصت حد ' + app.name + ' النهاردة (' + appLimit(app) + ' دقيقة). هيفتح تاني بكرة.';
  else if (g.reason === 'sharedLimit') detail = 'خلصت الحد المشترك النهاردة (' + sharedLimit() + ' دقيقة). وسائل التواصل هتفتح تاني بكرة.';

  const ms = g.until ? Math.max(0, g.until.getTime() - Date.now()) : 0;
  $('#blockRoot').innerHTML = '<div class="block">'
    + '<div class="shield">'+r.icon+'</div>'
    + '<h2>'+esc(r.title)+'</h2>'
    + '<p>'+esc(detail)+'</p>'
    + (g.until ? '<div class="countdown" data-live="countdown">'+fmtCountdown(ms)+'</div><div class="cd-lbl">هيفتح تاني بعد</div>' : '')
    + '<div class="block-actions">'
    +   '<button class="btn primary" data-act="block-pin">فتح ٥ دقائق بالـPIN</button>'
    +   (app.essential
          ? '<button class="btn ghost" data-act="block-emergency">وضع طوارئ ١٥ دقيقة</button>'
          : '<button class="btn ghost" data-act="block-emergency" disabled>الطوارئ للضروري بس</button>')
    +   '<button class="btn ghost" data-act="block-back">رجوع</button>'
    + '</div>'
    + '<div class="hint" style="max-width:320px">كل محاولة بتتسجّل في السجل.</div>'
    + '</div>';
  document.body.style.overflow = 'hidden';
}
function closeBlock(){
  blockState = null;
  $('#blockRoot').innerHTML = '';
  document.body.style.overflow = '';
}

/* ==========================================================================
   الجلسات
   ========================================================================== */
function endSession(silent){
  if (!S.session) return;
  beat();
  const s = S.session;
  const secs = Math.max(0, Math.floor(s.accrued || 0));
  const app = getApp(s.appId);
  addUsage(s.appId, secs, s.start);
  S.session = null;
  liveWin = null;
  save();
  if (!silent) {
    if (app) toast('تسجّل ' + fmtSession(secs) + ' على ' + app.name);
    render();
  }
}

function openApp(id){
  const app = getApp(id);
  if (!app) return;
  const g = gate(app);
  if (g.blocked) {
    bumpAttempt(id);
    logEvent('block', id, g.reason);
    showBlock(app, g);
    return;
  }
  if (S.session) endSession(true);

  // نافذة منفصلة باسم ثابت، عشان نقدر نعرف هي مفتوحة ولا لأ
  const winName = 'chapp_' + app.id;
  let win = null;
  try { win = window.open(app.url, winName); } catch (e) { win = null; }
  const pollable = !!(win && !win.closed);
  if (win) { try { win.opener = null; } catch (e) {} }
  liveWin = pollable ? win : null;

  const now = Date.now();
  S.session = { appId:id, start:now, last:now, accrued:0, win:winName, pollable:pollable, savedAt:now };
  const day = ensureDay(dateKey());
  if (!day[id]) day[id] = { secs:0, opens:0 };
  day[id].opens = (day[id].opens || 0) + 1;
  save();
  render();

  if (pollable) {
    toast('فاتح ' + app.name + ' في نافذة منفصلة — الوقت بيتحسب لحد ما تقفلها');
  } else {
    openModal('<h3>المتصفح منع النافذة</h3>'
      + '<p class="sub">افتح ' + esc(app.name) + ' من اللينك ده، والوقت هيتحسب لحد ما ترجع للتاب.</p>'
      + '<a class="btn primary wide" href="' + esc(app.url) + '" target="_blank" rel="noopener">افتح ' + esc(app.name) + '</a>'
      + '<div class="hint" style="margin-top:12px">الجلسة شغالة دلوقتي. أول ما ترجع هنا هتقفل وتتسجل.</div>'
      + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">تمام</button></div>');
  }
}

function finishSession(reason){
  if (!S.session) return;
  beat();
  const s = S.session;
  const secs = Math.max(0, Math.floor(s.accrued || 0));
  const app = getApp(s.appId);
  addUsage(s.appId, secs, s.start);
  S.session = null;
  liveWin = null;
  save();
  if (app) {
    const why = reason === 'window' ? ' (النافذة اتقفلت)' : reason === 'return' ? ' (رجعت للتاب)' : '';
    logEvent('session', s.appId, null, 'جلسة ' + fmtSession(secs) + why);
    toast('تسجّل ' + fmtSession(secs) + ' على ' + app.name);
  }
  render();
  if (app) {
    const lim = appLimit(app);
    if (lim !== null && usageOf(app.id) >= lim*60) {
      logEvent('block', app.id, 'appLimit');
      showBlock(app, { blocked:true, reason:'appLimit', until:tomorrowStart(new Date()) });
    }
  }
}

function tick(){
  if (!S.session) { if (blockState) updateLive(); return; }
  beat();
  const s = S.session;
  if (s.pollable && liveWin && liveWin.closed) { finishSession('window'); return; }
  const st = currentStatus();
  if (st.key !== lastStatusKey) render(); else updateLive();
}

function reconcileSession(){
  if (!S.session) return;
  const s = S.session;
  const beatSecs = Math.max(0, Math.min((Date.now() - (s.last || s.start)) / 1000, 600));
  const secs = Math.floor((s.accrued || 0) + beatSecs);
  const app = getApp(s.appId);
  if (secs >= 1) addUsage(s.appId, secs, s.start);
  S.session = null;
  liveWin = null;
  save();
  if (secs >= 30 && app) pendingNote = 'الجلسة اللي فاتت (' + app.name + ') اتسجلت ' + fmtSession(secs);
}

/* ==========================================================================
   مودالات متخصصة
   ========================================================================== */
function openPinSet(onDone){
  openModal('<h3>رمز PIN</h3><p class="sub">٤ أرقام على الأقل — بيمنع تغيير الإعدادات وتخطي الحظر</p>'
    + '<div class="field"><label>الرمز الجديد</label><input class="input" id="pinNew" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></div>'
    + '<div class="field" style="margin-top:10px"><label>تأكيد الرمز</label><input class="input" id="pinNew2" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></div>'
    + '<div class="err" id="pinErr"></div>'
    + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">إلغاء</button>'
    + '<button class="btn primary" data-act="pin-save">حفظ</button></div>');
  setTimeout(() => { const el = $('#pinNew'); if (el) el.focus(); }, 60);
  pinSaveCb = onDone || null;
}
let pinSaveCb = null;

function openAppEditor(app){
  const isNew = !app;
  const a = app || { id: uid('app'), name:'', url:'', glyph:'★', color:'#6C7BFF', limit:30, essential:false };
  openModal('<h3>' + (isNew ? 'تطبيق جديد' : 'تعديل ' + esc(a.name)) + '</h3><p class="sub">الاسم والرابط والحد اليومي</p>'
    + '<div class="field"><label>الاسم</label><input class="input" id="fName" value="' + esc(a.name) + '"></div>'
    + '<div class="field" style="margin-top:10px"><label>الرابط</label><input class="input" id="fUrl" dir="ltr" value="' + esc(a.url) + '" placeholder="https://..."></div>'
    + '<div class="grid-2" style="margin-top:10px">'
    +   '<div class="field"><label>الحرف / الرمز</label><input class="input" id="fGlyph" maxlength="2" value="' + esc(a.glyph) + '"></div>'
    +   '<div class="field"><label>اللون</label><input class="input" id="fColor" type="color" value="' + esc(a.color) + '" style="padding:5px;height:46px"></div>'
    + '</div>'
    + '<div class="field" style="margin-top:10px"><label>الحد اليومي (دقيقة — فاضي = حر)</label><input class="input" id="fLimit" type="number" min="0" step="5" value="' + (a.limit == null ? '' : a.limit) + '"></div>'
    + '<label class="toggle" style="margin-top:14px"><input type="checkbox" id="fEss" ' + (a.essential ? 'checked' : '') + '><span class="track"></span><span class="lbl">تطبيق ضروري</span></label>'
    + '<div class="err" id="pinErr"></div>'
    + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">إلغاء</button>'
    + '<button class="btn primary" data-act="save-app" data-id="' + esc(a.id) + '">حفظ</button></div>'
    + (isNew ? '' : '<button class="btn danger wide" style="margin-top:10px" data-act="delete-app" data-id="' + esc(a.id) + '">حذف التطبيق</button>'));
}

function openBreakEditor(){
  openModal('<h3>فترة راحة</h3><p class="sub">في الفترة دي كل التطبيقات بتقفل — راحة إجبارية</p>'
    + '<div class="field"><label>الاسم</label><input class="input" id="bLabel" value="راحة"></div>'
    + '<div class="grid-2" style="margin-top:10px">'
    +   '<div class="field"><label>من</label><input class="input" id="bStart" type="time" value="11:00"></div>'
    +   '<div class="field"><label>لحد</label><input class="input" id="bEnd" type="time" value="11:20"></div>'
    + '</div>'
    + '<div class="err" id="pinErr"></div>'
    + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">إلغاء</button>'
    + '<button class="btn primary" data-act="save-break">حفظ</button></div>');
}

function confirmModal(title, text, okLabel, onOk){
  openModal('<h3>' + esc(title) + '</h3><p class="sub">' + esc(text) + '</p>'
    + '<div class="modal-foot"><button class="btn ghost" data-act="close-modal">إلغاء</button>'
    + '<button class="btn danger" data-act="confirm-ok">' + esc(okLabel || 'تأكيد') + '</button></div>');
  confirmCb = onOk;
}
let confirmCb = null;

function showIntro(){
  openModal('<div style="text-align:center"><div class="brand-mark" style="margin:0 auto 12px;width:52px;height:52px;border-radius:16px;font-size:22px">C</div>'
    + '<h3 style="font-size:19px">Control Hub</h3>'
    + '<p class="sub" style="margin-bottom:6px">أنت تتحكم في وقتك، مش التطبيقات تتحكم فيك</p></div>'
    + '<div class="hint" style="margin:14px 0">كل وسائل التواصل في مكان واحد، بحد يومي لكل تطبيق، ووضع مذاكرة ووضع نوم، وشاشة منع لما تتجاوز الحد. التطبيقات بتفتح في نافذة منفصلة والوقت بيتحسب عليها. كل حاجة بتتخزن على جهازك.</div>'
    + '<div class="modal-foot" style="flex-direction:column">'
    +   '<button class="btn primary" data-act="intro-pin">ابدأ — وحط رمز PIN</button>'
    +   '<button class="btn ghost" data-act="intro-skip">تخطي دلوقتي</button>'
    + '</div>');
}

/* ==========================================================================
   تصدير واستيراد
   ========================================================================== */
function exportSettings(){
  const data = JSON.stringify(S, null, 2);
  const stamp = dateKey();
  try {
    const blob = new Blob([data], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'إعدادات-كنترول-هب-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('تم تنزيل ملف الإعدادات');
  } catch (e) {
    openModal('<h3>ملف الإعدادات</h3><p class="sub">المتصفح منع التنزيل — انسخ النص ده واحفظه في ملف.</p>'
      + '<textarea class="input" rows="10" style="font-size:11px;direction:ltr" readonly>' + esc(data) + '</textarea>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">تمام</button></div>');
  }
}

function importSettings(file){
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.apps)) throw new Error('bad');
      const next = normalize(parsed);
      confirmModal('استيراد الإعدادات', 'هيتم استبدال كل بياناتك الحالية (الحدود والاستخدام) بالملف ده.', 'استورد', () => {
        S = next; S.session = null; save();
        closeModal(); render(); toast('تم استيراد الإعدادات');
      });
    } catch (e) {
      toast('الملف مش صالح');
    }
  };
  reader.readAsText(file);
}

/* ==========================================================================
   الأحداث
   ========================================================================== */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.getAttribute('data-act');
  const id = t.getAttribute('data-id');

  switch (act) {
    case 'close-modal': closeModal(); break;

    case 'pin-submit': {
      const el = $('#pinIn');
      const val = el ? el.value.trim() : '';
      if (!val) return;
      const h = await hashPin(val);
      if (h === S.pin) { const cb = pinCb; closeModal(); if (cb) cb(); }
      else { const err = $('#pinErr'); if (err) err.textContent = 'الرمز غلط، جرّب تاني'; if (el) { el.value = ''; el.focus(); } }
      break;
    }

    case 'pin-save': {
      const a = ($('#pinNew') || {}).value || '';
      const b = ($('#pinNew2') || {}).value || '';
      const err = $('#pinErr');
      if (a.trim().length < 4) { if (err) err.textContent = 'الرمز لازم ٤ أرقام على الأقل'; return; }
      if (a.trim() !== b.trim()) { if (err) err.textContent = 'الرمزين مش زي بعض'; return; }
      S.pin = await hashPin(a.trim());
      UNLOCKED = true;
      save();
      const cb = pinSaveCb; pinSaveCb = null;
      closeModal();
      toast('تم حفظ رمز PIN');
      if (cb) cb(); else render();
      break;
    }

    case 'unlock': askPin('فتح الإعدادات', 'اكتب رمز PIN', () => { UNLOCKED = true; render(); }); break;

    case 'pin-change': openPinSet(); break;
    case 'pin-remove':
      confirmModal('شيل رمز PIN', 'كده أي حد يفتح الجهاز يقدر يغيّر الحدود. متأكد؟', 'شيله', () => {
        S.pin = null; save(); closeModal(); render(); toast('تم شيل الرمز');
      });
      break;

    case 'daytype': {
      const v = t.getAttribute('data-v');
      S.overrides[dateKey()] = v;
      save(); render(); toast('النهاردة ' + dayTypeLabel(v));
      break;
    }

    case 'toggle-essential': {
      const app = getApp(id); if (!app) break;
      app.essential = !app.essential; save(); render();
      break;
    }

    case 'add-app': openAppEditor(null); break;
    case 'edit-app': openAppEditor(getApp(id)); break;

    case 'save-app': {
      const name = ($('#fName') || {}).value || '';
      let url = ($('#fUrl') || {}).value || '';
      const glyph = ($('#fGlyph') || {}).value || '★';
      const color = ($('#fColor') || {}).value || '#6C7BFF';
      const limitRaw = ($('#fLimit') || {}).value || '';
      const ess = ($('#fEss') || {}).checked || false;
      const err = $('#pinErr');
      if (!name.trim()) { if (err) err.textContent = 'اكتب اسم التطبيق'; return; }
      url = url.trim();
      if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
      if (!url) { if (err) err.textContent = 'اكتب رابط التطبيق'; return; }
      const limit = limitRaw === '' ? null : Math.max(0, Number(limitRaw));
      const existing = getApp(id);
      if (existing) {
        existing.name = name.trim(); existing.url = url; existing.glyph = glyph.slice(0,2);
        existing.color = color; existing.limit = limit; existing.essential = ess;
      } else {
        S.apps.push({ id: id || uid('app'), name: name.trim(), url: url, glyph: glyph.slice(0,2), color: color, limit: limit, essential: ess });
      }
      save(); closeModal(); render(); toast('تم الحفظ');
      break;
    }

    case 'delete-app': {
      const app = getApp(id); if (!app) break;
      confirmModal('حذف ' + app.name, 'هيتشال من القائمة مع إحصائياته في العرض (الاستخدام القديم بيفضل في البيانات).', 'احذف', () => {
        S.apps = S.apps.filter(a => a.id !== id);
        if (S.session && S.session.appId === id) S.session = null;
        save(); closeModal(); render(); toast('اتحذف');
      });
      break;
    }

    case 'add-break': openBreakEditor(); break;
    case 'save-break': {
      const label = ($('#bLabel') || {}).value || 'راحة';
      const start = ($('#bStart') || {}).value || '11:00';
      const end = ($('#bEnd') || {}).value || '11:20';
      const err = $('#pinErr');
      if (start === end) { if (err) err.textContent = 'البداية والنهاية زي بعض'; return; }
      S.limits.breaks.push({ id: uid('br'), label: label.trim(), start: start, end: end });
      save(); closeModal(); render(); toast('اتضافت فترة راحة');
      break;
    }
    case 'del-break': {
      S.limits.breaks = S.limits.breaks.filter(b => b.id !== id);
      save(); render();
      break;
    }

    case 'open-app': openApp(id); break;
    case 'end-session': endSession(false); break;

    case 'start-emergency': {
      const run = () => {
        S.emergencyUntil = Date.now() + 15*60*1000;
        logEvent('emergency', null, null, 'وضع طوارئ ١٥ دقيقة');
        save(); render(); toast('وضع طوارئ شغّال ١٥ دقيقة للضروري بس');
      };
      if (S.pin) askPin('وضع طوارئ', 'اكتب PIN عشان تفتح ١٥ دقيقة للتطبيقات الضرورية', run);
      else confirmModal('وضع طوارئ', 'هيفتح التطبيقات الضرورية ١٥ دقيقة بس.', 'شغّله', () => { closeModal(); run(); });
      break;
    }
    case 'end-emergency': {
      S.emergencyUntil = null; save(); render(); toast('اتقفل وضع الطوارئ');
      break;
    }

    case 'block-pin': {
      const app = getApp(blockState && blockState.appId);
      const grant = () => {
        if (!app) return;
        S.bypass[app.id] = Date.now() + 5*60*1000;
        logEvent('bypass', app.id, null, 'فتح ٥ دقائق بالـPIN');
        save(); closeBlock(); render(); toast('اتفتح ٥ دقائق — الوقت بيتحسب');
        openApp(app.id);
      };
      if (S.pin) askPin('فتح بالـPIN', 'هيفتح ' + (app ? app.name : 'التطبيق') + ' ٥ دقائق بس', grant);
      else confirmModal('فتح ٥ دقائق', 'مفيش PIN متحدد — الفتح هيتسجّل في السجل.', 'افتح', () => { closeModal(); grant(); });
      break;
    }
    case 'block-emergency': {
      const app = getApp(blockState && blockState.appId);
      if (!app || !app.essential) { toast('الطوارئ للتطبيقات الضرورية بس'); break; }
      const run = () => {
        S.emergencyUntil = Date.now() + 15*60*1000;
        logEvent('emergency', app.id, null, 'طوارئ ١٥ دقيقة من شاشة المنع');
        save(); closeBlock(); render(); toast('طوارئ ١٥ دقيقة'); openApp(app.id);
      };
      if (S.pin) askPin('وضع طوارئ', 'اكتب PIN عشان تفتح ١٥ دقيقة', run);
      else confirmModal('وضع طوارئ', 'هيفتح التطبيقات الضرورية ١٥ دقيقة.', 'شغّله', () => { closeModal(); run(); });
      break;
    }
    case 'block-back': closeBlock(); break;

    case 'export': exportSettings(); break;
    case 'import': { const f = $('#importFile'); if (f) f.click(); break; }
    case 'reset':
      confirmModal('مسح كل البيانات', 'هتتمسح الحدود والاستخدام والسجل ورمز PIN. مفيش رجوع.', 'امسح', () => {
        S = defaultState(); S.introSeen = true; UNLOCKED = true; save(); closeModal(); render(); toast('اتمسحت كل البيانات');
      });
      break;

    case 'intro-pin':
      S.introSeen = true; save();
      openPinSet(() => { closeModal(); render(); });
      break;
    case 'intro-skip':
      S.introSeen = true; save(); closeModal(); render();
      break;

    case 'confirm-ok': {
      const cb = confirmCb; confirmCb = null;
      closeModal();
      if (cb) cb();
      break;
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const el = e.target;
  if (!el || !el.id) return;
  if (el.id === 'pinIn') { const b = document.querySelector('[data-act="pin-submit"]'); if (b) b.click(); }
  if (el.id === 'pinNew2') { const b = document.querySelector('[data-act="pin-save"]'); if (b) b.click(); }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el && el.id === 'importFile' && el.files && el.files[0]) { importSettings(el.files[0]); el.value = ''; return; }
  if (!el || !el.dataset || !el.dataset.set) return;
  const k = el.dataset.set;
  const v = el.value;

  if (k === 'shared') {
    S.limits.shared[el.dataset.type] = v.trim() === '' ? null : Math.max(0, Number(v));
    save(); toast('اتحفظ');
  } else if (k === 'applimit') {
    const t = dayType();
    if (!S.limits.perApp[t]) S.limits.perApp[t] = {};
    if (v.trim() === '') delete S.limits.perApp[t][el.dataset.id];
    else S.limits.perApp[t][el.dataset.id] = Math.max(0, Number(v));
    save(); toast('اتحفظ'); render();
  } else if (k === 'study-start') { S.limits.study.start = v; save(); render(); }
  else if (k === 'study-end') { S.limits.study.end = v; save(); render(); }
  else if (k === 'sleep-start') { S.limits.sleep.start = v; save(); render(); }
  else if (k === 'sleep-end') { S.limits.sleep.end = v; save(); render(); }
  else if (k === 'study-enabled') { S.limits.study.enabled = el.checked; save(); render(); }
  else if (k === 'sleep-enabled') { S.limits.sleep.enabled = el.checked; save(); render(); }
});

window.addEventListener('hashchange', () => { closeBlock(); render(); window.scrollTo(0,0); });
window.addEventListener('pagehide', () => { if (S && S.session) endSession(true); });

/* ==========================================================================
   التشغيل
   ========================================================================== */
(function init(){
  S = loadState();
  reconcileSession();
  render();
  if (pendingNote) { toast(pendingNote); pendingNote = null; }
  if (!S.introSeen) showIntro();
  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (S.session) { beat(); save(); } return; }
    if (S.session) {
      beat();
      if (!S.session.pollable) { finishSession('return'); }
    }
    if (blockState) { const app = getApp(blockState.appId); if (app) { const g = gate(app); if (!g.blocked) closeBlock(); else { blockState.g = g; } } }
    updateLive();
  });
})();
