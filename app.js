/* منشئ أتمتة بالكلام — واجهة التطبيق */
(function () {
  'use strict';

  var E = window.AutomationEngine;
  var KEY = 'automate-ai-v1';

  /* ------------------------------ التخزين ------------------------------ */

  var memoryStore = null;
  function storageGet() {
    try {
      var raw = window.localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return memoryStore; }
  }
  function storageSet(value) {
    memoryStore = value;
    try { window.localStorage.setItem(KEY, JSON.stringify(value)); } catch (e) { /* وضع خاص: الذاكرة فقط */ }
  }

  var DEFAULT_STATE = {
    scenarios: [],
    stats: { runs: 0, history: [], created: 0 },
    settings: { owner: '201029098053', brand: 'فريق العمل', speed: 900 }
  };

  var state = mergeState(storageGet());

  function mergeState(saved) {
    var base = JSON.parse(JSON.stringify(DEFAULT_STATE));
    if (!saved || typeof saved !== 'object') return base;
    if (Array.isArray(saved.scenarios)) base.scenarios = saved.scenarios;
    if (saved.stats && typeof saved.stats === 'object') {
      base.stats.runs = Number(saved.stats.runs) || 0;
      base.stats.history = Array.isArray(saved.stats.history) ? saved.stats.history.slice(0, 60) : [];
      base.stats.created = Number(saved.stats.created) || base.scenarios.length;
    }
    if (saved.settings && typeof saved.settings === 'object') {
      if (saved.settings.owner) base.settings.owner = String(saved.settings.owner);
      if (saved.settings.brand) base.settings.brand = String(saved.settings.brand);
      if (saved.settings.speed) base.settings.speed = Number(saved.settings.speed) || 900;
    }
    return base;
  }

  function persist() { storageSet(state); }

  /* -------------------------------- أدوات -------------------------------- */

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function uid(prefix) { return (prefix || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function dateLabel(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (sameDay) return 'اليوم ' + hm;
    return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hm;
  }

  /* أيقونات SVG محلية (بدون مكتبات) */
  var PATHS = {
    bolt: '<path d="M13 2 4.5 13.5H11l-1 8.5 9-12h-6.5z"/>',
    user: '<circle cx="12" cy="8" r="3.4"/><path d="M4.8 20c1.1-3.4 3.8-5.2 7.2-5.2s6.1 1.8 7.2 5.2"/>',
    box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
    card: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2.6"/><path d="M2.8 10h18.4"/>',
    chat: '<path d="M20.5 12a8.2 8.2 0 0 1-8.5 8.2 9 9 0 0 1-3.3-.6L4 21l1.4-4.2A8 8 0 0 1 4 12a8.2 8.2 0 0 1 8.5-8.2A8.2 8.2 0 0 1 20.5 12z"/>',
    doc: '<path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20z"/><path d="M14 3.5V8h4M9 12h6M9 16h6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.4"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    phone: '<path d="M7 3.8 9.4 8 7.6 10a12 12 0 0 0 6.4 6.4l2-1.8 4.2 2.4-.6 3a1.6 1.6 0 0 1-1.7 1.3C10.4 20.6 3.4 13.6 2.7 6.1A1.6 1.6 0 0 1 4 4.4z"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.2 2"/>',
    link: '<path d="M9.5 14.5 14.5 9.5"/><path d="M13 6.6l1.6-1.6a3.7 3.7 0 0 1 5.2 5.2L18 12"/><path d="M11 17.4 9.4 19a3.7 3.7 0 0 1-5.2-5.2L6 12"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.7"/><path d="M20 5v6h-6"/>',
    play: '<path d="M8 5.5 18 12 8 18.5z"/>',
    bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.6 2H4.9z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    mail: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="2.4"/><path d="M3.4 7.2 12 13l8.6-5.8"/>',
    send: '<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8z"/>',
    grid: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.4"/><path d="M3.5 9.5h17M9.5 3.5v17"/>',
    folder: '<path d="M3.5 7.5A1.8 1.8 0 0 1 5.3 5.7h3.9l2 2.4h7.5a1.8 1.8 0 0 1 1.8 1.8v8.3a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8z"/>',
    check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
    receipt: '<path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6L8.4 20.5 6 18.9z"/><path d="M9 8h6M9 12h6"/>',
    tag: '<path d="M11.6 3.5H20v8.4l-8.6 8.6-8.4-8.4z"/><circle cx="16.4" cy="7.6" r="1.4"/>',
    ai: '<rect x="4.5" y="6.5" width="15" height="12" rx="3"/><path d="M9 12h.01M15 12h.01M9.5 16h5M12 3.5v3M2.5 12h2M19.5 12h2"/>',
    report: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    search: '<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8 21 21"/>',
    bolt2: '<path d="M13 2 4.5 13.5H11l-1 8.5 9-12h-6.5z"/>'
  };
  function iconSvg(name, size) {
    var d = PATHS[name] || PATHS.bolt;
    var px = size || 20;
    return '<svg viewBox="0 0 24 24" width="' + px + '" height="' + px + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }

  var TEMPLATE_ICONS = {
    'tpl-welcome': 'user', 'tpl-followup': 'box', 'tpl-payment': 'card', 'tpl-afterhours': 'clock',
    'tpl-appointment': 'calendar', 'tpl-review': 'tag', 'tpl-daily': 'report', 'tpl-archive': 'folder'
  };
  var TRIGGER_ICONS = {
    new_customer: 'user', new_order: 'box', payment: 'card', new_message: 'chat', form: 'doc',
    comment: 'chat', appointment: 'calendar', missed_call: 'phone', schedule_daily: 'clock',
    schedule_weekly: 'calendar', schedule_monthly: 'calendar', webhook: 'link', status_change: 'refresh',
    event: 'bolt', manual: 'play'
  };
  var TYPE_ICONS = {
    message: 'chat', ai: 'ai', reminder: 'clock', notify: 'bell', record: 'grid', update: 'refresh',
    tag: 'tag', task: 'check', invoice: 'receipt', archive: 'folder', publish: 'send', report: 'report',
    wait: 'clock', custom: 'bolt'
  };
  var CHANNEL_ICONS = {
    whatsapp: 'chat', sms: 'phone', email: 'mail', telegram: 'send', call: 'phone', sheet: 'grid',
    crm: 'folder', task: 'check', invoice: 'receipt', drive: 'folder', notion: 'doc', slack: 'chat',
    notification: 'bell'
  };
  function iconForStep(step) {
    if (step.channel && CHANNEL_ICONS[step.channel]) return CHANNEL_ICONS[step.channel];
    return TYPE_ICONS[step.type] || 'bolt';
  }

  /* ------------------------------ التنقل ------------------------------ */

  function showView(name) {
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    $$('.tab').forEach(function (t) {
      var on = t.getAttribute('data-view') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (name === 'library') renderLibrary();
    if (name === 'templates') renderTemplates();
    if (name === 'stats') renderStats();
    if (name === 'settings') fillSettings();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $$('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () { showView(tab.getAttribute('data-view')); });
  });
  $('#btn-settings').addEventListener('click', function () { showView('settings'); });

  /* ------------------------------- البناء ------------------------------- */

  var EXAMPLES = [
    'لما يجيلي عميل جديد ابعتله رسالة واتساب وذكرني أتابعه بعد يومين',
    'لما يجيلي تحويل بنكي بلغني على الواتساب وسجل العملية في جوجل شيت',
    'كل يوم الساعة 9 الصبح ابعتلي تقرير بالإيميل',
    'لو جاتلي رسالة خارج وقت الدوام رد عليه رد تلقائي',
    'لما يجيلي أوردر جديد سجله في جوجل شيت وابعت للعميل رسالة تأكيد',
    'لما يتقفل الطلب ابعت للعميل رسالة تقييم وبعد يومين حدث بيانات العميل'
  ];

  function renderExamples() {
    var box = $('#examples');
    box.innerHTML = '';
    EXAMPLES.forEach(function (text) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = text.length > 46 ? text.slice(0, 44) + '…' : text;
      b.title = text;
      b.addEventListener('click', function () {
        $('#prompt').value = text;
        updateCount();
        $('#prompt').focus();
      });
      box.appendChild(b);
    });
  }

  function updateCount() {
    var v = $('#prompt').value.trim();
    $('#char-count').textContent = v.length ? E.toArabicDigits(v.length) + ' حرف' : 'اكتب جملة واحدة على الأقل';
  }

  var current = null;

  function buildFromPrompt() {
    var text = $('#prompt').value.trim();
    if (!text) { toast('اكتب الجملة الأول'); $('#prompt').focus(); return; }
    try {
      current = E.buildScenario(text);
    } catch (err) {
      toast('حصل خطأ في القراءة، جرّب صياغة أبسط');
      return;
    }
    renderScenario();
    $('#build-empty').classList.add('hidden');
    $('#scenario').classList.remove('hidden');
    $('#run-panel').classList.add('hidden');
    if (current.confidence < 55) toast('فهمت جزء من الجملة — تقدر تعدّل الخطوات');
    $('#scenario').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function countLabel(n, one, two, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n <= 10) return E.toArabicDigits(n) + ' ' + many;
    return E.toArabicDigits(n) + ' ' + one;
  }

  function renderScenario() {
    if (!current) return;
    $('#sc-icon').innerHTML = iconSvg(TRIGGER_ICONS[current.trigger.key] || 'bolt', 24);
    $('#sc-name').textContent = current.name;
    var bits = [current.trigger.label];
    if (current.trigger.time) bits.push('الساعة ' + current.trigger.time.label);
    if (current.trigger.weekday) bits.push('يوم ' + current.trigger.weekday);
    bits.push(countLabel(current.steps.length, 'خطوة', 'خطوتان', 'خطوات'));
    if (current.conditions.length) bits.push(countLabel(current.conditions.length, 'شرط', 'شرطان', 'شروط'));
    $('#sc-meta').innerHTML = bits.map(function (b) { return '<bdi>' + esc(b) + '</bdi>'; }).join(' <span class="sep">•</span> ');
    var conf = $('#sc-confidence');
    conf.style.setProperty('--p', current.confidence);
    $('#sc-conf-value').textContent = E.toArabicDigits(current.confidence) + '%';
    renderChain();
    renderNotes();
  }

  function renderNotes() {
    var box = $('#sc-notes');
    box.innerHTML = '';
    (current.notes || []).forEach(function (n) {
      var d = document.createElement('div');
      d.className = 'note';
      d.textContent = n;
      box.appendChild(d);
    });
  }

  function renderChain() {
    var chain = $('#chain');
    chain.innerHTML = '';

    var trig = document.createElement('div');
    trig.className = 'node trigger';
    var when = current.trigger.type === 'schedule'
      ? 'مجدول' + (current.trigger.weekday ? ' — ' + current.trigger.weekday : '') + (current.trigger.time ? ' ' + current.trigger.time.label : '')
      : (current.trigger.type === 'manual' ? 'يدوي' : 'حدث');
    trig.innerHTML =
      '<div class="node-head"><span class="ico">' + iconSvg(TRIGGER_ICONS[current.trigger.key] || 'bolt', 20) + '</span>' +
      '<h4>المشغّل: ' + esc(current.trigger.label) + '</h4><span class="badge gold">' + esc(when) + '</span></div>' +
      '<p>' + esc(current.trigger.detail) + '</p>';
    chain.appendChild(trig);

    if (current.conditions.length) {
      var condNode = document.createElement('div');
      condNode.className = 'node';
      var chips = current.conditions.map(function (c) { return '<span class="cond">◆ ' + esc(c.label) + '</span>'; }).join('');
      condNode.innerHTML = '<div class="node-head"><span class="ico">' + iconSvg('search', 20) + '</span><h4>الشروط</h4><span class="badge">' +
        E.toArabicDigits(current.conditions.length) + '</span></div><div class="cond-row">' + chips + '</div>';
      chain.appendChild(condNode);
    }

    current.steps.forEach(function (step, index) {
      chain.appendChild(stepNode(step, index));
    });

    var add = document.createElement('div');
    add.className = 'node add-step';
    add.innerHTML = '<button type="button">+ أضف خطوة</button>';
    add.querySelector('button').addEventListener('click', function () { openStepDialog(null); });
    chain.appendChild(add);
  }

  function stepNode(step, index) {
    var node = document.createElement('div');
    node.className = 'node';
    var meta = '';
    if (step.channelLabel) meta += '<span class="tag ch">' + esc(step.channelLabel) + '</span>';
    if (step.target) meta += '<span class="tag">إلى ' + esc(step.target) + '</span>';
    meta += '<span class="tag time">⏱ ' + esc(step.delayLabel || 'فوراً') + '</span>';
    node.innerHTML =
      '<div class="step">' +
        '<div class="num">' + E.toArabicDigits(index + 1) + '</div>' +
        '<div class="step-body">' +
          '<div class="step-title"><span class="s-ico">' + iconSvg(iconForStep(step), 19) + '</span><h4>' + esc(step.title) + '</h4></div>' +
          '<div class="step-meta">' + meta + '</div>' +
          (step.detail ? '<p class="step-detail">' + esc(step.detail) + '</p>' : '') +
          (step.when ? '<div class="when">◆ شرط: ' + esc(step.when) + '</div>' : '') +
          '<div class="step-actions">' +
            '<button type="button" data-act="up" title="أعلى" aria-label="تحريك لأعلى">↑</button>' +
            '<button type="button" data-act="down" title="أسفل" aria-label="تحريك لأسفل">↓</button>' +
            '<button type="button" data-act="edit" title="تعديل" aria-label="تعديل">✎</button>' +
            '<button type="button" data-act="del" title="حذف" aria-label="حذف">✕</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    $$('[data-act]', node).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-act');
        if (act === 'edit') return openStepDialog(index);
        if (act === 'del') return deleteStep(index);
        moveStep(index, act === 'up' ? -1 : 1);
      });
    });
    return node;
  }

  function moveStep(index, delta) {
    var target = index + delta;
    if (!current || target < 0 || target >= current.steps.length) return;
    var tmp = current.steps[index];
    current.steps[index] = current.steps[target];
    current.steps[target] = tmp;
    current.steps.forEach(function (s, i) { s.id = 's' + (i + 1); });
    renderScenario();
  }

  function deleteStep(index) {
    if (!current) return;
    current.steps.splice(index, 1);
    if (!current.steps.length) {
      current.steps.push({
        id: 's1', key: 'notify_owner', type: 'notify', title: 'تنبيه لصاحب المشروع',
        channel: 'notification', channelLabel: 'إشعار', icon: '🔔', target: 'صاحب المشروع',
        detail: 'تنبيه بالحدث حتى تراجعه بنفسك', delayMinutes: 0, delayLabel: 'فوراً'
      });
    }
    current.steps.forEach(function (s, i) { s.id = 's' + (i + 1); });
    renderScenario();
    toast('تم حذف الخطوة');
  }

  /* --------------------------- تعديل الخطوة --------------------------- */

  var editIndex = null;

  function openStepDialog(index) {
    editIndex = index;
    var dlg = $('#edit-dialog');
    var channels = $('#edit-channel');
    channels.innerHTML = '<option value="">بدون قناة</option>' +
      E.CHANNELS.map(function (c) { return '<option value="' + c.key + '">' + esc(c.label) + '</option>'; }).join('');
    var step = index == null ? null : current.steps[index];
    $('#edit-title').value = step ? step.title : 'خطوة جديدة';
    channels.value = step && step.channel ? step.channel : '';
    var delay = step ? step.delayMinutes || 0 : 0;
    var sel = $('#edit-delay');
    if (!Array.prototype.some.call(sel.options, function (o) { return Number(o.value) === delay; })) {
      var opt = document.createElement('option');
      opt.value = String(delay);
      opt.textContent = E.formatDuration(delay);
      sel.appendChild(opt);
    }
    sel.value = String(delay);
    $('#edit-detail').value = step ? step.detail || '' : '';
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  }

  $('#edit-form').addEventListener('submit', function (ev) {
    var submitter = ev.submitter || null;
    if (submitter && submitter.value === 'cancel') { closeDialog(); return; }
    ev.preventDefault();
    if (!current) return closeDialog();
    var title = $('#edit-title').value.trim() || 'خطوة';
    var channelKey = $('#edit-channel').value;
    var channel = channelKey ? E.CHANNELS.filter(function (c) { return c.key === channelKey; })[0] : null;
    var delay = Number($('#edit-delay').value) || 0;
    var detail = $('#edit-detail').value.trim();
    var patch = {
      title: title,
      channel: channel ? channel.key : null,
      channelLabel: channel ? channel.label : null,
      icon: channel ? channel.icon : (editIndex == null ? '⚙️' : current.steps[editIndex].icon),
      delayMinutes: delay,
      delayLabel: E.formatDuration(delay),
      detail: detail || (channel ? 'تنفيذ عبر ' + channel.label : 'خطوة يدوية')
    };
    if (editIndex == null) {
      patch.id = 's' + (current.steps.length + 1);
      patch.key = 'custom';
      patch.type = 'custom';
      patch.target = 'العميل';
      current.steps.push(patch);
      toast('تمت إضافة الخطوة');
    } else {
      Object.keys(patch).forEach(function (k) { current.steps[editIndex][k] = patch[k]; });
      toast('تم حفظ التعديل');
    }
    current.updatedAt = new Date().toISOString();
    renderScenario();
    closeDialog();
  });

  function closeDialog() {
    var dlg = $('#edit-dialog');
    if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
  }

  /* ---------------------------- التشغيل التجريبي ---------------------------- */

  var runTimer = null;

  function runScenario() {
    if (!current) return;
    var panel = $('#run-panel');
    var log = $('#run-log');
    panel.classList.remove('hidden');
    log.innerHTML = '';
    $('#run-status').textContent = 'بيتشغّل';
    $('#run-status').classList.remove('live');

    var result = E.simulate(current, { ownerNumber: state.settings.owner, brandName: state.settings.brand });
    var speed = state.settings.speed || 900;
    var i = 0;
    clearInterval(runTimer);
    runTimer = setInterval(function () {
      if (i >= result.log.length) {
        clearInterval(runTimer);
        $('#run-status').textContent = 'خلص';
        $('#run-status').classList.add('live');
        recordRun();
        return;
      }
      var entry = result.log[i];
      if (entry.kind === 'step' && current && current.steps[entry.index - 1]) entry.iconName = iconForStep(current.steps[entry.index - 1]);
      log.appendChild(logNode(entry));
      log.scrollTop = log.scrollHeight;
      i++;
    }, speed);
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function logNode(entry) {
    var el = document.createElement('div');
    el.className = 'log-item ' + entry.kind;
    var ico = entry.kind === 'trigger' ? iconSvg('bolt', 18)
      : entry.kind === 'condition' ? iconSvg('search', 18)
      : entry.kind === 'done' ? iconSvg('check', 18)
      : iconSvg(entry.iconName || 'bolt', 18);
    var title = entry.kind === 'step' ? E.toArabicDigits(entry.index) + '. ' + entry.title : entry.title;
    el.innerHTML =
      '<div class="log-ico">' + ico + '</div>' +
      '<div class="log-main">' +
        '<div class="log-top"><strong><bdi>' + esc(title) + '</bdi></strong>' +
          '<span class="log-time">' + esc(entry.time) + '</span>' +
          '<span class="log-status">' + esc(entry.status) + '</span></div>' +
        '<div class="log-detail">' + esc(entry.detail) + '</div>' +
        (entry.whatsapp ? '<a class="log-wa" href="' + esc(entry.whatsapp) + '" target="_blank" rel="noopener">افتح واتساب على رقم صاحب المشروع ↗</a>' : '') +
      '</div>';
    return el;
  }

  function recordRun() {
    if (!current) return;
    state.stats.runs = (state.stats.runs || 0) + 1;
    state.stats.history.unshift({ at: new Date().toISOString(), name: current.name, steps: current.steps.length });
    state.stats.history = state.stats.history.slice(0, 40);
    current.runs = (current.runs || 0) + 1;
    current.lastRunAt = new Date().toISOString();
    var saved = state.scenarios.filter(function (s) { return s.id === current.id; })[0];
    if (saved) { saved.runs = current.runs; saved.lastRunAt = current.lastRunAt; }
    persist();
  }

  /* ------------------------------- المكتبة ------------------------------- */

  function saveCurrent() {
    if (!current) return;
    var idx = -1;
    state.scenarios.forEach(function (s, i) { if (s.id === current.id) idx = i; });
    current.updatedAt = new Date().toISOString();
    if (idx >= 0) state.scenarios[idx] = JSON.parse(JSON.stringify(current));
    else state.scenarios.unshift(JSON.parse(JSON.stringify(current)));
    state.stats.created = state.scenarios.length;
    persist();
    renderLibrary();
    toast(idx >= 0 ? 'تم تحديث السيناريو' : 'تم الحفظ في مكتبتك');
  }

  function renderLibrary() {
    var list = $('#library-list');
    var q = ($('#library-search').value || '').trim();
    list.innerHTML = '';
    var items = state.scenarios.filter(function (s) {
      if (!q) return true;
      return (s.name + ' ' + (s.prompt || '')).indexOf(q) !== -1;
    });
    $('#library-count').textContent = E.toArabicDigits(state.scenarios.length) + ' سيناريو';
    if (!items.length) {
      list.innerHTML = '<div class="empty-mini">' + (state.scenarios.length ? 'مفيش نتائج للبحث' : 'لسه مفيش سيناريوهات محفوظة. ابنِ واحد من تبويب «بناء» واضغط «حفظ في مكتبتي».') + '</div>';
      return;
    }
    items.forEach(function (sc) {
      var card = document.createElement('div');
      card.className = 'lib-card';
      card.innerHTML =
        '<div class="lib-top"><div><h4>' + esc(sc.name) + '</h4>' +
          '<p><bdi>' + esc(sc.trigger ? sc.trigger.label : '') + '</bdi> <span class="sep">•</span> <bdi>' +
          countLabel((sc.steps || []).length, 'خطوة', 'خطوتان', 'خطوات') + '</bdi> <span class="sep">•</span> <bdi>' +
          (sc.runs ? countLabel(sc.runs, 'تشغيل', 'تشغيلان', 'تشغيلات') : 'لسه ما اتشغّلش') + '</bdi></p></div>' +
          '<span class="badge">' + esc(dateLabel(sc.updatedAt || sc.createdAt)) + '</span></div>' +
        '<div class="lib-prompt">' + esc(sc.prompt || '') + '</div>' +
        '<div class="lib-actions">' +
          '<button class="btn small primary" data-a="open" type="button">فتح</button>' +
          '<button class="btn small ghost" data-a="run" type="button">▶ تشغيل</button>' +
          '<button class="btn small ghost" data-a="dup" type="button">نسخة</button>' +
          '<button class="btn small ghost" data-a="export" type="button">JSON</button>' +
          '<button class="btn small danger" data-a="del" type="button">حذف</button>' +
        '</div>';
      $$('[data-a]', card).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var a = btn.getAttribute('data-a');
          if (a === 'open') { current = JSON.parse(JSON.stringify(sc)); renderScenario(); $('#prompt').value = sc.prompt || ''; updateCount(); $('#build-empty').classList.add('hidden'); $('#scenario').classList.remove('hidden'); showView('build'); }
          if (a === 'run') { current = JSON.parse(JSON.stringify(sc)); renderScenario(); $('#build-empty').classList.add('hidden'); $('#scenario').classList.remove('hidden'); showView('build'); setTimeout(runScenario, 260); }
          if (a === 'dup') { var copy = JSON.parse(JSON.stringify(sc)); copy.id = uid('sc'); copy.name = sc.name + ' (نسخة)'; copy.createdAt = copy.updatedAt = new Date().toISOString(); copy.runs = 0; state.scenarios.unshift(copy); persist(); renderLibrary(); toast('تم إنشاء نسخة'); }
          if (a === 'export') exportScenario(sc);
          if (a === 'del') { state.scenarios = state.scenarios.filter(function (x) { return x.id !== sc.id; }); persist(); renderLibrary(); toast('تم الحذف'); }
        });
      });
      list.appendChild(card);
    });
  }

  $('#library-search').addEventListener('input', renderLibrary);

  /* ------------------------------- القوالب ------------------------------- */

  function renderTemplates() {
    var grid = $('#template-grid');
    if (grid.getAttribute('data-ready') === '1') return;
    grid.innerHTML = '';
    E.TEMPLATES.forEach(function (tpl) {
      var card = document.createElement('div');
      card.className = 'tpl-card';
      card.innerHTML =
        '<div class="tpl-head"><span class="ico">' + iconSvg(TEMPLATE_ICONS[tpl.id] || 'bolt', 20) + '</span><h4>' + esc(tpl.name) + '</h4></div>' +
        '<p>' + esc(tpl.desc) + '</p>' +
        '<button class="btn small primary" type="button">استخدم القالب</button>';
      card.querySelector('button').addEventListener('click', function () {
        var sc = E.templateScenario(tpl.id);
        if (!sc) return;
        current = sc;
        $('#prompt').value = tpl.prompt;
        updateCount();
        renderScenario();
        $('#build-empty').classList.add('hidden');
        $('#scenario').classList.remove('hidden');
        showView('build');
        toast('تم تحميل القالب — عدّل واحفظ');
      });
      grid.appendChild(card);
    });
    grid.setAttribute('data-ready', '1');
  }

  /* ------------------------------- الإحصائيات ------------------------------- */

  function renderStats() {
    var totalSteps = state.scenarios.reduce(function (n, s) { return n + (s.steps || []).length; }, 0);
    var grid = $('#stat-grid');
    grid.innerHTML = [
      ['السيناريوهات', state.scenarios.length],
      ['الخطوات', totalSteps],
      ['التشغيلات', state.stats.runs || 0],
      ['القوالب', E.TEMPLATES.length]
    ].map(function (pair) {
      return '<div class="stat"><div class="v">' + E.toArabicDigits(pair[1]) + '</div><div class="k">' + pair[0] + '</div></div>';
    }).join('');

    var counts = {};
    state.scenarios.forEach(function (s) {
      (s.steps || []).forEach(function (st) {
        var key = st.channelLabel || 'بدون قناة';
        counts[key] = (counts[key] || 0) + 1;
      });
    });
    var rows = Object.keys(counts).map(function (k) { return { k: k, v: counts[k] }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
    var bars = $('#channel-bars');
    if (!rows.length) { bars.innerHTML = '<p class="hint">لسه مفيش بيانات. احفظ سيناريو عشان يظهر توزيع القنوات.</p>'; }
    else {
      var max = rows[0].v;
      bars.innerHTML = rows.map(function (r) {
        var pct = Math.max(8, Math.round((r.v / max) * 100));
        return '<div class="bar-row"><span>' + esc(r.k) + '</span><div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div><b>' + E.toArabicDigits(r.v) + '</b></div>';
      }).join('');
    }

    var recent = $('#recent-runs');
    if (!state.stats.history.length) recent.innerHTML = '<li class="hint">مفيش تشغيلات لسه.</li>';
    else {
      recent.innerHTML = state.stats.history.slice(0, 6).map(function (h) {
        return '<li><span>' + esc(h.name) + '</span><span>' + esc(dateLabel(h.at)) + '</span></li>';
      }).join('');
    }
  }

  /* ------------------------------ التصدير/الاستيراد ------------------------------ */

  function download(filename, text) {
    try {
      var blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
      toast('تم تجهيز ملف JSON');
    } catch (e) {
      toast('التنزيل مش متاح هنا — استخدم زر النسخ');
      copyText(text);
    }
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        toast('تم نسخ الـ JSON');
        return;
      }
    } catch (e) { /* ignore */ }
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('تم نسخ الـ JSON'); } catch (e) { toast('النسخ مش متاح'); }
    ta.remove();
  }

  function exportScenario(sc) {
    download('scenario-' + sc.id + '.json', JSON.stringify(sc, null, 2));
  }

  function exportAll() {
    download('automate-ai-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({
      app: 'automate-ai', version: 1, exportedAt: new Date().toISOString(),
      scenarios: state.scenarios, stats: state.stats, settings: state.settings
    }, null, 2));
  }

  function importData(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { toast('الملف مش JSON صالح'); return; }
    var incoming = [];
    if (Array.isArray(data)) incoming = data;
    else if (Array.isArray(data.scenarios)) incoming = data.scenarios;
    else if (data && data.steps && data.trigger) incoming = [data];
    if (!incoming.length) { toast('مفيش سيناريوهات في الملف'); return; }
    var added = 0;
    incoming.forEach(function (sc) {
      if (!sc || !sc.trigger || !Array.isArray(sc.steps)) return;
      sc.id = uid('sc');
      sc.createdAt = sc.createdAt || new Date().toISOString();
      sc.updatedAt = new Date().toISOString();
      state.scenarios.unshift(sc);
      added++;
    });
    if (data.settings && typeof data.settings === 'object') {
      if (data.settings.owner) state.settings.owner = String(data.settings.owner);
      if (data.settings.brand) state.settings.brand = String(data.settings.brand);
    }
    persist();
    renderLibrary();
    fillSettings();
    toast(added ? 'تم استيراد ' + E.toArabicDigits(added) + ' سيناريو' : 'الملف مفيهوش سيناريوهات');
  }

  function readFile(input, cb) {
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { cb(String(reader.result || '')); input.value = ''; };
    reader.readAsText(file);
  }

  /* ------------------------------- الإعدادات ------------------------------- */

  function fillSettings() {
    $('#set-owner').value = state.settings.owner || '';
    $('#set-brand').value = state.settings.brand || '';
    $('#set-speed').value = String(state.settings.speed || 900);
  }

  function bindSettings() {
    $('#set-owner').addEventListener('input', function () {
      state.settings.owner = this.value.replace(/[^\d+]/g, '');
      persist();
    });
    $('#set-brand').addEventListener('input', function () {
      state.settings.brand = this.value.trim() || 'فريق العمل';
      persist();
    });
    $('#set-speed').addEventListener('change', function () {
      state.settings.speed = Number(this.value) || 900;
      persist();
    });
  }

  /* -------------------------------- ربط الأحداث -------------------------------- */

  $('#btn-build').addEventListener('click', buildFromPrompt);
  $('#prompt').addEventListener('input', updateCount);
  $('#prompt').addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') buildFromPrompt();
  });
  $('#btn-run').addEventListener('click', runScenario);
  $('#btn-save').addEventListener('click', saveCurrent);
  $('#btn-export-one').addEventListener('click', function () { if (current) exportScenario(current); });
  $('#btn-reset').addEventListener('click', function () {
    current = null;
    $('#scenario').classList.add('hidden');
    $('#run-panel').classList.add('hidden');
    $('#build-empty').classList.remove('hidden');
    $('#prompt').value = '';
    updateCount();
  });
  $('#btn-close-run').addEventListener('click', function () {
    $('#run-panel').classList.add('hidden');
    clearInterval(runTimer);
  });
  $('#btn-export-all').addEventListener('click', exportAll);
  $('#btn-settings-export').addEventListener('click', exportAll);
  $('#btn-import').addEventListener('click', function () { $('#file-import').click(); });
  $('#btn-settings-import').addEventListener('click', function () { $('#file-import').click(); });
  $('#file-import').addEventListener('change', function () { readFile(this, importData); });
  var resetArmed = false;
  var resetTimer = null;
  $('#btn-reset-all').addEventListener('click', function () {
    var btn = this;
    if (!resetArmed) {
      resetArmed = true;
      btn.textContent = 'متأكد؟ اضغط تاني للمسح';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () { resetArmed = false; btn.textContent = 'مسح كل البيانات'; }, 4000);
      return;
    }
    resetArmed = false;
    clearTimeout(resetTimer);
    btn.textContent = 'مسح كل البيانات';
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    persist();
    current = null;
    renderLibrary();
    renderStats();
    fillSettings();
    $('#scenario').classList.add('hidden');
    $('#build-empty').classList.remove('hidden');
    toast('تم مسح البيانات');
  });

  /* -------------------------------- التشغيل -------------------------------- */

  renderExamples();
  updateCount();
  fillSettings();
  bindSettings();
  renderLibrary();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* أوفلاين غير متاح في هذا المتصفح */ });
    });
  }

  // اختصارات سريعة للاختبار
  window.__app = { state: state, build: E.buildScenario, getCurrent: function () { return current; } };
})();
