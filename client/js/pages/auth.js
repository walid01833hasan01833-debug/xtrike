import { api, clearUser, getMeta, getUser } from '../lib/api.js';
import { GOOGLE_CLIENT_ID } from '../lib/config.js';
import { boot } from '../lib/layout.js';
import { formObject, options, param, setBusy, showFieldErrors, toast } from '../lib/ui.js';

const isRegister = !!document.getElementById('register-form');
const GOOGLE_SIGNUP_KEY = 'xtrike_google_signup';

function applyGoogleProfileToRegister(profile) {
  const form = document.getElementById('register-form');
  if (!form || !profile) return;
  const emailInput = form.querySelector('#email');
  const nameInput = form.querySelector('#name');
  if (emailInput) {
    emailInput.value = profile.email || '';
    emailInput.readOnly = true;
    emailInput.classList.add('input-locked');
    emailInput.setAttribute('aria-readonly', 'true');
    const err = emailInput.closest('.field')?.querySelector('.field-error');
    if (err) {
      err.textContent = '';
    }
    if (!form.querySelector('#google-lock-note')) {
      const note = document.createElement('div');
      note.id = 'google-lock-note';
      note.className = 'help';
      note.textContent = 'Verified with Google — email cannot be changed.';
      emailInput.closest('.field')?.appendChild(note);
    }
  }
  if (nameInput && !nameInput.value.trim()) {
    nameInput.value = profile.name || '';
  }
  const phoneInput = form.querySelector('#phone');
  const distInput = form.querySelector('#district');
  if (phoneInput) {
    phoneInput.required = true;
    const lbl = phoneInput.closest('.field')?.querySelector('label');
    if (lbl && !lbl.querySelector('.req')) lbl.innerHTML = 'Phone number <span class="req">*</span>';
  }
  if (distInput) {
    distInput.required = true;
    const lbl = distInput.closest('.field')?.querySelector('label');
    if (lbl && !lbl.querySelector('.req')) lbl.innerHTML = 'District <span class="req">*</span>';
  }
  form.dataset.googleToken = profile.googleToken || '';
  document.querySelector('.auth-divider')?.classList.add('hide');
  document.getElementById('google-caption')?.classList.add('hide');
  document.getElementById('google-btn-wrap')?.classList.add('hide');
  const alertBox = document.getElementById('auth-alert');
  if (alertBox) {
    alertBox.className = 'alert info mt-2';
    alertBox.textContent = `Google account verified (${profile.email}). Complete your details below to create your account.`;
    alertBox.classList.remove('hide');
  }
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

  // Wire "Continue with Google" (Google Identity Services)
  const gWrap = document.getElementById('google-btn-wrap');
  const gClientId = window.XTRIKE_GOOGLE_CLIENT_ID
    || document.querySelector('meta[name="xtrike-google-client-id"]')?.getAttribute('content')
    || GOOGLE_CLIENT_ID;

  if (isRegister && gWrap && gClientId) {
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
          alertBox.className = 'alert info mt-2';
          alertBox.textContent = 'Verifying your Google account…';
          alertBox.classList.remove('hide');
          const submitBtn = document.getElementById('submit-btn');
          if (submitBtn) submitBtn.disabled = true;

          try {
            const res = await api.post('/auth/google', { credential: response.credential });
            if (res.exists) {
              clearUser();
              const dest = nextUrl || (res.user?.role === 'admin' ? '/admin.html' : '/dashboard.html');
              window.location.assign(dest);
              return;
            }
            if (res.googleProfile) {
              sessionStorage.setItem(GOOGLE_SIGNUP_KEY, JSON.stringify(res.googleProfile));
              if (isRegister) {
                applyGoogleProfileToRegister(res.googleProfile);
                toast('Google verified! Complete your details to finish signup.', 'info');
              } else {
                const target = nextUrl ? `/register.html?next=${encodeURIComponent(nextUrl)}` : '/register.html';
                window.location.assign(target);
              }
              return;
            }
            throw new Error('Unexpected response from server');
          } catch (err) {
            alertBox.className = 'alert error mt-2';
            showAlert(err.message || 'Google sign-in failed. Please try again.');
            toast(err.message || 'Google sign-in failed', 'error');
          } finally {
            gWrap.classList.remove('loading');
            if (submitBtn) submitBtn.disabled = false;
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
    const distSelect = document.getElementById('district');
    const hasPendingGoogle = !!sessionStorage.getItem(GOOGLE_SIGNUP_KEY);
    try {
      const { districts } = await getMeta();
      distSelect.innerHTML = options(districts, hasPendingGoogle ? '' : 'Dhaka', 'Select district');
    } catch {
      distSelect.innerHTML = '<option value="">Select district</option>';
    }

    const form = document.getElementById('register-form');
    const btn = document.getElementById('submit-btn');

    try {
      const savedGoogle = sessionStorage.getItem(GOOGLE_SIGNUP_KEY);
      if (savedGoogle) applyGoogleProfileToRegister(JSON.parse(savedGoogle));
    } catch { /* ignore */ }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();
      showFieldErrors(form, {});
      const data = formObject(form);
      if (form.dataset.googleToken) {
        const errs = {};
        if (!data.phone || !data.phone.trim()) errs.phone = 'Phone number is required';
        if (!data.district || !data.district.trim()) errs.district = 'District is required';
        if (Object.keys(errs).length) {
          showFieldErrors(form, errs);
          return;
        }
      }
      if (data.password !== data.confirmPassword) {
        showFieldErrors(form, { confirmPassword: 'Passwords do not match' });
        return;
      }
      delete data.confirmPassword;
      if (!data.phone) delete data.phone;
      if (!data.district) delete data.district;
      if (form.dataset.googleToken) data.googleToken = form.dataset.googleToken;

      setBusy(btn, true, 'Creating account…');
      try {
        await api.post('/auth/register', data);
        sessionStorage.removeItem(GOOGLE_SIGNUP_KEY);
        clearUser();
        toast('Account created! Welcome to XTRIKE.');
        location.href = nextUrl || '/dashboard.html';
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
        toast(`Welcome back, ${res.user.name}`);
        location.href = nextUrl || (res.user.role === 'admin' ? '/admin.html' : '/dashboard.html');
      } catch (err) {
        if (err.details) showFieldErrors(form, err.details);
        showAlert(err.message);
      } finally {
        setBusy(btn, false);
      }
    });
  }
})();
