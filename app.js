'use strict';
/* Spend Story — browser UI. All logic lives in core.js; this file only renders. */
(function () {
  var core = window.SpendStoryCore;
  if (!core) return; /* core.js failed to load; leave the static page readable */
  var STORAGE_KEY = 'spendStory.expenses.v1';
  var SETTINGS_KEY = 'spendStory.settings.v1';
  var BACKUP_KEY = 'spendStory.backup.v1';

  var els = {
    form: document.getElementById('expenseForm'),
    amount: document.getElementById('amountInput'),
    note: document.getElementById('noteInput'),
    date: document.getElementById('dateInput'),
    category: document.getElementById('categorySelect'),
    detectHint: document.getElementById('detectHint'),
    formError: document.getElementById('formError'),
    currency: document.getElementById('currencySelect'),
    roundTo: document.getElementById('roundToSelect'),
    sampleBtn: document.getElementById('sampleBtn'),
    exportBtn: document.getElementById('exportBtn'),
    clearBtn: document.getElementById('clearBtn'),
    list: document.getElementById('expenseList'),
    empty: document.getElementById('emptyState'),
    insights: document.getElementById('insights'),
    weekTotal: document.getElementById('weekTotal'),
    monthTotal: document.getElementById('monthTotal'),
    purchaseCount: document.getElementById('purchaseCount'),
    roundWeek: document.getElementById('roundWeek'),
    roundMonth: document.getElementById('roundMonth'),
    roundNote: document.getElementById('roundNote'),
    legend: document.getElementById('legend'),
    weekChart: document.getElementById('weekChart'),
    weekTableBody: document.getElementById('weekTableBody'),
    donutChart: document.getElementById('donutChart'),
    undoBar: document.getElementById('undoBar'),
    undoText: document.getElementById('undoText'),
    undoBtn: document.getElementById('undoBtn'),
    undoDismiss: document.getElementById('undoDismiss'),
    listHeading: document.getElementById('listHeading')
  };

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* storage unavailable */ }
  }

  var expenses = load(STORAGE_KEY, []);
  if (!Array.isArray(expenses)) expenses = [];
  // Guard against corrupt stored settings (null/number/string) —
  // normalizeSettings always returns a usable shape.
  var settings = core.normalizeSettings(load(SETTINGS_KEY, null));

  els.currency.value = settings.currency;
  els.roundTo.value = String(settings.roundTo);
  els.date.value = core.todayStr();

  function money(n) { return core.formatMoney(n, settings.currency); }
  function persist() { save(STORAGE_KEY, expenses); save(SETTINGS_KEY, settings); }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- canvas helpers ---------- */

  function setupCanvas(canvas) {
    var ratio = Math.min(window.devicePixelRatio || 1, 3);
    var width = canvas.clientWidth;
    var height = canvas.clientHeight;
    if (!width || !height || !canvas.getContext) return null;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { ctx: ctx, width: width, height: height };
  }

  function fitFont(ctx, text, maxWidth, startPx, weight) {
    var px = startPx;
    ctx.font = (weight || '') + px + 'px system-ui, sans-serif';
    while (px > 9 && ctx.measureText(text).width > maxWidth) {
      px -= 1;
      ctx.font = (weight || '') + px + 'px system-ui, sans-serif';
    }
    return px;
  }

  function drawEmptyChart(ctx, width, height, message) {
    ctx.fillStyle = '#a9bde0';
    ctx.textAlign = 'center';
    fitFont(ctx, message, Math.max(width - 16, 40), 14, '');
    ctx.fillText(message, width / 2, height / 2);
  }

  function shortMoney(n) {
    var symbol = settings.currency;
    var abs = Math.abs(n);
    if (abs >= 1000) return symbol + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return symbol + Math.round(n);
  }

  function drawWeekChart() {
    var setup = setupCanvas(els.weekChart);
    if (!setup) return;
    var ctx = setup.ctx, width = setup.width, height = setup.height;
    ctx.clearRect(0, 0, width, height);
    var days = core.weeklyTotals(expenses, core.todayStr());
    var max = Math.max.apply(null, days.map(function (d) { return d.total; }).concat([1]));

    var padL = 8, padR = 8, padT = 26, padB = 30;
    var chartW = width - padL - padR;
    var chartH = height - padT - padB;
    var slot = chartW / days.length;
    var barW = Math.min(44, slot * 0.58);

    if (days.every(function (d) { return d.total === 0; })) {
      drawEmptyChart(ctx, width, height, 'No spending in the last 7 days yet.');
      return;
    }

    days.forEach(function (day, i) {
      var h = (day.total / max) * chartH;
      var x = padL + slot * i + (slot - barW) / 2;
      var y = padT + chartH - h;

      var grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, '#2dd4bf');
      grad.addColorStop(1, '#818cf8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, barW, Math.max(h, 2), 6);
      else ctx.rect(x, y, barW, Math.max(h, 2));
      ctx.fill();

      ctx.fillStyle = '#eef2ff';
      ctx.textAlign = 'center';
      if (day.total > 0) {
        /* On narrow screens full amounts collide; use a short label that fits the slot. */
        var label = slot >= 52 ? money(day.total) : shortMoney(day.total);
        fitFont(ctx, label, Math.max(slot + 6, 24), slot < 40 ? 11 : 12, 'bold ');
        var half = ctx.measureText(label).width / 2;
        var lx = Math.min(Math.max(x + barW / 2, half + 1), Math.max(width - half - 1, half + 1));
        ctx.fillText(label, lx, y - 7);
      }

      ctx.fillStyle = '#a9bde0';
      fitFont(ctx, day.day, Math.max(slot, 20), 12, '');
      ctx.fillText(day.day, x + barW / 2, padT + chartH + 19);
    });
  }

  function drawDonut() {
    var setup = setupCanvas(els.donutChart);
    if (!setup) {
      els.legend.innerHTML = '<li class="muted">Chart unavailable in this browser.</li>';
      return;
    }
    var ctx = setup.ctx, width = setup.width, height = setup.height;
    ctx.clearRect(0, 0, width, height);
    var today = core.todayStr();
    var week = core.inRange(expenses, core.addDays(today, -6), today);
    var cats = core.totalsByCategory(week);
    var total = core.sumAmounts(week);

    els.legend.innerHTML = cats.map(function (c) {
      var pct = total > 0 ? Math.round((c.total / total) * 100) : 0;
      return '<li><span class="swatch" style="background:' + c.color + '"></span>' +
        escapeHtml(c.category) + ' · ' + pct + '%<span class="amt">' + money(c.total) + '</span></li>';
    }).join('') || '<li class="muted">Nothing this week yet.</li>';

    if (!cats.length || total <= 0) {
      drawEmptyChart(ctx, width, height, 'No category data this week.');
      return;
    }

    var cx = width / 2, cy = height / 2;
    var radius = Math.min(width, height) / 2 - 14;
    var inner = radius * 0.58;
    var angle = -Math.PI / 2;

    cats.forEach(function (c) {
      var sweep = (c.total / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, angle, angle + sweep);
      ctx.arc(cx, cy, inner, angle + sweep, angle, true);
      ctx.closePath();
      ctx.fillStyle = c.color;
      ctx.fill();
      angle += sweep;
    });

    ctx.fillStyle = '#eef2ff';
    ctx.textAlign = 'center';
    fitFont(ctx, money(total), Math.max(inner * 1.8, 30), 19, 'bold ');
    ctx.fillText(money(total), cx, cy + 2);
    ctx.fillStyle = '#a9bde0';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('this week', cx, cy + 20);
  }

  /* ---------- rendering ---------- */

  function render() {
    var today = core.todayStr();
    var week = core.inRange(expenses, core.addDays(today, -6), today);
    var month = core.inRange(expenses, core.addDays(today, -29), today);

    els.weekTotal.textContent = money(core.sumAmounts(week));
    els.monthTotal.textContent = money(core.sumAmounts(month));
    els.purchaseCount.textContent = String(week.length);

    els.insights.innerHTML = core.generateInsights(expenses, {
      symbol: settings.currency,
      roundTo: settings.roundTo,
      endDate: today
    }).map(function (s) { return '<li>' + escapeHtml(s) + '</li>'; }).join('');

    var savedWeek = core.roundUpTotal(week, settings.roundTo);
    var savedMonth = core.roundUpTotal(month, settings.roundTo);
    els.roundWeek.textContent = money(savedWeek);
    els.roundMonth.textContent = money(savedMonth);
    els.roundNote.textContent = week.length
      ? 'Across ' + week.length + ' purchases this week, that is about ' +
        money(savedWeek / week.length) + ' tucked away per purchase.'
      : 'Add a few expenses and the simulator will show your hidden savings.';

    els.empty.hidden = expenses.length > 0;
    els.list.innerHTML = core.sortNewestFirst(expenses).map(function (e) {
      var color = core.CATEGORY_COLORS[e.category] || core.CATEGORY_COLORS.Other;
      return '<li class="expense">' +
        '<span class="dot" style="background:' + color + '" aria-hidden="true"></span>' +
        '<span class="meta"><span class="note">' + escapeHtml(e.note) + '</span>' +
        '<span class="sub">' + escapeHtml(e.category) + ' · ' + escapeHtml(e.date) + '</span></span>' +
        '<span class="amount">' + money(e.amount) + '</span>' +
        '<button type="button" class="delete" data-id="' + escapeHtml(e.id) +
        '" aria-label="Delete expense ' + escapeHtml(e.note) + '">Delete</button>' +
        '</li>';
    }).join('');

    drawWeekChart();
    drawDonut();
    renderWeekTable();
    // Note: render() deliberately does NOT persist. Saving happens in
    // the mutation handlers, so a first render can never overwrite
    // stored data (e.g. recoverable-but-corrupt storage).
  }

  /* Text alternative for the week chart: the same daily totals as a
     table, kept visually hidden but available to screen readers. */
  function renderWeekTable() {
    if (!els.weekTableBody) return;
    var days = core.weeklyTotals(expenses, core.todayStr());
    els.weekTableBody.innerHTML = days.map(function (d) {
      return '<tr><th scope="row">' + escapeHtml(d.day) + ' ' + escapeHtml(d.date) + '</th>' +
        '<td>' + escapeHtml(money(d.total)) + '</td>' +
        '<td>' + d.count + (d.count === 1 ? ' purchase' : ' purchases') + '</td></tr>';
    }).join('');
  }

  /* ---------- undo for destructive actions ---------- */

  function showUndo(message) {
    if (!els.undoBar) return;
    els.undoText.textContent = message;
    els.undoBar.hidden = false;
  }

  function hideUndo() {
    if (els.undoBar) els.undoBar.hidden = true;
  }

  // Snapshot current expenses so a destructive action can be undone.
  function stashBackup() {
    save(BACKUP_KEY, expenses);
  }

  function clearBackup() {
    try { localStorage.removeItem(BACKUP_KEY); } catch (err) { /* storage unavailable */ }
  }

  /* ---------- events ---------- */

  // The hint is an aria-live region: only rewrite it when the
  // detected category actually changes, so screen readers are not
  // spammed on every keystroke.
  var lastHintCategory = '';
  els.note.addEventListener('input', function () {
    var note = els.note.value.trim();
    var detected = note && !els.category.value ? core.categorize(note) : '';
    if (detected === lastHintCategory) return;
    lastHintCategory = detected;
    els.detectHint.textContent = detected ? 'Looks like: ' + detected : '';
  });
  els.category.addEventListener('change', function () {
    els.detectHint.textContent = els.category.value ? '' : els.detectHint.textContent;
  });

  els.form.addEventListener('submit', function (event) {
    event.preventDefault();
    var expense = core.createExpense({
      amount: els.amount.value,
      note: els.note.value,
      date: els.date.value,
      category: els.category.value || undefined
    });
    if (!expense) {
      els.formError.textContent = 'Please enter an amount greater than zero.';
      els.formError.hidden = false;
      els.amount.focus();
      return;
    }
    els.formError.hidden = true;
    expenses.push(expense);
    persist();
    els.amount.value = '';
    els.note.value = '';
    els.category.value = '';
    els.detectHint.textContent = '';
    lastHintCategory = '';
    els.date.value = core.todayStr();
    render();
    els.amount.focus();
  });

  els.list.addEventListener('click', function (event) {
    var target = event.target;
    var btn = null;
    if (target && target.closest) {
      btn = target.closest('.delete');
    } else {
      var node = target;
      while (node && node !== els.list) {
        if (node.className && String(node.className).indexOf('delete') !== -1) { btn = node; break; }
        node = node.parentNode;
      }
    }
    if (!btn) return;
    var buttons = Array.prototype.slice.call(els.list.querySelectorAll('.delete'));
    var index = buttons.indexOf(btn);
    expenses = expenses.filter(function (e) { return e.id !== btn.dataset.id; });
    persist();
    render();
    // Keep keyboard focus in the list instead of dropping it to <body>:
    // focus the next delete button, else the previous, else the heading.
    var remaining = els.list.querySelectorAll('.delete');
    var next = remaining[Math.min(index, remaining.length - 1)];
    if (next) next.focus();
    else if (els.listHeading) els.listHeading.focus();
  });

  els.currency.addEventListener('change', function () {
    settings.currency = els.currency.value;
    persist();
    render();
  });

  els.roundTo.addEventListener('change', function () {
    settings.roundTo = Number(els.roundTo.value);
    persist();
    render();
  });

  els.sampleBtn.addEventListener('click', function () {
    if (expenses.length &&
        !window.confirm('Load the sample week? This replaces your current expenses. You can undo right after.')) {
      return;
    }
    stashBackup();
    expenses = core.sampleExpenses(core.todayStr());
    persist();
    render();
    showUndo('Sample week loaded — your previous expenses were replaced.');
  });

  els.clearBtn.addEventListener('click', function () {
    if (!expenses.length) return;
    if (!window.confirm('Clear all expenses? You can undo right after.')) return;
    stashBackup();
    expenses = [];
    persist();
    render();
    showUndo('All expenses cleared.');
  });

  if (els.undoBtn) {
    els.undoBtn.addEventListener('click', function () {
      var backup = load(BACKUP_KEY, null);
      if (Array.isArray(backup)) {
        expenses = backup;
        persist();
        render();
      }
      clearBackup();
      hideUndo();
    });
  }
  if (els.undoDismiss) {
    els.undoDismiss.addEventListener('click', function () {
      clearBackup();
      hideUndo();
    });
  }

  els.exportBtn.addEventListener('click', function () {
    var csv = core.buildCsv(expenses);
    var url = null;
    try {
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      if (window.URL && URL.createObjectURL) url = URL.createObjectURL(blob);
    } catch (err) { url = null; }
    if (!url) url = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    var a = document.createElement('a');
    a.href = url;
    if ('download' in a) {
      a.download = 'spend-story.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      /* Older iOS Safari ignores the download attribute; open the CSV instead. */
      window.open(url, '_blank');
    }
    if (url.indexOf('blob:') === 0) {
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
  });

  var resizeTimer = null;
  function scheduleRedraw() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { drawWeekChart(); drawDonut(); }, 120);
  }
  // If a backup from a previous destructive action is still around
  // (e.g. the page was reloaded), keep the undo option available.
  if (Array.isArray(load(BACKUP_KEY, null))) {
    showUndo('A backup of your previous expenses is available.');
  }

  window.addEventListener('resize', scheduleRedraw);
  window.addEventListener('orientationchange', scheduleRedraw);
  if (typeof ResizeObserver !== 'undefined') {
    var chartObserver = new ResizeObserver(scheduleRedraw);
    chartObserver.observe(els.weekChart);
    chartObserver.observe(els.donutChart);
  }

  render();
})();

/* ---------- PWA: offline support + install prompt ---------- */
(function () {
  'use strict';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is progressive enhancement */ });
    });
  }

  var installBtn = document.getElementById('install-btn');
  if (!installBtn) return;

  var deferredPrompt = null;
  var standalone = false;
  try {
    standalone = (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  } catch (err) { standalone = false; }
  var installed = standalone;

  /* iOS Safari never fires beforeinstallprompt, so show Add-to-Home-Screen steps instead. */
  var iosHint = document.getElementById('iosInstallHint');
  var iosDismiss = document.getElementById('iosHintDismiss');
  var ua = window.navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  var isIOSSafari = isIOS && !/crios|fxios|edgios|opios/i.test(ua);
  var hintDismissed = false;
  try { hintDismissed = localStorage.getItem('spendStory.iosHintDismissed') === '1'; } catch (err) { /* private mode */ }

  function refreshIosHint() {
    if (!iosHint) return;
    iosHint.hidden = !(isIOSSafari && !installed && !deferredPrompt && !hintDismissed);
  }
  if (iosDismiss) {
    iosDismiss.addEventListener('click', function () {
      hintDismissed = true;
      try { localStorage.setItem('spendStory.iosHintDismissed', '1'); } catch (err) { /* private mode */ }
      refreshIosHint();
    });
  }

  function refreshInstallButton() {
    installBtn.hidden = installed || !deferredPrompt;
    refreshIosHint();
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    refreshInstallButton();
  });

  installBtn.addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function () {
      deferredPrompt = null;
      refreshInstallButton();
    });
  });

  window.addEventListener('appinstalled', function () {
    installed = true;
    deferredPrompt = null;
    refreshInstallButton();
  });

  refreshInstallButton();
})();
