'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../core.js');

const END = '2026-12-18'; // a Friday

function exp(amount, note, date, category) {
  return core.createExpense({ id: note + date + amount, amount, note, date, category });
}

test('categorize detects categories from keywords', () => {
  assert.equal(core.categorize('Morning coffee'), 'Food');
  assert.equal(core.categorize('Uber ride to office'), 'Transport');
  assert.equal(core.categorize('New headphones from Amazon'), 'Shopping');
  assert.equal(core.categorize('Electricity bill'), 'Bills');
  assert.equal(core.categorize('Movie ticket'), 'Fun');
  assert.equal(core.categorize('Pharmacy vitamins'), 'Health');
  assert.equal(core.categorize('Something mysterious'), 'Other');
  assert.equal(core.categorize(''), 'Other');
});

test('createExpense validates and auto-categorizes', () => {
  assert.equal(core.createExpense({ amount: 0, note: 'x' }), null);
  assert.equal(core.createExpense({ amount: -3, note: 'x' }), null);
  assert.equal(core.createExpense(null), null);
  const e = core.createExpense({ amount: '12.345', note: 'Pizza dinner', date: END });
  assert.equal(e.amount, 12.35);
  assert.equal(e.category, 'Food');
  assert.equal(e.date, END);
  const manual = core.createExpense({ amount: 5, note: 'coffee', date: END, category: 'Fun' });
  assert.equal(manual.category, 'Fun', 'manual category overrides detection');
});

test('roundUpAmount rounds to the next multiple', () => {
  assert.equal(core.roundUpAmount(4.5, 5), 0.5);
  assert.equal(core.roundUpAmount(4.5, 1), 0.5);
  assert.equal(core.roundUpAmount(12, 5), 3);
  assert.equal(core.roundUpAmount(10, 5), 0);
  assert.equal(core.roundUpAmount(10, 10), 0);
  assert.equal(core.roundUpAmount(0, 5), 0);
  assert.equal(core.roundUpAmount(7.2, 10), 2.8);
});

test('roundUpTotal sums per-expense savings', () => {
  const list = [exp(4.5, 'coffee', END), exp(12, 'bus', END)];
  assert.equal(core.roundUpTotal(list, 5), 3.5);
});

test('weeklyTotals covers the last 7 days oldest to newest', () => {
  const list = [
    exp(10, 'coffee', END),
    exp(5, 'tea', END),
    exp(20, 'lunch', '2026-12-12'),
    exp(99, 'old thing', '2026-12-01')
  ];
  const days = core.weeklyTotals(list, END);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2026-12-12');
  assert.equal(days[0].total, 20);
  assert.equal(days[6].date, END);
  assert.equal(days[6].total, 15);
  assert.equal(days[6].count, 2);
  assert.equal(core.weekTotal(list, END), 35);
});

test('previousWeekTotal only counts the prior 7 days', () => {
  const list = [
    exp(30, 'groceries', '2026-12-10'),
    exp(10, 'coffee', END)
  ];
  assert.equal(core.previousWeekTotal(list, END), 30);
  assert.equal(core.monthTotal(list, END), 40);
});

test('totalsByCategory sorts high to low and skips zeros', () => {
  const list = [
    exp(10, 'coffee', END),
    exp(30, 'groceries', END),
    exp(5, 'bus', END)
  ];
  const cats = core.totalsByCategory(list);
  assert.deepEqual(cats.map(c => c.category), ['Food', 'Transport']);
  assert.equal(cats[0].total, 40);
  assert.ok(cats[0].color, 'each category carries a color');
});

test('formatMoney formats with symbol and thousands separators', () => {
  assert.equal(core.formatMoney(1234.5, '$'), '$1,234.50');
  assert.equal(core.formatMoney(42, '₹'), '₹42.00');
  assert.equal(core.formatMoney(0, '€'), '€0.00');
});

test('generateInsights tells the story of the week', () => {
  const list = [
    exp(40, 'groceries', END),
    exp(10, 'coffee', END),
    exp(5, 'bus', '2026-12-17'),
    exp(20, 'old groceries', '2026-12-09')
  ];
  const insights = core.generateInsights(list, { symbol: '$', roundTo: 5, endDate: END });
  const text = insights.join(' ');
  assert.match(text, /Food was your biggest theme/);
  assert.match(text, /biggest spending day/);
  assert.match(text, /would have quietly saved/);
  assert.match(text, /previous week/);
});

test('generateInsights handles the empty state', () => {
  const insights = core.generateInsights([], { endDate: END });
  assert.equal(insights.length, 1);
  assert.match(insights[0], /first chapter/);
});

test('buildCsv escapes commas and quotes', () => {
  const list = [exp(12.5, 'Lunch, "special" deal', END)];
  const csv = core.buildCsv(list);
  assert.ok(csv.startsWith('\uFEFFdate,amount,category,note\n'), 'starts with UTF-8 BOM + header');
  assert.match(csv, /"Lunch, ""special"" deal"/);
  assert.match(csv, /12\.50/);
});

test('buildCsv quotes CR fields and neutralizes formula injection', () => {
  const list = [
    exp(3, '=2+5', END),
    exp(4, 'line one\rline two', END),
    exp(5, '@SUM(A1:A9)', END),
    exp(6, '+bonus', END),
    exp(7, '-refund note', END)
  ];
  const csv = core.buildCsv(list);
  assert.match(csv, /,'=2\+5\n/, 'leading = is apostrophe-prefixed');
  assert.match(csv, /,'@SUM\(A1:A9\)\n/);
  assert.match(csv, /,'\+bonus\n/);
  assert.match(csv, /,'-refund note\n/);
  assert.match(csv, /"line one\rline two"/, 'CR-containing field is quoted');
});

test('categorize matches whole words, not substrings', () => {
  assert.notEqual(core.categorize('Cabernet wine'), 'Transport', '"cab" must not match "Cabernet"');
  assert.notEqual(core.categorize('Water bottle'), 'Bills', '"water" alone is not a bill');
  assert.notEqual(core.categorize('Hotel booking'), 'Shopping', '"book" must not match "booking"');
  assert.equal(core.categorize('Water bill'), 'Bills');
  assert.equal(core.categorize('Cab ride home'), 'Transport');
  assert.equal(core.categorize('Team lunch'), 'Food', '"tea" must not match "team", lunch still wins');
  assert.equal(core.categorize('Movie tickets'), 'Fun', 'plurals still match');
  assert.equal(core.categorize('Phone bill payment'), 'Bills', 'multi-word keywords match');
});

test('parseDate rejects impossible dates', () => {
  assert.ok(Number.isNaN(core.parseDate('2026-02-30')));
  assert.ok(Number.isNaN(core.parseDate('2026-13-01')));
  assert.ok(Number.isNaN(core.parseDate('2026-00-10')));
  assert.ok(Number.isNaN(core.parseDate('not-a-date')));
  assert.equal(core.toDateStr(core.parseDate('2026-02-28')), '2026-02-28');
  assert.equal(core.createExpense({ amount: 5, note: 'x', date: '2026-02-30' }).date, core.todayStr(),
    'invalid expense date falls back to today instead of rolling over');
});

test('formatMoney handles huge values and Indian grouping', () => {
  const huge = core.formatMoney(1e21, '$');
  assert.ok(!huge.includes('e+'), 'no exponential notation: ' + huge);
  assert.equal(core.formatMoney(123456.5, '₹'), '₹1,23,456.50');
  assert.equal(core.formatMoney(123456.5, '$'), '$123,456.50');
  assert.equal(core.formatMoney(-5, '$'), '-$5.00');
});

test('generateInsights does not call old spending "this week"', () => {
  const list = [exp(40, 'groceries', '2026-11-20'), exp(10, 'coffee', '2026-11-21')];
  const insights = core.generateInsights(list, { symbol: '$', roundTo: 5, endDate: END });
  const text = insights.join(' ');
  assert.match(text, /Nothing new in the last 7 days/);
  assert.match(text, /Across all your recorded spending, Food is your biggest theme/);
  assert.ok(!/biggest theme this week/.test(text));
});

test('normalizeSettings survives corrupt storage', () => {
  assert.deepEqual(core.normalizeSettings(null), { currency: '$', roundTo: 5 });
  assert.deepEqual(core.normalizeSettings(5), { currency: '$', roundTo: 5 });
  assert.deepEqual(core.normalizeSettings('junk'), { currency: '$', roundTo: 5 });
  assert.deepEqual(core.normalizeSettings([1, 2]), { currency: '$', roundTo: 5 });
  assert.deepEqual(core.normalizeSettings({ currency: '₹', roundTo: 10 }), { currency: '₹', roundTo: 10 });
  assert.deepEqual(core.normalizeSettings({ currency: '£', roundTo: 7 }), { currency: '$', roundTo: 5 });
});

test('sampleExpenses produces a realistic, categorizable week', () => {
  const samples = core.sampleExpenses(END);
  assert.ok(samples.length >= 12);
  assert.ok(core.weekTotal(samples, END) > 0);
  assert.ok(core.previousWeekTotal(samples, END) > 0, 'sample includes previous-week data');
  const cats = core.totalsByCategory(samples).map(c => c.category);
  assert.ok(cats.includes('Food'));
  assert.ok(cats.includes('Transport'));
});

test('sortNewestFirst orders by date descending', () => {
  const list = [exp(1, 'a', '2026-12-10'), exp(2, 'b', END), exp(3, 'c', '2026-12-15')];
  assert.deepEqual(core.sortNewestFirst(list).map(e => e.note), ['b', 'c', 'a']);
});
