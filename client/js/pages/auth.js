import { api, clearUser, getMeta, getUser } from '../lib/api.js';
import { GOOGLE_CLIENT_ID } from '../lib/config.js';
import { boot } from '../lib/layout.js';
import { avatar, esc, fieldError, formObject, icon, openModal, options, param, refreshIcons, setBusy, setupLocationField, showFieldErrors, toast } from '../lib/ui.js';

const isRegister = !!document.getElementById('register-form');

function showTransitionLoader(title = 'Signing you in…', subtitle = 'Preparing your XTRIKE dashboard') {
  document.querySelector('.page-transition')?.remove();
  const el = document.createElement('div');
  el.className = 'page-transition';
  el.innerHTML = `<div class="spinner-xl" aria-hidden="true"></div><h3 style="font-size:1.25rem">${esc(title)}</h3><p class="small muted">${esc(subtitle)}</p>`;
  document.body.appendChild(el);
}

function openGooglePasswordModal(profile, pendingToken, nextUrl) {
  const html = `
    <div class="stack">
      <div class="google-summary">
        ${avatar(profile.name || profile.email, profile.avatar, 'sm')}
        <div class="grow" style="min-width:0">
          <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(profile.name || 'Google User')}</div>
          <div class="xs muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(profile.email)}</div>
        </div>
        <span class="badge accent check-pill">${icon('badge-check')} Verified</span>
      </div>
      <p class="small muted">Set a password for your XTRIKE account so you can log in with email or Gmail anytime.</p>
      <form id="gp-form" class="stack" novalidate>
        <div class="field">
          <label for="gp-pass">Password <span class="req">*</span></label>
          <input class="input" id="gp-pass" name="password" type="password" autocomplete="new-password" placeholder="Minimum 6 characters or digits" required minlength="6">
          ${fieldError()}
        </div>
        <div class="field">
          <label for="gp-confirm">Confirm password <span class="req">*</span></label>
          <input class="input" id="gp-confirm" name="confirmPassword" type="password" autocomplete="new-password" placeholder="Repeat password" required minlength="6">
          ${fieldError()}
        </div>
        <button type="submit" class="btn btn-primary btn-block btn-lg" id="gp-submit">Complete signup ${icon('arrow-right')}</button>
      </form>
    </div>`;

  const m = openModal({ title: 'Set your password', body: html });
  const form = m.el.querySelector('#gp-form');
  const btn = m.el.querySelector('#gp-submit');
  refreshIcons(m.el);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showFieldErrors(form, {});
    const d = formObject(form);
    const errs = {};
    if (!d.password || d.password.length < 6) errs.password = 'Password must be at least 6 characters';
    if (d.password !== d.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    if (Object.keys(errs).length) {
      showFieldErrors(form, errs);
      return;
    }

    setBusy(btn, true, 'Creating account…');
    try {
      const res = await api.post('/auth/google/complete-signup', {
        pendingToken,
        password: d.password,
        confirmPassword: d.confirmPassword,
      });
      clearUser();
      m.close();
      showTransitionLoader('Creating your XTRIKE account…', 'Taking you to your dashboard');
      const dest = nextUrl || (res.user?.role === 'admin' ? '/admin.html' : '/dashboard.html');
      window.location.assign(dest);
    } catch (err) {
      if (err.details) showFieldErrors(form, err.details);
      toast(err.message || 'Could not complete signup', 'error');
      setBusy(btn, false);
    }
  });
}

(async () => {
  await boot();
  const user = await getUser();
  const nextRaw = param('next');
  const nextUrl = nextRaw && nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : null;

  if (user) {
    location.replace(nextUrl || (user.role === 'admin' ? '/admin.html' : '/dashboard.html'));
    return;
  }

  const alertBox = document.getElementById('auth-alert');
  const showAlert = (msg) => {
    alertBox.textContent = msg;
    alertBox.classList.remove('hide');
  };
  const hideAlert = () => alertBox.classList.add('hide');

  // Wire "Continue with Gmail" (Google Identity Services) on BOTH login.html and register.html
  const gWrap = document.getElementById('google-btn-wrap');
  const gClientId = window.XTRIKE_GOOGLE_CLIENT_ID
    || document.querySelector('meta[name="xtrike-google-client-id"]')?.getAttribute('content')
    || GOOGLE_CLIENT_ID;

  if (gWrap && gClientId) {
    const initGoogle = (tries = 0) => {
      if (!window.google?.accounts?.id) {
        if (tries < 40) setTimeout(() => initGoogle(tries + 1), 150);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: gClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          hideAlert();
          gWrap.classList.add('loading');
          const card = document.querySelector('.auth-card');
          let loader = card?.querySelector('.auth-loading');
          if (card && !loader) {
            loader = document.createElement('div');
            loader.className = 'auth-loading';
            loader.innerHTML = '<div class="spinner-lg" aria-hidden="true"></div><div style="font-weight:600">Verifying with Google…</div><div class="xs muted">Please wait a moment</div>';
            card.appendChild(loader);
          }

          try {
            const res = await api.post('/auth/google', { credential: response.credential });
            if (res.exists && res.user) {
              clearUser();
              showTransitionLoader(`Welcome back, ${res.user.name}`, 'Taking you to your dashboard');
              const dest = nextUrl || (res.user.role === 'admin' ? '/admin.html' : '/dashboard.html');
              window.location.assign(dest);
              return;
            }
            if (res.needsPasswordSetup && res.profile && res.pendingToken) {
              loader?.remove();
              gWrap.classList.remove('loading');
              openGooglePasswordModal(res.profile, res.pendingToken, nextUrl);
              return;
            }
            throw new Error('Could not complete Google sign-in. Please try again.');
          } catch (err) {
            loader?.remove();
            gWrap.classList.remove('loading');
            alertBox.className = 'alert error mt-2';
            showAlert(err.message || 'Google sign-in failed. Please try again.');
            toast(err.message || 'Google sign-in failed', 'error');
          }
        },
      });
      const width = Math.min(380, Math.max(240, gWrap.clientWidth || 360));
      window.google.accounts.id.renderButton(gWrap, {
        theme: 'filled_black',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        logo_alignment: 'left',
        width,
      });
    };
    initGoogle();
  }

  if (isRegister) {
    const countrySelect = document.getElementById('country');
    const distSelect = document.getElementById('district');
    const distLabel = document.getElementById('district-label');
    try {
      const meta = await getMeta();
      setupLocationField({
        countryEl: countrySelect,
        regionEl: distSelect,
        regionLabelEl: distLabel,
        meta,
        initialCountry: 'Bangladesh',
        initialRegion: '',
        required: true,
      });
    } catch {
      countrySelect.innerHTML = '<option value="Bangladesh">Bangladesh</option>';
      distSelect.innerHTML = '<option value="">Select district</option>';
    }

    const form = document.getElementById('register-form');
    const btn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();
      showFieldErrors(form, {});
      const data = formObject(form);
      const errs = {};
      if (!data.name || data.name.trim().length < 2) errs.name = 'Name must be at least 2 characters';
      if (!data.email || !data.email.trim()) errs.email = 'Email is required';
      if (!data.phone || !data.phone.trim()) errs.phone = 'Phone number is required';
      if (!data.district || !data.district.trim()) errs.district = 'District is required';
      if (!data.password || data.password.length < 8) errs.password = 'Password must be at least 8 characters';
      if (data.password !== data.confirmPassword) errs.confirmPassword = 'Passwords do not match';
      if (Object.keys(errs).length) {
        showFieldErrors(form, errs);
        return;
      }
      delete data.confirmPassword;

      setBusy(btn, true, 'Creating account…');
      try {
        await api.post('/auth/register', data);
        clearUser();
        showTransitionLoader('Account created!', 'Taking you to your dashboard');
        window.location.assign(nextUrl || '/dashboard.html');
      } catch (err) {
        if (err.details) showFieldErrors(form, err.details);
        alertBox.className = 'alert error mt-2';
        showAlert(err.message);
      } finally {
        setBusy(btn, false);
      }
    });
  } else {
    const form = document.getElementById('login-form');
    const btn = document.getElementById('submit-btn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();
      showFieldErrors(form, {});
      const data = formObject(form);
      setBusy(btn, true, 'Logging in…');
      try {
        const res = await api.post('/auth/login', data);
        clearUser();
        showTransitionLoader(`Welcome back, ${res.user.name}`, 'Taking you to your dashboard');
        window.location.assign(nextUrl || (res.user.role === 'admin' ? '/admin.html' : '/dashboard.html'));
      } catch (err) {
        if (err.details) showFieldErrors(form, err.details);
        showAlert(err.message);
      } finally {
        setBusy(btn, false);
      }
    });
  }
})();
