'use strict';
/* =========================================================
   حضور و غیاب BBB — نسخه ۱.۱
   بخش‌ها: ابزار، تاریخ، ذخیره‌سازی، همگام‌سازی فایل، اسامی، پارسر،
           تحلیل، گزارش، UI
   ========================================================= */

/* ---------- ابزارها ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const FA = '۰۱۲۳۴۵۶۷۸۹';
const fa = v => String(v).replace(/\d/g, d => FA[d]);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const PERIOD_NAMES = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];
const STATE_T = { empty: 'خالی', partial: 'ناقص', ready: 'آماده' };
const STATUS_T = { full: 'حضور کامل', ok: 'قابل قبول', low: 'زیر حد نصاب', absent: 'غایب', none: '—' };
const ISSUE_T = { ambiguous: 'مبهم', similar: 'مشابه', unknown: 'ناشناس' };
const SEP = '\n\nــــــــــــــــــــــــــــ\n\n';

const ICONS = {
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  sparkles: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M1 12h4M19 12h4M4.2 19.8 7 17M17 7l2.8-2.8"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 't ' + type;
  t.textContent = msg;
  $('#toast').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 2800);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast('کپی شد ✓', 'ok');
}

function download(content, name, type = 'text/plain;charset=utf-8', bom = true) {
  const blob = new Blob([bom ? '\uFEFF' : '', content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function readText(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('windows-1256').decode(buf); }
}

let xlsxPromise = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (xlsxPromise) return xlsxPromise;
  const srcs = ['assets/xlsx.full.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'];
  xlsxPromise = new Promise((res, rej) => {
    const tryNext = i => {
      if (i >= srcs.length) { xlsxPromise = null; rej(new Error('xlsx')); return; }
      const s = document.createElement('script');
      s.src = srcs[i];
      s.onload = () => (window.XLSX ? res(window.XLSX) : tryNext(i + 1));
      s.onerror = () => { s.remove(); tryNext(i + 1); };
      document.head.appendChild(s);
    };
    tryNext(0);
  });
  return xlsxPromise;
}

/* ---------- تاریخ شمسی (الگوریتم jalaali) ---------- */
const DateFa = {
  months: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
  weekdays: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'],
  g2j(gy, gm, gd) {
    const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + gdm[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053); days %= 12053;
    jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = days < 186 ? 1 + (days % 31) : 1 + ((days - 186) % 30);
    return [jy, jm, jd];
  },
  key(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  parts(k) {
    const [y, m, d] = k.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const [jy, jm, jd] = this.g2j(y, m, d);
    return { wd: this.weekdays[dt.getDay()], jy, jm, jd };
  },
  label(k) { const p = this.parts(k); return `${p.wd} ${fa(p.jd)} ${this.months[p.jm - 1]}`; },
  full(k) { const p = this.parts(k); return `${p.wd} ${fa(p.jd)} ${this.months[p.jm - 1]} ${fa(p.jy)}`; }
};

/* ---------- ذخیره‌سازی ---------- */
const Store = {
  KEY: 'bbb-attendance-v1',
  data: null,
  defaults: () => ({ version: 1, className: '', defaultMin: 1, students: [], aliases: {}, days: {}, settingsUpdatedAt: 0 }),
  load() {
    try { this.data = Object.assign(this.defaults(), JSON.parse(localStorage.getItem(this.KEY) || '{}')); }
    catch { this.data = this.defaults(); }
  },
  /** settings=true یعنی تنظیمات اصلی تغییر کرده و باید در settings.json هم ذخیره شود */
  save(settings = false) {
    if (settings) this.data.settingsUpdatedAt = Date.now();
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); }
    catch { toast('ذخیره‌سازی ناموفق بود (حافظه مرورگر پر است؟)', 'err'); }
    if (settings) FileSync.schedule();
  },
  settingsSnapshot() {
    const d = this.data;
    return {
      app: 'bbb-attendance', version: 1,
      updatedAt: d.settingsUpdatedAt || Date.now(),
      className: d.className, defaultMin: d.defaultMin,
      students: d.students, aliases: d.aliases
    };
  },
  applySettings(s) {
    const d = this.data;
    d.className = String(s.className || '');
    d.defaultMin = Math.max(1, parseInt(s.defaultMin, 10) || 1);
    d.students = (s.students || []).map(x => ({ id: x.id || uid(), first: String(x.first || ''), last: String(x.last || '') }));
    d.aliases = s.aliases && typeof s.aliases === 'object' ? s.aliases : {};
    d.settingsUpdatedAt = s.updatedAt || Date.now();
  },
  day(key) {
    let d = this.data.days[key];
    if (!d) {
      const prev = Object.keys(this.data.days).filter(k => k < key).sort().pop();
      const ps = prev ? this.data.days[prev].periods : null;
      d = {
        date: key,
        periods: Array.from({ length: 6 }, (_, i) => ({ subject: ps ? ps[i].subject : '', min: null, files: [] })),
        finalText: null, finalEdited: false, finalStale: false
      };
      this.data.days[key] = d;
    }
    return d;
  }
};

/* ---------- همگام‌سازی با settings.json ---------- */
const FileSync = {
  mode: 'off',      // server: خواندن و نوشتن | readonly: فقط خواندن | off: فقط مرورگر
  status: 'idle',   // idle | saving | saved | error
  timer: null,
  API: 'api/settings',

  async init() {
    if (!/^https?:$/.test(location.protocol)) { this.render(); return false; }
    let remote = null;
    try {
      const r = await fetch(this.API, { cache: 'no-store' });
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { remote = await r.json(); this.mode = 'server'; }
    } catch { /* سرور API ندارد */ }
    if (this.mode !== 'server') {
      try {
        const r = await fetch('settings.json', { cache: 'no-store' });
        if (r.ok) { remote = await r.json(); this.mode = 'readonly'; }
      } catch { /* فایل نیست */ }
    }
    const valid = remote && Array.isArray(remote.students);
    const localAt = Store.data.settingsUpdatedAt || 0;
    let applied = false;
    if (valid && (remote.updatedAt || 0) >= localAt) {
      Store.applySettings(remote);
      Store.save(false);
      applied = true;
      this.status = 'saved';
    } else if (this.mode === 'server' && (localAt || Store.data.students.length || Store.data.className)) {
      await this.push();   // نسخه مرورگر جدیدتر است یا فایل هنوز ساخته نشده
    }
    this.render();
    return applied;
  },

  schedule() {
    if (this.mode !== 'server') { this.render(); return; }
    clearTimeout(this.timer);
    this.status = 'saving'; this.render();
    this.timer = setTimeout(() => this.push(), 600);
  },

  async push() {
    clearTimeout(this.timer); this.timer = null;
    try {
      const r = await fetch(this.API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Store.settingsSnapshot())
      });
      if (!r.ok) throw new Error(r.status);
      this.status = 'saved';
    } catch {
      this.status = 'error';
    }
    this.render();
  },

  flush() {
    if (this.mode === 'server' && this.timer) {
      clearTimeout(this.timer);
      const blob = new Blob([JSON.stringify(Store.settingsSnapshot())], { type: 'application/json' });
      navigator.sendBeacon(this.API, blob);
    }
  },

  render() {
    const el = $('#fileStatus');
    if (!el) return;
    let cls = 'warn', txt;
    if (this.mode === 'server') {
      if (this.status === 'saving') txt = 'در حال ذخیره در settings.json…';
      else if (this.status === 'error') { cls = 'err'; txt = 'ذخیره در settings.json ناموفق بود. آیا server.py در حال اجراست؟'; }
      else { cls = 'ok'; txt = '✓ تنظیمات خودکار در settings.json ذخیره و هر بار از آن خوانده می‌شود.'; }
    } else if (this.mode === 'readonly') {
      txt = 'تنظیمات از settings.json خوانده شد؛ این میزبان اجازه نوشتن ندارد. برای به‌روزرسانی فایل، «دانلود settings.json» را بزنید و جایگزین کنید.';
    } else {
      txt = 'ذخیره در فایل غیرفعال است؛ تنظیمات فقط در این مرورگر می‌ماند. برای ذخیره خودکار در فایل، برنامه را با python server.py اجرا کنید.';
    }
    el.innerHTML = `<div class="alert ${cls}">${txt}</div>`;
  }
};

/* ---------- اسامی: یکسان‌سازی و تطبیق ---------- */
const Names = {
  norm(s) {
    return String(s || '').normalize('NFC')
      .replace(/[يىئ]/g, 'ی').replace(/[كڪ]/g, 'ک').replace(/ة/g, 'ه')
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و')
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00A0]/g, ' ')
      .replace(/[۰-۹]/g, d => String(FA.indexOf(d)))
      .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  },
  tokens(s) { const n = this.norm(s); return n ? n.split(' ') : []; },
  keys(full) {
    const t = this.tokens(full);
    return {
      t,
      set: [...t].sort().join(' '),
      compact: t.join(''),
      rot: [...new Set(t.map((_, i) => [...t.slice(i), ...t.slice(0, i)].join('')))]
    };
  },
  full: s => `${s.first} ${s.last}`.replace(/\s+/g, ' ').trim(),
  buildIndex(students) {
    const bySet = new Map(), byComp = new Map(), keyOf = new Map();
    const add = (m, k, id) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); };
    for (const s of students) {
      const k = this.keys(this.full(s));
      keyOf.set(s.id, k);
      add(bySet, k.set, s.id);
      k.rot.forEach(r => add(byComp, r, s.id));
    }
    return { bySet, byComp, keyOf, students };
  },
  match(raw, idx, aliases) {
    const n = this.norm(raw);
    if (!n) return { type: 'skip', ids: [] };
    const al = aliases[n];
    if (al && idx.keyOf.has(al)) return { type: 'match', ids: [al] };
    const k = this.keys(raw);
    const ids = new Set([...(idx.bySet.get(k.set) || []), ...(idx.byComp.get(k.compact) || [])]);
    if (ids.size === 1) return { type: 'match', ids: [...ids] };
    if (ids.size > 1) return { type: 'ambiguous', ids: [...ids] };
    const sims = [];
    for (const s of idx.students) {
      const sk = idx.keyOf.get(s.id);
      if (!sk.rot.length) continue;
      const tol = k.compact.length >= 8 ? 2 : 1;
      const close = Math.min(...sk.rot.map(r => this.lev(r, k.compact))) <= tol;
      const subA = k.t.length >= 2 && k.t.every(x => sk.t.includes(x));
      const subB = sk.t.length >= 2 && sk.t.every(x => k.t.includes(x));
      if (close || subA || subB) sims.push(s.id);
    }
    return { type: sims.length ? 'similar' : 'unknown', ids: sims };
  },
  lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  },
  dupIds(students) {
    const idx = this.buildIndex(students), d = new Set();
    for (const m of [idx.bySet, idx.byComp])
      for (const ids of m.values()) if (ids.size > 1) ids.forEach(x => d.add(x));
    return d;
  }
};

/* ---------- پارسر فایل‌ها ---------- */
const Parser = {
  bbb(text) {
    if (/\u0000/.test(text)) return { ok: false, error: 'فایل متنی نیست' };
    if (/^\s*(<|\{|\[)/.test(text)) return { ok: false, error: 'فایل متن ساده‌ی فهرست کاربران BBB نیست' };
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim());
    const names = [], seen = new Set();
    lines.forEach((l, li) => {
      if (!l) return;
      if (/saved user names|user names for|اسامی کاربران|نام کاربران|فهرست کاربران/i.test(l)) return;
      if (li === 0 && /\d{1,4}[\/\-:.]\d{1,2}/.test(l) && !lines[1]) return; // سطر عنوان با تاریخ
      const n = l.split('\t')[0]
        .replace(/\((you|شما|moderator|presenter|guest|مدیر|ارائه[\u200c ]?دهنده|مهمان|میهمان)\)/gi, '')
        .replace(/^\s*\d+\s*[-.)_:]\s*/, '').trim();
      if (!/\p{L}/u.test(n) || n.length > 80) return;
      const k = Names.norm(n);
      if (!k || seen.has(k)) return;
      seen.add(k); names.push(n);
    });
    if (!names.length) return { ok: false, error: 'هیچ نامی در فایل پیدا نشد' };
    return { ok: true, names };
  },
  rows(text) {
    return text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(l => {
      const cells = l.includes('\t') ? l.split('\t') : /[,،;]/.test(l) ? l.split(/[,،;]/) : [l];
      return cells.map(c => c.trim().replace(/^"|"$/g, ''));
    });
  },
  roster(rows) {
    const out = [];
    rows.forEach((row, ri) => {
      const cells = row.map(c => String(c ?? '').trim()).filter(c => c && !/^[\d۰-۹٠-٩.\-_\/]+$/.test(c));
      if (!cells.length) return;
      if (ri < 2 && cells.some(c => /^(نام|نام خانوادگی|نام و نام خانوادگی|first ?name|last ?name|name|ردیف|کلاس)$/i.test(c))) return;
      let first, last;
      if (cells.length >= 2) { first = cells[0]; last = cells[1]; }
      else { const t = cells[0].replace(/\s+/g, ' ').split(' '); first = t.shift(); last = t.join(' '); }
      out.push({ first, last });
    });
    return out;
  }
};

/* ---------- تحلیل ---------- */
let view = DateFa.key();
const curDay = () => Store.day(view);

function effMin(p) {
  const n = p.files.length;
  const m = p.min ?? Store.data.defaultMin ?? 1;
  return Math.max(1, Math.min(n || 1, m));
}

function periodState(p) {
  const hasS = !!p.subject.trim(), hasF = p.files.length > 0;
  if (!hasS && !hasF) return 'empty';
  return hasS && hasF && Store.data.students.length ? 'ready' : 'partial';
}

function analyzePeriod(p) {
  const S = Store.data;
  const idx = Names.buildIndex(S.students);
  const n = p.files.length, min = effMin(p);
  const hits = new Map(S.students.map(s => [s.id, new Set()]));
  const issues = new Map();
  p.files.forEach((f, fi) => {
    for (const raw of f.names) {
      const r = Names.match(raw, idx, S.aliases);
      if (r.type === 'match') hits.get(r.ids[0]).add(fi);
      else if (r.type !== 'skip') {
        const k = Names.norm(raw);
        if (!issues.has(k)) issues.set(k, { raw, type: r.type, ids: r.ids, files: new Set() });
        issues.get(k).files.add(fi);
      }
    }
  });
  const rows = S.students.map((s, i) => {
    const h = hits.get(s.id), c = h.size;
    const status = !n ? 'none' : c === n ? 'full' : c >= min ? 'ok' : c > 0 ? 'low' : 'absent';
    return { s, i, count: c, pct: n ? Math.round((c * 100) / n) : 0, inFiles: [...h].sort((a, b) => a - b), status };
  });
  return { n, min, rows, absent: n ? rows.filter(r => r.count < min) : [], issues: [...issues.values()] };
}

/* ---------- گزارش ---------- */
function periodReport(p, dayKey) {
  const a = analyzePeriod(p);
  const lines = [
    `✅کلاس ${Store.data.className.trim()}`,
    `🔶نام درس : ${p.subject.trim()}`,
    `🗓زمان : ${DateFa.label(dayKey)}`
  ];
  if (!a.absent.length) lines.push('🧑‍💼غایبین : ندارد');
  else {
    lines.push('🧑‍💼غایبین :');
    a.absent.forEach((r, i) => lines.push(`${fa(i + 1)}_ ${Names.full(r.s)}`));
  }
  return lines.join('\n');
}

function buildFinal() {
  const day = curDay(), parts = [], missing = [];
  day.periods.forEach((p, i) => (periodState(p) === 'ready' ? parts.push(periodReport(p, day.date)) : missing.push(i)));
  return { text: parts.join(SEP), missing };
}

function markStale() { const d = curDay(); if (d.finalText) d.finalStale = true; }

/* ---------- رندر ---------- */
function renderHeader() {
  const c = Store.data.className.trim();
  $('#classLabel').textContent = c ? `کلاس ${c}` : 'نام کلاس را در تنظیمات وارد کنید';
  $('#dateChip').textContent = DateFa.full(DateFa.key());
}

function renderDayBar() {
  const today = DateFa.key();
  $('#dayBar').innerHTML = view === today ? '' :
    `<div class="daybar"><span>در حال مشاهده‌ی روز: ${DateFa.full(view)}</span>
     <button class="btn sm" id="backToday">بازگشت به امروز</button></div>`;
  const b = $('#backToday');
  if (b) b.onclick = () => { view = today; renderAll(true); };
}

function renderProgress() {
  const ready = curDay().periods.filter(p => periodState(p) === 'ready').length;
  $('#progressTxt').textContent = `${fa(ready)} از ۶ زنگ آماده`;
  $('#progressFill').style.width = (ready / 6) * 100 + '%';
}

function renderPeriods(animate = false) {
  const day = curDay(), g = $('#periods');
  g.classList.toggle('anim', animate);
  g.innerHTML = day.periods.map((p, i) => {
    const st = periodState(p);
    const a = p.files.length && Store.data.students.length ? analyzePeriod(p) : null;
    const review = a ? a.rows.filter(r => r.status === 'ok' || r.status === 'low').length : 0;
    const filesHtml = p.files.map((f, fi) => `
        <div class="file">${ic('file')}
          <span class="fn" title="${esc(f.name)}">${esc(f.name)}</span>
          <span class="cnt">${fa(f.names.length)} نام</span>
          <button class="ibtn" data-act="replace" data-f="${fi}" title="جایگزینی">${ic('refresh')}</button>
          <button class="ibtn danger" data-act="rm" data-f="${fi}" title="حذف">${ic('x')}</button>
        </div>`).join('');
    const miniHtml = a ? `<div class="mini">
        <span class="pill absent">${fa(a.absent.length)} غایب در گزارش</span>
        ${review ? `<span class="pill partial">${fa(review)} نیاز به بررسی</span>` : ''}
        ${a.issues.length ? `<span class="pill unknown">${fa(a.issues.length)} نام نامشخص</span>` : ''}
      </div>` : '';
    return `
    <article class="card period" style="--i:${i}" data-i="${i}">
      <div class="p-head">
        <div class="p-num">${fa(i + 1)}</div>
        <div class="p-title">زنگ ${PERIOD_NAMES[i]}</div>
        <span class="pill ${st}" data-pill>${STATE_T[st]}</span>
      </div>
      <input class="input" data-subject value="${esc(p.subject)}" placeholder="نام درس (مثلاً ریاضی)">
      <label class="drop" data-drop>${ic('upload')}
        <div>فایل‌های TXT را اینجا رها کنید یا <b>انتخاب کنید</b></div>
        <input type="file" accept=".txt,text/plain" multiple data-file>
      </label>
      ${p.files.length ? `<div class="files">${filesHtml}</div>` : ''}
      ${miniHtml}
      <div class="p-foot">
        <span class="chip">${fa(p.files.length)} فایل</span>
        <label class="minbox">حداقل
          <input class="input" type="number" min="1" max="${Math.max(1, p.files.length)}" value="${effMin(p)}" data-min>
          از ${p.files.length ? fa(p.files.length) : '—'}</label>
        <span class="grow"></span>
        <button class="btn sm ghost" data-act="copy" title="کپی گزارش این زنگ" ${st !== 'ready' ? 'disabled' : ''}>${ic('copy')}</button>
        <button class="btn sm" data-act="result" ${a ? '' : 'disabled'}>${ic('eye')} نتیجه</button>
      </div>
    </article>`;
  }).join('');
  renderProgress();
}

function renderFinalBox(scroll = false) {
  const day = curDay(), box = $('#finalBox');
  if (!day.finalText) { box.hidden = true; return; }
  box.hidden = false;
  $('#finalText').value = day.finalText;
  const missing = day.periods.map((p, i) => (periodState(p) === 'ready' ? -1 : i)).filter(i => i >= 0);
  const withIssues = day.periods.map((p, i) => (periodState(p) === 'ready' && analyzePeriod(p).issues.length ? i : -1)).filter(i => i >= 0);
  const badge = $('#finalBadge');
  badge.className = 'pill ' + (missing.length ? 'partial' : 'ready');
  badge.textContent = missing.length ? `گزارش ناقص · ${fa(6 - missing.length)} از ۶ زنگ` : 'گزارش کامل ۶ زنگ';
  let w = '';
  if (missing.length) w += `<div class="alert warn">⚠ این گزارش ناقص است. زنگ ${missing.map(i => PERIOD_NAMES[i]).join('، ')} اطلاعات کامل (نام درس و فایل) ندارد و در متن نیامده است.</div>`;
  if (withIssues.length) w += `<div class="alert err">در زنگ ${withIssues.map(i => PERIOD_NAMES[i]).join('، ')} نام‌های مبهم/ناشناس وجود دارد؛ قبل از ارسال، «نتیجه» آن زنگ را بررسی کنید.</div>`;
  if (day.finalStale) w += '<div class="alert warn">اطلاعات بعد از ساخت گزارش تغییر کرده؛ برای به‌روزرسانی دوباره «ساخت گزارش نهایی روز» را بزنید.</div>';
  if (!missing.length && !withIssues.length && !day.finalStale) w = '<div class="alert ok">✓ گزارش کامل هر شش زنگ آماده ارسال است.</div>';
  $('#finalWarn').innerHTML = w;
  if (scroll) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

let editing = null;
function renderStudents() {
  const S = Store.data, q = Names.norm($('#stSearch').value), dups = Names.dupIds(S.students);
  $('#stCount').textContent = fa(S.students.length);
  const list = S.students.map((s, i) => ({ s, i })).filter(({ s }) => !q || Names.norm(Names.full(s)).includes(q));
  $('#stList').innerHTML = list.length ? list.map(({ s, i }) => editing === s.id ? `
    <div class="srow edit" data-id="${s.id}"><span class="idx">${fa(i + 1)}</span>
      <input class="input" data-ef value="${esc(s.first)}" placeholder="نام">
      <input class="input" data-el value="${esc(s.last)}" placeholder="نام خانوادگی">
      <button class="ibtn" data-sact="save">${ic('check')}</button>
      <button class="ibtn" data-sact="cancel">${ic('x')}</button></div>` : `
    <div class="srow" data-id="${s.id}"><span class="idx">${fa(i + 1)}</span>
      <span class="nm">${esc(s.first)} <b>${esc(s.last)}</b></span>
      ${dups.has(s.id) ? '<span class="pill partial" title="با دانش‌آموز دیگری قابل تشخیص نیست">تکراری/مشابه</span>' : ''}
      <button class="ibtn" data-sact="edit" title="ویرایش">${ic('edit')}</button>
      <button class="ibtn danger" data-sact="del" title="حذف">${ic('trash')}</button></div>`).join('')
    : `<div class="empty">${S.students.length ? 'نتیجه‌ای پیدا نشد' : 'هنوز دانش‌آموزی ثبت نشده. از فایل وارد کنید یا دستی اضافه کنید.'}</div>`;
}

function renderSettings() {
  const S = Store.data;
  $('#className').value = S.className;
  $('#defaultMin').value = S.defaultMin || 1;
  $('#aliasCount').textContent = fa(Object.keys(S.aliases).length);
  renderStudents();
  FileSync.render();
}

function renderHistory() {
  const S = Store.data, today = DateFa.key();
  const keys = Object.keys(S.days).filter(k => S.days[k].finalText || S.days[k].periods.some(p => p.files.length)).sort().reverse();
  $('#historyList').innerHTML = keys.length ? keys.map((k, j) => {
    const d = S.days[k];
    const ready = d.periods.filter(p => periodState(p) === 'ready').length;
    const files = d.periods.reduce((s, p) => s + p.files.length, 0);
    return `<div class="card hrow" style="--i:${j}">
      <div class="h-date"><b>${DateFa.full(k)}</b>${k === today ? '<span class="pill ready">امروز</span>' : ''}</div>
      <div class="h-meta">${fa(ready)} از ۶ زنگ آماده · ${fa(files)} فایل${d.finalText ? ' · گزارش ذخیره‌شده' : ''}</div>
      <div class="h-act">
        <button class="btn sm" data-h="open" data-k="${k}">${ic('eye')} مشاهده / ویرایش</button>
        <button class="ibtn danger" data-h="del" data-k="${k}" title="حذف">${ic('trash')}</button>
      </div></div>`;
  }).join('') : '<div class="card empty">هنوز گزارشی ذخیره نشده است.</div>';
}

function renderAll(anim = false) {
  renderHeader(); renderDayBar(); renderPeriods(anim); renderFinalBox(); renderSettings();
}

function switchTab(name) {
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $$('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + name));
  if (name === 'history') renderHistory();
  if (name === 'settings') renderSettings();
  if (name === 'today') renderPeriods(true);
}

/* ---------- فایل‌های زنگ ---------- */
async function addFiles(i, list, replaceAt = null) {
  const p = curDay().periods[i];
  let added = 0;
  for (const file of list) {
    if (!/\.txt$/i.test(file.name) && file.type !== 'text/plain') { toast(`«${file.name}» فایل TXT نیست`, 'err'); continue; }
    const r = Parser.bbb(await readText(file));
    if (!r.ok) { toast(`قالب «${file.name}» ناشناخته است: ${r.error}`, 'err'); continue; }
    const entry = { id: uid(), name: file.name, names: r.names, at: Date.now() };
    if (replaceAt !== null) { p.files[replaceAt] = entry; replaceAt = null; }
    else {
      if (p.files.some(f => f.names.join('|') === entry.names.join('|'))) { toast(`«${file.name}» تکراری است و اضافه نشد`, 'warn'); continue; }
      p.files.push(entry);
    }
    added++;
  }
  if (added) { markStale(); Store.save(); renderPeriods(); renderFinalBox(); toast(`${fa(added)} فایل ثبت شد`, 'ok'); }
}

/* ---------- مودال نتیجه ---------- */
let modalFilter = 'all', modalPeriod = null;
function openResult(i) {
  modalPeriod = i;
  const day = curDay(), p = day.periods[i], a = analyzePeriod(p), S = Store.data;
  const cnt = s => a.rows.filter(r => r.status === s).length;
  const show = r => modalFilter === 'all' || (modalFilter === 'absent' && r.count < a.min) || (modalFilter === 'review' && (r.status === 'ok' || r.status === 'low'));
  const opts = ids => {
    const set = new Set(ids);
    return [...S.students.filter(s => set.has(s.id)), ...S.students.filter(s => !set.has(s.id))]
      .map(s => `<option value="${s.id}">${esc(Names.full(s))}${set.has(s.id) ? ' ★' : ''}</option>`).join('');
  };
  const groups = {
    ambiguous: 'نام‌های مبهم (با بیش از یک دانش‌آموز جور می‌شود؛ برای هیچ‌کدام حاضر حساب نشده)',
    similar: 'نام‌های مشابه (احتمالاً اشتباه تایپی؛ خودکار تطبیق داده نشده)',
    unknown: 'افراد ناشناس (در فهرست اصلی نیستند)'
  };
  const issuesHtml = Object.keys(groups).map(type => {
    const items = a.issues.filter(x => x.type === type);
    if (!items.length) return '';
    return `<div class="issue-g"><h3><span class="pill ${type}">${ISSUE_T[type]}</span> ${groups[type]}</h3>
      ${items.map(x => `<div class="issue">
        <span class="raw">${esc(x.raw)}</span>
        <span class="muted">در ${fa(x.files.size)} از ${fa(a.n)} نمونه</span>
        <select class="input" data-sel>${type === 'unknown' ? '<option value="">— انتخاب دانش‌آموز —</option>' : ''}${opts(x.ids)}</select>
        <button class="btn sm ghost" data-alias="${esc(x.raw)}">${ic('check')} ثبت تطبیق</button>
      </div>`).join('')}</div>`;
  }).join('');
  const rowsHtml = a.rows.filter(show).map(r => `<tr>
        <td>${fa(r.i + 1)}</td><td>${esc(Names.full(r.s))}</td>
        <td><div class="bar"><i style="width:${r.pct}%"></i></div><small>${fa(r.count)} از ${fa(a.n)} · ${fa(r.pct)}٪</small></td>
        <td><span class="pill ${r.status}">${STATUS_T[r.status]}</span></td>
        <td class="dots">${p.files.map((f, fi) => `<span class="dot ${r.inFiles.includes(fi) ? 'on' : 'off'}" title="نمونه ${fa(fi + 1)}: ${esc(f.name)} — ${r.inFiles.includes(fi) ? 'دیده شد' : 'دیده نشد'}"></span>`).join('')}</td>
      </tr>`).join('') || '<tr><td colspan="5" class="empty">موردی نیست</td></tr>';

  $('#modalBody').innerHTML = `
    <div class="m-head"><div class="p-num">${fa(i + 1)}</div>
      <div><h2>زنگ ${PERIOD_NAMES[i]} — ${esc(p.subject || 'بدون نام درس')}</h2>
      <div class="muted">${DateFa.label(day.date)} · ${fa(a.n)} نمونه · حداقل حضور قابل قبول: ${fa(a.min)}</div></div></div>
    <div class="stats">
      <div class="stat full"><b>${fa(cnt('full'))}</b><small>حضور کامل</small></div>
      <div class="stat ok"><b>${fa(cnt('ok'))}</b><small>قابل قبول (بررسی)</small></div>
      <div class="stat low"><b>${fa(cnt('low'))}</b><small>زیر حد نصاب</small></div>
      <div class="stat absent"><b>${fa(cnt('absent'))}</b><small>غایب در همه نمونه‌ها</small></div>
    </div>
    <p class="note">درصدها «نمونه‌ای» است: یعنی دانش‌آموز در چند فایل از فایل‌های این زنگ دیده شده، نه درصد دقیق زمان حضور.</p>
    ${issuesHtml ? `<div class="issues">${issuesHtml}</div>` : ''}
    <div class="seg">
      <button data-flt="all" class="${modalFilter === 'all' ? 'on' : ''}">همه</button>
      <button data-flt="absent" class="${modalFilter === 'absent' ? 'on' : ''}">غایبین گزارش</button>
      <button data-flt="review" class="${modalFilter === 'review' ? 'on' : ''}">نیاز به بررسی</button>
    </div>
    <div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>#</th><th>نام</th><th>حضور نمونه‌ای</th><th>وضعیت</th><th>نمونه‌ها</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table></div>
    ${p.subject.trim() ? `<div class="rep"><div class="rep-h"><b>گزارش این زنگ</b>
      <button class="btn sm" data-copyrep>${ic('copy')} کپی</button></div>
      <pre>${esc(periodReport(p, day.date))}</pre></div>` : '<p class="note">برای ساخت گزارش این زنگ، نام درس را وارد کنید.</p>'}`;
  const m = $('#modal');
  if (m.hidden) { m.hidden = false; document.body.style.overflow = 'hidden'; }
}
function closeModal() { $('#modal').hidden = true; document.body.style.overflow = ''; modalPeriod = null; }

/* ---------- خروجی‌ها ---------- */
function xmlWorkbook(sheets) {
  const cell = v => `<Cell><Data ss:Type="${typeof v === 'number' ? 'Number' : 'String'}">${esc(v)}</Data></Cell>`;
  return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheets.map(s => `<Worksheet ss:Name="${esc(s.name)}"><Table>${s.rows.map(r => `<Row>${r.map(cell).join('')}</Row>`).join('')}</Table>
<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><DisplayRightToLeft/></WorksheetOptions></Worksheet>`).join('\n')}
</Workbook>`;
}

async function exportExcel() {
  const day = curDay();
  const summary = [['زنگ', 'نام درس', 'تعداد نمونه', 'حداقل حضور', 'تعداد غایبین', 'غایبین', 'وضعیت']];
  const sheets = [];
  day.periods.forEach((p, i) => {
    const ready = periodState(p) === 'ready', a = analyzePeriod(p);
    summary.push([`زنگ ${PERIOD_NAMES[i]}`, p.subject, a.n, ready ? a.min : '', ready ? a.absent.length : '',
      ready ? (a.absent.map(r => Names.full(r.s)).join('، ') || 'ندارد') : '', ready ? 'کامل' : 'ناقص']);
    const rows = [['ردیف', 'نام', 'نام خانوادگی', 'حضور در نمونه‌ها', 'تعداد نمونه‌ها', 'درصد نمونه‌ای', 'وضعیت', 'نمونه‌های حضور', 'نمونه‌های عدم مشاهده']];
    a.rows.forEach(r => rows.push([r.i + 1, r.s.first, r.s.last, r.count, a.n, a.n ? r.pct + '%' : '', STATUS_T[r.status],
      r.inFiles.map(x => x + 1).join(', '), p.files.map((_, x) => x).filter(x => !r.inFiles.includes(x)).map(x => x + 1).join(', ')]));
    if (a.issues.length) {
      rows.push([], ['نام در فایل BBB', 'نوع', 'تعداد نمونه']);
      a.issues.forEach(x => rows.push([x.raw, ISSUE_T[x.type], x.files.size]));
    }
    sheets.push({ name: `زنگ ${PERIOD_NAMES[i]}`, rows });
  });
  sheets.unshift({ name: 'خلاصه روز', rows: summary });
  const fname = `حضور-${Store.data.className.trim() || 'کلاس'}-${day.date}`;
  try {
    const X = await loadXLSX();
    const wb = X.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    sheets.forEach(s => {
      const ws = X.utils.aoa_to_sheet(s.rows);
      ws['!cols'] = s.rows[0].map((_, c) => ({ wch: c === 0 ? 8 : 20 }));
      X.utils.book_append_sheet(wb, ws, s.name);
    });
    X.writeFile(wb, fname + '.xlsx');
  } catch {
    download(xmlWorkbook(sheets), fname + '.xls', 'application/vnd.ms-excel', false);
    toast('کتابخانه Excel در دسترس نبود؛ فایل سازگار .xls ساخته شد', 'warn');
  }
}

function exportPDF() {
  const day = curDay();
  const tables = day.periods.map((p, i) => {
    if (periodState(p) !== 'ready') return '';
    const a = analyzePeriod(p);
    return `<h3>زنگ ${PERIOD_NAMES[i]} — ${esc(p.subject)} (${fa(a.n)} نمونه، حداقل ${fa(a.min)})</h3>
      <table><thead><tr><th>#</th><th>نام و نام خانوادگی</th><th>حضور</th><th>وضعیت</th></tr></thead><tbody>
      ${a.rows.map(r => `<tr class="${r.status}"><td>${fa(r.i + 1)}</td><td>${esc(Names.full(r.s))}</td>
      <td>${fa(r.count)} از ${fa(a.n)}</td><td>${STATUS_T[r.status]}</td></tr>`).join('')}</tbody></table>`;
  }).join('');
  $('#printArea').innerHTML = `<h1>گزارش حضور و غیاب — کلاس ${esc(Store.data.className)}</h1>
    <p>${DateFa.full(day.date)}</p><pre>${esc($('#finalText').value)}</pre>
    <div class="pb"></div>${tables}
    <p style="font-size:10px;color:#555">درصد حضور بر اساس تعداد نمونه‌های فایل BBB است و نشان‌دهنده‌ی زمان دقیق حضور نیست.</p>`;
  setTimeout(() => window.print(), 50);
}

/* ---------- رویدادها ---------- */
function bindEvents() {
  $$('[data-ic]').forEach(el => el.insertAdjacentHTML('afterbegin', ic(el.dataset.ic)));
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) switchTab(b.dataset.tab); });

  const g = $('#periods');
  g.addEventListener('input', e => {
    const c = e.target.closest('.period'); if (!c || !e.target.matches('[data-subject]')) return;
    const p = curDay().periods[+c.dataset.i];
    p.subject = e.target.value; markStale(); Store.save();
    const st = periodState(p), pill = $('[data-pill]', c);
    pill.className = 'pill ' + st; pill.textContent = STATE_T[st];
    $('[data-act=copy]', c).disabled = st !== 'ready';
    renderProgress();
  });
  g.addEventListener('change', e => {
    const c = e.target.closest('.period'); if (!c) return;
    const i = +c.dataset.i, p = curDay().periods[i];
    if (e.target.matches('[data-min]')) { p.min = Math.max(1, parseInt(e.target.value, 10) || 1); markStale(); Store.save(); renderPeriods(); renderFinalBox(); }
    if (e.target.matches('[data-file]')) { addFiles(i, [...e.target.files]); e.target.value = ''; }
  });
  g.addEventListener('dragover', e => { const d = e.target.closest('[data-drop]'); if (d) { e.preventDefault(); d.classList.add('over'); } });
  g.addEventListener('dragleave', e => { const d = e.target.closest('[data-drop]'); if (d && !d.contains(e.relatedTarget)) d.classList.remove('over'); });
  g.addEventListener('drop', e => {
    const d = e.target.closest('[data-drop]'); if (!d) return;
    e.preventDefault(); d.classList.remove('over');
    addFiles(+d.closest('.period').dataset.i, [...e.dataTransfer.files]);
  });
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());

  let replaceTarget = null;
  g.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const i = +b.closest('.period').dataset.i, p = curDay().periods[i], fi = +b.dataset.f;
    if (b.dataset.act === 'rm') { const n = p.files[fi].name; p.files.splice(fi, 1); markStale(); Store.save(); renderPeriods(); renderFinalBox(); toast(`«${n}» حذف شد`); }
    if (b.dataset.act === 'replace') { replaceTarget = { i, fi }; $('#replaceInput').click(); }
    if (b.dataset.act === 'result') { modalFilter = 'all'; openResult(i); }
    if (b.dataset.act === 'copy') copyText(periodReport(p, curDay().date));
  });
  $('#replaceInput').addEventListener('change', e => {
    if (replaceTarget && e.target.files[0]) addFiles(replaceTarget.i, [e.target.files[0]], replaceTarget.fi);
    e.target.value = ''; replaceTarget = null;
  });

  /* مودال */
  $('#modalX').onclick = closeModal;
  $('#modal').addEventListener('click', e => {
    if (e.target.id === 'modal') { closeModal(); return; }
    const f = e.target.closest('[data-flt]');
    if (f) { modalFilter = f.dataset.flt; openResult(modalPeriod); return; }
    const al = e.target.closest('[data-alias]');
    if (al) {
      const id = $('[data-sel]', al.parentElement).value;
      if (!id) { toast('یک دانش‌آموز انتخاب کنید', 'warn'); return; }
      Store.data.aliases[Names.norm(al.dataset.alias)] = id;
      markStale(); Store.save(true); renderPeriods(); renderFinalBox(); openResult(modalPeriod);
      toast('تطبیق ثبت شد و برای دفعات بعد هم استفاده می‌شود', 'ok');
      return;
    }
    if (e.target.closest('[data-copyrep]')) copyText(periodReport(curDay().periods[modalPeriod], curDay().date));
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  /* گزارش نهایی */
  $('#buildFinal').onclick = () => {
    const S = Store.data, day = curDay();
    if (!S.className.trim()) { toast('ابتدا نام کلاس را در تنظیمات وارد کنید', 'err'); switchTab('settings'); return; }
    if (!S.students.length) { toast('ابتدا فهرست اصلی دانش‌آموزان را وارد کنید', 'err'); switchTab('settings'); return; }
    if (day.finalEdited && !confirm('متن فعلی را دستی ویرایش کرده‌اید. ساخت دوباره، ویرایش‌ها را جایگزین می‌کند. ادامه می‌دهید؟')) return;
    const { text, missing } = buildFinal();
    if (!text) { toast('هیچ زنگی اطلاعات کامل ندارد (نام درس + فایل)', 'err'); return; }
    Object.assign(day, { finalText: text, finalEdited: false, finalStale: false });
    Store.save(); renderFinalBox(true);
    toast(missing.length ? `گزارش ناقص ساخته شد (${fa(6 - missing.length)} از ۶ زنگ)` : 'گزارش کامل شش زنگ ساخته شد ✓', missing.length ? 'warn' : 'ok');
  };
  $('#finalText').addEventListener('input', e => { const d = curDay(); d.finalText = e.target.value; d.finalEdited = true; Store.save(); });
  $('#copyFinal').onclick = () => copyText($('#finalText').value);
  $('#dlTxt').onclick = () => download($('#finalText').value, `گزارش-${curDay().date}.txt`);
  $('#dlPdf').onclick = exportPDF;
  $('#dlXlsx').onclick = exportExcel;

  /* تنظیمات */
  $('#className').addEventListener('input', e => { Store.data.className = e.target.value; markStale(); Store.save(true); renderHeader(); });
  $('#defaultMin').addEventListener('change', e => { Store.data.defaultMin = Math.max(1, parseInt(e.target.value, 10) || 1); markStale(); Store.save(true); renderPeriods(); });
  $('#stSearch').addEventListener('input', renderStudents);
  $('#addForm').addEventListener('submit', e => {
    e.preventDefault();
    const first = $('#addFirst').value.trim(), last = $('#addLast').value.trim();
    if (!first && !last) { toast('نام را وارد کنید', 'warn'); return; }
    Store.data.students.push({ id: uid(), first, last });
    markStale(); Store.save(true);
    $('#addFirst').value = ''; $('#addLast').value = ''; $('#addFirst').focus();
    renderStudents(); renderPeriods();
    toast('دانش‌آموز اضافه شد', 'ok');
  });
  $('#stList').addEventListener('click', e => {
    const b = e.target.closest('[data-sact]'); if (!b) return;
    const row = b.closest('.srow'), id = row.dataset.id, S = Store.data;
    const s = S.students.find(x => x.id === id);
    if (b.dataset.sact === 'edit') { editing = id; renderStudents(); $('[data-ef]', $('#stList')).focus(); }
    if (b.dataset.sact === 'cancel') { editing = null; renderStudents(); }
    if (b.dataset.sact === 'save') {
      s.first = $('[data-ef]', row).value.trim(); s.last = $('[data-el]', row).value.trim();
      editing = null; markStale(); Store.save(true); renderStudents(); renderPeriods();
    }
    if (b.dataset.sact === 'del' && confirm(`«${Names.full(s)}» از فهرست حذف شود؟`)) {
      S.students = S.students.filter(x => x.id !== id);
      markStale(); Store.save(true); renderStudents(); renderPeriods();
    }
  });
  $('#stList').addEventListener('keydown', e => {
    const row = e.target.closest('.srow.edit');
    if (e.key === 'Enter' && row) $('[data-sact=save]', row).click();
  });

  $('#rosterFile').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    let rows;
    if (/\.(xlsx|xls)$/i.test(file.name)) {
      try {
        const X = await loadXLSX();
        const wb = X.read(await file.arrayBuffer(), { type: 'array' });
        rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
      } catch { toast('خواندن Excel ممکن نشد؛ فایل را CSV یا TXT ذخیره کنید', 'err'); return; }
    } else rows = Parser.rows(await readText(file));
    const list = Parser.roster(rows);
    if (!list.length) { toast('نامی در فایل پیدا نشد', 'err'); return; }
    const S = Store.data;
    let replace = true;
    if (S.students.length) replace = confirm(`فهرست فعلی ${fa(S.students.length)} نفر دارد.\n«تأیید» = جایگزینی کامل با فایل جدید\n«لغو» = افزودن به انتهای فهرست فعلی`);
    const added = list.map(x => ({ id: uid(), ...x }));
    S.students = replace ? added : S.students.concat(added);
    if (replace) S.aliases = {};
    markStale(); Store.save(true); renderSettings(); renderPeriods();
    toast(`${fa(list.length)} دانش‌آموز وارد شد`, 'ok');
  });
  $('#exportRoster').onclick = () => {
    const S = Store.data;
    if (!S.students.length) { toast('فهرست خالی است', 'warn'); return; }
    download('نام,نام خانوادگی\n' + S.students.map(s => `${s.first},${s.last}`).join('\n'), `فهرست-${S.className || 'کلاس'}.csv`, 'text/csv;charset=utf-8');
  };
  $('#dlSettings').onclick = () => download(JSON.stringify(Store.settingsSnapshot(), null, 2), 'settings.json', 'application/json', false);
  $('#exportJson').onclick = () => download(JSON.stringify(Store.data, null, 2), `bbb-backup-${DateFa.key()}.json`, 'application/json', false);
  $('#importJson').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const obj = JSON.parse(await readText(file));
      if (!obj || !Array.isArray(obj.students)) throw new Error('invalid');
      const full = obj.days && typeof obj.days === 'object';
      const msg = full ? 'همه اطلاعات فعلی (تنظیمات و روزها) با این فایل جایگزین شود؟'
                       : 'تنظیمات (نام کلاس، فهرست دانش‌آموزان و تطبیق‌ها) با این فایل جایگزین شود؟';
      if (!confirm(msg)) return;
      if (full) Store.data = Object.assign(Store.defaults(), obj);
      else Store.applySettings(obj);
      Store.save(true); view = DateFa.key(); renderAll(true);
      toast('فایل وارد شد', 'ok');
    } catch { toast('فایل JSON معتبر نیست', 'err'); }
  });
  $('#clearAliases').onclick = () => {
    if (!confirm('همه تطبیق‌های دستی پاک شوند؟')) return;
    Store.data.aliases = {}; markStale(); Store.save(true); renderSettings(); renderPeriods();
  };
  $('#resetAll').onclick = () => {
    if (!confirm('همه اطلاعات (فهرست، زنگ‌ها و گزارش‌ها) حذف شود؟ settings.json هم خالی می‌شود. پیشنهاد: اول خروجی JSON بگیرید.')) return;
    Store.data = Store.defaults(); Store.save(true); view = DateFa.key(); renderAll(true);
    toast('همه اطلاعات حذف شد');
  };

  /* تاریخچه */
  $('#historyList').addEventListener('click', e => {
    const b = e.target.closest('[data-h]'); if (!b) return;
    const k = b.dataset.k;
    if (b.dataset.h === 'open') { view = k; renderAll(); switchTab('today'); }
    if (b.dataset.h === 'del' && confirm(`اطلاعات ${DateFa.full(k)} حذف شود؟`)) {
      delete Store.data.days[k]; Store.save();
      if (view === k) view = DateFa.key();
      renderHistory();
    }
  });

  window.addEventListener('pagehide', () => FileSync.flush());
}

/* ---------- شروع ---------- */
Store.load();
bindEvents();
renderAll(true);
FileSync.init().then(applied => { if (applied) renderAll(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
