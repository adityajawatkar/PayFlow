/* PayFlow — UI */
(function () {
  'use strict';

  const Pay = window.Pay;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const db = Pay.db;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const ui = {
    view: 'home',
    period: 'month',
    tx: { q: '', dir: 'all', mode: 'all' },
    lastRequestId: null
  };

  const ICONS = {
    receipt: '<svg viewBox="0 0 24 24" fill="none"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8h6M9 12h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 12h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none"><circle cx="9" cy="8" r="3.2" stroke="currentColor" stroke-width="1.8"/><path d="M3 19.5c.6-3.2 3-5.2 6-5.2s5.4 2 6 5.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16 5.2a3 3 0 0 1 0 5.7M17.5 14.4c2 .7 3.2 2.4 3.6 5.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 20V4m0 0L7 9m5-5 5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  function emptyState(opts) {
    return `<div class="empty">
      <div class="empty-icon">${opts.icon || ICONS.receipt}</div>
      <h3>${esc(opts.title)}</h3>
      <p>${esc(opts.text)}</p>
      ${opts.button ? `<button type="button" class="btn primary small" data-action="${esc(opts.action || '')}" data-value="${esc(opts.value || '')}">${esc(opts.button)}</button>` : ''}
    </div>`;
  }

  function totals(list) {
    let out = 0, inn = 0;
    for (const t of list) {
      if (t.dir === 'out') out += Pay.paise(t.amount);
      else inn += Pay.paise(t.amount);
    }
    return { out: Pay.rupees(out), in: Pay.rupees(inn), net: Pay.rupees(inn - out) };
  }

  function modeMeta(mode) {
    const m = String(mode || '');
    if (/google|gpay/i.test(m)) return { bg: '#e6f5fb', fg: '#00718b' };
    if (/phonepe/i.test(m)) return { bg: '#f3ecfa', fg: '#5f259f' };
    if (/paytm/i.test(m)) return { bg: '#e9ecf9', fg: '#1f2a8c' };
    if (/cash/i.test(m)) return { bg: '#fdf1e3', fg: '#9a5b12' };
    if (/bank/i.test(m)) return { bg: '#eef1f6', fg: '#334155' };
    return { bg: '#f0f1f6', fg: '#4b5165' };
  }

  function txRow(t) {
    const meta = modeMeta(t.mode);
    const initial = String(t.mode || '?').trim().charAt(0).toUpperCase() || '?';
    const prefix = t.dir === 'out' ? '−' : '+';
    return `<button type="button" class="tx-row" data-tx="${esc(t.id)}">
      <span class="tx-icon" style="background:${meta.bg};color:${meta.fg}">${esc(initial)}</span>
      <span class="tx-main">
        <span class="tx-title">${esc(t.counterparty || t.note || t.mode)}</span>
        <span class="tx-sub">${esc(t.mode)}${t.category && t.category !== 'Other' ? ' · ' + esc(t.category) : ''}${t.note && t.counterparty ? ' · ' + esc(t.note) : ''}</span>
      </span>
      <span class="tx-amount ${t.dir === 'out' ? 'out' : 'in'}">${prefix}${Pay.inr(t.amount)}</span>
    </button>`;
  }

  /* ------------------------------- home ------------------------------- */

  function renderHome() {
    const all = db.data.transactions;
    const rows = ui.period === 'month'
      ? all.filter((t) => Pay.monthKey(t.date) === Pay.monthKey(Pay.todayISO()))
      : all;
    const t = totals(rows);
    const net = t.in - t.out;
    const has = rows.length > 0;

    $('#hero-net').textContent = Pay.inr(Math.abs(net));
    $('#hero-sub').textContent = !has
      ? 'No activity in this period yet'
      : (net >= 0 ? 'Net received' : 'Net spent') + ' · ' + rows.length + (rows.length === 1 ? ' transaction' : ' transactions');
    $('#hero-out').textContent = Pay.inr(t.out);
    $('#hero-in').textContent = Pay.inr(t.in);

    $$('#period-toggle button').forEach((b) => b.classList.toggle('active', b.dataset.period === ui.period));

    const pending = db.data.requests.filter((r) => r.status === 'pending').length;
    $('#pending-banner').innerHTML = pending
      ? `<div class="pending-banner">
          <span class="dot" aria-hidden="true"></span>
          <div><strong>${pending} payment request${pending > 1 ? 's' : ''} waiting</strong><span>Open the Request tab to review or show the QR again.</span></div>
          <button type="button" data-go="request">Review</button>
        </div>`
      : '';

    const recent = all.slice().sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt)).slice(0, 6);
    $('#recent-list').innerHTML = recent.length
      ? recent.map(txRow).join('')
      : emptyState({
          icon: ICONS.wallet,
          title: 'No transactions yet',
          text: 'Add a Google Pay or PhonePe payment, or split your first bill.',
          button: 'Add transaction',
          action: 'add-tx'
        });
  }

  /* ----------------------------- transactions ----------------------------- */

  function filteredTx() {
    const q = ui.tx.q.trim().toLowerCase();
    return db.data.transactions
      .filter((t) => {
        if (ui.tx.dir !== 'all' && t.dir !== ui.tx.dir) return false;
        if (ui.tx.mode !== 'all' && t.mode !== ui.tx.mode) return false;
        if (!q) return true;
        return (t.counterparty + ' ' + t.note + ' ' + t.mode + ' ' + t.category).toLowerCase().indexOf(q) !== -1;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt - a.createdAt));
  }

  function renderTx() {
    const list = filteredTx();

    if (!list.length) {
      const hasFilters = ui.tx.q !== '' || ui.tx.dir !== 'all' || ui.tx.mode !== 'all';
      $('#tx-list').innerHTML = hasFilters
        ? emptyState({
            icon: ICONS.receipt,
            title: 'No matches',
            text: 'Try a different search, or clear the filters.',
            button: 'Clear filters',
            action: 'clear-filters'
          })
        : emptyState({
            icon: ICONS.receipt,
            title: 'No transactions yet',
            text: 'Payments you add or import will show up here, sorted by date.',
            button: 'Add transaction',
            action: 'add-tx'
          });
      return;
    }

    const groups = new Map();
    list.forEach((t) => {
      if (!groups.has(t.date)) groups.set(t.date, []);
      groups.get(t.date).push(t);
    });

    let html = '';
    groups.forEach((items, date) => {
      const out = items.filter((t) => t.dir === 'out').reduce((s, t) => s + Pay.paise(t.amount), 0);
      const inn = items.filter((t) => t.dir === 'in').reduce((s, t) => s + Pay.paise(t.amount), 0);
      let summary = '';
      if (out && inn) summary = Pay.inr(Pay.rupees(out)) + ' sent · ' + Pay.inr(Pay.rupees(inn)) + ' received';
      else if (out) summary = Pay.inr(Pay.rupees(out)) + ' sent';
      else if (inn) summary = Pay.inr(Pay.rupees(inn)) + ' received';

      html += `<div class="tx-group">
        <div class="tx-group-head"><span>${esc(Pay.dateLabel(date))}</span><span>${esc(summary)}</span></div>
        ${items.map(txRow).join('')}
      </div>`;
    });
    $('#tx-list').innerHTML = html;
  }

  /* ------------------------------- bills ------------------------------- */

  function renderBills() {
    const bills = db.data.bills.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    $('#bill-list').innerHTML = bills.length
      ? bills.map((b) => {
          return `<button type="button" class="bill-card" data-bill="${esc(b.id)}">
            <div class="bill-top">
              <div>
                <h3>${esc(b.title)}</h3>
                <p>${esc(Pay.dateLabel(b.date))} · ${b.people.length} ${b.people.length === 1 ? 'person' : 'people'}</p>
              </div>
              <div class="bill-amount">${Pay.inr(b.grand != null ? b.grand : b.total)}</div>
            </div>
            <div class="bill-people">
              ${b.people.map((p) => `<span class="mini">${esc(p.name)}<b>${Pay.inr(p.share)}</b></span>`).join('')}
            </div>
            <div class="bill-foot">
              <span>${Pay.inr(b.total)}${b.tip ? ' + ' + Pay.inr(b.tip) + ' tip' : ''} · ${b.custom ? 'custom split' : 'split equally'}</span>
              <span class="linklike">View</span>
            </div>
          </button>`;
        }).join('')
      : emptyState({
          icon: ICONS.users,
          title: 'No bills yet',
          text: 'Split a dinner, rent or groceries, then record what you paid.',
          button: 'New bill',
          action: 'new-bill'
        });
  }

  function peopleHTML(people, custom) {
    return people.map((p, i) => `<div class="person">
      <span class="person-num">${i + 1}</span>
      <input class="person-name" type="text" value="${esc(p.name)}" placeholder="Name ${i + 1}" aria-label="Person ${i + 1} name">
      ${custom ? `<input class="person-share" type="number" min="0" step="0.01" inputmode="decimal" value="${p.share ? Pay.money(p.share, 2) : ''}" placeholder="0.00" aria-label="Amount for person ${i + 1}">` : ''}
      <button type="button" class="icon-btn small" data-remove="${i}" aria-label="Remove person" ${people.length <= 1 ? 'disabled' : ''}>✕</button>
    </div>`).join('');
  }

  function openBillModal(id) {
    const b = id ? db.data.bills.find((x) => x.id === id) : null;
    let people = b
      ? b.people.map((p) => ({ name: p.name, share: p.share }))
      : [{ name: 'You' }, { name: 'Rahul' }, { name: 'Priya' }, { name: 'Arjun' }];
    let custom = !!(b && b.custom);
    let result = null;

    const body = `
      <form id="bill-form">
        <label class="field"><span>Title</span>
          <input id="b-title" type="text" value="${esc(b ? b.title : 'Dinner with friends')}" placeholder="e.g. Friday dinner" required>
        </label>
        <div class="row2">
          <label class="field"><span>Date</span><input id="b-date" type="date" value="${b ? b.date : Pay.todayISO()}"></label>
          <label class="field"><span>Bill total (₹)</span><input id="b-total" type="number" min="0" step="0.01" inputmode="decimal" value="${b ? Pay.money(b.total, 2) : '1600.00'}"></label>
        </div>
        <label class="field"><span>Tip / extra (₹, optional)</span>
          <input id="b-tip" type="number" min="0" step="0.01" inputmode="decimal" value="${b ? Pay.money(b.tip || 0, 2) : '100.00'}">
        </label>
        <div class="field">
          <span>Split</span>
          <div class="segmented small" id="b-split">
            <button type="button" data-split="equal" class="${!custom ? 'active' : ''}">Equally</button>
            <button type="button" data-split="custom" class="${custom ? 'active' : ''}">Custom</button>
          </div>
        </div>
        <div class="field">
          <span>People</span>
          <div id="b-people" class="people"></div>
          <button type="button" class="btn small ghost" id="b-add-person">+ Add person</button>
        </div>
        <div id="b-preview"></div>
      </form>`;

    const footer = `
      <button type="button" class="btn ghost" data-close="1">Cancel</button>
      ${b ? '<button type="button" class="btn danger-ghost" id="b-delete">Delete</button>' : ''}
      <button type="submit" form="bill-form" class="btn primary" id="bill-save">Save bill</button>`;

    const modal = openModal({ title: b ? 'Edit bill' : 'New bill', body, footer, wide: true });
    const peopleEl = $('#b-people', modal);
    const totalEl = $('#b-total', modal);
    const tipEl = $('#b-tip', modal);
    const previewEl = $('#b-preview', modal);
    const splitEl = $('#b-split', modal);
    const saveBtn = $('#bill-save', modal);
    const form = $('#bill-form', modal);

    function readNames() {
      return $$('.person-name', peopleEl).map((el) => el.value.trim());
    }

    function readShares() {
      return $$('.person-share', peopleEl).map((el) => Number(el.value) || 0);
    }

    function recalc() {
      const names = readNames();
      const total = Number(totalEl.value) || 0;
      const tip = Number(tipEl.value) || 0;
      result = Pay.calc.bill({
        total, tip, names,
        customShares: custom ? readShares() : null
      });
      if (saveBtn) saveBtn.disabled = !result.valid;
      previewEl.innerHTML = `
        <div class="preview-head"><span>Split</span><span>${people.length} ${people.length === 1 ? 'person' : 'people'}</span></div>
        <div class="preview-rows">
          ${result.people.map((p) => `<div class="preview-row"><span>${esc(p.name)}</span><b>${Pay.inr(Pay.rupees(p.share))}</b></div>`).join('')}
        </div>
        <div class="preview-total"><span>Total incl. tip</span><b>${Pay.inr(result.grand)}</b></div>
        <div class="preview-meta">${Pay.inr(result.total)} bill + ${Pay.inr(result.tip)} tip · ${custom ? 'custom shares' : 'split equally'}</div>
        ${custom
          ? (result.valid
            ? '<p class="ok">Shares add up exactly.</p>'
            : `<p class="err">Off by ${Pay.inr(Math.abs(result.diff))} — fix the amounts.</p>`)
          : ''}
      `;
    }

    function renderPeople() {
      peopleEl.innerHTML = peopleHTML(people, custom);
      recalc();
    }

    function setSplit(next) {
      custom = next === 'custom';
      if (custom) {
        const res = Pay.calc.bill({
          total: Number(totalEl.value) || 0,
          tip: Number(tipEl.value) || 0,
          names: readNames()
        });
        people.forEach((p, i) => { p.share = res.people[i] ? res.people[i].share : 0; });
      } else {
        people.forEach((p) => { delete p.share; });
      }
      $$('#b-split button', modal).forEach((b) => b.classList.toggle('active', b.dataset.split === next));
      renderPeople();
    }

    peopleEl.addEventListener('input', (e) => {
      if (e.target.classList.contains('person-name') || e.target.classList.contains('person-share')) recalc();
    });

    peopleEl.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-remove]');
      if (!rm) return;
      if (people.length <= 1) { toast('Keep at least one person', 'error'); return; }
      people.splice(Number(rm.dataset.remove), 1);
      renderPeople();
    });

    $('#b-add-person', modal).addEventListener('click', () => {
      people.push({ name: '', share: custom ? 0 : undefined });
      renderPeople();
      const inputs = $$('.person-name', peopleEl);
      if (inputs.length) inputs[inputs.length - 1].focus();
    });

    splitEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-split]');
      if (!btn) return;
      setSplit(btn.dataset.split);
    });

    form.addEventListener('input', (e) => {
      if (e.target === totalEl || e.target === tipEl) recalc();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const total = Number(totalEl.value) || 0;
      const tip = Number(tipEl.value) || 0;
      const names = readNames().map((n, i) => n || 'Person ' + (i + 1));
      const data = custom
        ? Pay.calc.bill({ total, tip, names, customShares: readShares() })
        : Pay.calc.bill({ total, tip, names });
      if (!data.valid) { toast('Shares must add up exactly', 'error'); return; }
      if (total <= 0) { toast('Enter a bill total', 'error'); return; }

      const payload = {
        title: $('#b-title', modal).value.trim() || 'Bill',
        date: $('#b-date', modal).value || Pay.todayISO(),
        total: data.total,
        tip: data.tip,
        grand: data.grand,
        custom,
        people: data.people.map((p) => ({ name: p.name, share: Pay.rupees(p.share) }))
      };

      if (b) {
        Object.assign(b, payload, { id: b.id, createdAt: b.createdAt });
        db.save();
        closeModal();
        toast('Bill updated');
      } else {
        db.data.bills.push(Object.assign({ id: Pay.uid('bill'), createdAt: Date.now() }, payload));
        db.save();
        closeModal();
        toast('Bill saved');
      }
    });

    const del = $('#b-delete', modal);
    if (del) del.addEventListener('click', () => {
      if (!window.confirm('Delete this bill? Recorded payments are not affected.')) return;
      Pay.bills.remove(b.id);
      closeModal();
      toast('Bill deleted');
    });

    renderPeople();
  }

  function openBillDetail(id) {
    const b = db.data.bills.find((x) => x.id === id);
    if (!b) return;
    const rows = b.people.map((p) => `<div class="preview-row"><span>${esc(p.name)}</span><b>${Pay.inr(p.share)}</b></div>`).join('');
    const body = `
      <div class="detail-hero">
        <p class="detail-label">Bill</p>
        <p class="detail-amount">${Pay.inr(b.grand)}</p>
        <p class="detail-meta">${esc(b.title)} · ${esc(Pay.fullDate(b.date))}</p>
        <p class="detail-meta">${Pay.inr(b.total)} bill${b.tip ? ' + ' + Pay.inr(b.tip) + ' tip' : ''} · ${b.custom ? 'custom shares' : 'split equally'} · ${b.people.length} ${b.people.length === 1 ? 'person' : 'people'}</p>
      </div>
      <div class="preview">
        <div class="preview-head"><span>Who pays what</span><span>${b.people.length} ${b.people.length === 1 ? 'person' : 'people'}</span></div>
        <div class="preview-rows">${rows}</div>
        <div class="preview-total"><span>Total</span><b>${Pay.inr(b.grand)}</b></div>
      </div>`;

    const footer = `
      <button type="button" class="btn ghost" data-close="1">Close</button>
      <button type="button" class="btn" id="bill-copy">Copy summary</button>
      <button type="button" class="btn ghost" id="bill-edit">Edit</button>
      <button type="button" class="btn primary" id="bill-record">Record my payment</button>`;

    openModal({ title: 'Bill details', body, footer, wide: true });

    const editBtn = $('#bill-edit', document.getElementById('modal-root'));
    if (editBtn) editBtn.addEventListener('click', () => { closeModal(); openBillModal(id); });

    $('#bill-copy', document.getElementById('modal-root')).addEventListener('click', async () => {
      const text = [
        b.title + ' — ' + Pay.fullDate(b.date),
        ...b.people.map((p) => p.name + ': ' + Pay.inr(p.share)),
        'Total: ' + Pay.inr(b.grand) + (b.tip ? ' (incl. ' + Pay.inr(b.tip) + ' tip)' : '')
      ].join('\n');
      const ok = await Pay.upi.copy(text);
      toast(ok ? 'Summary copied' : 'Copy failed — select the text manually', ok ? 'success' : 'error');
    });

    $('#bill-record', document.getElementById('modal-root')).addEventListener('click', () => {
      Pay.tx.add({
        date: b.date,
        dir: 'out',
        mode: db.data.settings.defaultMode,
        category: 'Bills',
        amount: b.grand,
        counterparty: b.title,
        note: 'Split bill: ' + b.people.map((p) => p.name).join(', ')
      });
      closeModal();
      toast('Payment recorded: ' + Pay.inr(b.grand));
    });
  }

  /* ----------------------------- transactions modal ----------------------------- */

  function openTxModal(id) {
    const t = id ? db.data.transactions.find((x) => x.id === id) : null;
    const isEdit = !!t;
    let dir = t ? t.dir : 'out';

    const modes = Array.from(new Set([...Pay.MODES, ...db.data.transactions.map((x) => x.mode)]));
    const cats = Array.from(new Set([...Pay.CATEGORIES, ...db.data.transactions.map((x) => x.category)]));

    const body = `
      <form id="tx-form">
        <div class="field">
          <span>Payment direction</span>
          <div class="segmented" id="f-dir">
            <button type="button" data-dir="out" class="${dir === 'out' ? 'active' : ''}">I paid</button>
            <button type="button" data-dir="in" class="${dir === 'in' ? 'active' : ''}">I received</button>
          </div>
        </div>
        <div class="row2">
          <label class="field"><span>Date</span><input id="f-date" type="date" value="${t ? t.date : Pay.todayISO()}" required></label>
          <label class="field"><span>Amount (₹)</span><input id="f-amount" type="number" min="0.01" step="0.01" inputmode="decimal" value="${t ? t.amount : ''}" placeholder="0.00" required></label>
        </div>
        <div class="row2">
          <label class="field"><span>Mode</span>
            <select id="f-mode" class="select">${modes.map((m) => `<option value="${esc(m)}"${t && t.mode === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select>
          </label>
          <label class="field"><span>Category</span>
            <select id="f-category" class="select">${cats.map((c) => `<option value="${esc(c)}"${t && t.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
          </label>
        </div>
        <label class="field"><span>Name / UPI ID</span><input id="f-counterparty" type="text" value="${esc(t ? t.counterparty : '')}" placeholder="Rahul or rahul@ybl" autocomplete="off"></label>
        <label class="field"><span>Note</span><input id="f-note" type="text" value="${esc(t ? t.note : '')}" placeholder="What was it for?" autocomplete="off"></label>
      </form>`;

    const footer = `
      <button type="button" class="btn ghost" data-close="1">Cancel</button>
      ${isEdit ? '<button type="button" class="btn danger-ghost" id="tx-delete">Delete</button>' : ''}
      <button type="submit" form="tx-form" class="btn primary">${isEdit ? 'Save changes' : 'Add transaction'}</button>`;

    const modal = openModal({ title: isEdit ? 'Edit transaction' : 'Add transaction', body, footer });
    const formEl = $('#tx-form', modal);

    function setDir(next) {
      dir = next;
      $$('#f-dir button', modal).forEach((b) => b.classList.toggle('active', b.dataset.dir === next));
    }
    $$('#f-dir button', modal).forEach((b) => b.addEventListener('click', () => setDir(b.dataset.dir)));

    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = Number($('#f-amount', modal).value);
      if (!Number.isFinite(amount) || amount <= 0) { toast('Enter an amount greater than zero', 'error'); return; }
      const payload = {
        date: $('#f-date', modal).value || Pay.todayISO(),
        dir,
        mode: $('#f-mode', modal).value,
        category: $('#f-category', modal).value,
        counterparty: $('#f-counterparty', modal).value.trim(),
        note: $('#f-note', modal).value.trim(),
        amount: Math.round(amount * 100) / 100
      };
      if (isEdit) {
        Pay.tx.update(t.id, payload);
        closeModal();
        toast('Transaction updated');
      } else {
        Pay.tx.add(payload);
        closeModal();
        toast('Transaction added');
      }
    });

    const del = $('#tx-delete', modal);
    if (del) del.addEventListener('click', () => {
      if (!window.confirm('Delete this transaction?')) return;
      Pay.tx.remove(t.id);
      closeModal();
      toast('Transaction deleted');
    });
  }

  /* ------------------------------ requests ------------------------------ */

  function requestUri(r) {
    return Pay.upi.build({ upi: r.upi, name: r.name, amount: r.amount, note: r.note });
  }

  function renderRequestResult() {
    const el = $('#request-result');
    if (!ui.lastRequestId) { el.innerHTML = ''; return; }
    const r = db.data.requests.find((x) => x.id === ui.lastRequestId);
    if (!r) { el.innerHTML = ''; return; }

    const uri = requestUri(r);
    const qr = Pay.upi.qrSvg(uri);
    const msg = Pay.upi.message({ upi: r.upi, name: r.name, amount: r.amount, note: r.note, payee: r.payee });

    el.innerHTML = `
      <div class="qr-card">
        <p class="qr-amount">${Pay.inr(r.amount)}</p>
        <p class="qr-upi">${esc(r.upi)}</p>
        <div class="qr-wrap">${qr || '<p class="hint">QR unavailable in this browser.</p>'}</div>
        <p class="qr-hint">${r.payee ? 'Show this to ' + esc(r.payee) + ' — they scan it and pay you.' : 'Show this to the person — they scan it and pay you.'}</p>
        <div class="link-box">${esc(uri)}</div>
        <div class="btn-row">
          <button type="button" class="btn primary small" data-copy-link="${esc(r.id)}">Copy link</button>
          <button type="button" class="btn small ghost" data-copy-msg="${esc(r.id)}">Copy message</button>
          <button type="button" class="btn small ghost" data-share="${esc(r.id)}">Share</button>
        </div>
        <p class="hint" style="margin:12px 0 0">This is a link they open to pay you. It is not a push notification.</p>
      </div>`;

    el._message = msg;
    el._uri = uri;
  }

  function renderRequests() {
    const list = db.data.requests.slice().sort((a, b) => b.createdAt - a.createdAt);
    $('#request-list').innerHTML = list.length
      ? list.map((r) => `<div class="card req-card">
          <div class="req-top">
            <div>
              <div class="req-amount">${Pay.inr(r.amount)}</div>
              <div class="req-meta">receive at ${esc(r.upi)}</div>
            </div>
            <span class="pill ${r.status}">${esc(r.status)}</span>
          </div>
          ${r.note ? `<div class="req-note">${esc(r.note)}</div>` : ''}
          <div class="req-foot">
            <span>${esc(new Date(r.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}</span>
            <span>${r.status === 'pending' ? 'Waiting for payment' : r.status === 'paid' ? 'Marked as received' : 'Cancelled'}</span>
          </div>
          <div class="req-actions">
            <button type="button" class="btn small" data-req-show="${esc(r.id)}">QR &amp; link</button>
            ${r.status === 'pending' ? `<button type="button" class="btn small ghost" data-req-paid="${esc(r.id)}">Mark paid</button>` : ''}
            ${r.status !== 'cancelled' ? `<button type="button" class="btn small ghost" data-req-cancel="${esc(r.id)}">Cancel</button>` : ''}
          </div>
        </div>`).join('')
      : emptyState({
          icon: ICONS.down,
          title: 'No requests yet',
          text: 'Create a payment link and share it with whoever owes you money.',
          button: 'Create a request',
          action: 'goto',
          value: 'request'
        });
  }

  function generateRequest() {
    const upi = $('#r-upi').value.trim();
    const amount = Number($('#r-amount').value);
    const payee = $('#r-payee').value.trim();
    const note = $('#r-note').value.trim();

    const invalid = Pay.upi.validateUpi(upi);
    if (invalid) { toast(invalid, 'error'); $('#r-upi').focus(); return; }
    if (!Number.isFinite(amount) || amount <= 0) { toast('Enter an amount greater than zero', 'error'); $('#r-amount').focus(); return; }

    const r = Pay.requests.add({
      upi,
      name: db.data.settings.myName || 'You',
      payee,
      amount: Math.round(amount * 100) / 100,
      note
    });
    ui.lastRequestId = r.id;
    renderRequestResult();
    toast('Payment link created');
    $('#request-result').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* -------------------------------- settings -------------------------------- */

  function download(filename, text, type) {
    const blob = new Blob([text], { type: (type || 'text/plain') + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function openSettings() {
    const s = db.data.settings;
    const body = `
      <label class="field"><span>Your name</span>
        <input id="s-name" type="text" value="${esc(s.myName)}" placeholder="Shown on UPI links" autocomplete="off">
      </label>
      <label class="field"><span>Your UPI ID</span>
        <input id="s-upi" type="text" value="${esc(s.myUpi)}" placeholder="you@bank" autocomplete="off">
      </label>
      <label class="field"><span>Default payment mode</span>
        <select id="s-mode" class="select">
          ${Pay.MODES.map((m) => `<option value="${esc(m)}"${s.defaultMode === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}
        </select>
      </label>
      <div class="field">
        <span>Data</span>
        <div class="btn-row">
          <button type="button" class="btn small ghost" id="s-export">Export backup</button>
          <button type="button" class="btn small ghost" id="s-export-csv">Export CSV</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn small ghost" id="s-import">Import backup</button>
          <button type="button" class="btn small ghost" id="s-demo">Load demo data</button>
        </div>
        <input type="file" id="s-import-file" accept="application/json,.json" hidden>
      </div>
      <p class="hint">Your first run includes sample transactions so you can see how it works. Everything is stored in this browser only — export a backup before clearing data or switching devices.</p>
      <div class="field">
        <span>Danger zone</span>
        <button type="button" class="btn small danger-ghost" id="s-clear">Clear all data</button>
      </div>`;

    const footer = `
      <button type="button" class="btn ghost" data-close="1">Cancel</button>
      <button type="button" class="btn primary" id="s-save">Save settings</button>`;

    openModal({ title: 'Settings', body, footer, wide: true });
    const modal = document.getElementById('modal-root');

    $('#s-save', modal).addEventListener('click', () => {
      const myUpi = $('#s-upi', modal).value.trim();
      const bad = Pay.upi.validateUpi(myUpi);
      if (bad && myUpi) { toast(bad, 'error'); $('#s-upi', modal).focus(); return; }
      db.data.settings.myName = $('#s-name', modal).value.trim() || 'You';
      db.data.settings.myUpi = myUpi;
      db.data.settings.defaultMode = $('#s-mode', modal).value;
      db.save();
      closeModal();
      $('#r-upi').value = db.data.settings.myUpi || '';
      toast('Settings saved');
    });

    $('#s-export', modal).addEventListener('click', () => {
      download('payflow-backup-' + Pay.todayISO() + '.json', JSON.stringify(db.data, null, 2), 'application/json');
      toast('Backup downloaded');
    });

    $('#s-export-csv', modal).addEventListener('click', () => {
      download('payflow-transactions-' + Pay.todayISO() + '.csv', Pay.transactionsCsv(db.data.transactions), 'text/csv');
      toast('CSV downloaded');
    });

    $('#s-import', modal).addEventListener('click', () => $('#s-import-file', modal).click());

    $('#s-import-file', modal).addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          Pay.normalizeData(data);
          if (!window.confirm('Replace all current data with this backup?')) return;
          db.replace(data);
          ui.lastRequestId = null;
          closeModal();
          toast('Backup imported');
        } catch (err) {
          toast('That file is not a valid PayFlow backup', 'error');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    $('#s-demo', modal).addEventListener('click', () => {
      if (!window.confirm('Load demo data? Your current data will be replaced.')) return;
      db.replace(Pay.demoData());
      ui.lastRequestId = null;
      closeModal();
      toast('Demo data loaded');
    });

    $('#s-clear', modal).addEventListener('click', () => {
      if (!window.confirm('Clear all transactions, bills and requests? Settings stay. This cannot be undone.')) return;
      db.reset(true);
      ui.lastRequestId = null;
      ui.tx = { q: '', dir: 'all', mode: 'all' };
      closeModal();
      toast('All data cleared');
    });
  }

  /* ---------------------------------- csv ---------------------------------- */

  function handleCsvFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const rows = Pay.csv.parse(String(reader.result || ''));
      if (rows.length < 2) { toast('That file needs a header row and at least one transaction', 'error'); return; }
      showCsvMapper(rows, Pay.csv.detectColumns(rows[0]));
    };
    reader.onerror = () => toast('Could not read that file', 'error');
    reader.readAsText(file);
  }

  function showCsvMapper(rows, initialMap) {
    const headers = rows[0];
    const map = {
      date: initialMap.date,
      amount: initialMap.amount,
      type: initialMap.type,
      debit: initialMap.debit,
      credit: initialMap.credit,
      desc: initialMap.desc,
      mode: initialMap.mode,
      name: initialMap.name
    };

    const fields = [
      ['date', 'Date', 'Required'],
      ['amount', 'Amount', 'Required'],
      ['type', 'Type (Debit / Credit)', 'Optional — used if amount is unsigned'],
      ['debit', 'Debit column', 'Optional'],
      ['credit', 'Credit column', 'Optional'],
      ['desc', 'Description / merchant', 'Becomes the note'],
      ['mode', 'Payment mode', 'Optional'],
      ['name', 'Name / UPI ID', 'Optional']
    ];

    const body = `
      <p class="hint" style="margin:0">${rows.length - 1} data rows. Match the columns below — the app handles ₹ symbols, commas and DD/MM/YYYY dates.</p>
      ${fields.map(([key, label, help]) => `<label class="field">
        <span>${esc(label)} <span class="optional">${esc(help)}</span></span>
        <select data-map="${key}" class="select">
          <option value="">— None —</option>
          ${headers.map((h, i) => `<option value="${i}"${map[key] === i ? ' selected' : ''}>${esc(i + 1 + '. ' + (h || 'Column ' + (i + 1)))}</option>`).join('')}
        </select>
      </label>`).join('')}
      <div id="csv-preview"></div>`;

    const footer = `
      <button type="button" class="btn ghost" data-close="1">Cancel</button>
      <button type="button" class="btn primary" id="csv-confirm">Import</button>`;

    openModal({ title: 'Import CSV', body, footer, wide: true });
    const modal = document.getElementById('modal-root');

    function currentMap() {
      const m = {};
      $$('[data-map]', modal).forEach((sel) => {
        m[sel.dataset.map] = sel.value ? Number(sel.value) : null;
      });
      return m;
    }

    function refresh() {
      const m = currentMap();
      const res = Pay.csv.importRows(rows, m, { skipDuplicates: true, existing: db.data.transactions });
      $('#csv-preview', modal).innerHTML = `
        <div class="preview">
          <div class="preview-head"><span>Preview</span><span>${res.transactions.length} ready · ${res.skipped.length} skipped</span></div>
          ${res.transactions.length
            ? res.transactions.slice(0, 5).map((t) => `<div class="preview-row"><span>${esc(Pay.dateLabel(t.date))}${t.counterparty ? ' · ' + esc(t.counterparty) : ''}</span><b>${t.dir === 'out' ? '−' : '+'}${Pay.inr(t.amount)}</b></div>`).join('')
            : '<p class="err">Nothing to import yet — map the Date and Amount columns.</p>'}
          ${res.skipped.length ? `<p class="hint">Skipped: ${esc(res.skipped.slice(0, 3).map((s) => 'row ' + s.row).join(', '))}${res.skipped.length > 3 ? '…' : ''}</p>` : ''}
        </div>`;
      return res;
    }

    $$('[data-map]', modal).forEach((sel) => sel.addEventListener('change', refresh));
    refresh();

    $('#csv-confirm', modal).addEventListener('click', () => {
      const m = currentMap();
      if (m.amount === null || m.amount === undefined || m.amount < 0) { toast('Map an amount column first', 'error'); return; }
      if (m.date === null || m.date === undefined || m.date < 0) { toast('Map a date column first', 'error'); return; }
      const res = Pay.csv.importRows(rows, m, { skipDuplicates: true, existing: db.data.transactions });
      if (!res.transactions.length) {
        toast(res.skipped.length ? 'Nothing new to import — those rows already exist' : 'Nothing to import — check the preview', 'error');
        return;
      }
      Pay.tx.addMany(res.transactions);
      closeModal();
      toast(`Imported ${res.transactions.length} transaction${res.transactions.length === 1 ? '' : 's'}` + (res.skipped.length ? ` · ${res.skipped.length} skipped` : ''));
    });
  }

  /* -------------------------------- views -------------------------------- */

  function showView(name) {
    ui.view = name;
    $$('.view').forEach((v) => v.classList.toggle('hidden', v.id !== 'view-' + name));
    $$('.tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'request' && !$('#r-upi').value) $('#r-upi').value = db.data.settings.myUpi || '';
    renderAll();
  }

  function renderAll() {
    renderHome();
    renderTx();
    renderBills();
    renderRequests();
    renderRequestResult();
  }

  /* --------------------------------- init --------------------------------- */

  function init() {
    $('#today-label').textContent = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });

    const modes = Array.from(new Set([...Pay.MODES, ...db.data.transactions.map((t) => t.mode)]));
    $('#tx-mode').innerHTML = '<option value="all">All modes</option>' +
      modes.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');

    if (!$('#csv-file')) {
      const f = document.createElement('input');
      f.type = 'file';
      f.id = 'csv-file';
      f.accept = '.csv,text/csv';
      f.hidden = true;
      f.addEventListener('change', () => { if (f.files && f.files[0]) handleCsvFile(f.files[0]); });
      document.body.appendChild(f);
    }

    $('#r-upi').value = db.data.settings.myUpi || '';

    document.addEventListener('paychange', renderAll);

    $$('.tabbar button').forEach((btn) => btn.addEventListener('click', () => showView(btn.dataset.view)));

    $('#btn-add').addEventListener('click', () => openTxModal());
    $('#btn-settings').addEventListener('click', openSettings);
    $('#btn-new-tx').addEventListener('click', () => openTxModal());
    $('#btn-all-tx').addEventListener('click', () => showView('transactions'));
    $('#btn-new-bill').addEventListener('click', () => openBillModal());
    $('#qa-bill').addEventListener('click', () => openBillModal());
    $('#qa-request').addEventListener('click', () => showView('request'));
    $('#btn-import-csv').addEventListener('click', () => $('#csv-file').click());
    $('#btn-export-csv').addEventListener('click', () => {
      download('payflow-transactions-' + Pay.todayISO() + '.csv', Pay.transactionsCsv(db.data.transactions), 'text/csv');
      toast('CSV downloaded');
    });
    $('#btn-export-json').addEventListener('click', () => {
      download('payflow-backup-' + Pay.todayISO() + '.json', JSON.stringify(db.data, null, 2), 'application/json');
      toast('Backup downloaded');
    });
    $('#btn-clear-requests').addEventListener('click', () => {
      if (!db.data.requests.length) { toast('No requests to clear', 'error'); return; }
      if (!window.confirm('Clear all saved requests?')) return;
      db.data.requests = [];
      db.save();
      ui.lastRequestId = null;
      toast('Requests cleared');
    });

    $$('#period-toggle button').forEach((btn) => btn.addEventListener('click', () => {
      ui.period = btn.dataset.period;
      renderHome();
    }));

    $('#tx-search').addEventListener('input', (e) => {
      ui.tx.q = e.target.value;
      renderTx();
    });

    $$('#dir-chips button').forEach((btn) => btn.addEventListener('click', () => {
      ui.tx.dir = btn.dataset.dir;
      $$('#dir-chips button').forEach((b) => b.classList.toggle('active', b === btn));
      renderTx();
    }));

    $('#tx-mode').addEventListener('change', (e) => {
      ui.tx.mode = e.target.value;
      renderTx();
    });

    $('#recent-list').addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) { showView(go.dataset.go); return; }
      const add = e.target.closest('[data-action="add-tx"]');
      if (add) { openTxModal(); return; }
      const row = e.target.closest('[data-tx]');
      if (row) openTxModal(row.dataset.tx);
    });

    $('#tx-list').addEventListener('click', (e) => {
      const add = e.target.closest('[data-action="add-tx"]');
      if (add) { openTxModal(); return; }
      const clear = e.target.closest('[data-action="clear-filters"]');
      if (clear) {
        ui.tx = { q: '', dir: 'all', mode: 'all' };
        $('#tx-search').value = '';
        $('#tx-mode').value = 'all';
        $$('#dir-chips button').forEach((b) => b.classList.toggle('active', b.dataset.dir === 'all'));
        renderTx();
        return;
      }
      const row = e.target.closest('[data-tx]');
      if (row) openTxModal(row.dataset.tx);
    });

    $('#bill-list').addEventListener('click', (e) => {
      const add = e.target.closest('[data-action="new-bill"]');
      if (add) { openBillModal(); return; }
      const card = e.target.closest('[data-bill]');
      if (card) openBillDetail(card.dataset.bill);
    });

    $('#request-list').addEventListener('click', async (e) => {
      const goto = e.target.closest('[data-action="goto"]');
      if (goto) { showView(goto.dataset.value); return; }
      const show = e.target.closest('[data-req-show]');
      if (show) {
        ui.lastRequestId = show.dataset.reqShow;
        renderRequestResult();
        showView('request');
        $('#request-result').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const paid = e.target.closest('[data-req-paid]');
      if (paid) {
        Pay.requests.update(paid.dataset.reqPaid, { status: 'paid' });
        if (ui.lastRequestId === paid.dataset.reqPaid) renderRequestResult();
        toast('Marked as paid');
        return;
      }
      const cancel = e.target.closest('[data-req-cancel]');
      if (cancel) {
        if (!window.confirm('Cancel this request?')) return;
        Pay.requests.update(cancel.dataset.reqCancel, { status: 'cancelled' });
        if (ui.lastRequestId === cancel.dataset.reqCancel) renderRequestResult();
        toast('Request cancelled');
      }
    });

    $('#request-form').addEventListener('submit', (e) => {
      e.preventDefault();
      generateRequest();
    });

    $('#request-result').addEventListener('click', async (e) => {
      const link = e.target.closest('[data-copy-link]');
      if (link) {
        const r = db.data.requests.find((x) => x.id === link.dataset.copyLink);
        if (!r) return;
        const ok = await Pay.upi.copy(requestUri(r));
        toast(ok ? 'UPI link copied' : 'Copy failed', ok ? 'success' : 'error');
        return;
      }
      const msg = e.target.closest('[data-copy-msg]');
      if (msg) {
        const r = db.data.requests.find((x) => x.id === msg.dataset.copyMsg);
        if (!r) return;
        const ok = await Pay.upi.copy(Pay.upi.message({ upi: r.upi, name: r.name, amount: r.amount, note: r.note, payee: r.payee }));
        toast(ok ? 'Message copied' : 'Copy failed', ok ? 'success' : 'error');
        return;
      }
      const share = e.target.closest('[data-share]');
      if (share) {
        const r = db.data.requests.find((x) => x.id === share.dataset.share);
        if (!r) return;
        const text = Pay.upi.message({ upi: r.upi, name: r.name, amount: r.amount, note: r.note, payee: r.payee }) + '\n' + requestUri(r);
        if (navigator.share) {
          try { await navigator.share({ text, title: 'UPI payment request' }); }
          catch (err) { /* user cancelled */ }
        } else {
          const ok = await Pay.upi.copy(text);
          toast(ok ? 'Share text copied — paste it anywhere' : 'Copy failed', ok ? 'success' : 'error');
        }
      }
    });

    $('#modal-root').addEventListener('click', (e) => {
      const backdrop = e.currentTarget.querySelector('.modal-backdrop');
      if (e.target === backdrop || e.target.hasAttribute('data-close')) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    renderAll();
  }

  function openModal(opts) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" data-close="1">
        <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
          <div class="modal-head">
            <h2>${esc(opts.title)}</h2>
            <button type="button" class="icon-btn small" data-close="1" aria-label="Close">✕</button>
          </div>
          <div class="modal-body">${opts.body}</div>
          ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ''}
        </div>
      </div>`;
    document.body.classList.add('modal-open');
    document.body.style.overflow = 'hidden';
    const modal = root.querySelector('.modal');
    const first = modal.querySelector('input, select, textarea');
    if (first) setTimeout(() => first.focus(), 40);
    if (typeof opts.onMount === 'function') opts.onMount(modal);
    return modal;
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    document.body.style.overflow = '';
  }

  let toastTimer = null;
  function toast(msg, type) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = 'toast show' + (type === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 2800);
  }

  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
