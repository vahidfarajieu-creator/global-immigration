/* Appointment form: every field is mandatory. Empty or invalid fields turn red with a message,
   and the form is not sent until all are complete. appointment.php repeats the same checks. */
(function () {
  'use strict';
  var form = document.getElementById('appointment-form');
  if (!form) return;
  var names = ['name', 'phone', 'email', 'country', 'age', 'job', 'purpose', 'mode', 'date', 'time', 'message', 'consent'];
  function latin(s) { return s.replace(/[۰-۹٠-٩]/g, function (c) { return c.charCodeAt(0) & 15; }); }
  function valid(k) {
    var el = form.elements[k], v = el.value.trim();
    if (k === 'consent') return el.checked;
    if (k === 'age') return /^\d{2}$/.test(latin(v)) && +latin(v) >= 15;
    if (k === 'phone') return /^\+?[0-9 \-]{8,20}$/.test(latin(v));
    if (k === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (k === 'name' || k === 'job' || k === 'message') return v.length >= 2;
    return v !== '';
  }
  /* The date input is hidden behind the Persian picker, so its button takes focus instead. */
  function control(k) { return (k === 'date' && document.getElementById('date-picker')) || form.elements[k]; }
  function show(k) {
    var ok = valid(k), msg = document.getElementById('err-' + k), c = control(k);
    msg.hidden = ok;
    msg.parentNode.classList.toggle('bad', !ok);
    c.setAttribute('aria-describedby', 'err-' + k);
    if (ok) c.removeAttribute('aria-invalid'); else c.setAttribute('aria-invalid', 'true');
    return ok;
  }
  form.addEventListener('submit', function (e) {
    var bad = names.filter(function (k) { return !show(k); });
    if (!bad.length) return;
    e.preventDefault();
    var c = control(bad[0]);
    c.focus({ preventScroll: true });
    c.scrollIntoView({ block: 'center' });
  });
  /* A red field clears as soon as it is filled in correctly. */
  function recheck(e) {
    var k = e.target.name;
    if (names.indexOf(k) > -1 && !document.getElementById('err-' + k).hidden) show(k);
  }
  form.addEventListener('input', recheck);
  form.addEventListener('change', recheck);
})();
