/* Persian (Jalali) date picker for the appointment form. No libraries.
   The real form field keeps a Gregorian YYYY-MM-DD value; visitors see and pick Jalali dates. */
(function () {
  'use strict';
  function div(a, b) { return ~~(a / b); }
  function mod(a, b) { return a - ~~(a / b) * b; }
  var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  function jalCal(jy) {
    var gy = jy + 621, leapJ = -14, jp = BREAKS[0], jm, jump = 0, n, i;
    for (i = 1; i < BREAKS.length; i++) { jm = BREAKS[i]; jump = jm - jp; if (jy < jm) break; leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm; }
    n = jy - jp; leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150, march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    var leap = mod(mod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
    return { leap: leap, gy: gy, march: march };
  }
  function g2d(gy, gm, gd) {
    var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
    return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  }
  function d2g(jdn) {
    var j = 4 * jdn + 139361631; j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    var i = div(mod(j, 1461), 4) * 5 + 308, gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1;
    return [div(j, 1461) - 100100 + div(8 - gm, 6), gm, gd];
  }
  function j2d(jy, jm, jd) { var r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
  function d2j(jdn) {
    var jy = d2g(jdn)[0] - 621, r = jalCal(jy), k = jdn - g2d(r.gy, 3, r.march);
    if (k >= 0) { if (k <= 185) return [jy, 1 + div(k, 31), mod(k, 31) + 1]; k -= 186; }
    else { jy -= 1; k += 179; if (r.leap === 1) k += 1; }
    return [jy, 7 + div(k, 30), mod(k, 30) + 1];
  }
  function monthLen(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29); }

  var MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var WEEK = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  var WEEK_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  function fa(n) { return String(n).replace(/\d/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dow(jdn) { return mod(jdn + 2, 7); } /* 0 = Saturday */
  function isoToJdn(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? g2d(+m[1], +m[2], +m[3]) : null; }
  function jdnToIso(d) { var g = d2g(d); return g[0] + '-' + pad(g[1]) + '-' + pad(g[2]); }
  function label(d) { var j = d2j(d); return WEEK[dow(d)] + ' ' + fa(j[2]) + ' ' + MONTHS[j[1] - 1] + ' ' + fa(j[0]); }

  var input = document.getElementById('date');
  if (!input) return;
  var now = new Date(), today = g2d(now.getFullYear(), now.getMonth() + 1, now.getDate());
  var minJdn = isoToJdn(input.getAttribute('min')) || today;
  var selected = isoToJdn(input.value);

  input.type = 'hidden';
  var wrap = document.createElement('div'); wrap.className = 'jdp';
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'jdp-field'; btn.id = 'date-picker';
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  var lab = document.querySelector('label[for="date"]'); if (lab) lab.setAttribute('for', 'date-picker');
  var pop = document.createElement('div'); pop.className = 'jdp-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'انتخاب تاریخ');
  input.parentNode.insertBefore(wrap, input); wrap.appendChild(input); wrap.appendChild(btn); wrap.appendChild(pop);

  var view = d2j(selected || Math.max(today, minJdn)), vy = view[0], vm = view[1];
  function setText() { btn.innerHTML = '<span>' + (selected ? label(selected) : 'انتخاب تاریخ') + '</span><svg class="jdp-ico" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'; btn.classList.toggle('empty', !selected); }
  function render() {
    var first = j2d(vy, vm, 1), len = monthLen(vy, vm), lead = dow(first), h = '';
    var canPrev = j2d(vy, vm, 1) > minJdn;
    h += '<div class="jdp-head"><button type="button" class="jdp-nav" data-nav="-1" aria-label="ماه قبل"' + (canPrev ? '' : ' disabled') + '>›</button>' +
         '<strong>' + MONTHS[vm - 1] + ' ' + fa(vy) + '</strong><button type="button" class="jdp-nav" data-nav="1" aria-label="ماه بعد">‹</button></div>';
    h += '<div class="jdp-grid">';
    for (var w = 0; w < 7; w++) h += '<span class="jdp-wd' + (w === 6 ? ' fri' : '') + '" title="' + WEEK[w] + '">' + WEEK_SHORT[w] + '</span>';
    for (var b = 0; b < lead; b++) h += '<span></span>';
    for (var d = 1; d <= len; d++) {
      var jdn = first + d - 1, cls = 'jdp-day';
      if (jdn === today) cls += ' today'; if (jdn === selected) cls += ' sel'; if (dow(jdn) === 6) cls += ' fri';
      h += '<button type="button" class="' + cls + '" data-jdn="' + jdn + '"' + (jdn < minJdn ? ' disabled' : '') + ' aria-label="' + label(jdn) + '">' + fa(d) + '</button>';
    }
    h += '</div><div class="jdp-foot"><button type="button" data-act="today">امروز</button><button type="button" data-act="clear">پاک کردن</button></div>';
    pop.innerHTML = h;
  }
  function open() { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); render(); }
  function close() { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  function pick(jdn) { selected = jdn; input.value = jdn ? jdnToIso(jdn) : ''; setText(); close(); btn.focus(); input.dispatchEvent(new Event('change', { bubbles: true })); }
  btn.addEventListener('click', function () { pop.hidden ? open() : close(); });
  pop.addEventListener('click', function (e) {
    e.stopPropagation(); /* the grid is redrawn, so the clicked button may be gone by the time the page sees the click */
    var t = e.target.closest('button'); if (!t || t.disabled) return;
    if (t.dataset.nav) { vm += +t.dataset.nav; if (vm < 1) { vm = 12; vy--; } if (vm > 12) { vm = 1; vy++; } render(); }
    else if (t.dataset.jdn) pick(+t.dataset.jdn);
    else if (t.dataset.act === 'today') { var j = d2j(today); vy = j[0]; vm = j[1]; pick(Math.max(today, minJdn)); }
    else if (t.dataset.act === 'clear') pick(null);
  });
  document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { close(); btn.focus(); } });
  setText();
})();
