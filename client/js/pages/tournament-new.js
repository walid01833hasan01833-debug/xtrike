import { api, clearUser, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { fieldError, formObject, openModal, options, param, setBusy, setupLocationField, showFieldErrors, sportOptgroups, toInputDate, toast } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

(async () => {
  let user = await boot({ active: 'tournaments', auth: 'member' });
  const editId = param('edit');
  const [meta, sports] = await Promise.all([getMeta(), getSports()]);

  const ensureHostDetails = () => new Promise((resolve) => {
    if (user.phone && user.district) { resolve(true); return; }
    const html = `
      <form id="host-acc-form" class="stack" novalidate>
        <p class="muted small">Add your phone number and district before hosting a tournament.</p>
        <div class="field">
          <label for="ha-phone">Phone number <span class="req">*</span></label>
          <input class="input" id="ha-phone" name="phone" type="tel" value="${user.phone || ''}" placeholder="017XXXXXXXX" required>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="ha-dist">District <span class="req">*</span></label>
          <select class="select" id="ha-dist" name="district" required>${options(meta.districts, user.district || '', 'Select district')}</select>
          ${fieldError()}
        </div>
      </form>`;
    let done = false;
    const m = openModal({
      title: 'Complete your contact details',
      body: html,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="ha-save">Save &amp; continue</button>`,
      onClose: () => { if (!done) resolve(false); },
    });
    const f = m.el.querySelector('#host-acc-form');
    const b = m.el.querySelector('#ha-save');
    b.addEventListener('click', async () => {
      showFieldErrors(f, {});
      const d = formObject(f);
      const errs = {};
      if (!d.phone || !d.phone.trim()) errs.phone = 'Phone number is required';
      if (!d.district || !d.district.trim()) errs.district = 'District is required';
      if (Object.keys(errs).length) { showFieldErrors(f, errs); return; }
      setBusy(b, true, 'Saving…');
      try {
        const res = await api.patch('/auth/me', d);
        user = res.user;
        clearUser();
        toast('Profile details saved');
        done = true;
        m.close();
        resolve(true);
      } catch (err) {
        if (err.details) showFieldErrors(f, err.details);
        toast(err.message, 'error');
      } finally { setBusy(b, false); }
    });
  });

  $('sport').innerHTML = sportOptgroups(sports, '', 'Select sport / game', '_id');
  $('format').innerHTML = options(meta.formats, 'Knockout');
  setupLocationField({
    countryEl: $('country'),
    regionEl: $('district'),
    regionLabelEl: $('district-label'),
    meta,
    initialCountry: user.country || 'Bangladesh',
    initialRegion: user.district || '',
    required: false,
  });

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
    if (!(await ensureHostDetails())) return;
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
