/* PayFlow — UPI payment links and QR (NPCI upi://pay intent) */
(function () {
  'use strict';

  const Pay = (window.Pay = window.Pay || {});

  function build(opts) {
    const amount = Math.max(0, Math.round((Number(opts.amount) || 0) * 100) / 100);
    const parts = [
      ['pa', opts.upi],
      ['pn', opts.name],
      ['am', amount.toFixed(2)],
      ['cu', 'INR']
    ];
    if (opts.note) parts.push(['tn', opts.note]);
    const query = parts
      .filter((p) => p[1] !== undefined && p[1] !== null && String(p[1]) !== '')
      .map(([k, v]) => k + '=' + encodeURIComponent(String(v)))
      .join('&');
    return 'upi://pay?' + query;
  }

  function validateUpi(value) {
    const v = String(value || '').trim();
    if (!v) return 'Enter your UPI ID';
    if (/^\d{10}$/.test(v)) return null;
    if (/^[\w.\-]{2,64}@[\w.\-]{2,64}$/.test(v)) return null;
    return 'That doesn\u2019t look like a UPI ID (e.g. name@bank) or 10-digit mobile number';
  }

  function qrSvg(text) {
    if (typeof qrcode === 'undefined') return '';
    try {
      const qr = qrcode(0, 'M');
      qr.addData(text, 'Byte');
      qr.make();
      return qr.createSvgTag({ cellSize: 4, margin: 6, alt: 'UPI payment QR code' });
    } catch (e) {
      return '';
    }
  }

  async function copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  Pay.upi = {
    build,
    validateUpi,
    qrSvg,
    copy,
    message(opts) {
      const who = opts.payee ? opts.payee + ' \u2014 ' : '';
      return (
        who + 'please pay ' + Pay.inr(opts.amount) + ' for ' + (opts.note || 'your request') +
        ' to ' + opts.upi + '.  ' + build(opts)
      );
    }
  };
})();
