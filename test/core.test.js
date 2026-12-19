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
  assert.ok(csv.startsWith('date,amount,category,note\n'));
  assert.match(csv, /"Lunch, ""special"" deal"/);
  assert.match(csv, /12\.50/);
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
