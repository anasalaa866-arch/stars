// 📶 v1633: قواعد شاشة التحضير لوحدها، من غير داتابيز ولا نت: نفس الملف شغال على السيرفر وعلى اللاب (stars/prep-core.js)
//   أي تعديل هنا لازم يتنسخ زي ما هو لستارز ومعاه رقم V جديد. لو الرقمين مختلفين اللاب بيرجع يسأل السيرفر في كل سكان
(function(root, make){ if(typeof module === 'object' && module.exports) module.exports = make(); else root.PrepCore = make(); })(typeof self !== 'undefined' ? self : this, function(){
const V = 3;
const CARD = [
  { code:'OP-UNDO',    t:'الغي آخر سكان',        n:'لو سكانت قطعة ورجّعتها الرف' },
  { code:'OP-NOCODE',  t:'قطعة من غير باركود',   n:'للأصناف اللي في قايمة «من غير باركود» بس' },
  { code:'OP-DATES',   t:'التواريخ مظبوطة',      n:'بعد ما تراجع تاريخ الصنف اللي اللاب نبّهك عليه' },
  { code:'OP-MISSING', t:'صنف ناقص',             n:'بيركن الطلب ويبلّغ المسؤول باللي ناقص' },
  { code:'OP-AWB',     t:'اطبع البوليصة تاني',   n:'بتطبع بوليصة بوسطة لآخر طلب قفلته، لو الورقة ماطلعتش أو اتقطعت' },
  { code:'OP-LATER',   t:'سيب الطلب ده دلوقتي',  n:'بيركن الطلب، وترجعله بسكان نفس الفاتورة' },
];
const CLOSE_PRE = 'END-';
const MGR_PRE = 'MGR-';     // 👔 v1636: كود المدير للاستثناءات: المدير يراجع بنفسه والكود يقفل الطلب كله، حتى لو القطع مااتسكانتش (120 إزازة مية)
const DATES_PRE = 'CHK-';   // 📅 v1630: «راجعت التواريخ» — بيتطبع على فاتورة فيها صنف قرب انتهاء بس، ومن غير شرح عشان العميل
// الصنف القريب انتهاؤه متعلّم في اسمه: "EX: 01-03-2027" … أو BB:"28-2-2027"… (علامات عروض قرب الانتهاء، والاسم على الطلب زي ما العميل اشتراه)
const expiryOf = name => {
  const m = /(?:^|[^a-z])(EXP?|BB)\s*:\s*["“”']?\s*(\d{1,2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{4}|\d{2})(?!\d)/i.exec(String(name || '')); if(!m) return null;
  return `${+m[2]}/${+m[3]}/${m[4].length === 2 ? '20' + m[4] : m[4]}`;
};
// اللاب محفوظ عليه بصمة الكود بس مش الكود نفسه، فاللي يفتح ملفات اللاب مايقدرش يطلّع منها كود شغال. (sha-256 من غير انتظار)
const K = (() => { const k = [], h = [], f = x => (x - Math.floor(x)) * 4294967296 | 0; for(let n = 2; k.length < 64; n++){ let p = true; for(let d = 2; d * d <= n; d++) if(n % d === 0){ p = false; break; } if(p){ if(h.length < 8) h.push(f(Math.sqrt(n))); k.push(f(Math.cbrt(n))); } } return { k, h }; })();
function sha(s){
  const b = [...unescape(encodeURIComponent(String(s)))].map(c => c.charCodeAt(0)), len = b.length * 8, h = [...K.h], w = [], r = (x, n) => x >>> n | x << 32 - n;
  b.push(128); while(b.length % 64 !== 56) b.push(0); b.push(0, 0, 0, 0, len >>> 24 & 255, len >>> 16 & 255, len >>> 8 & 255, len & 255);
  for(let o = 0; o < b.length; o += 64){
    for(let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3] : (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
    let [A, B, C, D, E, F, G, H] = h;
    for(let i = 0; i < 64; i++){ const t = H + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + (E & F ^ ~E & G) + K.k[i] + w[i] | 0, u = (r(A, 2) ^ r(A, 13) ^ r(A, 22)) + (A & B ^ A & C ^ B & C) | 0; H = G; G = F; F = E; E = D + t | 0; D = C; C = B; B = A; A = t + u | 0; }
    [A, B, C, D, E, F, G, H].forEach((x, i) => { h[i] = h[i] + x | 0; });
  }
  return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const split = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
// UPC من 12 رقم بيطلع من سكانرات تانية EAN من 13 بصفر في الأول
const norm = c => { c = String(c || '').trim().toUpperCase(); return /^\d+$/.test(c) ? c.replace(/^0+(?=\d)/, '') : c; };
// ➕ v1666: كود متسجل بعلامة زيادة («+8716767111998») والعلبة عليها الرقم بس، أو السكانر مابيبعتش العلامة: بنقارن الحروف والأرقام بس.
//   بعد المطابقة الكاملة، وجوّه أصناف الطلب المفتوح بس
const loose = c => { const x = norm(String(c || '').replace(/[^\p{L}\p{N}]+/gu, '')); return x.length >= 5 ? x : ''; };
const hits = (items, code) => { const c = norm(code), a = items.filter(i => i.codes.includes(c)); if(a.length) return a; const l = loose(code); return l ? items.filter(i => i.codes.some(k => loose(k) === l)) : []; };
const shortId = id => String(id).replace(/^[A-Z]+-/i, '');
// \u2066…\u2069 بيعزلوا الاسم الإنجليزي عشان «1×» ماتهربش لآخر السطر وسط العربي
const list = xs => xs.map(x => `\u2066${x.n}× ${x.name}\u2069`).join('، ');

const cairo = (d, o) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone:'Africa/Cairo', ...o }).format(d);
const when = v => {
  if(!v) return ''; const d = new Date(v), day = x => cairo(x, { year:'numeric', month:'2-digit', day:'2-digit' }), t = cairo(d, { hour:'numeric', minute:'2-digit' });
  return (day(d) === day(new Date()) ? 'النهارده' : day(d) === day(new Date(Date.now() - 864e5)) ? 'امبارح' : 'يوم ' + cairo(d, { day:'numeric', month:'numeric' })) + ' الساعة ' + t;
};
const doneBy = d => [d.by && 'حضّره ' + d.by, when(d.at)].filter(Boolean).join(' · ');

const view = (o, items, cnt) => ({ id:o.id, no:shortId(o.id), customer:o.customer || '', need:items.reduce((s, i) => s + i.need, 0),
    done:items.reduce((s, i) => s + Math.min(i.need, cnt[i.key] || 0), 0),
    items:items.map(i => ({ key:i.key, name:i.name, need:i.need, done:Math.min(i.need, cnt[i.key] || 0), img:i.img, coded:i.coded, exp:i.exp, bar:i.bar || '' })) });
const left = (items, cnt) => items.map(i => ({ name:i.name, n:i.need - (cnt[i.key] || 0) })).filter(x => x.n > 0);


const candidates = code => { const c = String(code).trim().toUpperCase(); return [...new Set([String(code).trim(), c, ...(/^\d{4,7}$/.test(c) ? ['SH-' + c, 'MN-' + c] : [])])]; };

// S = حالة الطلب: { id, customer, items, cnt, pd, qr, block, gone, branch, unsure, done, hold, busy, log }
// بترجّع { r, act }: r اللي بيظهر للمحضّر، و act التغييرات اللي تتحفظ (السيرفر في الداتابيز، واللاب في ذاكرته)
function open(S, { who, at }){
    const no = shortId(S.id), bad = (msg, sub, say = msg, x = {}) => ({ act:[], r:{ ev:'bad', forId:S.id, msg, sub, say, ...x } });
    if(S.block) return bad(S.block, 'ماتحضّرش الطلب ده');
    if(S.done) return at - new Date(S.done.at) < 15000 ? { act:[], r:{ ev:'again', msg:`فاتورة ${no} مقفولة خلاص` } } : bad(`طلب ${no} متحضّر خلاص`, doneBy(S.done), `الطلب ده متحضّر خلاص${S.done.by ? '. حضّره ' + S.done.by : ''}`, { again:S.id });
    if(S.gone) return bad(`طلب ${no} خلصان`, 'حالته: ' + S.gone);
    if(S.branch) return bad(`طلب ${no} بيتجهّز في الفرع`, '');
    if(S.busy && S.busy !== who.name && !who.admin) return bad(`طلب ${no} مع ${S.busy}`, 'بيحضّره دلوقتي');
    const items = S.items; if(!items.length) return bad(`طلب ${no} مالوش أصناف متسجّلة`, 'بلّغ المسؤول');
    S.hold = null; S.prog = true;
    const v = view(S, items, S.cnt), act = [{ t:'start' }];
    const R = () => {
      const soon = items.filter(i => i.exp), say = `طلب ${no.slice(-3).split('').join(' ')}. ${v.need - v.done} قطعة`;
      if(soon.length && !S.unsure) return { ev:'open', dates:true, order:v, msg:`طلب ${no} — راجع التواريخ`, sub:`${soon.length === 1 ? 'فيه صنف قرب انتهاء' : `فيه ${soon.length} أصناف قرب انتهاء`}: ${soon.map(i => i.exp).join(' · ')}`, say:`${say}. فيه صنف قرب انتهاء، راجع التاريخ` };
      return { ev:'open', dates:soon.length > 0, order:v, msg:`طلب ${no}`, sub:S.unsure ? 'مكتمل على السيستم من غير مندوب — اتأكد إنه ماخرجش قبل كده' : v.done ? `فاضل ${v.need - v.done} من ${v.need} قطعة` : `${v.need} قطعة`, say:`طلب ${no.slice(-3).split('').join(' ')}. ${v.need - v.done} قطعة` };
    };
    return { act, r:R() };
}

// mgr = اسم صاحب كود المدير اللي اتسكان، بيتحدد برّه (السيرفر من الداتابيز، واللاب من البصمات)
function step(S, { code, who, at, mgr }){
    code = String(code).trim(); const act = [], H = (a, v) => act.push({ t:'hist', a, v });
    const up = code.toUpperCase(), ctl = CARD.find(c => c.code === up)?.code, no = shortId(S.id), items = S.items, cnt = S.cnt; S.log = S.log || []; S.pd = S.pd || {};
    const save = () => { if(!act.some(x => x.t === 'cnt')) act.push({ t:'cnt' }); }, st = () => view(S, items, cnt);
    const go = () => {
    if(S.block) return { ev:'gone', forId:S.id, msg:S.block, sub:'ماتكمّلش الطلب ده، ورجّع الحاجة للرف', say:`وقف. ${S.block}` };
    if(S.done) return { ev:'again', forId:S.id, closed:S.id, msg:`فاتورة ${no} مقفولة خلاص` };
    if(S.hold) return { ev:'gone', forId:S.id, msg:`طلب ${no} مركون`, sub:'اسكان الفاتورة تاني عشان تكمّله', say:'الطلب مركون' };

    // الطلب اتعدّل بعد ما اتسكان: قطعة اتسكانت ومابقتش مطلوبة — لازم تطلع من الكرتونة
    const out = [];
    for(const k of Object.keys(cnt)){ const need = items.find(i => i.key === k)?.need || 0; if(cnt[k] > need){ out.push({ name:items.find(i => i.key === k)?.name || k, n:cnt[k] - need }); if(need) cnt[k] = need; else delete cnt[k]; } }
    if(out.length){ save(); return { ev:'bad', order:st(), msg:'الطلب اتعدّل — طلّع من الكرتونة:', sub:list(out), say:`الطلب اتعدّل. طلّع ${list(out)}` }; }

    const count = i => {
      cnt[i.key] = (cnt[i.key] || 0) + 1; save(); S.log.push(i.key); H('barcode_scanned', code);
      const v = st(), full = v.done >= v.need;
      // 📅 أول قطعة من الصنف القريب انتهاؤه: صوت مختلف. باقي القطع بصوت الصح العادي
      if(i.exp && cnt[i.key] === 1 && !datesOk()) return { ev:'dates', key:i.key, hit:i.key, order:v, msg:`راجع التاريخ: ${i.exp}`, sub:full ? datesHow() : `\u2066${i.name}\u2069`, say:`راجع التاريخ${full ? '. وبعدها اقفل الفاتورة' : ''}` };
      if(full && !datesOk()) return { ev:'full', key:i.key, hit:i.key, order:v, msg:'الطلب كمل — راجع التواريخ', sub:datesHow(), say:'الطلب كمل. راجع التواريخ الأول' };
      return { ev:full ? 'full' : 'ok', key:i.key, hit:i.key, order:v, msg:full ? 'الطلب كمل — اقفل الفاتورة' : i.name, sub:full ? 'اسكان الكود اللي تحت في الفاتورة' : `${cnt[i.key]} من ${i.need}`, say:full ? 'الطلب كمل. اقفل الفاتورة' : '' };
    };
    // 📅 v1630: قرب الانتهاء — لازم يقول إنه راجع التواريخ قبل القفل
    const soon = items.filter(i => i.exp), sig = soon.map(i => i.name).sort().join('|');
    const pd = S.pd;
    const datesOk = () => !soon.length || (pd.sig === sig && !!pd.at);
    // الفاتورة اللي اتطبعت قبل الميزة (أو طباعتها مش متسجّلة) مافيهاش الكود، فتأكيدها = كود القفل مرة تانية
    const hasQr = () => !!S.qr;
    const datesHow = () => hasQr() ? 'اسكان الكود رقم 1 في الفاتورة، وبعده رقم 2' : 'راجعها، وبعدين اسكان كود القفل مرتين';
    const saveDates = v => { Object.assign(pd, v); act.push({ t:'dates' }); };
    const confirmDates = () => { saveDates({ sig, at:new Date(at).toISOString(), by:who.name }); H('📅 راجع تواريخ الصلاحية', soon.map(i => `${i.name} (${i.exp})`).join('، ').slice(0, 480)); };
    const dates = () => {
      if(!soon.length) return { ev:'bad', order:st(), msg:'مفيش صنف قرب انتهاء في الطلب ده', sub:'كمّل عادي', say:'مفيش تواريخ تتراجع' };
      if(!datesOk()) confirmDates();
      const miss = left(items, cnt);
      return { ev:'dates_ok', order:st(), msg:'التواريخ اتراجعت', sub:miss.length ? 'كمّل باقي القطع' : 'اسكان كود القفل', say:miss.length ? 'تمام. كمّل' : 'تمام. اقفل الفاتورة' };
    };
    const close = () => {
      const miss = left(items, cnt);
      if(miss.length) return { ev:'bad', order:st(), missing:miss, msg:`لسه — ناقص ${miss.reduce((s, x) => s + x.n, 0)} قطعة`, sub:list(miss), say:`لسه. ناقص ${miss.slice(0, 3).map(x => `${x.n} ${x.name}`).join('، ')}` };
      if(!datesOk()){
        const age = pd.asked && pd.sig === sig ? at - new Date(pd.asked) : -1, old = !hasQr();
        if(old && age > 2500) confirmDates();   // أقل من كده = السكانر قرا نفس الكود مرتين
        else{
          if(age < 0) saveDates({ sig, asked:new Date(at).toISOString(), at:null });
          return { ev:'dates', order:st(), msg:'راجع التواريخ الأول', sub:`${soon.map(i => i.exp).join(' · ')} — ${old ? 'راجعتها؟ اسكان كود القفل تاني' : 'اسكان الكود رقم 1 في الفاتورة، وبعده رقم 2'}`, say:old ? 'راجع التواريخ، وبعدين اسكان القفل تاني' : 'راجع التواريخ، واسكان كود رقم واحد' };
        }
      }
      return finish();
    };
    const finish = () => {
      S.done = { by:who.name, at:new Date(at).toISOString() }; S.prog = false; act.push({ t:'done' });
      return { ev:'closed', forId:S.id, closed:S.id, msg:`تمام — طلب ${no} اتقفل`, sub:'اسكان الفاتورة اللي بعدها', say:'تمام. اللي بعده' };
    };
    const hold = kind => {
      const miss = left(items, cnt);
      S.hold = { kind, by:who.name, at:new Date(at).toISOString(), missing:miss }; act.push({ t:'hold' });
      return { ev:'held', forId:S.id, closed:S.id, msg:`طلب ${no} اتركن`, sub:kind === 'missing' ? 'المسؤول اتبلّغ باللي ناقص' : 'اسكان نفس الفاتورة لما ترجعله', say:kind === 'missing' ? 'الطلب اتركن والمسؤول اتبلّغ' : 'الطلب اتركن' };
    };

    // 👔 المدير راجع الطلب بنفسه: بيتقفل على طول، واللي مااتسكانش بيتسجل زي ما هو
    if(up.startsWith(MGR_PRE)){
      if(!mgr) return { ev:'bad', order:st(), msg:'كود المدير ده مش شغال', sub:'اتلغى، أو لسه معمول دلوقتي. جرّب تاني بعد دقيقة', say:'كود المدير مش شغال' };
      const miss = left(items, cnt), qty = miss.reduce((s, x) => s + x.n, 0);
      if(!datesOk()) saveDates({ sig, at:new Date(at).toISOString(), by:mgr });
      act.push({ t:'mgr', qty, items:list(miss) }); H('👔 اتقفل بكود المدير', `${mgr} — ${qty ? `${qty} قطعة من غير سكان: ${list(miss)}` : 'كل القطع كانت متسكانة'}`.slice(0, 480));
      const r = finish(); S.done.mgr = mgr; return { ...r, sub:`بكود المدير: ${mgr}` };
    }
    if(ctl === 'OP-DATES') return dates();
    if(up.startsWith(DATES_PRE)) return candidates(up.slice(DATES_PRE.length)).includes(S.id) ? dates()
      : { ev:'bad', order:st(), msg:`الكود ده بتاع فاتورة ${shortId(up.slice(DATES_PRE.length))}`, sub:`المفتوح دلوقتي ${no}`, say:'دي مش الفاتورة المفتوحة' };
    if(ctl === 'OP-LATER') return hold('later');
    if(ctl === 'OP-MISSING') return left(items, cnt).length ? hold('missing') : { ev:'bad', order:st(), msg:'مفيش حاجة ناقصة', sub:'كل القطع اتسكانت — اقفل الفاتورة', say:'مفيش حاجة ناقصة' };
    if(ctl === 'OP-NOCODE'){
      const free = items.filter(i => !i.coded && (cnt[i.key] || 0) < i.need);
      if(free.length === 1){ const r = count(free[0]); if(r.ev === 'dates') return r; return { ...r, msg:r.ev === 'full' ? r.msg : 'اتحسب من غير باركود', sub:`اتأكد إن اللي في إيدك: \u2066${free[0].name}\u2069`, say:`اتأكد إنه ${free[0].name}. ${r.say}` }; }
      // أكتر من صنف: الكود العام مايعرفش أنهي واحد في إيده
      if(free.length) return { ev:'bad', order:st(), msg:'أنهي صنف فيهم؟', sub:'اسكان كود الصنف نفسه من ورقة «من غير باركود»', say:'فيه أكتر من صنف من غير باركود. اسكان كود الصنف من الورقة' };
      const miss = left(items, cnt), blank = items.filter(i => i.blank && (cnt[i.key] || 0) < i.need);
      if(blank.length && blank.length === miss.length) return { ev:'bad', order:st(), msg:'الصنف مش في قايمة «من غير باركود»', sub:`${list(miss)} — خلّي المسؤول يضيفه من أوردر برو`, say:'الصنف مش في القايمة. كلم المسؤول' };
      return miss.length ? { ev:'bad', order:st(), msg:'غلط — المطلوب ليه باركود', sub:list(miss), say:`غلط. راجع اللي في إيدك. المطلوب ${miss.slice(0, 2).map(x => x.name).join('، ')}` }
        : { ev:'bad', order:st(), msg:'قطعة زيادة', sub:'كل القطع اتسكانت — اقفل الفاتورة', say:'زيادة. رجّعها' };
    }
    if(ctl === 'OP-UNDO'){
      const last = S.log.at(-1);
      if(!last || !cnt[last]) return { ev:'bad', order:st(), msg:'مفيش سكان يتلغي', say:'مفيش سكان يتلغي' };
      S.log.pop(); if(--cnt[last] <= 0) delete cnt[last];
      save(); act.push({ t:'undo' }); H('↩️ اتلغى آخر سكان', last);
      const i = items.find(i => i.key === last);
      return { ev:'undo', hit:last, order:st(), msg:'اتلغى آخر سكان', sub:i?.name || last, say:'اتلغى' };
    }
    if(up.startsWith(CLOSE_PRE)){
      if(candidates(up.slice(CLOSE_PRE.length)).includes(S.id)) return close();
      return { ev:'bad', order:st(), msg:`الكود ده بتاع فاتورة ${shortId(up.slice(CLOSE_PRE.length))}`, sub:`المفتوح دلوقتي ${no}`, say:'دي مش الفاتورة المفتوحة' };
    }
    if(up === String(S.id).toUpperCase()) return close();

    const mine = hits(items, code), free = mine.find(i => (cnt[i.key] || 0) < i.need);
    if(free) return count(free);
    if(mine.length) return { ev:'bad', over:true, hit:mine[0].key, order:st(), msg:'قطعة زيادة', sub:`${mine[0].name} — المطلوب ${mine[0].need} بس، واتسكانوا`, say:'زيادة. رجّعها' };
    return { ev:'bad', look:true, order:st(), msg:'غلط — مش في الطلب', sub:code, say:'غلط. مش في الطلب' };
    };
    return { r:go(), act };
}
return { V, CARD, CLOSE_PRE, DATES_PRE, MGR_PRE, sha, expiryOf, split, norm, hits, shortId, list, when, doneBy, candidates, view, left, open, step };
});
