import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { options, param, setBusy, showFieldErrors, toInputDate, toast } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

(async () => {
  await boot({ active: 'tournaments', auth: 'member' });
  const editId = param('edit');
  const [meta, sports] = await Promise.all([getMeta(), getSports()]);

  $('sport').innerHTML = options(sports.map((s) => ({ value: s._id, label: `${s.name} (${s.category})` })), '', 'Select sport');
  $('format').innerHTML = options(meta.formats, 'Knockout');
  $('district').innerHTML = options(meta.districts, 'Dhaka', 'Select district');

  const toggleMode = () => {
    const online = $('mode').value === 'Online';
    document.querySelectorAll('.venue-only').forEach((el) => el.classList.toggle('hide', online));
  };
  $('mode').addEventListener('change', toggleMode);

  if (editId) {
    try {
      const { tournament: t } = await api.get(`/tournaments/${editId}`);
      $('page-title').textContent = 'Edit Tournament';
      $('submit-btn').textContent = 'Save changes';
      $('name').value = t.name;
      $('sport').value = t.sport ? t.sport._id : '';
      $('sport').disabled = true;
      $('format').value = t.format;
      $('entryFee').value = t.entryFee || 0;
      $('prize').value = t.prize || '';
      $('mode').value = t.mode;
      $('slots').value = t.slots;
      $('venue').value = t.mode === 'Online' ? '' : (t.venue || '');
      if (t.district) $('district').value = t.district;
      $('startDate').value = toInputDate(t.startDate);
      $('endDate').value = toInputDate(t.endDate);
      $('registrationDeadline').value = toInputDate(t.registrationDeadline);
      $('description').value = t.description || '';
      $('rules').value = t.rules || '';
      toggleMode();
    } catch (err) {
      toast(err.message, 'error');
    }
  } else {
    const addDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    $('registrationDeadline').value = addDays(10);
    $('startDate').value = addDays(14);
    $('endDate').value = addDays(16);
  }

  const form = $('t-form');
  const btn = $('submit-btn');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showFieldErrors(form, {});
    const fd = new FormData(form);
    if (editId) fd.delete('sport');
    setBusy(btn, true, 'Submitting…');
    try {
      const res = editId
        ? await api.upload(`/tournaments/${editId}`, fd, 'PATCH')
        : await api.upload('/tournaments', fd, 'POST');
      toast(res.message || 'Tournament submitted');
      location.href = '/dashboard.html#tournaments';
    } catch (err) {
      if (err.details) showFieldErrors(form, err.details);
      toast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });
})();
