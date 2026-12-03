/*
 * محرك الأتمتة العربي — منشئ أتمتة بالكلام
 * محرك محلي بالكامل: لا اتصال بأي خدمة، ولا مفاتيح، ولا مكتبات خارجية.
 * يحوّل جملة عربية عادية إلى سيناريو أتمتة: مشغّل + شروط + خطوات + توقيت.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AutomationEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ============================== تطبيع النص ============================== */

  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

  function normalize(text) {
    var s = String(text == null ? '' : text);
    s = s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
    s = s.replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d] || d; });
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    s = s.replace(/[«»"'`]/g, ' ');
    s = s.replace(/[\u200c\u200d\u200e\u200f]/g, '');
    s = s.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, ' \n ');
    return s.trim();
  }

  function tokens(text) {
    return normalize(text).toLowerCase().split(/[ \n]+/).filter(Boolean);
  }

  /* ============================ جذور الكلمات ============================ */

  var PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال'];
  var SUFFIXES = ['هما', 'لها', 'ني', 'لي', 'كم', 'هم', 'ها', 'له', 'نا', 'ه', 'ك', 'ي'];

  function stem(word) {
    var w = String(word || '');
    if (w.length <= 2) return w;
    for (var i = 0; i < PREFIXES.length; i++) {
      var p = PREFIXES[i];
      if (w.indexOf(p) === 0 && w.length - p.length >= 3) { w = w.slice(p.length); break; }
    }
    for (var j = 0; j < SUFFIXES.length; j++) {
      var s = SUFFIXES[j];
      if (w.length - s.length >= 3 && w.slice(-s.length) === s) { w = w.slice(0, -s.length); break; }
    }
    return w;
  }

  function stemTokens(list) {
    return (list || []).map(function (w) { return stem(normalize(w)); });
  }

  /* مطابقة عبارة (كلمة أو أكثر) على مستوى الكلمات، مع جذور ومقاطع متصلة */
  function phraseAt(toks, index, phrase) {
    var words = phrase.split(/\s+/).map(function (w) { return stem(w); });
    if (index + words.length > toks.length) return false;
    for (var i = 0; i < words.length; i++) {
      var tok = toks[index + i];
      if (stem(tok) !== words[i]) {
        var stripped = tok.indexOf('و') === 0 ? stem(tok.slice(1)) : null;
        if (stripped !== words[i]) return false;
      }
    }
    return true;
  }

  function findAll(toks, phrase) {
    var hits = [];
    for (var i = 0; i < toks.length; i++) {
      if (phraseAt(toks, i, phrase)) hits.push(i);
    }
    return hits;
  }

  function has(toks, phrase) { return findAll(toks, phrase).length > 0; }

  /* ============================ الأرقام والمدد ============================ */

  var WORD_NUMBERS = {
    'نص': 0.5, 'نصف': 0.5, 'ربع': 0.25,
    'واحد': 1, 'واحده': 1, 'اتنين': 2, 'اثنين': 2, 'تون': 2, 'تلاته': 3, 'ثلاثه': 3,
    'اربعه': 4, 'خمسه': 5, 'سته': 6, 'سبعه': 7, 'تمانيه': 8, 'ثمانيه': 8, 'تسعه': 9, 'عشره': 10,
    'حداشر': 11, 'اتناشر': 12, 'تلاتاشر': 13, 'اربعتاشر': 14, 'خمستاشر': 15, 'ستاشر': 16,
    'سبعتاشر': 17, 'تمنتاشر': 18, 'تسعتاشر': 19, 'عشرين': 20, 'تلاتين': 30, 'ثلاثين': 30,
    'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'تمانين': 80, 'تسعين': 90, 'ميه': 100, 'مئه': 100
  };

  var DUAL_MINUTES = { 'ساعتين': 120, 'يومين': 2880, 'اسبوعين': 20160, 'شهرين': 86400, 'دقيقتين': 2, 'ثانيتين': 0.05 };

  var UNIT_MINUTES = {
    'ثانيه': 1 / 60, 'ثواني': 1 / 60, 'دقيقه': 1, 'دقايق': 1, 'دقائق': 1,
    'ساعه': 60, 'ساعات': 60, 'يوم': 1440, 'ايام': 1440, 'اسبوع': 10080, 'اسابيع': 10080,
    'شهر': 43200, 'شهور': 43200, 'سنه': 525600, 'سنين': 525600
  };

  function numberValue(word) {
    if (word == null) return null;
    if (/^\d+(\.\d+)?$/.test(word)) return parseFloat(word);
    if (Object.prototype.hasOwnProperty.call(WORD_NUMBERS, word)) return WORD_NUMBERS[word];
    return null;
  }

  function formatDuration(minutes) {
    var m = Math.round(minutes * 10) / 10;
    if (m <= 0) return 'فوراً';
    if (m < 1) return 'أقل من دقيقة';
    if (m < 60) return toArabicDigits(m) + ' دقيقة';
    if (m < 1440) {
      var h = Math.round((m / 60) * 10) / 10;
      if (h === 1) return 'ساعة';
      if (h === 2) return 'ساعتين';
      return toArabicDigits(h) + ' ساعة';
    }
    if (m < 10080) {
      var d = Math.round(m / 1440);
      if (d === 1) return 'يوم';
      if (d === 2) return 'يومين';
      return toArabicDigits(d) + ' أيام';
    }
    if (m < 43200) {
      var w = Math.round(m / 10080);
      return w === 1 ? 'أسبوع' : (w === 2 ? 'أسبوعين' : toArabicDigits(w) + ' أسابيع');
    }
    var mo = Math.round(m / 43200);
    return mo === 1 ? 'شهر' : (mo === 2 ? 'شهرين' : toArabicDigits(mo) + ' شهور');
  }

  /* يقرأ مدة من كلمات تبدأ عند مؤشر: "بعد يومين" / "بعد 3 أيام" / "بعد نص ساعة" */
  function readDuration(toks, startIndex) {
    for (var i = startIndex; i < toks.length && i < startIndex + 5; i++) {
      var w = toks[i];
      if (Object.prototype.hasOwnProperty.call(DUAL_MINUTES, w)) {
        return { minutes: DUAL_MINUTES[w], label: formatDuration(DUAL_MINUTES[w]), used: [w] };
      }
      var n = numberValue(w);
      if (n != null) {
        var unitWord = toks[i + 1];
        var unit = UNIT_MINUTES[unitWord];
        if (unit == null && unitWord) unit = UNIT_MINUTES[unitWord.replace(/^ال/, '')] || UNIT_MINUTES[unitWord.replace(/^ب/, '')];
        if (unit == null && !unitWord) unit = null;
        if (unit != null) return { minutes: n * unit, label: formatDuration(n * unit), used: [w, unitWord] };
        continue;
      }
      // "نص ساعة" / "ربع ساعة"
      if ((w === 'نص' || w === 'نصف' || w === 'ربع')) {
        var u2 = UNIT_MINUTES[toks[i + 1] && toks[i + 1].replace(/^ال/, '')];
        if (u2 != null) {
          var mult = w === 'ربع' ? 0.25 : 0.5;
          return { minutes: mult * u2, label: formatDuration(mult * u2), used: [w, toks[i + 1]] };
        }
      }
      var u3 = UNIT_MINUTES[w.replace(/^ال/, '')] || UNIT_MINUTES[w.replace(/^ب/, '')];
      if (u3 != null) return { minutes: u3, label: formatDuration(u3), used: [w] };
    }
    return null;
  }

  function toArabicDigits(n) {
    return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }

  /* =============================== الكلمات =============================== */

  var CONNECTOR_WORDS = ['ثم', 'بعدها', 'بعدين', 'وكمان', 'كمان', 'كذلك', 'و', 'تاني', 'اخيرا', 'وأخيرا'];
  var CONNECTOR_PHRASES = ['بعد كده', 'بعد ذلك', 'بعد شويه', 'في الاخر'];

  var SPLIT_STARTERS = ['ابعت', 'ارسل', 'بعت', 'راسل', 'كلم', 'سجل', 'احفظ', 'ضيف', 'حدث', 'ذكر', 'فكر', 'بلغ', 'نبه', 'خبر', 'اعرف', 'اشعر', 'قول', 'حط', 'اضف', 'اعمل', 'اصدر', 'انشر', 'ارشف', 'نظم', 'رد', 'جاوب', 'صنف', 'علم', 'وسم', 'كلف', 'رن', 'اتصل', 'استنى', 'انتظر', 'بعدها', 'بعدين'];

  function splitClauses(text) {
    var norm = normalize(text);
    var chunks = norm.split(/[،,؛;\n\.!؟?]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var out = [];
    chunks.forEach(function (chunk) {
      var toks = chunk.split(/\s+/).filter(Boolean);
      var current = [];
      var seenVerb = false;
      toks.forEach(function (tok) {
        var bare = tok.replace(/^و/, '');
        var isVerbTok = SPLIT_STARTERS.indexOf(stem(tok)) !== -1 || SPLIT_STARTERS.indexOf(stem(bare)) !== -1;
        if (isVerbTok && seenVerb && current.length) {
          var carry = [];
          var isDur = function (t) { return /^(\d+|نص|نصف|ربع|يومين|ساعتين|اسبوعين|شهرين|يوم|ايام|ساعه|ساعات|اسبوع|شهر|دقيقه|دقايق|اسبوع|سنين)$/.test(t || ''); };
          if (isDur(current[current.length - 1])) carry.unshift(current.pop());
          var marker = current[current.length - 1];
          if (marker && /^(و?بعد|و?بعدين|و?خلال|و?قبل|و?بعدها)$/.test(marker)) carry.unshift(current.pop());
          var markerIdx = -1;
          for (var mi = current.length - 1; mi >= 0; mi--) {
            if (/^(و?بعد|و?بعدين|و?خلال|و?قبل|و?بعدها)$/.test(current[mi])) { markerIdx = mi; break; }
          }
          if (markerIdx >= 0) {
            var tail = current.slice(markerIdx);
            var hasCond = tail.some(function (t) { return /^(لو|اذا|بشرط|الا|ماعدا|طالما)$/.test(t); });
            if (hasCond) { carry = tail.concat(carry); current = current.slice(0, markerIdx); }
          }
          out.push(current.join(' '));
          current = carry;
          if (tok.indexOf('و') === 0) tok = bare;
        }
        if (isVerbTok) seenVerb = true;
        var isConnector = CONNECTOR_WORDS.indexOf(tok) !== -1 || CONNECTOR_WORDS.indexOf(bare) !== -1 || CONNECTOR_PHRASES.indexOf(tok) !== -1;
        var startsVerb = tok.indexOf('و') === 0 && bare.length >= 2 && SPLIT_STARTERS.indexOf(stem(bare)) !== -1;
        var startsVerb2 = SPLIT_STARTERS.indexOf(stem(tok)) !== -1 && current.length > 0 && stem(tok) !== stem(current[0]);
        if ((isConnector || startsVerb) && current.length > 0) {
          out.push(current.join(' '));
          current = [];
          if (isConnector) return;
          if (startsVerb) { current.push(bare); return; }
        }
        current.push(tok);
      });
      if (current.length) out.push(current.join(' '));
    });
    return out.filter(function (c) { return c.trim().length > 1; });
  }

  /* =============================== المشغّلات =============================== */

  var TRIGGERS = [
    { key: 'new_customer', label: 'عميل جديد', detail: 'عند إضافة عميل جديد في النظام', words: ['عميل جديد', 'زبون جديد', 'كستمر جديد', 'مشترك جديد', 'مستخدم جديد', 'تسجيل جديد', 'اشتراك جديد', 'لديد جديد', 'lead جديد', 'كلاينت جديد', 'حد سجل'] },
    { key: 'new_order', label: 'طلب جديد', detail: 'عند وصول طلب أو أوردر جديد', words: ['اوردر جديد', 'طلب جديد', 'طلبية جديده', 'شراء جديد', 'حد اشترى', 'عمليه شراء', 'اوردر', 'طلبيه'] },
    { key: 'payment', label: 'دفعة وصلت', detail: 'عند تأكيد دفعة أو تحويل', words: ['تحويل بنكي', 'تحويل جديد', 'تم الدفع', 'دفعه جديده', 'دفع جديد', 'فيزا', 'انستاباي', 'فودافون كاش', 'محفظه', 'سداد', 'ايصال دفع'] },
    { key: 'new_message', label: 'رسالة واردة', detail: 'عند وصول رسالة جديدة', words: ['رساله جديده', 'رساله جديد', 'حد بعتلي', 'حد كلمني', 'واتساب جديد', 'ايميل جديد', 'بريد جديد', 'مسج جديد', 'رساله'] },
    { key: 'form', label: 'استمارة جديدة', detail: 'عند إرسال استمارة أو فورم', words: ['فورم', 'استماره', 'نموذج جديد', 'جوجل فورم'] },
    { key: 'comment', label: 'تعليق أو تقييم', detail: 'عند وصول تعليق أو تقييم جديد', words: ['تعليق جديد', 'كومنت', 'ريفيو', 'تقييم جديد', 'تعليق'] },
    { key: 'appointment', label: 'موعد جديد', detail: 'عند حجز أو اقتراب موعد', words: ['موعد جديد', 'حجز جديد', 'ميعاد جديد', 'اجتماع جديد', 'ميتنج', 'موعد'] },
    { key: 'missed_call', label: 'مكالمة فايتة', detail: 'عند مكالمة لم يتم الرد عليها', words: ['مكالمه فايت', 'مكالمه لم يرد', 'مكالمه فايته'] },
    { key: 'schedule_daily', label: 'كل يوم', detail: 'تشغيل مجدول يومياً', words: ['كل يوم', 'يوميا', 'كل صباح', 'كل مساء', 'كل ليله', 'صباح كل يوم', 'كل يوم الصبح'] },
    { key: 'schedule_weekly', label: 'كل أسبوع', detail: 'تشغيل مجدول أسبوعياً', words: ['كل اسبوع', 'اسبوعيا', 'كل جمعه', 'كل سبت', 'كل حد', 'كل اثنين'] },
    { key: 'schedule_monthly', label: 'كل شهر', detail: 'تشغيل مجدول شهرياً', words: ['كل شهر', 'شهريا', 'اول الشهر', 'اخر الشهر'] },
    { key: 'webhook', label: 'حدث من رابط', detail: 'عند وصول بيانات من رابط أو API', words: ['ويب هوك', 'webhook', 'api', 'حدث خارجي'] },
    { key: 'status_change', label: 'تغيّر حالة', detail: 'عند تغيّر حالة في النظام', words: ['تغيرت حالته', 'اتغيرت حالته', 'تغير الحاله', 'بقى مكتمل', 'اتقفل', 'يتقفل', 'تم التسليم', 'خلص الطلب'] }
  ];

  var CHANNELS = [
    { key: 'whatsapp', label: 'واتساب', icon: '💬', words: ['واتساب', 'واتس', 'وتساب', 'whatsapp'] },
    { key: 'sms', label: 'رسالة نصية', icon: '📱', words: ['رساله نصيه', 'sms', 'مسج', 'رساله قصيره'] },
    { key: 'email', label: 'إيميل', icon: '✉️', words: ['ايميل', 'بريد', 'ميل', 'email', 'جيميل', 'gmail'] },
    { key: 'telegram', label: 'تيليجرام', icon: '✈️', words: ['تيليجرام', 'تليجرام', 'telegram'] },
    { key: 'call', label: 'مكالمة', icon: '📞', words: ['مكالمه', 'اتصال', 'رن', 'كول'] },
    { key: 'sheet', label: 'جوجل شيت', icon: '📊', words: ['شيت', 'جوجل شيت', 'اكسل', 'جدول', 'سبريدشيت', 'spreadsheet'] },
    { key: 'crm', label: 'نظام العملاء', icon: '🗂️', words: ['crm', 'نظام العملاء', 'الكستمر', 'داتابيز', 'قاعده بيانات'] },
    { key: 'task', label: 'مهمة', icon: '✅', words: ['تاسك', 'مهمه', 'تودو', 'todo'] },
    { key: 'invoice', verb: 1, label: 'فاتورة', icon: '🧾', words: ['فاتوره', 'فاتورة'] },
    { key: 'drive', label: 'درايف', icon: '📁', words: ['درايف', 'drive', 'مجلد'] },
    { key: 'notion', label: 'نوشن', icon: '📝', words: ['نوشن', 'notion'] },
    { key: 'slack', label: 'سلاك', icon: '🧵', words: ['سلاك', 'slack'] },
    { key: 'notification', label: 'إشعار', icon: '🔔', words: ['اشعار', 'نوتفيكيشن', 'notification'] }
  ];

  var ACTIONS = [
    { key: 'ai_reply', verb: 1, label: 'رد تلقائي ذكي', type: 'ai', words: ['رد تلقائي', 'رد اوتوماتيك', 'رد الي'], detail: 'صياغة رد تلقائي على الرسالة' },
    { key: 'reply', verb: 1, label: 'رد على الرسالة', type: 'message', words: ['رد عليه', 'رد عليها', 'رد'], detail: 'الرد على رسالة العميل' },
    { key: 'notify_owner', verb: 1, label: 'تنبيه لصاحب المشروع', type: 'notify', words: ['بلغني', 'بلغ', 'خبرني', 'اعرفني', 'اشعرني', 'نبهني', 'قولي', 'رن علي'], detail: 'تنبيه لصاحب المشروع' },
    { key: 'reminder', verb: 1, label: 'تذكير ومتابعة', type: 'reminder', words: ['فكرني', 'ذكرني', 'تذكير', 'متابعه', 'اتابعه', 'تابعه', 'فكر'], detail: 'تذكير للمتابعة' },
    { key: 'send_message', verb: 1, label: 'إرسال رسالة', type: 'message', words: ['ابعت', 'ارسل', 'بعت', 'راسل', 'كلم'], detail: 'إرسال رسالة للعميل' },
    { key: 'save_record', verb: 1, label: 'تسجيل البيانات', type: 'record', words: ['سجل', 'احفظ', 'خزن', 'ضيف', 'اضف'], detail: 'تسجيل البيانات في الشيت' },
    { key: 'update_crm', verb: 1, label: 'تحديث حالة العميل', type: 'update', words: ['حدث', 'عدل', 'غير'], detail: 'تحديث بيانات العميل في النظام' },
    { key: 'tag', verb: 1, label: 'إضافة تصنيف', type: 'tag', words: ['تاج', 'صنف', 'علم', 'وسم'], detail: 'إضافة تصنيف على العميل' },
    { key: 'create_task', verb: 1, label: 'إنشاء مهمة', type: 'task', words: ['مهمه جديده', 'كلف', 'تاسك'], detail: 'إنشاء مهمة للفريق' },
    { key: 'invoice', verb: 1, label: 'إصدار فاتورة', type: 'invoice', words: ['فاتوره', 'اصدر'], detail: 'إصدار فاتورة للعميل' },
    { key: 'archive', verb: 1, label: 'أرشفة', type: 'archive', words: ['ارشف', 'نظم'], detail: 'أرشفة المستندات' },
    { key: 'publish', verb: 1, label: 'نشر منشور', type: 'publish', words: ['انشر', 'بوست', 'منشور'], detail: 'نشر محتوى' },
    { key: 'report', verb: 1, label: 'تجهيز تقرير', type: 'report', words: ['تقرير', 'ريبورت', 'ملخص'], detail: 'تجهيز تقرير' }
  ];

  var RECIPIENTS = [
    { key: 'team', label: 'الفريق', words: ['الفريق', 'للفريق', 'التيم', 'الموظفين', 'المسؤول'] },
    { key: 'owner', label: 'صاحب المشروع', words: ['صاحب المشروع', 'صاحب البيزنس', 'المدير', 'للمدير', 'ليا', 'لي', 'نفسي', 'انا'] },
    { key: 'customer', label: 'العميل', words: ['العميل', 'للعميل', 'الزبون', 'للزبون', 'الكستمر', 'للكستمر', 'صاحب الطلب', 'المشتري', 'حد'] }
  ];

  var CONDITION_MARKERS = ['لو', 'اذا', 'بشرط', 'في حاله', 'الا لو', 'ماعدا لو', 'طالما', 'وقت ما', 'اول ما'];

  var CONDITION_HINTS = [
    { key: 'no_reply', label: 'لو العميل مردش', text: 'لم يرد العميل على الرسالة', words: ['مردش', 'لم يرد', 'ما رد', 'مفيش رد', 'مجاوبش'] },
    { key: 'replied', label: 'لو العميل رد', text: 'العميل رد على الرسالة', words: ['رد العميل', 'جاوب', 'رد عليا'] },
    { key: 'paid', label: 'لو الدفع تم', text: 'الدفع تم بنجاح', words: ['دفع', 'مدفوع', 'تم الدفع', 'سدد'] },
    { key: 'unpaid', label: 'لو الدفع لسه', text: 'الدفع لم يتم بعد', words: ['مش دفع', 'مدفعش', 'لم يدفع', 'متاخر'] },
    { key: 'vip', label: 'لو العميل مميز', text: 'العميل من كبار العملاء', words: ['vip', 'مميز', 'كبير'] },
    { key: 'first_time', label: 'لو العميل جديد', text: 'أول تعامل للعميل', words: ['اول مره', 'اول تعامل', 'جديد'] },
    { key: 'amount', label: 'لو المبلغ كبير', text: 'المبلغ أكبر من الحد المحدد', words: ['مبلغ', 'اكتر من', 'اكثر من', 'فوق', 'يزيد'] },
    { key: 'after_hours', label: 'خارج وقت الدوام', text: 'الرسالة وصلت خارج وقت الدوام', words: ['خارج الدوام', 'بعد الشغل', 'بالليل', 'وقت الدوام'] },
    { key: 'weekend', label: 'في يوم أجازة', text: 'اليوم أجازة أو نهاية الأسبوع', words: ['جمعه', 'سبت', 'اجازه', 'عيد'] },
    { key: 'keyword', label: 'لو الرسالة فيها كلمة', text: 'الرسالة تحتوي كلمة محددة', words: ['فيها كلمه', 'مكتوب فيها', 'بخصوص'] }
  ];

  /* ============================ أدوات استخراج ============================ */

  function findFirst(toks, list) {
    var best = null;
    list.forEach(function (item) {
      (item.words || []).forEach(function (phrase) {
        var hits = findAll(toks, phrase);
        if (!hits.length) return;
        var score = phrase.split(' ').length * 10 + phrase.length;
        var cand = { item: item, phrase: phrase, index: hits[0], score: score };
        if (!best) { best = cand; return; }
        if (cand.index < best.index) { best = cand; return; }
        if (cand.index === best.index && cand.score > best.score) best = cand;
      });
    });
    return best;
  }

  function parseTimeOfDay(toks) {
    var hour = null, minute = 0;
    for (var i = 0; i < toks.length; i++) {
      if (toks[i] === 'الساعه' || toks[i] === 'الساعه' || toks[i] === 'ساعه') {
        var next = toks[i + 1];
        if (next && /^\d{1,2}$/.test(next)) { hour = parseInt(next, 10); }
        else if (next && /^\d{1,2}:\d{2}$/.test(next)) { var p = next.split(':'); hour = parseInt(p[0], 10); minute = parseInt(p[1], 10); }
        if (hour == null && next) {
          var wordHour = { 'الواحده': 1, 'الثانيه': 2, 'التالته': 3, 'الرابعه': 4, 'الخامسه': 5, 'السادسه': 6, 'السابعه': 7, 'الثامنه': 8, 'التاسعه': 9, 'العاشره': 10 }[next];
          if (wordHour) hour = wordHour;
        }
        break;
      }
      if (/^\d{1,2}:\d{2}$/.test(toks[i])) { var q = toks[i].split(':'); hour = parseInt(q[0], 10); minute = parseInt(q[1], 10); break; }
    }
    if (hour == null) return null;
    var isPM = has(toks, 'مساء') || has(toks, 'بالليل') || has(toks, 'العصر') || has(toks, 'المغرب') || has(toks, 'بعد الضهر');
    var isAM = has(toks, 'صباح') || has(toks, 'الصبح') || has(toks, 'الفجر');
    if (isPM && hour < 12) hour += 12;
    if (isAM && hour === 12) hour = 0;
    return { hour: hour, minute: minute, label: formatClock(hour, minute) };
  }

  function formatClock(hour, minute) {
    var suffix = hour < 12 ? 'صباحاً' : 'مساءً';
    var h12 = hour % 12; if (h12 === 0) h12 = 12;
    var mm = minute < 10 ? '0' + minute : String(minute);
    return toArabicDigits(h12) + ':' + toArabicDigits(mm) + ' ' + suffix;
  }

  function parseWeekday(toks) {
    var days = [['الاحد', 'الأحد'], ['الاثنين', 'الإثنين'], ['الثلاثاء', 'الثلاثاء'], ['الاربع', 'الأربعاء'], ['الخميس', 'الخميس'], ['الجمعه', 'الجمعة'], ['السبت', 'السبت']];
    for (var i = 0; i < days.length; i++) {
      if (has(toks, days[i][0])) return days[i][1];
    }
    return null;
  }

  function extractTrigger(toks) {
    var hit = findFirst(toks, TRIGGERS);
    if (!hit) return null;
    var trigger = {
      key: hit.item.key,
      type: hit.item.key.indexOf('schedule') === 0 ? 'schedule' : 'event',
      label: hit.item.label,
      detail: hit.item.detail,
      matched: hit.phrase,
      index: hit.index
    };
    var time = parseTimeOfDay(toks);
    if (time && trigger.type === 'schedule') trigger.time = time;
    var weekday = parseWeekday(toks);
    if (weekday) trigger.weekday = weekday;
    if (trigger.type === 'schedule' && !trigger.time) trigger.time = { hour: 9, minute: 0, label: '٩:٠٠ صباحاً' };
    return trigger;
  }

  function extractConditions(clauseToks) {
    var out = [];
    var marker = null;
    for (var i = 0; i < clauseToks.length; i++) {
      for (var m = 0; m < CONDITION_MARKERS.length; m++) {
        if (phraseAt(clauseToks, i, CONDITION_MARKERS[m])) { marker = { index: i, phrase: CONDITION_MARKERS[m] }; break; }
      }
      if (marker) break;
    }
    if (!marker) return out;
    CONDITION_HINTS.forEach(function (hint) {
      if (out.some(function (c) { return c.key === hint.key; })) return;
      if (hint.words.some(function (w) { return has(clauseToks, w); })) {
        out.push({ key: hint.key, label: hint.label, text: hint.text });
      }
    });
    if (!out.length) {
      var phrase = clauseToks.slice(marker.index + 1).join(' ').trim();
      if (phrase) out.push({ key: 'custom', label: 'شرط مخصص', text: 'لو ' + phrase });
    }
    return out;
  }

  function detectAction(clauseToks) {
    for (var i = 0; i < clauseToks.length; i++) {
      if (/^ابعتلي$|^ابعتلى$|^كلمني$|^رنلي$/.test(clauseToks[i])) {
        return { key: 'notify_owner', verb: 1, label: 'تنبيه لصاحب المشروع', type: 'notify', detail: 'تنبيه لصاحب المشروع' };
      }
    }
    var best = null;
    ACTIONS.forEach(function (item) {
      (item.words || []).forEach(function (phrase) {
        var hits = findAll(clauseToks, phrase);
        if (!hits.length) return;
        var cand = { item: item, phrase: phrase, index: hits[0], score: phrase.length, verb: item.verb ? 1 : 0 };
        if (!best) { best = cand; return; }
        if (cand.verb !== best.verb) { if (cand.verb > best.verb) best = cand; return; }
        if (cand.index < best.index) { best = cand; return; }
        if (cand.index === best.index && cand.score > best.score) best = cand;
      });
    });
    if (best && best.item.key === 'reply' && has(clauseToks, 'تلقايي')) {
      return { key: 'ai_reply', verb: 1, label: 'رد تلقائي ذكي', type: 'ai', detail: 'صياغة رد تلقائي على الرسالة' };
    }
    return best ? best.item : null;
  }

  function detectChannel(clauseToks, fromIndex) {
    var slice = fromIndex && fromIndex > 0 ? clauseToks.slice(fromIndex) : clauseToks;
    var hit = findFirst(slice, CHANNELS);
    return hit ? hit.item : null;
  }

  function detectRecipient(clauseToks) {
    var hit = findFirst(clauseToks, RECIPIENTS);
    return hit ? hit.item : null;
  }

  function detectDelay(clauseToks) {
    if (has(clauseToks, 'فورا') || has(clauseToks, 'حالا') || has(clauseToks, 'في الحال') || has(clauseToks, 'على طول') || has(clauseToks, 'دلوقتي') || has(clauseToks, 'مباشره')) {
      return { minutes: 0, label: 'فوراً' };
    }
    for (var i = 0; i < clauseToks.length; i++) {
      var t = String(clauseToks[i]).replace(/^و/, '');
      if (t === 'بعد' || t === 'خلال' || t === 'قبل' || t === 'كل' || t === 'بعدين' || t === 'بعدها') {
        var dur = readDuration(clauseToks, i + 1);
        if (dur) return { minutes: dur.minutes, label: (t === 'قبل' ? 'قبلها بـ ' : '') + dur.label };
      }
    }
    var standalone = readDuration(clauseToks, 0);
    if (standalone && /^\d|^(نص|نصف|ربع)$/.test(clauseToks[0])) return { minutes: standalone.minutes, label: standalone.label };
    return null;
  }

  function extractMessageText(clauseToks, originalClause) {
    var raw = String(originalClause || '');
    var quoted = raw.match(/["«]([^"»]{3,80})["»]/);
    if (quoted) return quoted[1].trim();
    for (var i = 0; i < clauseToks.length; i++) {
      if (clauseToks[i] === 'فيها' || (clauseToks[i] === 'مكتوب' && clauseToks[i + 1] === 'فيها') || clauseToks[i] === 'يقول' || clauseToks[i] === 'بتقول') {
        var rest = clauseToks.slice(i + 1).join(' ').trim();
        if (rest.length >= 3) return rest;
      }
    }
    return null;
  }

  function iconForType(type) {
    var map = { message: '💬', reminder: '⏰', notify: '🔔', record: '📊', update: '🗂️', tag: '🏷️', task: '✅', invoice: '🧾', archive: '📁', publish: '📣', report: '📈', ai: '🤖', wait: '⏳' };
    return map[type] || '⚙️';
  }

  function defaultChannelFor(actionKey, channelObj) {
    if (channelObj) return channelObj;
    var map = { send_message: 'whatsapp', reply: 'whatsapp', ai_reply: 'whatsapp', reminder: 'notification', notify_owner: 'notification', save_record: 'sheet', update_crm: 'crm', tag: 'crm', create_task: 'task', invoice: 'invoice', archive: 'drive', publish: 'notification', report: 'email' };
    var key = map[actionKey];
    if (!key) return null;
    return CHANNELS.filter(function (c) { return c.key === key; })[0] || null;
  }

  function buildStep(clause, originalClause, index, ctx) {
    var clauseToks = tokens(clause);
    if (!clauseToks.length) return null;
    ctx = ctx || {};
    var action = detectAction(clauseToks);
    var actionIdx = 0;
    if (action) {
      (action.words || []).forEach(function (w) {
        var hits = findAll(clauseToks, w);
        if (hits.length && (actionIdx === 0 || hits[0] < actionIdx)) actionIdx = hits[0];
      });
    }
    var channelObj = detectChannel(clauseToks, actionIdx);
    var recipient = detectRecipient(clauseToks);
    var delay = detectDelay(clauseToks);
    if (delay && ctx.isSchedule && has(clauseToks, 'كل')) delay = null;
    var messageText = extractMessageText(clauseToks, originalClause);

    if (!action) {
      if (channelObj) action = { key: 'send_message', verb: 1, label: 'إرسال عبر ' + channelObj.label, type: 'message', detail: 'إرسال عبر ' + channelObj.label };
      else if (has(clauseToks, 'ملخص') || has(clauseToks, 'تقرير')) action = { key: 'report', verb: 1, label: 'تجهيز تقرير', type: 'report', detail: 'تجهيز تقرير' };
      else return null;
    }

    // "ابعتلي" أو "بلغني" = تنبيه لصاحب المشروع
    if (recipient && recipient.key === 'owner' && action.key === 'send_message') {
      action = { key: 'notify_owner', verb: 1, label: 'تنبيه لصاحب المشروع', type: 'notify', detail: 'تنبيه لصاحب المشروع' };
    }

    if (action.key === 'send_message' && (has(clauseToks, 'تقرير') || has(clauseToks, 'ملخص'))) {
      action = { key: 'report', verb: 1, label: 'تجهيز تقرير', type: 'report', detail: 'تجهيز تقرير' };
    }
    var channel = defaultChannelFor(action.key, channelObj);
    var systemActions = { save_record: 1, update_crm: 1, tag: 1, archive: 1, invoice: 1 };
    var target = recipient ? recipient.label
      : (action.key === 'notify_owner' || action.key === 'reminder') ? 'صاحب المشروع'
      : systemActions[action.key] ? 'النظام'
      : 'العميل';

    var clock = parseTimeOfDay(clauseToks);
    var detail = action.detail;
    if (messageText) detail = 'نص الرسالة: ' + messageText;

    return {
      id: 's' + (index + 1),
      key: action.key,
      type: action.type,
      title: action.label,
      channel: channel ? channel.key : null,
      channelLabel: channel ? channel.label : null,
      icon: channel ? channel.icon : iconForType(action.type),
      target: target,
      detail: detail,
      delayMinutes: delay ? delay.minutes : 0,
      delayLabel: delay ? delay.label : (clock ? 'الساعة ' + clock.label : 'فوراً'),
      scheduleTime: !delay && clock ? clock.label : null,
      source: String(originalClause || '').trim()
    };
  }

  /* ============================ بناء السيناريو ============================ */

  var NAME_PREFIX = {
    new_customer: 'ترحيب بعميل جديد',
    new_order: 'متابعة طلب جديد',
    payment: 'تأكيد دفعة',
    new_message: 'رد على رسالة',
    form: 'معالجة استمارة',
    comment: 'متابعة تعليق',
    appointment: 'تذكير موعد',
    missed_call: 'متابعة مكالمة فائتة',
    schedule_daily: 'مهمة يومية',
    schedule_weekly: 'مهمة أسبوعية',
    schedule_monthly: 'مهمة شهرية',
    webhook: 'أتمتة حدث خارجي',
    status_change: 'أتمتة تغيّر حالة'
  };

  function buildScenario(input) {
    var original = String(input == null ? '' : input).trim();
    var toks = tokens(original);
    var clauses = splitClauses(original);
    var trigger = extractTrigger(toks);
    var notes = [];
    if (!trigger) {
      var startsWithWhen = has(toks, 'لما') || has(toks, 'عند') || has(toks, 'اول ما') || has(toks, 'كل ما');
      trigger = {
        key: startsWithWhen ? 'event' : 'manual',
        type: startsWithWhen ? 'event' : 'manual',
        label: startsWithWhen ? 'حدث جديد' : 'تشغيل يدوي',
        detail: startsWithWhen ? 'عند وصول الحدث المذكور في الطلب' : 'يبدأ السيناريو بزر التشغيل',
        matched: ''
      };
      if (startsWithWhen) notes.push('المشغّل مقروء كحدث عام. لو تقصد حدث معين، اكتب اسمه صريح مثل «عميل جديد» أو «تحويل بنكي».');
    }

    var conditions = [];
    var steps = [];
    var pendingCondition = null;

    clauses.forEach(function (clause) {
      var clauseToks = tokens(clause);
      var conds = extractConditions(clauseToks);
      var action = detectAction(clauseToks);
      if (conds.length) {
        conds.forEach(function (c) {
          if (!conditions.some(function (x) { return x.key === c.key && x.text === c.text; })) {
            c.id = 'c' + (conditions.length + 1);
            conditions.push(c);
            pendingCondition = c;
          }
        });
        if (!action) return; // جملة شرط فقط
      }
      var step = buildStep(clause, clause, steps.length, { isSchedule: trigger.type === 'schedule' });
      if (step) {
        if (pendingCondition) { step.when = pendingCondition.label; pendingCondition = null; }
        steps.push(step);
      }
    });

    if (!steps.length) {
      steps.push({
        id: 's1', key: 'notify_owner', type: 'notify', title: 'تنبيه لصاحب المشروع',
        channel: 'notification', channelLabel: 'إشعار', icon: '🔔', target: 'صاحب المشروع',
        detail: 'تنبيه بالحدث حتى تراجعه بنفسك', delayMinutes: 0, delayLabel: 'فوراً', source: original
      });
      notes.push('لم أجد فعل واضح في الجملة، فبدأت بخطوة تنبيه. جرّب صياغة فيها «ابعت» أو «سجل» أو «ذكرني» أو «بلغني».');
    }

    for (var si = steps.length - 1; si > 0; si--) {
      if (steps[si].key === 'ai_reply' && steps[si - 1].key === 'reply') steps.splice(si - 1, 1);
    }
    var enrich = { new_customer: 'رسالة ترحيب بالعميل الجديد', new_order: 'رسالة تأكيد استلام الطلب', payment: 'إيصال تأكيد الدفع', appointment: 'رسالة تأكيد الموعد', form: 'رسالة ترحيب بعد التسجيل' };
    if (enrich[trigger.key]) {
      steps.forEach(function (st) {
        if (st.key === 'send_message' && st.detail === 'إرسال رسالة للعميل') st.detail = enrich[trigger.key];
      });
    }
    steps.forEach(function (s, i) { s.id = 's' + (i + 1); });

    var scenario = {
      id: 'sc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      name: buildName(trigger, steps),
      prompt: original,
      trigger: trigger,
      conditions: conditions,
      steps: steps,
      notes: notes,
      confidence: scoreConfidence(trigger, steps, conditions, toks),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      runs: 0,
      lastRunAt: null
    };
    return scenario;
  }

  function buildName(trigger, steps) {
    var base = NAME_PREFIX[trigger.key] || 'أتمتة جديدة';
    var first = steps[0];
    if (!first) return base;
    if (first.channelLabel) return base + ' عبر ' + first.channelLabel;
    return base;
  }

  function scoreConfidence(trigger, steps, conditions, toks) {
    var score = 0;
    if (trigger.key !== 'manual') score += 40;
    if (trigger.key !== 'manual' && trigger.key !== 'event') score += 10;
    score += Math.min(steps.length, 4) * 9;
    score += Math.min(conditions.length, 2) * 6;
    if (steps.some(function (s) { return s.delayMinutes > 0; })) score += 6;
    if (toks.length >= 5) score += 4;
    return Math.max(20, Math.min(99, score));
  }

  /* ================================ المحاكاة ================================ */

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function stamp(date, start) {
    var clock = pad(date.getHours()) + ':' + pad(date.getMinutes());
    if (start && date.toDateString() !== start.toDateString()) {
      return pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + ' ' + clock;
    }
    return clock + ':' + pad(date.getSeconds());
  }

  function simulate(scenario, options) {
    options = options || {};
    var start = options.start ? new Date(options.start) : new Date();
    var cursor = new Date(start.getTime());
    var log = [];
    var owner = String(options.ownerNumber || '201029098053').replace(/\D/g, '');
    var brand = options.brandName || 'فريق العمل';

    log.push({
      kind: 'trigger',
      title: 'المشغّل: ' + scenario.trigger.label,
      detail: scenario.trigger.detail + (scenario.trigger.time ? ' — الساعة ' + scenario.trigger.time.label : '') + (scenario.trigger.weekday ? ' — يوم ' + scenario.trigger.weekday : ''),
      time: stamp(cursor, start),
      status: 'بدأ'
    });

    scenario.conditions.forEach(function (cond) {
      log.push({ kind: 'condition', title: 'فحص شرط: ' + cond.label, detail: cond.text + ' — النتيجة: متحقق (محاكاة)', time: stamp(cursor, start), status: 'متحقق' });
    });

    var totalMinutes = 0;
    scenario.steps.forEach(function (step, index) {
      if (step.delayMinutes > 0) {
        cursor = new Date(cursor.getTime() + step.delayMinutes * 60000);
        totalMinutes += step.delayMinutes;
      }
      var text = step.detail && step.detail.indexOf('نص الرسالة: ') === 0 ? step.detail.replace('نص الرسالة: ', '') : 'رسالة تلقائية من ' + brand;
      var entry = {
        kind: 'step',
        index: index + 1,
        title: step.title + (step.channelLabel ? ' عبر ' + step.channelLabel : ''),
        detail: describeStep(step),
        time: stamp(cursor, start),
        status: 'تم',
        icon: step.icon,
        when: step.when || null
      };
      if (step.channel === 'whatsapp' || step.channel === 'sms') {
        entry.whatsapp = 'https://wa.me/' + owner + '?text=' + encodeURIComponent(text);
      }
      log.push(entry);
    });

    log.push({
      kind: 'done',
      title: 'انتهى التشغيل التجريبي',
      detail: 'تم تنفيذ ' + toArabicDigits(scenario.steps.length) + ' خطوة' + (totalMinutes ? ' على مدى ' + formatDuration(totalMinutes) : '') + '. هذه محاكاة محلية بدون إرسال فعلي.',
      time: stamp(cursor, start),
      status: 'مكتمل'
    });

    return { log: log, startedAt: start.toISOString(), totalMinutes: totalMinutes, steps: scenario.steps.length };
  }

  function describeStep(step) {
    var parts = [];
    if (step.target) parts.push('إلى ' + step.target);
    if (step.detail) parts.push(step.detail);
    if (step.delayMinutes > 0) parts.push('بعد ' + formatDuration(step.delayMinutes));
    return parts.join(' — ');
  }

  /* ================================ القوالب ================================ */

  var TEMPLATES = [
    { id: 'tpl-welcome', name: 'ترحيب بعميل جديد', desc: 'رسالة واتساب فورية للعميل الجديد، ثم تذكير بالمتابعة بعد يومين.', icon: '🤝',
      prompt: 'لما يجيلي عميل جديد ابعتله رسالة واتساب أرحب بيه وفيها عرض الترحيب، وبعد يومين ذكرني أتابعه' },
    { id: 'tpl-followup', name: 'متابعة طلب بعد 3 أيام', desc: 'رسالة تأكيد للطلب، ولو العميل مردش يتم تنبيه صاحب المشروع.', icon: '📦',
      prompt: 'لما يجيلي أوردر جديد ابعتله رسالة واتساب إن الطلب اتحول، وبعد 3 أيام لو مردش بلغني' },
    { id: 'tpl-payment', name: 'تأكيد تحويل بنكي', desc: 'تنبيه لصاحب المشروع + تسجيل العملية في الشيت + إرسال إيصال.', icon: '💸',
      prompt: 'لما يجيلي تحويل بنكي بلغني على الواتساب وسجل العملية في جوجل شيت وابعت للعميل إيصال' },
    { id: 'tpl-afterhours', name: 'رد تلقائي خارج الدوام', desc: 'رد فوري بعد ساعات العمل وتذكير بالرد في الصبح.', icon: '🌙',
      prompt: 'لو جاتلي رسالة خارج وقت الدوام رد عليه رد تلقائي وبعدها ذكرني الساعة 9 الصبح أرد عليه' },
    { id: 'tpl-appointment', name: 'تذكير موعد قبل 24 ساعة', desc: 'رسالة تأكيد قبل الموعد بيوم مع تنبيه للفريق.', icon: '📅',
      prompt: 'لما يبقى فيه موعد جديد ابعت للعميل رسالة واتساب تأكيد قبل الموعد بيوم وبلغ الفريق' },
    { id: 'tpl-review', name: 'طلب تقييم بعد التسليم', desc: 'رسالة تقييم بعد يومين من التسليم مع تصنيف العميل.', icon: '⭐',
      prompt: 'لما يتقفل الطلب ابعت للعميل رسالة واتساب يطلب تقييم وبعد يومين حدث بيانات العميل وحط تاج راضي' },
    { id: 'tpl-daily', name: 'تقرير يومي كل صباح', desc: 'تقرير يومي الساعة 9 الصبح على الإيميل مع ملخص في الشيت.', icon: '🌅',
      prompt: 'كل يوم الساعة 9 الصبح ابعتلي تقرير بالإيميل وسجل ملخص في جوجل شيت' },
    { id: 'tpl-archive', name: 'أرشفة فواتير الإيميل', desc: 'أرشفة كل فاتورة واردة في مجلد مع تسجيلها في الشيت.', icon: '🗄️',
      prompt: 'لما يجيلي إيميل فيه فاتورة أرشفه في مجلد الفواتير وسجله في جوجل شيت' }
  ];

  function templateScenario(id) {
    var tpl = TEMPLATES.filter(function (t) { return t.id === id; })[0];
    if (!tpl) return null;
    var scenario = buildScenario(tpl.prompt);
    scenario.name = tpl.name;
    scenario.template = tpl.id;
    return scenario;
  }

  return {
    normalize: normalize,
    tokens: tokens,
    stem: stem,
    splitClauses: splitClauses,
    formatDuration: formatDuration,
    extractTrigger: extractTrigger,
    extractConditions: extractConditions,
    buildStep: buildStep,
    detectChannel: detectChannel,
    detectAction: detectAction,
    detectRecipient: detectRecipient,
    detectDelay: detectDelay,
    findFirst: findFirst,
    buildScenario: buildScenario,
    simulate: simulate,
    TEMPLATES: TEMPLATES,
    templateScenario: templateScenario,
    CHANNELS: CHANNELS,
    TRIGGERS: TRIGGERS,
    formatClock: formatClock,
    toArabicDigits: toArabicDigits
  };
});
