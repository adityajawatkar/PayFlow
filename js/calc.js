/* PayFlow — bill splitting maths (integer paise, so it never drifts) */
(function () {
  'use strict';

  const Pay = (window.Pay = window.Pay || {});

  // Split a total (in paise) into n shares that add back up exactly.
  // Leftover paise go to the first people, so no one is charged a paise extra.
  function splitPaisa(totalPaisa, count) {
    const n = Math.max(1, Math.floor(Number(count) || 1));
    const total = Math.round(Number(totalPaisa) || 0);
    const base = Math.floor(total / n);
    const shares = new Array(n).fill(base);
    let remainder = total - base * n;
    for (let i = 0; i < remainder && i < n; i++) shares[i] += 1;
    return shares;
  }

  const bill = (opts) => {
    const totalP = Pay.paise(opts.total);
    const tipP = Pay.paise(opts.tip);
    const grandP = totalP + tipP;
    const names = (opts.names || []).map((n) => String(n == null ? '' : n).trim());
    const custom = opts.customShares != null;

    const people = names.map((raw, i) => ({
      name: raw || 'Person ' + (i + 1),
      share: custom ? Pay.paise(opts.customShares[i]) : 0
    }));

    let diffP = 0;
    let valid = false;

    if (custom) {
      diffP = grandP - people.reduce((sum, p) => sum + p.share, 0);
      valid = diffP === 0;
    } else {
      const shares = splitPaisa(grandP, people.length);
      people.forEach((p, i) => { p.share = shares[i]; });
      valid = people.reduce((s, p) => s + p.share, 0) === grandP;
    }

    return {
      totalP,
      tipP,
      grandP,
      total: Pay.rupees(totalP),
      tip: Pay.rupees(tipP),
      grand: Pay.rupees(grandP),
      people,
      diffP,
      diff: Pay.rupees(diffP),
      valid,
      custom
    };
  };

  Pay.calc = {
    splitPaisa,
    split(rupees, count) {
      return splitPaisa(Pay.paise(rupees), count).map((p) => Pay.rupees(p));
    },
    bill
  };
})();
