/* Rollpick. All cohorts and spend are fictional. No data is collected. */
(function () {
  'use strict';

  // Same spend and feed exposure. Each step counts a subset of the previous step.
  // A keeper is a first save within 24 hours. A return is another save on day 7.
  const rows = Object.freeze([
    { id: 'A', spend: 1200, impressions: 100000, views: 34000, clicks: 2000, installs: 600, keepers: 120, returns: 30 },
    { id: 'B', spend: 1200, impressions: 100000, views: 41000, clicks: 2500, installs: 500, keepers: 160, returns: 48 },
    { id: 'C', spend: 1200, impressions: 100000, views: 29000, clicks: 1600, installs: 400, keepers: 240, returns: 96 }
  ].map(Object.freeze));

  function ratio(n, d) {
    if (!Number.isFinite(n) || !Number.isFinite(d) || n < 0 || d <= 0) return null;
    const value = n / d;
    return Number.isFinite(value) ? value : null;
  }

  // Rates are fractions. Unknown costs must never rank as free.
  function metrics({ spend, impressions, views, clicks, installs, keepers, returns }) {
    const cost = count => spend > 0 ? ratio(spend, count) : null;
    return {
      hook: ratio(views, impressions),
      ctr: ratio(clicks, impressions),
      cvr: ratio(installs, clicks),
      cpi: cost(installs),
      activation: ratio(keepers, installs),
      cpa: cost(keepers),
      d7: ratio(returns, installs),
      cpr: cost(returns)
    };
  }

  // Start from the baseline on each pass. Preserve P(return | keeper) per ad,
  // rounding the resulting headcounts to the nearest person.
  function scenario(base = rows, overrides = {}) {
    return base.map(row => {
      if (!Object.hasOwn(overrides, row.id)) return { ...row };
      const rate = overrides[row.id];
      if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
        throw new RangeError('Activation must be a fraction between 0 and 1.');
      }
      const keepers = Math.round(row.installs * rate);
      const returns = row.keepers ? Math.round(keepers * row.returns / row.keepers) : 0;
      return { ...row, keepers, returns };
    });
  }

  // Rate columns use the same fractional units as metrics(). Nulls export blank.
  function csv(cohorts = rows) {
    const header = 'data_type,creative_id,spend_usd,impressions,views_3s,clicks,installs,keepers_24h,returns_d7,hook_rate,ctr,cvr,cpi_usd,activation_rate,cpa_usd,d7_per_install,cpr_usd';
    const lines = cohorts.map(r => {
      const m = metrics(r);
      return ['simulated', r.id, r.spend, r.impressions, r.views, r.clicks, r.installs, r.keepers, r.returns,
        m.hook, m.ctr, m.cvr, m.cpi, m.activation, m.cpa, m.d7, m.cpr].join(',');
    });
    return [header, ...lines, ''].join('\r\n');
  }

  const model = Object.freeze({ rows, metrics, scenario, csv });
  if (typeof module !== 'undefined' && module.exports) module.exports = model;
  else globalThis.RollModel = model;
})();
