/**
 * Spend Story — core logic.
 * Pure functions with no DOM access, shared by the browser app and Node tests.
 * Written from scratch for this project.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SpendStoryCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Fun', 'Health', 'Other'];

  var CATEGORY_COLORS = {
    Food: '#f59e0b',
    Transport: '#38bdf8',
    Shopping: '#a78bfa',
    Bills: '#f472b6',
    Fun: '#34d399',
    Health: '#fb7185',
    Other: '#94a3b8'
  };

  var KEYWORDS = {
    Food: ['coffee', 'lunch', 'dinner', 'breakfast', 'brunch', 'pizza', 'burger', 'restaurant',
      'cafe', 'café', 'groceries', 'grocery', 'food', 'snack', 'bakery', 'takeout', 'meal',
      'tea', 'juice', 'sushi', 'sandwich', 'dosa', 'biryani', 'noodles'],
    Transport: ['uber', 'taxi', 'bus', 'train', 'metro', 'subway', 'fuel', 'petrol', 'diesel',
      'parking', 'flight', 'cab', 'ride', 'toll', 'rickshaw', 'tram', 'ferry'],
    Shopping: ['amazon', 'shopping', 'shirt', 'shoes', 'clothes', 'clothing', 'mall', 'store',
      'electronics', 'headphones', 'jacket', 'dress', 'gift', 'watch', 'bag', 'phone case',
      'keyboard', 'mouse', 'book'],
    Bills: ['rent', 'electricity', 'electric', 'internet', 'broadband', 'wifi', 'phone bill',
      'bill', 'water bill', 'utility', 'utilities', 'subscription', 'insurance', 'recharge', 'gas bill'],
    Fun: ['movie', 'cinema', 'concert', 'game', 'games', 'gaming', 'netflix', 'spotify',
      'ticket', 'tickets', 'party', 'bowling', 'theatre', 'theater', 'museum', 'picnic'],
    Health: ['pharmacy', 'doctor', 'medicine', 'gym', 'dentist', 'hospital', 'vitamins',
      'yoga', 'therapy', 'clinic', 'health', 'meditation app']
  };

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  /**
   * Detect a category from a free-text note. Falls back to "Other".
   * Matching is by whole words (contiguous word sequences for
   * multi-word keywords), never substrings — so "Cabernet" does not
   * match "cab" and "booking" does not match "book". A trailing
   * plural "s" on the last word still counts ("tickets" ~ "ticket").
   */
  function categorize(note) {
    var tokens = String(note || '').toLowerCase()
      .replace(/[^a-zà-ÿ0-9 ]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    var best = 'Other';
    var bestScore = 0;
    CATEGORIES.forEach(function (cat) {
      var words = KEYWORDS[cat] || [];
      var score = 0;
      words.forEach(function (w) {
        if (matchesKeyword(tokens, w.split(' '))) score += w.length;
      });
      if (score > bestScore) {
        bestScore = score;
        best = cat;
      }
    });
    return best;
  }

  function matchesKeyword(tokens, keywordWords) {
    var n = keywordWords.length;
    for (var i = 0; i + n <= tokens.length; i++) {
      var ok = true;
      for (var j = 0; j < n; j++) {
        var token = tokens[i + j];
        var word = keywordWords[j];
        var isLast = j === n - 1;
        if (token !== word && !(isLast && token === word + 's')) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  }

  /** Money saved by rounding one amount up to the next multiple of `roundTo`. */
  function roundUpAmount(amount, roundTo) {
    var a = Number(amount);
    var r = Number(roundTo);
    if (!isFinite(a) || a <= 0 || !isFinite(r) || r <= 0) return 0;
    var up = Math.ceil(a / r - 1e-9) * r;
    return round2(up - a);
  }

  function roundUpTotal(expenses, roundTo) {
    return round2((expenses || []).reduce(function (sum, e) {
      return sum + roundUpAmount(e.amount, roundTo);
    }, 0));
  }

  function sumAmounts(expenses) {
    return round2((expenses || []).reduce(function (sum, e) {
      return sum + (Number(e.amount) || 0);
    }, 0));
  }

  /**
   * Parse YYYY-MM-DD into a UTC timestamp (ms) at midnight, or NaN.
   * Impossible dates (2026-02-30, month 13) are rejected by checking
   * the parsed components round-trip, instead of silently rolling
   * over into a different day.
   */
  function parseDate(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return NaN;
    var year = Number(m[1]);
    var month = Number(m[2]);
    var day = Number(m[3]);
    var ts = Date.UTC(year, month - 1, day);
    var d = new Date(ts);
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
      return NaN;
    }
    return ts;
  }

  function toDateStr(ts) {
    var d = new Date(ts);
    var mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    var dd = String(d.getUTCDate()).padStart(2, '0');
    return d.getUTCFullYear() + '-' + mm + '-' + dd;
  }

  function todayStr(now) {
    var d = now ? new Date(now) : new Date();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function addDays(dateStr, days) {
    return toDateStr(parseDate(dateStr) + days * 86400000);
  }

  /** Expenses whose date falls in [startStr, endStr] inclusive. */
  function inRange(expenses, startStr, endStr) {
    var s = parseDate(startStr);
    var e = parseDate(endStr);
    return (expenses || []).filter(function (x) {
      var t = parseDate(x.date);
      return isFinite(t) && t >= s && t <= e;
    });
  }

  /** Totals per category, sorted high → low. Zero categories omitted. */
  function totalsByCategory(expenses) {
    var map = {};
    (expenses || []).forEach(function (e) {
      var cat = CATEGORIES.indexOf(e.category) !== -1 ? e.category : 'Other';
      map[cat] = round2((map[cat] || 0) + (Number(e.amount) || 0));
    });
    return Object.keys(map)
      .map(function (cat) { return { category: cat, total: map[cat], color: CATEGORY_COLORS[cat] }; })
      .filter(function (x) { return x.total > 0; })
      .sort(function (a, b) { return b.total - a.total; });
  }

  var DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /**
   * Last 7 days ending on endStr (inclusive), oldest → newest.
   * Returns [{date, day, total, count}].
   */
  function weeklyTotals(expenses, endStr) {
    var end = endStr || todayStr();
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var date = addDays(end, -i);
      var dayExpenses = inRange(expenses, date, date);
      days.push({
        date: date,
        day: DAY_NAMES[new Date(parseDate(date)).getUTCDay()],
        total: sumAmounts(dayExpenses),
        count: dayExpenses.length
      });
    }
    return days;
  }

  function weekTotal(expenses, endStr) {
    var end = endStr || todayStr();
    return sumAmounts(inRange(expenses, addDays(end, -6), end));
  }

  function previousWeekTotal(expenses, endStr) {
    var end = endStr || todayStr();
    return sumAmounts(inRange(expenses, addDays(end, -13), addDays(end, -7)));
  }

  function monthTotal(expenses, endStr) {
    var end = endStr || todayStr();
    return sumAmounts(inRange(expenses, addDays(end, -29), end));
  }

  function formatMoney(amount, symbol) {
    var s = symbol || '$';
    var n = Number(amount) || 0;
    var abs = Math.abs(n);
    var grouped;
    try {
      // Intl handles very large values (no "1e+21") and Indian digit
      // grouping for rupees (₹1,23,456.50) via the en-IN locale.
      grouped = new Intl.NumberFormat(s === '₹' ? 'en-IN' : 'en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(abs);
    } catch (err) {
      var fixed = abs.toFixed(2);
      var parts = fixed.split('.');
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      grouped = parts.join('.');
    }
    return (n < 0 ? '-' : '') + s + grouped;
  }

  /** Normalize raw input into an expense, or return null when invalid. */
  function createExpense(input) {
    if (!input) return null;
    var amount = round2(Number(input.amount));
    if (!isFinite(amount) || amount <= 0) return null;
    var note = String(input.note || '').trim();
    var date = isFinite(parseDate(input.date)) ? input.date : todayStr();
    var category = CATEGORIES.indexOf(input.category) !== -1 ? input.category : categorize(note);
    return {
      id: input.id || ('e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)),
      amount: amount,
      note: note || category,
      date: date,
      category: category
    };
  }

  function sortNewestFirst(expenses) {
    return (expenses || []).slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(b.id).localeCompare(String(a.id));
    });
  }

  /**
   * Generate short, friendly insight sentences from expense data.
   * opts: {symbol, roundTo, endDate}
   */
  function generateInsights(expenses, opts) {
    opts = opts || {};
    var symbol = opts.symbol || '$';
    var roundTo = Number(opts.roundTo) || 5;
    var end = opts.endDate || todayStr();
    var list = expenses || [];

    if (list.length === 0) {
      return ['Your story is waiting for its first chapter — add an expense or load the sample week.'];
    }

    var insights = [];
    var week = inRange(list, addDays(end, -6), end);
    var weekSum = sumAmounts(week);
    var cats = totalsByCategory(week.length ? week : list);
    var base = week.length ? weekSum : sumAmounts(list);

    if (week.length) {
      insights.push('You spent ' + formatMoney(weekSum, symbol) + ' across ' + week.length +
        (week.length === 1 ? ' purchase' : ' purchases') + ' in the last 7 days.');
    }

    if (cats.length && base > 0) {
      var top = cats[0];
      var pct = Math.round((top.total / base) * 100);
      if (week.length) {
        insights.push(top.category + ' was your biggest theme this week at ' +
          formatMoney(top.total, symbol) + ' — about ' + pct + '% of your spending.');
      } else {
        // Nothing in the last 7 days: cats/base describe all recorded
        // spending, so the copy must not claim it happened "this week".
        insights.push('Nothing new in the last 7 days. Across all your recorded spending, ' +
          top.category + ' is your biggest theme at ' +
          formatMoney(top.total, symbol) + ' — about ' + pct + '% of the total.');
      }
    }

    var days = weeklyTotals(list, end);
    var biggest = days.reduce(function (a, b) { return b.total > a.total ? b : a; }, days[0]);
    if (biggest && biggest.total > 0) {
      insights.push(biggest.day + ' (' + biggest.date + ') was your biggest spending day at ' +
        formatMoney(biggest.total, symbol) + '.');
    }

    var saved = roundUpTotal(week, roundTo);
    if (week.length) {
      insights.push('Rounding every purchase up to the nearest ' + formatMoney(roundTo, symbol) +
        ' would have quietly saved ' + formatMoney(saved, symbol) + ' this week.');
    }

    var prev = previousWeekTotal(list, end);
    if (prev > 0 && week.length) {
      var diff = round2(weekSum - prev);
      var pctChange = Math.round(Math.abs(diff / prev) * 100);
      if (diff > 0) {
        insights.push('That is ' + formatMoney(diff, symbol) + ' (' + pctChange +
          '%) more than the previous week — worth a gentle look.');
      } else if (diff < 0) {
        insights.push('That is ' + formatMoney(-diff, symbol) + ' (' + pctChange +
          '%) less than the previous week. Nice, calmer week.');
      } else {
        insights.push('Exactly the same total as the previous week — remarkably steady.');
      }
    }

    if (cats.length > 1) {
      insights.push('Your spending touched ' + cats.length + ' categories, from ' +
        cats[0].category + ' down to ' + cats[cats.length - 1].category + '.');
    }

    return insights;
  }

  function csvEscape(value) {
    var s = String(value == null ? '' : value);
    // Neutralize spreadsheet formula injection: a cell starting with
    // =, +, -, @ (or tab/CR) would be executed as a formula when the
    // CSV is opened in Excel/Sheets. A leading apostrophe forces text.
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /**
   * Build a CSV string: date,amount,category,note (oldest → newest).
   * Starts with a UTF-8 BOM so Excel renders ₹/€ correctly.
   */
  function buildCsv(expenses) {
    var rows = ['date,amount,category,note'];
    (expenses || []).slice()
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; })
      .forEach(function (e) {
        rows.push([e.date, (Number(e.amount) || 0).toFixed(2), e.category, e.note]
          .map(csvEscape).join(','));
      });
    return '\uFEFF' + rows.join('\n') + '\n';
  }

  /**
   * Coerce stored settings into a safe shape. Corrupt storage
   * (null, a number, a string) must never crash the app.
   */
  function normalizeSettings(settings) {
    var s = settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {};
    return {
      currency: ['$', '₹', '€'].indexOf(s.currency) !== -1 ? s.currency : '$',
      roundTo: [1, 5, 10].indexOf(Number(s.roundTo)) !== -1 ? Number(s.roundTo) : 5
    };
  }

  /** A realistic sample week relative to endStr (defaults to today). */
  function sampleExpenses(endStr) {
    var end = endStr || todayStr();
    function d(offset) { return addDays(end, -offset); }
    var raw = [
      { amount: 4.50, note: 'Morning coffee', date: d(6) },
      { amount: 12.00, note: 'Bus pass top-up', date: d(6) },
      { amount: 38.25, note: 'Groceries for the week', date: d(5) },
      { amount: 15.99, note: 'Netflix subscription', date: d(5) },
      { amount: 9.80, note: 'Lunch with a friend', date: d(4) },
      { amount: 22.40, note: 'Uber ride home', date: d(4) },
      { amount: 54.00, note: 'Electricity bill', date: d(3) },
      { amount: 18.75, note: 'Pharmacy vitamins', date: d(3) },
      { amount: 29.99, note: 'New headphones', date: d(2) },
      { amount: 11.20, note: 'Pizza dinner', date: d(2) },
      { amount: 14.00, note: 'Movie ticket', date: d(1) },
      { amount: 6.30, note: 'Bakery snack', date: d(1) },
      { amount: 16.50, note: 'Train to the city', date: d(0) },
      { amount: 5.25, note: 'Coffee and a sandwich', date: d(0) },
      { amount: 36.80, note: 'Groceries for the week', date: d(7) },
      { amount: 12.40, note: 'Lunch at a cafe', date: d(8) },
      { amount: 42.00, note: 'Groceries and household basics', date: d(9) },
      { amount: 19.00, note: 'Gym monthly', date: d(10) },
      { amount: 49.00, note: 'Internet bill', date: d(11) },
      { amount: 13.00, note: 'Movie night ticket', date: d(12) },
      { amount: 4.75, note: 'Morning coffee', date: d(13) }
    ];
    return raw.map(function (r, i) {
      return createExpense({ id: 'sample-' + i, amount: r.amount, note: r.note, date: r.date });
    });
  }

  return {
    CATEGORIES: CATEGORIES,
    CATEGORY_COLORS: CATEGORY_COLORS,
    categorize: categorize,
    roundUpAmount: roundUpAmount,
    roundUpTotal: roundUpTotal,
    sumAmounts: sumAmounts,
    parseDate: parseDate,
    toDateStr: toDateStr,
    todayStr: todayStr,
    addDays: addDays,
    inRange: inRange,
    totalsByCategory: totalsByCategory,
    weeklyTotals: weeklyTotals,
    weekTotal: weekTotal,
    previousWeekTotal: previousWeekTotal,
    monthTotal: monthTotal,
    formatMoney: formatMoney,
    createExpense: createExpense,
    sortNewestFirst: sortNewestFirst,
    generateInsights: generateInsights,
    buildCsv: buildCsv,
    normalizeSettings: normalizeSettings,
    sampleExpenses: sampleExpenses
  };
});
