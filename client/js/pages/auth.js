import { api, clearUser, getMeta, getUser } from '../lib/api.js';
import { GOOGLE_CLIENT_ID } from '../lib/config.js';
import { boot } from '../lib/layout.js';
import { formObject, options, param, setBusy, showFieldErrors, toast } from '../lib/ui.js';

const isRegister = !!document.getElementById('register-form');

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
          try {
            const res = await api.post('/auth/google', { credential: response.credential });
            clearUser();
            if (res.isNewUser || !res.user?.district) {
              toast(`Welcome, ${res.user.name}! Create your player profile.`);
              location.href = '/dashboard.html#profiles';
            } else {
              toast(`Welcome back, ${res.user.name}`);
              location.href = nextUrl || (res.user.role === 'admin' ? '/admin.html' : '/dashboard.html');
            }
          } catch (err) {
            showAlert(err.message);
            toast(err.message, 'error');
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
    try {
      const { districts } = await getMeta();
      distSelect.innerHTML = options(districts, 'Dhaka', 'Select district');
    } catch {
      distSelect.innerHTML = '<option value="">Select district</option>';
    }

    const form = document.getElementById('register-form');
    const btn = document.getElementById('submit-btn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideAlert();
      showFieldErrors(form, {});
      const data = formObject(form);
      if (data.password !== data.confirmPassword) {
        showFieldErrors(form, { confirmPassword: 'Passwords do not match' });
        return;
      }
      delete data.confirmPassword;
      if (!data.phone) delete data.phone;
      if (!data.district) delete data.district;

      setBusy(btn, true, 'Creating account…');
      try {
        await api.post('/auth/register', data);
        clearUser();
        toast('Account created! Welcome to XTRIKE.');
        location.href = nextUrl || '/dashboard.html';
      } catch (err) {
        if (err.details) showFieldErrors(form, err.details);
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
