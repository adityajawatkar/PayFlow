/* PayFlow — local-first data layer. Everything stays in this browser (localStorage). */
(function () {
  'use strict';

  const Pay = (window.Pay = window.Pay || {});
  const DB_KEY = 'payflow.v1';

  Pay.MODES = ['Google Pay', 'PhonePe', 'Paytm', 'Bank', 'Cash', 'Other'];
  Pay.CATEGORIES = ['Food', 'Groceries', 'Transport', 'Bills', 'Shopping', 'Fun', 'Rent', 'Health', 'Other'];

  const pad = (n) => String(n).padStart(2, '0');
  const isoLocal = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  function makeDate(y, m, d) {
    const dt = new Date(+y, +m - 1, +d);
    if (dt.getFullYear() !== +y || dt.getMonth() !== +m - 1 || dt.getDate() !== +d) return null;
    return isoLocal(dt);
  }

  function parseDate(value) {
    if (value instanceof Date) return isNaN(value.getTime()) ? null : isoLocal(value);
    const s = String(value == null ? '' : value).replace(/[\u200b]/g, '').trim();
    if (!s) return null;
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
    if (m) return makeDate(m[1], m[2], m[3]);
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) {
      let a = +m[1], b = +m[2], y = +m[3];
      if (y < 100) y += 2000;
      if (a > 12 && b <= 12) return makeDate(y, b, a); // DD/MM/YYYY
      if (b > 12 && a <= 12) return makeDate(y, a, b); // MM/DD/YYYY
      return makeDate(y, b, a); // India default: DD/MM/YYYY
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : isoLocal(d);
  }

  function toAmount(value) {
    if (value === null || value === undefined) return NaN;
    let t = String(value).trim().replace(/\u20b9/g, '').replace(/,/g, '').replace(/\s/g, '');
    if (!t) return NaN;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    else if (/^-\(.*\)$/.test(t)) { neg = true; t = t.slice(2, -1); }
    if (/dr$/i.test(t)) { neg = true; t = t.replace(/dr$/i, ''); }
    else if (/cr$/i.test(t)) { neg = false; t = t.replace(/cr$/i, ''); }
    const n = Number(t);
    return Number.isFinite(n) ? (neg ? -n : n) : NaN;
  }

  function normalizeMode(mode) {
    const s = String(mode || '').trim();
    if (!s) return 'Other';
    const l = s.toLowerCase();
    if (l.includes('gpay') || l.includes('google pay') || l.includes('google')) return 'Google Pay';
    if (l.includes('phonepe') || l.includes('phone pe')) return 'PhonePe';
    if (l.includes('paytm')) return 'Paytm';
    if (l.includes('bank') || l.includes('account')) return 'Bank';
    if (l.includes('cash')) return 'Cash';
    return s.length <= 24 ? s : 'Other';
  }

  const blank = () => ({
    settings: { myName: 'Rohan', myUpi: 'rohan@ybl', defaultMode: 'Google Pay' },
    transactions: [],
    bills: [],
    requests: []
  });

  function normalizeTx(t) {
    if (!t || typeof t !== 'object') return null;
    const amount = Math.abs(Number(t.amount) || 0);
    if (!amount) return null;
    return {
      id: t.id || Pay.uid('tx'),
      date: parseDate(t.date) || Pay.todayISO(),
      dir: t.dir === 'in' ? 'in' : 'out',
      mode: normalizeMode(t.mode),
      amount: Math.round(amount * 100) / 100,
      category: t.category || 'Other',
      note: t.note || '',
      counterparty: t.counterparty || '',
      createdAt: Number(t.createdAt) || Date.now()
    };
  }

  function normalizeBill(b) {
    if (!b || !Array.isArray(b.people) || !b.people.length) return null;
    const people = b.people
      .map((p) => ({ name: (p && p.name) || 'Person', share: Math.round((Number(p && p.share) || 0) * 100) / 100 }))
      .filter((p) => p.name);
    if (!people.length) return null;
    const total = Math.round((Number(b.total) || 0) * 100) / 100;
    const tip = Math.round((Number(b.tip) || 0) * 100) / 100;
    return {
      id: b.id || Pay.uid('bill'),
      title: b.title || 'Bill',
      date: parseDate(b.date) || Pay.todayISO(),
      total, tip,
      grand: Math.round((total + tip) * 100) / 100,
      custom: !!b.custom,
      people,
      createdAt: Number(b.createdAt) || Date.now()
    };
  }

  function demoData() {
    const day = (n) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      return isoLocal(d);
    };
    const t = (o) => Object.assign({ id: Pay.uid('tx'), createdAt: Date.now() - Math.floor(Math.random() * 1000) }, o);

    return {
      settings: { myName: 'Rohan', myUpi: 'rohan@ybl', defaultMode: 'Google Pay' },
      transactions: [
        t({ id: Pay.uid('tx'), date: day(0), dir: 'out', mode: 'Google Pay', amount: 249, category: 'Food', note: 'Blue Tokai — flat white', counterparty: 'bluetokai@ybl' }),
        t({ id: Pay.uid('tx'), date: day(0), dir: 'in', mode: 'PhonePe', amount: 12500, category: 'Other', note: 'Salary — Acme', counterparty: 'hr@acme' }),
        t({ id: Pay.uid('tx'), date: day(1), dir: 'out', mode: 'Google Pay', amount: 840, category: 'Groceries', note: 'BigBasket order', counterparty: 'bigbasket@ybl' }),
        t({ id: Pay.uid('tx'), date: day(2), dir: 'out', mode: 'PhonePe', amount: 1500, category: 'Bills', note: 'Electricity bill', counterparty: 'MPPCL' }),
        t({ id: Pay.uid('tx'), date: day(3), dir: 'out', mode: 'Google Pay', amount: 620, category: 'Fun', note: "Domino's — 2 pizzas", counterparty: 'dominos@ybl' }),
        t({ id: Pay.uid('tx'), date: day(4), dir: 'in', mode: 'Bank', amount: 500, category: 'Other', note: 'Return on shoes', counterparty: 'Rahul' }),
        t({ id: Pay.uid('tx'), date: day(5), dir: 'out', mode: 'Cash', amount: 300, category: 'Food', note: 'Evening chai', counterparty: '' }),
        t({ id: Pay.uid('tx'), date: day(6), dir: 'out', mode: 'PhonePe', amount: 2200, category: 'Shopping', note: 'Sneakers — Myntra', counterparty: 'myntra@ybl' })
      ],
      bills: [
        {
          id: Pay.uid('bill'), title: 'Friday dinner', date: day(0),
          total: 1600, tip: 100, grand: 1700, custom: false,
          people: [
            { name: 'You', share: 425 },
            { name: 'Rahul', share: 425 },
            { name: 'Priya', share: 425 },
            { name: 'Arjun', share: 425 }
          ],
          createdAt: Date.now() - 1000 * 60 * 60 * 26
        },
        {
          id: Pay.uid('bill'), title: 'Monthly groceries', date: day(4),
          total: 3420, tip: 0, grand: 3420, custom: true,
          people: [
            { name: 'You', share: 1800 },
            { name: 'Priya', share: 1620 }
          ],
          createdAt: Date.now() - 1000 * 60 * 60 * 24 * 5
        }
      ],
      requests: [
        {
          id: Pay.uid('req'), upi: 'rohan@ybl', name: 'Rohan',
          payee: 'Rahul', amount: 500, note: 'Movie tickets',
          status: 'pending', createdAt: Date.now() - 1000 * 60 * 40
        }
      ]
    };
  }

  const db = {
    data: blank(),
    loaded: false,

    load() {
      let raw = null;
      try { raw = localStorage.getItem(DB_KEY); } catch (e) { raw = null; }
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const base = blank();
          base.settings = Object.assign(base.settings, parsed.settings || {});
          base.transactions = Array.isArray(parsed.transactions) ? parsed.transactions.map(normalizeTx).filter(Boolean) : [];
          base.bills = Array.isArray(parsed.bills) ? parsed.bills.map(normalizeBill).filter(Boolean) : [];
          base.requests = Array.isArray(parsed.requests) ? parsed.requests.filter((r) => r && r.id) : [];
          this.data = base;
        } catch (e) {
          console.warn('PayFlow: could not read saved data, starting fresh', e);
          this.data = demoData();
          this.save();
        }
      } else {
        this.data = demoData();
        this.save();
      }
      this.loaded = true;
      return this.data;
    },

    save() {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(this.data));
      } catch (e) {
        console.warn(e);
      }
      document.dispatchEvent(new CustomEvent('paychange'));
    },

    reset(keepSettings) {
      const settings = keepSettings ? this.data.settings : blank().settings;
      this.data = blank();
      this.data.settings = settings || blank().settings;
      this.save();
    },

    replace(data) {
      this.data = normalizeData(data);
      this.save();
    }
  };

  function normalizeData(d) {
    if (!d || typeof d !== 'object') throw new Error('Not a PayFlow backup');
    const base = blank();
    base.settings = Object.assign(base.settings, d.settings || {});
    base.transactions = Array.isArray(d.transactions) ? d.transactions.map(normalizeTx).filter(Boolean) : [];
    base.bills = Array.isArray(d.bills) ? d.bills.map(normalizeBill).filter(Boolean) : [];
    base.requests = Array.isArray(d.requests) ? d.requests.filter((r) => r && r.id && r.amount) : [];
    return base;
  }

  db.load = db.load.bind(db);

  /* ------------------------------ transactions ------------------------------ */

  const tx = {
    add(input) {
      const t = normalizeTx(Object.assign({
        id: Pay.uid('tx'),
        date: Pay.todayISO(),
        dir: 'out',
        mode: db.data.settings.defaultMode || 'Google Pay',
        category: 'Other',
        createdAt: Date.now()
      }, input));
      db.data.transactions.push(t);
      db.save();
      return t;
    },

    addMany(list) {
      if (!Array.isArray(list)) return 0;
      let n = 0;
      for (const item of list) {
        const t = normalizeTx(item);
        if (t) { db.data.transactions.push(t); n++; }
      }
      if (n) db.save();
      return n;
    },

    update(id, patch) {
      const t = db.data.transactions.find((x) => x.id === id);
      if (!t) return null;
      Object.assign(t, normalizeTx(Object.assign({}, t, patch)) || t);
      db.save();
      return t;
    },

    remove(id) {
      const before = db.data.transactions.length;
      db.data.transactions = db.data.transactions.filter((x) => x.id !== id);
      if (db.data.transactions.length !== before) db.save();
    }
  };

  /* -------------------------------- bills ---------------------------------- */

  const bills = {
    add(input) {
      const b = normalizeBill(Object.assign({}, input, { id: Pay.uid('bill'), createdAt: Date.now() }));
      db.data.bills.push(b);
      db.save();
      return b;
    },

    update(id, patch) {
      const b = db.data.bills.find((x) => x.id === id);
      if (!b) return null;
      const merged = normalizeBill(Object.assign({}, b, patch, { id: b.id, createdAt: b.createdAt }));
      if (merged) Object.assign(b, merged);
      db.save();
      return b;
    },

    remove(id) {
      const before = db.data.bills.length;
      db.data.bills = db.data.bills.filter((x) => x.id !== id);
      if (db.data.bills.length !== before) db.save();
    }
  };

  /* ------------------------------ requests ---------------------------------- */

  const requests = {
    add(input) {
      const r = Object.assign({
        id: Pay.uid('req'), status: 'pending', createdAt: Date.now()
      }, input);
      db.data.requests.push(r);
      db.save();
      return r;
    },

    update(id, patch) {
      const r = db.data.requests.find((x) => x.id === id);
      if (!r) return null;
      Object.assign(r, patch);
      db.save();
      return r;
    },

    remove(id) {
      const before = db.data.requests.length;
      db.data.requests = db.data.requests.filter((x) => x.id !== id);
      if (db.data.requests.length !== before) db.save();
    }
  };

  /* ------------------------------- exports ---------------------------------- */

  function csvEscape(value) {
    const s = String(value == null ? '' : value);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function transactionsCsv(rows) {
    const header = ['Date', 'Type', 'Mode', 'Category', 'Counterparty', 'Note', 'Amount (INR)'];
    const lines = [header.join(',')];
    rows.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).forEach((t) => {
      lines.push([
        t.date,
        t.dir === 'out' ? 'Sent' : 'Received',
        t.mode,
        t.category,
        t.counterparty,
        t.note,
        Math.abs(t.amount).toFixed(2)
      ].map(csvEscape).join(','));
    });
    return lines.join('\n');
  }

  /* ---------------------------------- csv ----------------------------------- */

  const csv = {
    parse(text) {
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
      const rows = [];
      let row = [], field = '', inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (inQuotes) {
          if (c === '"') {
            if (text[i + 1] === '"') { field += '"'; i++; }
            else inQuotes = false;
          } else field += c;
        } else if (c === '"') inQuotes = true;
        else if (c === ',') { row.push(field); field = ''; }
        else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
        else if (c === '\r') { /* skip */ }
        else field += c;
      }
      if (field !== '' || row.length) { row.push(field); rows.push(row); }
      return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
    },

    toAmount: toAmount,

    toDate: parseDate,

    detectColumns(headers) {
      const h = headers.map((x) => String(x).toLowerCase());
      const pick = (cands) => {
        let best = -1, bestScore = 0;
        h.forEach((name, i) => {
          let score = 0;
          cands.forEach((c) => { if (name.includes(c)) score += 3; });
          if (score > bestScore) { bestScore = score; best = i; }
        });
        return best;
      };
      return {
        date: pick(['transaction date', 'value date', 'date', 'timestamp', 'posted']),
        amount: pick(['transaction amount', 'amount', 'value', 'amt', 'debit credit']),
        type: pick(['debit/credit', 'dr/cr', 'transaction type', 'type', 'direction']),
        debit: pick(['debit', 'withdrawal', 'paid out', 'dr']),
        credit: pick(['credit', 'deposit', 'received', 'cr']),
        desc: pick(['narration', 'description', 'merchant', 'vendor', 'particulars', 'remarks', 'notes', 'info', 'description/particulars']),
        mode: pick(['mode', 'instrument', 'channel', 'payment method', 'source']),
        name: pick(['counterparty', 'beneficiary', 'payee', 'payer', 'from', 'to', 'name', 'person'])
      };
    },

    importRows(rows, map, opts) {
      opts = opts || {};
      const out = [], skipped = [];
      const start = 1;
      const seen = new Set();
      const header = rows[0] || [];
      const keyOf = (d, amt, dr, desc) => d + '|' + Math.round(Math.abs(amt) * 100) + '|' + dr + '|' + desc;

      if (opts.existing && opts.existing.length) {
        opts.existing.forEach((t) => seen.add(keyOf(t.date, t.amount, t.dir, t.note || '')));
      }

      const cell = (row, key) => {
        const idx = map && map[key];
        if (idx === null || idx === undefined || idx < 0 || idx >= row.length) return '';
        return String(row[idx]).trim();
      };

      rows.slice(start).forEach((row, i) => {
        const line = i + 2;
        let amount = toAmount(cell(row, 'amount'));

        if (map && map.type !== null && map.type !== undefined) {
          const ty = cell(row, 'type').toLowerCase();
          if (!ty) { /* fall back to sign */ }
          else if (/debit|\bdr\b|paid|sent|withdraw|payment/i.test(ty) && !/credit|\bcr\b|received|refund/i.test(ty)) amount = -Math.abs(amount);
          else if (/credit|\bcr\b|received|deposit|refund|return/i.test(ty)) amount = Math.abs(amount);
        } else if (map && map.debit !== null && map.debit !== undefined && map.credit !== null && map.credit !== undefined) {
          const d = cell(row, 'debit'), c = cell(row, 'credit');
          if (d && !c) amount = -Math.abs(toAmount(d) || amount);
          else if (c && !d) amount = Math.abs(toAmount(c) || amount);
        }

        if (!Number.isFinite(amount) || amount === 0) {
          skipped.push({ row: line, reason: 'No valid amount' });
          return;
        }

        const date = parseDate(cell(row, 'date'));
        if (!date) { skipped.push({ row: line, reason: 'Unrecognised date' }); return; }

        const dir = amount < 0 ? 'out' : 'in';
        const desc = cell(row, 'desc') || cell(row, 'name') || 'Imported transaction';
        const key = keyOf(date, amount, dir, desc);
        if (seen.has(key)) { skipped.push({ row: line, reason: 'Already imported or duplicate' }); return; }
        seen.add(key);

        out.push({
          id: Pay.uid('tx'),
          date,
          dir,
          amount: Math.abs(amount),
          mode: normalizeMode(cell(row, 'mode') || db.data.settings.defaultMode),
          category: 'Other',
          note: desc,
          counterparty: cell(row, 'name'),
          createdAt: Date.now()
        });
      });

      return { transactions: out, skipped, header };
    },

    preview(rows, map, limit) {
      limit = limit || 5;
      return rows.slice(1, limit + 1).map((row, i) => {
        const get = (k) => {
          const idx = map && map[k];
          return idx !== null && idx !== undefined && idx >= 0 && idx < row.length ? String(row[idx]).trim() : '';
        };
        return {
          row: i + 2,
          date: get('date'),
          note: get('desc') || get('name'),
          amount: get('amount') + (get('type') ? '  [' + get('type') + ']' : '')
        };
      });
    }
  };

  /* ---------------------------------- api ----------------------------------- */

  Pay.db = db;
  Pay.tx = tx;
  Pay.bills = bills;
  Pay.requests = requests;
  Pay.csv = csv;
  Pay.demoData = demoData;
  Pay.normalizeData = normalizeData;
  Pay.transactionsCsv = transactionsCsv;

  Pay.todayISO = (d) => isoLocal(d || new Date());
  Pay.uid = (prefix) => (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  Pay.parseDate = parseDate;
  Pay.toAmount = toAmount;
  Pay.normalizeMode = normalizeMode;

  Pay.paise = (n) => Math.round((Number(n) || 0) * 100);
  Pay.rupees = (p) => Math.round(p) / 100;
  Pay.money = (n, dp) => Pay.rupees(Pay.paise(n)).toLocaleString('en-IN', {
    minimumFractionDigits: typeof dp === 'number' ? dp : 2,
    maximumFractionDigits: typeof dp === 'number' ? dp : 2
  });
  Pay.inr = (n, dp) => '₹' + Pay.money(n, dp);

  Pay.dateLabel = (iso) => {
    const d = parseDate(iso);
    if (!d) return '';
    const today = isoLocal(new Date());
    const yday = isoLocal(new Date(Date.now() - 864e5));
    if (iso === today) return 'Today';
    if (iso === yday) return 'Yesterday';
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  Pay.fullDate = (iso) => {
    const d = parseDate(iso);
    return d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) : '';
  };

  Pay.monthKey = (iso) => String(iso).slice(0, 7);

  db.load();
})();
