const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { rows, metrics, scenario, csv } = require('../docs/model.js');

test('browser script and CommonJS return the same simulation', () => {
  const context = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../docs/model.js'), 'utf8'), context);
  assert.equal(context.RollModel.csv(), csv());
  assert.equal(context.RollModel.metrics(context.RollModel.rows[0]).cpi, 2);
});

test('same spend, same exposure, fully nested original cohorts', () => {
  assert.deepEqual(rows.map(r => r.id), ['A', 'B', 'C']);
  for (const r of rows) {
    assert.equal(r.spend, 1200);
    assert.equal(r.impressions, 100000);
    const funnel = [r.impressions, r.views, r.clicks, r.installs, r.keepers, r.returns];
    assert.ok(funnel.every((n, i) => Number.isSafeInteger(n) && n > 0 && (!i || n <= funnel[i-1])));
    assert.ok(Object.isFrozen(r));
  }
});

test('A wins installs, B wins attention, C wins first saves and day 7', () => {
  const m = rows.map(metrics);
  assert.deepEqual(m.map(x => x.hook), [.34, .41, .29]);
  assert.deepEqual(m.map(x => x.ctr), [.02, .025, .016]);
  assert.deepEqual(m.map(x => x.cvr), [.30, .20, .25]);
  assert.deepEqual(m.map(x => x.cpi), [2, 2.4, 3]);
  assert.deepEqual(m.map(x => x.activation), [.20, .32, .60]);
  assert.deepEqual(m.map(x => x.cpa), [10, 7.5, 5]);
  assert.deepEqual(m.map(x => x.d7), [.05, .096, .24]);
  assert.deepEqual(m.map(x => x.cpr), [40, 25, 12.5]);
});

test('a tie on cost per keeper can still have three distinct day 7 costs', () => {
  const simulated = scenario(rows, { A: .40, B: .48 });
  assert.deepEqual(simulated.map(r => r.keepers), [240, 240, 240]);
  assert.deepEqual(simulated.map(r => r.returns), [60, 72, 96]);
  assert.deepEqual(simulated.map(r => metrics(r).cpa), [5, 5, 5]);
  assert.deepEqual(simulated[2], rows[2]);
  assert.notEqual(simulated[2], rows[2]);
  assert.deepEqual(scenario(rows), rows);
});

test('all slider positions preserve counts, conditional returns and other cohorts', () => {
  for (const r of rows) {
    for (let pct = 0; pct <= 100; pct++) {
      for (const s of scenario(rows, { [r.id]: pct / 100 })) {
        if (s.id !== r.id) {
          assert.deepEqual(s, rows.find(x => x.id === s.id));
          continue;
        }
        assert.equal(s.keepers, r.installs * pct / 100);
        assert.ok(Math.abs(s.returns - s.keepers * r.returns / r.keepers) <= .5);
        assert.ok(s.returns >= 0 && s.returns <= s.keepers);
        assert.ok(Object.values(metrics(s)).every(x => x === null || Number.isFinite(x)));
      }
    }
  }
  assert.deepEqual(rows.map(r => r.keepers), [120, 160, 240]);
});

test('unsupported inputs never produce an invalid rate or zero-cost winner', () => {
  const zero = scenario(rows, { A: 0 })[0];
  assert.equal(metrics(zero).activation, 0);
  assert.equal(metrics(zero).d7, 0);
  assert.equal(metrics(zero).cpa, null);
  assert.equal(metrics(zero).cpr, null);
  const empty = { spend: 0, impressions: 0, views: 0, clicks: 0, installs: 0, keepers: 0, returns: 0 };
  assert.ok(Object.values(metrics(empty)).every(x => x === null));
  assert.equal(metrics({ ...rows[0], spend: 0 }).cpi, null);
  for (const n of [-.01, 1.01, NaN, Infinity, null, '30']) {
    assert.throws(() => scenario(rows, { B: n }), RangeError);
  }
});

test('CSV labels each row and exports the selected scenario with blank missing costs', () => {
  const output = csv(scenario(rows, { A: 0, C: .5 }));
  const [header, ...lines] = output.trim().split('\r\n').map(line => line.split(','));
  assert.equal(lines.length, 3);
  assert.ok(lines.every(line => line[0] === 'simulated' && line.length === header.length));
  assert.equal(lines[0][header.indexOf('cpa_usd')], '');
  assert.equal(lines[2][header.indexOf('keepers_24h')], '200');
  assert.equal(lines[2][header.indexOf('cpr_usd')], '15');
  assert.doesNotMatch(output, /Infinity|NaN|null|undefined/);
});
