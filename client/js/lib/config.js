/**
 * Single place to configure the backend API base URL for split Vercel + Render deploys.
 * Override at runtime via:
 *   - window.XTRIKE_API_BASE = 'https://<service>.onrender.com'
 *   - <meta name="xtrike-api-base" content="https://<service>.onrender.com">
 * Localhost / 127.0.0.1 always defaults to '' (same-origin local server).
 */
export const DEFAULT_PROD_API_BASE = 'https://xtrike-backend.onrender.com';

export const GOOGLE_CLIENT_ID =
  '1053144637255-0k9aj0dcdbn46584fj8jt564mn6ufbvu.apps.googleusercontent.com';
