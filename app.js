'use strict';
/* ==========================================================================
   Control Hub v2 — Virtual Workspace · النواة
   الحالة، الترجمة، الوقت، الحدود، أوضاع التركيز، الجلسات، المزامنة.
   ========================================================================== */
window.CH = window.CH || {};
(function () {
  const CH = window.CH;
  const DB = window.CHDB;

  CH.VERSION = '2.0.0';
  CH.SCHEMA_VERSION = 2;
  CH.DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  CH.DAYS_AR_SHORT = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  CH.DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  CH.DAYS_EN_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* =============================== الترجمة =============================== */
  const I18N = {
    ar: {
      appName: 'Control Hub', tagline: 'مساحة عمل افتراضية',
      start: 'ابدأ', apps: 'التطبيقات', searchApps: 'دوّر على تطبيق…',
      settings: 'الإعدادات', controlCenter: 'مركز التحكم', reports: 'التقارير', focus: 'أوضاع التركيز',
      notifications: 'الإشعارات', noNotifications: 'مفيش إشعارات لحد الآن.', markAllRead: 'تحديد الكل كمقروء',
      quickSettings: 'إعدادات سريعة', theme: 'المظهر', dark: 'داكن', light: 'فاتح', language: 'اللغة',
      wallpaper: 'الخلفية', online: 'متصل', offline: 'مفيش نت', syncing: 'بيزامن…', synced: 'متزامن',
      pendingSync: 'مستني مزامنة', account: 'الحساب', signIn: 'تسجيل الدخول', signUp: 'حساب جديد',
      signOut: 'تسجيل الخروج', email: 'الإيميل', password: 'كلمة السر', confirmPassword: 'تأكيد كلمة السر',
      displayName: 'الاسم', forgot: 'نسيت كلمة السر؟', newPassword: 'كلمة السر الجديدة', save: 'حفظ',
      cancel: 'إلغاء', close: 'إغلاق', minimize: 'تصغير', maximize: 'تكبير', restore: 'استرجاع',
      today: 'النهاردة', week: 'الأسبوع', yesterday: 'أمس', used: 'المستخدم', remaining: 'المتبقي',
      limit: 'الحد', unlimited: 'بلا حد', mostUsed: 'الأكثر استخدامًا', sessionsLog: 'سجل الجلسات',
      totalToday: 'إجمالي النهاردة', sharedLimit: 'الحد المشترك', appLimit: 'حد التطبيق',
      focusNow: 'وضع التركيز', noFocus: 'مفيش وضع تركيز شغّال', weeklySummary: 'ملخص الأسبوع',
      blockedAppLimit: 'خلص حد التطبيق النهاردة', blockedSharedLimit: 'خلص الحد المشترك النهاردة',
      blockedFocus: 'وضع التركيز شغّال', blockedWindow: 'مش من أوقات السماح', nextAllowed: 'يرجع يفتح',
      openExternal: 'افتح في نافذة خارجية', openInside: 'افتح جوه المساحة',
      embedSupported: 'شغّال جوه المساحة', embedLimited: 'شغّال بشكل محدود', embedExternal: 'بيفتح بره بس',
      startSession: 'ابدأ جلسة', endSession: 'اقفل الجلسة', sessionRunning: 'الجلسة شغّالة',
      noData: 'مفيش بيانات لسه', loading: 'بيحمّل…', error: 'حصل خطأ', retry: 'جرّب تاني',
      localMode: 'وضع محلي', guest: 'بدون حساب',
      localNote: 'البيانات محفوظة على الجهاز ده بس. سجّل الدخول عشان تتزامن مع حسابك.',
      connectCloud: 'الاتصال بالسحابة', cloudOn: 'متصل بالسحابة', cloudOff: 'الوضع المحلي',
      signInTitle: 'ادخل على حسابك', signUpTitle: 'اعمل حساب جديد', resetTitle: 'إعادة تعيين كلمة السر',
      resetSent: 'بعتنا رسالة فيها لينك إعادة التعيين على إيميلك.', confirmSent: 'بعتنا رسالة تأكيد على إيميلك. أكّد وبعدين ادخل.',
      welcomeBack: 'أهلًا بيك تاني', createAccount: 'إنشاء الحساب', haveAccount: 'عندك حساب؟',
      noAccount: 'معندكش حساب؟', authNeeded: 'الحساب اختياري — المساحة شغالة من غيره.',
      limitsTab: 'الحدود', focusTab: 'التركيز', appearanceTab: 'الشكل', dataTab: 'البيانات', aboutTab: 'حول',
      servicesTab: 'الخدمات', accountTab: 'الحساب',
      grace: 'دقايق سماح', allowedHours: 'أوقات السماح', days: 'الأيام', from: 'من', to: 'ل',
      allowedApps: 'التطبيقات المسموحة', saveSchedule: 'حفظ الوضع', deleteSchedule: 'حذف',
      modeStudy: 'مذاكرة', modeSleep: 'نوم', modeCustom: 'مخصص', activeNow: 'شغّال دلوقتي',
      upcoming: 'بعدين', endsIn: 'باقي', startsIn: 'يبدأ بعد', exportData: 'تصدير البيانات',
      importData: 'استيراد', clearData: 'مسح بيانات الجهاز', resetAll: 'تصفير كل حاجة',
      deviceLabel: 'الجهاز', version: 'الإصدار', sessionsCount: 'عدد الجلسات', avgPerDay: 'متوسط اليوم',
      compareDays: 'مقارنة الأيام', dateCol: 'التاريخ', appCol: 'التطبيق', durationCol: 'المدة',
      startCol: 'البداية', endCol: 'النهاية', kindCol: 'النوع', embedded: 'جوه المساحة', external: 'نافذة خارجية',
      perApp: 'لكل تطبيق', shared: 'مشترك', remainingShared: 'المتبقي من المشترك',
      graceLeft: 'باقي من السماح', blockedTitle: 'التطبيق مقفول دلوقتي',
      backToDesktop: 'رجوع للسطح', notificationsEmpty: 'لسه مفيش حاجة حصلت.',
      openSettings: 'افتح الإعدادات', notConfigured: 'قاعدة البيانات مش متوصّلة',
      configureHint: 'الموقع شغّال في الوضع المحلي. تقدر تلصق Project URL و anon key من إعدادات الحساب.',
      urlLabel: 'Project URL', anonLabel: 'anon key', saveConfig: 'حفظ الاتصال', configSaved: 'اتحفظ الاتصال.',
      wallpaperPresets: 'خلفيات جاهزة', customImage: 'صورة من لينك', pasteUrl: 'الصق لينك الصورة',
      chooseFile: 'اختار صورة من جهازك', wallpaperReset: 'رجّع الافتراضي', searchPlaceholder: 'اكتب اسم التطبيق',
      browserHome: 'المتصفح الداخلي', browserUrl: 'اكتب لينك أو دور', go: 'روح',
      blockedSiteTitle: 'الموقع ده بيرفض يشتغل جوه نافذة',
      limitMinutes: 'الحد اليومي (دقايق)', minutesShort: 'د', hoursShort: 'س', secondsShort: 'ث',
      noLimitPlaceholder: 'سيبه فاضي = بلا حد', saved: 'اتحفظ', addSchedule: 'أضف وضع جديد',
      totalWeek: 'إجمالي الأسبوع', focusAll: 'كل التطبيقات', signInPrompt: 'سجّل الدخول عشان بياناتك تتزامن.',
      accountLocal: 'شغّال محليًا', lastSync: 'آخر مزامنة', queue: 'عمليات مستنية', refresh: 'تحديث',
      confirmEmailNote: 'لو مفيش رسالة، بص في الـ Spam.', errorGeneric: 'حصل خطأ، جرّب تاني.',
      deleteConfirm: 'متأكد؟ الخطوة دي مش بترجع.', yes: 'أيوة', no: 'لأ',
      appWindow: 'نافذة التطبيق', desktop: 'سطح المكتب', minimizeAll: 'صغّر الكل',
      aboutText: 'Control Hub مساحة عمل افتراضية جوه المتصفح: تطبيقات في نوافذ، حدود وقت حقيقية، أوضاع تركيز، وتقارير من بياناتك.',
      storageNote: 'بيتحفظ تلقائيًا على الجهاز', syncNote: 'مع حسابك: بيتزامن بين الأجهزة.',
      sessionExternalNote: 'النافذة الخارجية مفتوحة — العداد بيحسب طول ما هي مفتوحة.',
      limitsSavedNote: 'أي تعديل بيطبق فورًا على الجلسة الجاية.',
      externalNote: 'الموقع ده بيرفض يشتغل جوه نافذة — بيبعت X-Frame-Options أو CSP frame-ancestors بتمنع التضمين. فبيفتح في نافذة منفصلة، والعداد بيحسب طول ما النافذة دي مفتوحة. أي وقت بتقضيه بره نوافذ Control Hub مش بيتحسب ومش بنقدر نشوفه.',
      embedInsideNote: 'الموقع ده بيسمح بالعرض جوه نافذة، فبيشتغل هنا مباشرة والوقت بيتحسب من لحظة الفتح.',
      browserNote: 'المتصفح الداخلي بيفتح اللينك جوه نافذة. المواقع اللي بتمنع التضمين بتظهر برسالة وزر فتح خارجي — مفيش أي تجاوز للسياسات.',
      unreadCount: 'غير مقروء',
      studyDay: 'يوم دراسة', holidayDay: 'إجازة', dayType: 'نوع اليوم',
      sharedStudy: 'الحد المشترك · يوم دراسة', sharedHoliday: 'الحد المشترك · إجازة',
      kindStudy: 'مذاكرة', kindSleep: 'نوم', kindBreak: 'راحة',
      localOnlyNote: 'الإعدادات دي محفوظة على الجهاز (مفيش عمود ليها في قاعدة البيانات).',
      limitsDbNote: 'الحد المشترك ودقايق السماح بيتحفظوا في حسابك. حدود كل تطبيق لوحده وسماحه محفوظين على الجهاز لحد ما نضيف عمود ليهم.',
      localPill: 'على الجهاز',
      todayLimit: 'حد النهاردة', open: 'افتح'
    },
    en: {
      appName: 'Control Hub', tagline: 'A virtual workspace',
      start: 'Start', apps: 'Apps', searchApps: 'Search apps…',
      settings: 'Settings', controlCenter: 'Control Center', reports: 'Reports', focus: 'Focus modes',
      notifications: 'Notifications', noNotifications: 'Nothing here yet.', markAllRead: 'Mark all read',
      quickSettings: 'Quick settings', theme: 'Theme', dark: 'Dark', light: 'Light', language: 'Language',
      wallpaper: 'Wallpaper', online: 'Online', offline: 'Offline', syncing: 'Syncing…', synced: 'Synced',
      pendingSync: 'Pending sync', account: 'Account', signIn: 'Sign in', signUp: 'Create account',
      signOut: 'Sign out', email: 'Email', password: 'Password', confirmPassword: 'Confirm password',
      displayName: 'Name', forgot: 'Forgot password?', newPassword: 'New password', save: 'Save',
      cancel: 'Cancel', close: 'Close', minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore',
      today: 'Today', week: 'Week', yesterday: 'Yesterday', used: 'Used', remaining: 'Left',
      limit: 'Limit', unlimited: 'No limit', mostUsed: 'Most used', sessionsLog: 'Sessions log',
      totalToday: 'Today total', sharedLimit: 'Shared limit', appLimit: 'App limit',
      focusNow: 'Focus mode', noFocus: 'No focus mode active', weeklySummary: 'Weekly summary',
      blockedAppLimit: 'Daily app limit reached', blockedSharedLimit: 'Daily shared limit reached',
      blockedFocus: 'Focus mode is active', blockedWindow: 'Outside allowed hours', nextAllowed: 'Available again',
      openExternal: 'Open in a new window', openInside: 'Open inside',
      embedSupported: 'Runs inside the workspace', embedLimited: 'Limited inside', embedExternal: 'Opens outside only',
      startSession: 'Start session', endSession: 'End session', sessionRunning: 'Session running',
      noData: 'No data yet', loading: 'Loading…', error: 'Something went wrong', retry: 'Try again',
      localMode: 'Local mode', guest: 'No account',
      localNote: 'Data lives on this device only. Sign in to sync it with your account.',
      connectCloud: 'Cloud connection', cloudOn: 'Cloud connected', cloudOff: 'Local mode',
      signInTitle: 'Sign in to your account', signUpTitle: 'Create an account', resetTitle: 'Reset password',
      resetSent: 'We sent a reset link to your email.', confirmSent: 'We sent a confirmation link. Confirm, then sign in.',
      welcomeBack: 'Welcome back', createAccount: 'Create account', haveAccount: 'Have an account?',
      noAccount: 'No account?', authNeeded: 'Accounts are optional — the workspace works without one.',
      limitsTab: 'Limits', focusTab: 'Focus', appearanceTab: 'Appearance', dataTab: 'Data', aboutTab: 'About',
      servicesTab: 'Services', accountTab: 'Account',
      grace: 'Grace minutes', allowedHours: 'Allowed hours', days: 'Days', from: 'From', to: 'To',
      allowedApps: 'Allowed apps', saveSchedule: 'Save mode', deleteSchedule: 'Delete',
      modeStudy: 'Study', modeSleep: 'Sleep', modeCustom: 'Custom', activeNow: 'Active now',
      upcoming: 'Later', endsIn: 'Ends in', startsIn: 'Starts in', exportData: 'Export data',
      importData: 'Import', clearData: 'Clear device data', resetAll: 'Reset everything',
      deviceLabel: 'Device', version: 'Version', sessionsCount: 'Sessions', avgPerDay: 'Daily average',
      compareDays: 'Day comparison', dateCol: 'Date', appCol: 'App', durationCol: 'Duration',
      startCol: 'Start', endCol: 'End', kindCol: 'Type', embedded: 'In workspace', external: 'External window',
      perApp: 'Per app', shared: 'Shared', remainingShared: 'Shared left',
      graceLeft: 'Grace left', blockedTitle: 'This app is locked right now',
      backToDesktop: 'Back to desktop', notificationsEmpty: 'Nothing has happened yet.',
      openSettings: 'Open settings', notConfigured: 'Database not connected',
      configureHint: 'Running in local mode. Paste the Project URL and anon key in account settings.',
      urlLabel: 'Project URL', anonLabel: 'anon key', saveConfig: 'Save connection', configSaved: 'Connection saved.',
      wallpaperPresets: 'Presets', customImage: 'Image URL', pasteUrl: 'Paste an image link',
      chooseFile: 'Choose a file', wallpaperReset: 'Reset to default', searchPlaceholder: 'App name',
      browserHome: 'Internal browser', browserUrl: 'Type a link or search', go: 'Go',
      blockedSiteTitle: 'This site refuses to run in a window',
      limitMinutes: 'Daily limit (minutes)', minutesShort: 'm', hoursShort: 'h', secondsShort: 's',
      noLimitPlaceholder: 'Empty = no limit', saved: 'Saved', addSchedule: 'Add a mode',
      totalWeek: 'Week total', focusAll: 'All apps', signInPrompt: 'Sign in to sync your data.',
      accountLocal: 'Running locally', lastSync: 'Last sync', queue: 'Queued writes', refresh: 'Refresh',
      confirmEmailNote: 'Check your spam folder if you do not see it.', errorGeneric: 'Something went wrong, try again.',
      deleteConfirm: 'Are you sure? This cannot be undone.', yes: 'Yes', no: 'No',
      appWindow: 'App window', desktop: 'Desktop', minimizeAll: 'Minimize all',
      aboutText: 'Control Hub is a virtual workspace in the browser: apps in windows, real time limits, focus modes, and reports from your own data.',
      storageNote: 'Saved automatically on this device', syncNote: 'With an account: synced across devices.',
      sessionExternalNote: 'External window is open — the timer counts while it stays open.',
      limitsSavedNote: 'Changes apply immediately to the next session.',
      externalNote: 'This site refuses to be framed — it sends X-Frame-Options or a CSP frame-ancestors rule. It opens in a separate window, and the timer counts while that window stays open. Time spent outside Control Hub windows is not counted and cannot be seen.',
      embedInsideNote: 'This site allows framing, so it runs here directly and time counts from the moment it opens.',
      browserNote: 'The internal browser loads a link inside a window. Sites that block framing show a message and an external-open button — no policy is bypassed.',
      unreadCount: 'unread',
      studyDay: 'Study day', holidayDay: 'Holiday', dayType: 'Day type',
      sharedStudy: 'Shared limit · study day', sharedHoliday: 'Shared limit · holiday',
      kindStudy: 'Study', kindSleep: 'Sleep', kindBreak: 'Break',
      localOnlyNote: 'Saved on this device (there is no column for it in the database).',
      limitsDbNote: 'The shared limit and grace minutes save to your account. Per-app limits and their grace stay on this device until there is a column for them.',
      localPill: 'On device',
      todayLimit: 'Today limit', open: 'Open'
    }
  };

  /* =============================== أدوات =============================== */
  const pad2 = n => String(n).padStart(2, '0');
  CH.dateKey = (d = new Date()) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  CH.uid = p => (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  CH.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  CH.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  CH.fmtDur = secs => {
    secs = Math.max(0, Math.round(secs || 0));
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    if (h) return h + ':' + pad2(m);
    if (m) return m + ' ' + CH.t('minutesShort');
    return s + ' ' + CH.t('secondsShort');
  };
  CH.fmtDurLong = secs => {
    secs = Math.max(0, Math.round(secs || 0));
    const h = Math.floor(secs / 3600), m = Math.round((secs % 3600) / 60);
    if (h && m) return h + ' ' + CH.t('hoursShort') + ' ' + m + ' ' + CH.t('minutesShort');
    if (h) return h + ' ' + CH.t('hoursShort');
    if (m) return m + ' ' + CH.t('minutesShort');
    return secs + ' ' + CH.t('secondsShort');
  };
  CH.fmtClock = d => {
    d = d || new Date();
    let h = d.getHours(); const m = pad2(d.getMinutes());
    const pm = h >= 12; h = h % 12; if (h === 0) h = 12;
    return h + ':' + m + ' ' + (CH.state && CH.state.prefs.lang === 'en' ? (pm ? 'PM' : 'AM') : (pm ? 'م' : 'ص'));
  };
  CH.fmtDate = d => {
    d = d || new Date();
    const lang = (CH.state && CH.state.prefs.lang) || 'ar';
    const days = lang === 'en' ? CH.DAYS_EN : CH.DAYS_AR;
    if (lang === 'en') return days[d.getDay()] + ', ' + (d.getMonth() + 1) + '/' + d.getDate();
    return days[d.getDay()] + ' ' + (d.getDate()) + '/' + (d.getMonth() + 1);
  };
  CH.fmtTime = ts => { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  CH.hm = s => String(s || '00:00').slice(0, 5);
  CH.hmToMin = s => { const a = String(s || '0:0').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); };
  CH.minOfDay = d => d.getHours() * 60 + d.getMinutes();

  CH.t = (key, vars) => {
    const lang = (CH.state && CH.state.prefs && CH.state.prefs.lang) || 'ar';
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ar[key] || key;
    if (vars) Object.keys(vars).forEach(k => { s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]); });
    return s;
  };
  CH.dayName = (i) => {
    const lang = (CH.state && CH.state.prefs.lang) || 'ar';
    return lang === 'en' ? CH.DAYS_EN[i] : CH.DAYS_AR[i];
  };

  /* =============================== الخدمات =============================== */
  /* نفس مفاتيح الخدمات اللي في قاعدة البيانات (managed_services.key) */
  const SERVICE_DEFS = [
    { key: 'facebook', ar: 'فيسبوك', en: 'Facebook', url: 'https://www.facebook.com', color: '#1877F2', glyph: 'f', embed: 'external', limit: 30 },
    { key: 'instagram', ar: 'إنستجرام', en: 'Instagram', url: 'https://www.instagram.com', color: '#E1306C', glyph: 'IG', embed: 'external', limit: 20 },
    { key: 'youtube', ar: 'يوتيوب', en: 'YouTube', url: 'https://www.youtube.com', color: '#FF0033', glyph: '▶', embed: 'external', limit: 45 },
    { key: 'tiktok', ar: 'تيك توك', en: 'TikTok', url: 'https://www.tiktok.com', color: '#00E0D5', glyph: '♪', embed: 'external', limit: 20 },
    { key: 'whatsapp', ar: 'واتساب', en: 'WhatsApp', url: 'https://web.whatsapp.com', color: '#25D366', glyph: '✆', embed: 'external', limit: null },
    { key: 'telegram', ar: 'تيليجرام', en: 'Telegram', url: 'https://web.telegram.org/a/', color: '#2AABEE', glyph: '✈', embed: 'external', limit: 30 },
    { key: 'x', ar: 'إكس', en: 'X', url: 'https://x.com', color: '#8A90A6', glyph: 'X', embed: 'external', limit: 15 },
    { key: 'reddit', ar: 'ريديت', en: 'Reddit', url: 'https://www.reddit.com', color: '#FF4500', glyph: 'r', embed: 'external', limit: null },
    { key: 'browser', ar: 'متصفح داخلي', en: 'Internal browser', url: '', color: '#6C8CFF', glyph: '◎', embed: 'supported', limit: 45, local: true }
  ];
  CH.SERVICE_DEFS = SERVICE_DEFS;
  CH.SYSTEM_APPS = ['settings', 'control', 'reports', 'focus', 'account'];
  CH.SYSTEM_DEFS = [
    { key: 'control', ar: 'مركز التحكم', en: 'Control Center', color: '#4F7CFF', glyph: '◉' },
    { key: 'reports', ar: 'التقارير', en: 'Reports', color: '#8B5CF6', glyph: '▤' },
    { key: 'focus', ar: 'أوضاع التركيز', en: 'Focus modes', color: '#10B981', glyph: '◐' },
    { key: 'settings', ar: 'الإعدادات', en: 'Settings', color: '#64748B', glyph: '⚙' }
  ];
  CH.svcName = svc => ((CH.state.prefs.lang === 'en' ? svc.en : svc.ar) || svc.ar || svc.key);
  CH.isSystem = key => CH.SYSTEM_APPS.indexOf(key) !== -1;

  /* =============================== الحالة =============================== */
  const LOCAL_KEY = 'controlhub.v2.local';
  const cacheKey = uid => 'controlhub.v2.user.' + uid;

  function defaultServices() {
    return SERVICE_DEFS.map((d, i) => ({
      key: d.key, ar: d.ar, en: d.en, url: d.url, color: d.color, glyph: d.glyph,
      embed: d.embed, limit: d.limit, grace: 2, enabled: true, sort: i, local: !!d.local
    }));
  }

  function defaultState() {
    return {
      v: 2,
      createdAt: Date.now(),
      user: null,
      device: { id: DB.uuid(), key: 'dev-' + Math.random().toString(36).slice(2, 8), label: deviceLabel(), platform: devicePlatform() },
      prefs: { theme: 'dark', lang: 'ar', wallpaper: { type: 'preset', value: 'aurora' }, accent: '#6C8CFF', introSeen: false },
      services: defaultServices(),
      limits: { study: 160, holiday: 240, grace: 2, rule: 'fri_sat' },
      focus: [
        { id: 'f-study', kind: 'study', days: [0, 1, 2, 3, 4], start: '08:00', end: '14:00', allowed: [], enabled: true },
        { id: 'f-sleep', kind: 'sleep', days: [0, 1, 2, 3, 4, 5, 6], start: '23:00', end: '06:00', allowed: [], enabled: true },
        { id: 'f-break', kind: 'break', days: [0, 1, 2, 3, 4, 5, 6], start: '11:00', end: '11:20', allowed: [], enabled: false }
      ],
      usage: {},
      sessions: [],
      restrictions: [],
      notifications: [],
      sync: { lastAt: 0, status: 'local', pending: 0 }
    };
  }

  function deviceLabel() {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'Android';
    if (/iPhone|iPad/i.test(ua)) return 'iOS';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Mac/i.test(ua)) return 'Mac';
    return 'Browser';
  }
  CH.deviceLabel = deviceLabel;
  /* القيم المسموحة في registered_devices.platform */
  function devicePlatform() {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Windows/i.test(ua)) return 'windows';
    if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
    if (/Linux/i.test(ua)) return 'linux';
    return 'web';
  }
  CH.devicePlatform = devicePlatform;

  function normalize(raw) {
    const d = defaultState();
    if (!raw || typeof raw !== 'object') return d;
    const s = Object.assign({}, d, raw);
    s.prefs = Object.assign({}, d.prefs, raw.prefs || {});
    s.prefs.wallpaper = Object.assign({}, d.prefs.wallpaper, (raw.prefs && raw.prefs.wallpaper) || {});
    s.limits = Object.assign({}, d.limits, raw.limits || {});
    s.device = Object.assign({}, d.device, raw.device || {});
    if (['android','ios','windows','macos','linux','web'].indexOf(s.device.platform) === -1) s.device.platform = devicePlatform();
    s.sync = Object.assign({}, d.sync, raw.sync || {});
    if (!Array.isArray(s.services) || !s.services.length) s.services = d.services;
    s.services = s.services.map(x => Object.assign({ grace: 2, enabled: true }, x));
    // أي خدمة جديدة من الكود تظهر حتى لو الحالة القديمة مكنتش فيها
    SERVICE_DEFS.forEach(def => { if (!s.services.some(x => x.key === def.key)) s.services.push(Object.assign({}, def, { grace: 2, enabled: true, sort: s.services.length })); });
    if (!Array.isArray(s.focus)) s.focus = d.focus;
    s.focus = s.focus.map(f => Object.assign({ allowed: [], enabled: true }, f, { kind: f.kind || f.mode || 'custom' }));
    if (s.limits.study == null) s.limits.study = (s.limits.shared != null ? s.limits.shared : 160);
    if (s.limits.holiday == null) s.limits.holiday = 240;
    if (typeof s.usage !== 'object' || !s.usage) s.usage = {};
    if (!Array.isArray(s.sessions)) s.sessions = [];
    if (!Array.isArray(s.restrictions)) s.restrictions = [];
    if (!Array.isArray(s.notifications)) s.notifications = [];
    return s;
  }

  CH.state = defaultState();

  CH.load = function () {
    const uid = DB.user && DB.user.id;
    const keys = uid ? [cacheKey(uid), LOCAL_KEY] : [LOCAL_KEY];
    for (const k of keys) {
      try {
        const raw = localStorage.getItem(k);
        if (raw) { CH.state = normalize(JSON.parse(raw)); break; }
      } catch (e) {}
    }
    CH.applyPrefs();
    return CH.state;
  };

  CH.save = function (silent) {
    const uid = DB.user && DB.user.id;
    try {
      const data = JSON.stringify(CH.state);
      localStorage.setItem(uid ? cacheKey(uid) : LOCAL_KEY, data);
      if (uid) localStorage.setItem(LOCAL_KEY, data);
    } catch (e) { CH.storageBroken = true; }
    if (!silent) CH.emit('change');
  };

  CH.applyPrefs = function () {
    const p = CH.state.prefs;
    document.documentElement.setAttribute('data-theme', p.theme === 'light' ? 'light' : 'dark');
    document.documentElement.setAttribute('lang', p.lang === 'en' ? 'en' : 'ar');
    document.documentElement.setAttribute('dir', p.lang === 'en' ? 'ltr' : 'rtl');
    // بعض إصدارات كروم ما بتعيدش حساب اللون الموروث لما متغيرات الثيم تتغير،
    // فبنحط لون النص صريح على body عشان كل العناصر اللي بتورث منه تتحدّث فورًا.
    const txt = p.theme === 'light' ? '#141A2B' : '#EDF1FF';
    document.documentElement.style.colorScheme = p.theme === 'light' ? 'light' : 'dark';
    document.body.style.color = txt;
    const desk = document.querySelector('.desk');
    if (desk) CH.paintWallpaper(desk);
    CH.emit('prefs');
  };

  /* =============================== أحداث =============================== */
  const listeners = {};
  CH.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); };
  CH.emit = (ev, data) => { (listeners[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); };

  /* =============================== حدود =============================== */
  CH.svc = key => CH.state.services.find(s => s.key === key) || null;
  CH.limitOf = svc => (svc && svc.limit != null && svc.limit !== '' ? Number(svc.limit) : null);
  /* نوع اليوم: الجمعة والسبت إجازة (زي إعدادات المشروع في قاعدة البيانات) */
  CH.dayType = (d = new Date()) => (d.getDay() === 5 || d.getDay() === 6) ? 'holiday' : 'study';
  CH.sharedLimit = (d = new Date()) => {
    const v = CH.state.limits[CH.dayType(d)];
    return (v == null || v === '' ? null : Number(v));
  };

  CH.dayRec = (key, dk) => {
    dk = dk || CH.dateKey();
    const day = CH.state.usage[dk] || {};
    return day[key] || { secs: 0, opens: 0 };
  };
  CH.usedToday = (key) => CH.dayRec(key).secs + (CH.activeSecs ? CH.activeSecs(key) : 0);
  CH.totalToday = () => {
    const dk = CH.dateKey();
    const day = CH.state.usage[dk] || {};
    let sum = 0;
    Object.keys(day).forEach(k => { if (!CH.isSystem(k)) sum += (day[k].secs || 0); });
    if (CH.activeSecs) CH.state.services.forEach(s => { sum += CH.activeSecs(s.key); });
    return sum;
  };
  CH.totalOn = dk => {
    const day = CH.state.usage[dk] || {};
    return Object.keys(day).reduce((a, k) => a + (CH.isSystem(k) ? 0 : (day[k].secs || 0)), 0);
  };

  /* =============================== التركيز =============================== */
  function scheduleWindow(f, now) {
    const nowMin = CH.minOfDay(now);
    const start = CH.hmToMin(f.start), end = CH.hmToMin(f.end);
    const today = now.getDay(), yest = (today + 6) % 7;
    const has = day => Array.isArray(f.days) && f.days.indexOf(day) !== -1;
    if (start === end) return null;
    if (start < end) {
      if (has(today) && nowMin >= start && nowMin < end) return { endAt: endOfToday(now, end) };
      return null;
    }
    // نافذة عابرة لمنتصف الليل
    if (has(today) && nowMin >= start) return { endAt: endOfToday(now, end, 1) };
    if (has(yest) && nowMin < end) return { endAt: endOfToday(now, end) };
    return null;
  }
  function endOfToday(now, endMin, dayOffset) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + (dayOffset || 0));
    d.setMinutes(endMin);
    return d.getTime();
  }
  CH.scheduleWindow = scheduleWindow;

  CH.focusNow = function (now) {
    now = now || new Date();
    for (const f of CH.state.focus) {
      if (!f.enabled) continue;
      const w = scheduleWindow(f, now);
      if (w) return { schedule: f, endAt: w.endAt };
    }
    return null;
  };
  CH.focusLabel = f => {
    if (!f) return '';
    const k = f.kind || f.mode || 'custom';
    const key = 'kind' + k.charAt(0).toUpperCase() + k.slice(1);
    const lbl = CH.t(key);
    return lbl === key ? (f.label || k) : lbl;
  };
  CH.nextFocus = function (now) {
    now = now || new Date();
    let best = null;
    for (const f of CH.state.focus) {
      if (!f.enabled) continue;
      for (let i = 0; i < 8; i++) {
        const d = new Date(now); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0);
        if (!Array.isArray(f.days) || f.days.indexOf(d.getDay()) === -1) continue;
        d.setMinutes(CH.hmToMin(f.start));
        if (d.getTime() > now.getTime() && (!best || d.getTime() < best.at)) best = { schedule: f, at: d.getTime() };
      }
    }
    return best;
  };

  /* =============================== البوابات =============================== */
  CH.nextAllowed = function (svc, now) {
    now = now || new Date();
    const tomorrow = new Date(now); tomorrow.setHours(24, 0, 0, 0);
    return tomorrow.getTime();
  };

  CH.gate = function (key, now) {
    now = now || new Date();
    if (CH.isSystem(key)) return { ok: true };
    const svc = CH.svc(key);
    if (!svc) return { ok: true };
    if (svc.enabled === false) return { ok: false, reason: 'disabled', nextAt: null };

    // 1) نافذة التركيز
    const fn = CH.focusNow(now);
    if (fn) {
      const allowed = Array.isArray(fn.schedule.allowed) ? fn.schedule.allowed : [];
      if (allowed.indexOf(key) === -1 && allowed.indexOf('*') === -1) {
        return { ok: false, reason: 'focus', nextAt: fn.endAt, focus: fn };
      }
    }
    // 2) الحد المشترك (بيختلف حسب نوع اليوم)
    const shared = CH.sharedLimit(now);
    if (shared != null && CH.totalToday() >= shared * 60) {
      const g = CH.graceInfo(key);
      if (g.state === 'active') return { ok: true, grace: g.left };
      if (g.state === 'unused') { CH.startGrace(key); return { ok: true, grace: g.grace * 60000 }; }
      return { ok: false, reason: 'sharedLimit', nextAt: CH.nextAllowed(svc, now) };
    }
    // 4) حد التطبيق
    const lim = CH.limitOf(svc);
    if (lim != null && CH.usedToday(key) >= lim * 60) {
      const g = CH.graceInfo(key);
      if (g.state === 'active') return { ok: true, grace: g.left };
      if (g.state === 'unused') { CH.startGrace(key); return { ok: true, grace: g.grace * 60000 }; }
      return { ok: false, reason: 'appLimit', nextAt: CH.nextAllowed(svc, now) };
    }
    return { ok: true };
  };

  /* السماح: دقايق إضافية بعد ما الحد يخلص قبل المنع النهائي */
  CH.graceInfo = function (key) {
    const svc = CH.svc(key);
    const grace = Number((svc && svc.grace != null ? svc.grace : CH.state.limits.grace) || 0);
    if (!grace) return { state: 'none', grace: 0 };
    const g = (CH.state.grace || {})[key];
    const today = CH.dateKey();
    if (!g || g.day !== today) return { state: 'unused', grace };
    if (g.until > Date.now()) return { state: 'active', grace, left: g.until - Date.now() };
    return { state: 'expired', grace };
  };
  CH.graceLeft = function (key) {
    const g = CH.graceInfo(key);
    return g.state === 'active' ? g.left : null;
  };
  CH.startGrace = function (key) {
    const info = CH.graceInfo(key);
    if (info.state !== 'unused') return null;
    CH.state.grace = CH.state.grace || {};
    CH.state.grace[key] = { until: Date.now() + info.grace * 60000, day: CH.dateKey() };
    CH.save(true);
    const svc = CH.svc(key);
    CH.notify('warn', CH.svcName(svc || { ar: key, en: key }) + ' · ' + CH.t('graceLeft'),
      info.grace + ' ' + CH.t('minutesShort') + ' — ' + CH.t('blockedAppLimit'));
    return CH.state.grace[key];
  };

  /* =============================== جلسات =============================== */
  const active = new Map(); // key -> {startedAt, secs, id, external, win}
  CH.activeSessions = active;
  CH.activeSecs = key => { const a = active.get(key); return a ? a.secs : 0; };
  CH.isRunning = key => active.has(key);

  CH.startSession = function (key, opts) {
    opts = opts || {};
    if (active.has(key)) return active.get(key);
    const svc = CH.svc(key);
    if (!svc) return null;
    const s = { key, id: DB.uuid(), startedAt: Date.now(), secs: 0, external: !!opts.external, win: opts.win || null, lastTick: Date.now() };
    active.set(key, s);
    const dk = CH.dateKey();
    CH.state.usage[dk] = CH.state.usage[dk] || {};
    CH.state.usage[dk][key] = CH.state.usage[dk][key] || { secs: 0, opens: 0 };
    CH.state.usage[dk][key].opens += 1;
    const row = { id: s.id, service_key: key, device_id: CH.state.device.id, started_at: new Date(s.startedAt).toISOString(), ended_at: null, duration_sec: 0 };
    CH.state.sessions.unshift(Object.assign({ local: true, kind: s.external ? 'external' : 'embedded' }, row));
    if (CH.state.sessions.length > 600) CH.state.sessions.length = 600;
    if (!svc.local) DB.insert('usage_sessions', row);
    CH.save(true);
    CH.emit('session');
    return s;
  };

  CH.endSession = function (key, reason) {
    const s = active.get(key);
    if (!s) return;
    active.delete(key);
    const dk = CH.dateKey(new Date(s.startedAt));
    if (CH.state.usage[dk] && CH.state.usage[dk][key]) {
      CH.state.usage[dk][key].secs = (CH.state.usage[dk][key].secs || 0) + Math.round(s.secs);
    }
    const row = CH.state.sessions.find(x => x.id === s.id);
    if (row) { row.ended_at = new Date().toISOString(); row.duration_sec = Math.round(s.secs); }
    const svc = CH.svc(key);
    if (!svc || !svc.local) DB.update('usage_sessions', s.id, { ended_at: new Date().toISOString(), duration_sec: Math.round(s.secs) });
    CH.save(true);
    CH.emit('session');
  };

  /* نبضة كل ثانية: تحسب الوقت الفعلي جوه المساحة فقط */
  function tick() {
    const now = Date.now();
    const hidden = document.hidden;
    active.forEach(s => {
      const delta = Math.min(5, Math.max(0, (now - s.lastTick) / 1000));
      s.lastTick = now;
      if (hidden && !s.external) return;                 // التاب مخفي = مفيش استخدام جوه المساحة
      if (s.external && s.win && s.win.closed) { CH.endSession(s.key, 'closed'); return; }
      if (s.external && !s.win) return;
      s.secs += delta;
    });
    if (Math.floor(now / 1000) % 5 === 0) CH.save(true);
    // البوابات: لو حد اتعدى أثناء الجلسة، الجلسة بتتقفل والنافذة بتتقفل
    active.forEach((s, key) => {
      if (CH.isSystem(key)) return;
      const g = CH.gate(key);
      if (!g.ok) {
        CH.endSession(key, g.reason);
        CH.emit('limit', { key, gate: g });
      }
    });
    CH.emit('tick');
  }

  /* =============================== إشعارات =============================== */
  CH.notify = function (kind, title, text, opts) {
    opts = opts || {};
    const n = { id: CH.uid('n'), kind, title, text, at: Date.now(), read: false, app: opts.app || null };
    CH.state.notifications.unshift(n);
    if (CH.state.notifications.length > 80) CH.state.notifications.length = 80;
    CH.save(true);
    CH.emit('notifications');
    if (CH.Desktop && CH.Desktop.toast) CH.Desktop.toast(title, kind);
    return n;
  };

  CH.logRestriction = function (key, reason, nextAt, note) {
    const row = { id: DB.uuid(), service_key: key || null, reason, occurred_at: new Date().toISOString(), next_allowed_at: nextAt ? new Date(nextAt).toISOString() : null, note: note || null };
    CH.state.restrictions.unshift(Object.assign({ local: true }, row));
    if (CH.state.restrictions.length > 400) CH.state.restrictions.length = 400;
    DB.insert('restriction_events', row);
    CH.save(true);
    CH.emit('restrictions');
    return row;
  };

  /* =============================== تفاعل =============================== */
  CH.actions = {};
  CH.action = (name, fn) => { CH.actions[name] = fn; };
  CH.run = (name, el, ev) => {
    const fn = CH.actions[name];
    if (fn) { try { fn(el, ev); } catch (e) { console.error('action ' + name, e); CH.notify('bad', CH.t('error'), String(e.message || e)); } }
  };

  CH.wallpapers = [
    { id: 'aurora', dark: 'radial-gradient(1100px 620px at 78% -8%, #14204a 0%, transparent 62%), radial-gradient(900px 560px at 8% 108%, #3a1460 0%, transparent 62%), radial-gradient(700px 500px at 50% 50%, #06202e 0%, transparent 70%), #080A11',
      light: 'radial-gradient(1100px 620px at 78% -8%, #c9d6ff 0%, transparent 62%), radial-gradient(900px 560px at 8% 108%, #e6d6ff 0%, transparent 62%), radial-gradient(700px 500px at 50% 50%, #d9ecff 0%, transparent 70%), #eef1f9' },
    { id: 'dune', dark: 'radial-gradient(900px 600px at 20% 10%, #3b2a12 0%, transparent 60%), radial-gradient(800px 600px at 90% 90%, #12263a 0%, transparent 60%), #0b0a08',
      light: 'radial-gradient(900px 600px at 20% 10%, #ffe6c7 0%, transparent 60%), radial-gradient(800px 600px at 90% 90%, #cfe3f7 0%, transparent 60%), #f7f3ec' },
    { id: 'mint', dark: 'radial-gradient(900px 600px at 70% 0%, #0f3d33 0%, transparent 60%), radial-gradient(700px 500px at 10% 100%, #102a4a 0%, transparent 60%), #060d0c',
      light: 'radial-gradient(900px 600px at 70% 0%, #ccf1e3 0%, transparent 60%), radial-gradient(700px 500px at 10% 100%, #d5e6ff 0%, transparent 60%), #eff7f4' },
    { id: 'plum', dark: 'radial-gradient(900px 600px at 80% 20%, #3d1030 0%, transparent 62%), radial-gradient(800px 500px at 10% 90%, #1a1140 0%, transparent 62%), #0a0710',
      light: 'radial-gradient(900px 600px at 80% 20%, #f6d9ec 0%, transparent 62%), radial-gradient(800px 500px at 10% 90%, #ddd8ff 0%, transparent 62%), #f6f1f6' },
    { id: 'paper', dark: 'linear-gradient(160deg, #1a1f2e 0%, #0b0d14 100%)',
      light: 'radial-gradient(1000px 600px at 70% 0%, #ffffff 0%, transparent 60%), radial-gradient(800px 600px at 10% 100%, #dfe6ff 0%, transparent 60%), #eef1f9' }
  ];
  CH.wallpaperCss = (w, theme) => {
    const p = CH.wallpapers.find(x => x.id === (w && w.value)) || CH.wallpapers[0];
    return (theme === 'light' ? p.light : p.dark);
  };
  CH.paintWallpaper = function (desk) {
    const w = CH.state.prefs.wallpaper || { type: 'preset', value: 'aurora' };
    if (w.type === 'image' && w.value) {
      desk.classList.add('has-wallpaper');
      desk.style.background = 'url("' + String(w.value).replace(/"/g, '%22') + '") center/cover no-repeat, #080A11';
    } else {
      desk.classList.remove('has-wallpaper');
      desk.style.background = CH.wallpaperCss(w, CH.state.prefs.theme);
    }
  };

  /* =============================== المزامنة =============================== */
  let syncTimer = null;
  CH.scheduleSync = function () {
    if (!DB.ready || !DB.user) { CH.state.sync.status = 'local'; return; }
    CH.state.sync.status = 'syncing';
    CH.emit('sync');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => CH.pushSync(), 800);
  };

  const nowISO = () => new Date().toISOString();
  const isUUID = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s || ''));

  CH.pushSync = async function () {
    if (!DB.ready || !DB.user) return { ok: false };
    const st = CH.state;
    const jobs = [];

    jobs.push(DB.updateWhere('profiles', { id: DB.user.id }, {
      theme: st.prefs.theme, locale: st.prefs.lang,
      background_url: (st.prefs.wallpaper && st.prefs.wallpaper.type === 'image') ? st.prefs.wallpaper.value : null,
      updated_at: nowISO()
    }));

    jobs.push(DB.updateWhere('usage_limits', { user_id: DB.user.id }, {
      shared_limit_study: Math.round(Number(st.limits.study) || 0),
      shared_limit_holiday: Math.round(Number(st.limits.holiday) || 0),
      grace_minutes: Math.max(0, Math.round(Number(st.limits.grace) || 0)),
      updated_at: nowISO()
    }));

    st.services.filter(s => !s.local).forEach(s => {
      jobs.push(DB.updateWhere('managed_services', { user_id: DB.user.id, key: s.key }, {
        name: s.ar, url: s.url || null, color: s.color || null,
        daily_limit_min: (s.limit == null || s.limit === '') ? null : Math.round(Number(s.limit)),
        updated_at: nowISO()
      }));
    });

    st.focus.forEach(f => {
      const payload = {
        kind: f.kind, days: f.days, start_time: CH.hm(f.start) + ':00', end_time: CH.hm(f.end) + ':00',
        enabled: !!f.enabled, allowed_services: Array.isArray(f.allowed) ? f.allowed : [], updated_at: nowISO()
      };
      if (f.persisted && isUUID(f.id)) {
        jobs.push(DB.updateWhere('focus_schedules', { user_id: DB.user.id, id: f.id }, payload));
      } else if (isUUID(f.id)) {
        jobs.push(DB.insert('focus_schedules', Object.assign({ id: f.id, user_id: DB.user.id }, payload)).then(r => {
          if (r && r.ok) f.persisted = true;
          return r;
        }));
      }
    });

    // ملخص يومي محلي → daily_reports (بيانات حقيقية محسوبة من الجلسات)
    const dk = CH.dateKey();
    const day = st.usage[dk] || {};
    const perService = {};
    let total = 0;
    Object.keys(day).forEach(k => {
      const secs = (day[k].secs || 0) + (CH.activeSecs(k) || 0);
      if (!secs) return;
      perService[k] = Math.round(secs);
      if (!CH.isSystem(k) && k !== 'browser') total += secs;
    });
    jobs.push(DB.upsert('daily_reports', {
      user_id: DB.user.id, day: dk, total_sec: Math.round(total), per_service: perService, updated_at: nowISO()
    }, 'user_id,day'));

    jobs.push(DB.upsert('sync_state', { user_id: DB.user.id, updated_at: nowISO() }, 'user_id'));

    try {
      const res = await Promise.all(jobs);
      const failed = res.filter(r => r && r.ok === false).length;
      st.sync.status = failed ? 'pending' : 'ok';
      st.sync.lastAt = Date.now();
      st.sync.pending = DB.pendingWrites();
      CH.save(true);
      CH.emit('sync');
      return { ok: failed === 0, failed };
    } catch (e) {
      st.sync.status = 'pending';
      CH.emit('sync');
      return { ok: false, error: e.message };
    }
  };

  CH.pullWorkspace = async function () {
    const res = await DB.loadWorkspace();
    if (!res.ok) return res;
    const st = CH.state;

    if (res.profile) {
      st.prefs.theme = res.profile.theme === 'light' ? 'light' : 'dark';
      st.prefs.lang = res.profile.locale === 'en' ? 'en' : 'ar';
      st.profileName = res.profile.display_name || st.profileName || null;
      if (res.profile.background_url) st.prefs.wallpaper = { type: 'image', value: res.profile.background_url };
    }
    if (res.limits) {
      if (res.limits.shared_limit_study != null) st.limits.study = res.limits.shared_limit_study;
      if (res.limits.shared_limit_holiday != null) st.limits.holiday = res.limits.shared_limit_holiday;
      if (res.limits.day_type_rule) st.limits.rule = res.limits.day_type_rule;
      if (res.limits.grace_minutes != null) st.limits.grace = res.limits.grace_minutes;
    }
    if (Array.isArray(res.services) && res.services.length) {
      res.services.forEach(r => {
        let s = st.services.find(x => x.key === r.key);
        if (!s) {
          const def = SERVICE_DEFS.find(d => d.key === r.key) || {};
          s = { key: r.key, ar: r.name || def.ar || r.key, en: def.en || r.name || r.key, url: r.url || def.url || '', color: r.color || def.color || '#556', glyph: def.glyph || '•', embed: def.embed || 'external', grace: 2, enabled: true, local: false };
          st.services.push(s);
        }
        s.name = r.name || s.name; s.ar = r.name || s.ar;
        s.url = r.url || s.url; s.color = r.color || s.color;
        s.limit = r.daily_limit_min;
        s.dbId = r.id;
      });
    }
    if (Array.isArray(res.focus) && res.focus.length) {
      const local = st.focus.slice();
      const merged = res.focus.map(r => {
        const match = local.find(f => f.kind === r.kind) || local.find(f => f.id === r.id);
        return {
          id: r.id, kind: r.kind, days: Array.isArray(r.days) ? r.days : [],
          start: CH.hm(r.start_time), end: CH.hm(r.end_time), enabled: !!r.enabled,
          allowed: Array.isArray(r.allowed_services) ? r.allowed_services : (match ? (match.allowed || []) : []),
          persisted: true
        };
      });
      local.forEach(f => { if (!merged.some(m => m.id === f.id || m.kind === f.kind)) merged.push(f); });
      st.focus = merged;
    }
    if (Array.isArray(res.sessions) && res.sessions.length) {
      const have = new Set(st.sessions.map(s => s.id));
      res.sessions.forEach(r => {
        if (have.has(r.id)) {
          const loc = st.sessions.find(s => s.id === r.id);
          if (loc && (r.duration_sec || 0) > (loc.duration_sec || 0)) loc.duration_sec = r.duration_sec;
        } else {
          st.sessions.push({ id: r.id, service_key: r.service_key, device_id: r.device_id, started_at: r.started_at, ended_at: r.ended_at, duration_sec: r.duration_sec, cloud: true });
        }
      });
      st.sessions.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));
      rebuildUsageFromSessions();
    }
    if (Array.isArray(res.restrictions) && res.restrictions.length) {
      const have = new Set(st.restrictions.map(r => r.id));
      res.restrictions.forEach(r => { if (!have.has(r.id)) st.restrictions.push(Object.assign({ cloud: true }, r)); });
    }
    st.sync.status = Object.keys(res.errors || {}).length ? 'pending' : 'ok';
    st.sync.lastAt = Date.now();
    CH.applyPrefs();
    CH.save(true);
    CH.emit('change');
    return res;
  };

  /* بناء الاستخدام اليومي من الجلسات (بعد جلب بيانات الحساب) */
  function rebuildUsageFromSessions() {
    const st = CH.state;
    const agg = {};
    st.sessions.forEach(s => {
      const dk = CH.dateKey(new Date(s.started_at));
      agg[dk] = agg[dk] || {};
      agg[dk][s.service_key] = agg[dk][s.service_key] || { secs: 0, opens: 0 };
      agg[dk][s.service_key].secs += Number(s.duration_sec || s.seconds || 0);
      agg[dk][s.service_key].opens += 1;
    });
    Object.keys(agg).forEach(dk => {
      const day = st.usage[dk] = st.usage[dk] || {};
      Object.keys(agg[dk]).forEach(k => {
        const cur = day[k] || { secs: 0, opens: 0 };
        day[k] = { secs: Math.max(cur.secs || 0, agg[dk][k].secs), opens: Math.max(cur.opens || 0, agg[dk][k].opens) };
      });
    });
  }

  CH.tick = tick;
  CH.active = active;
})();
