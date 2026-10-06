export const environment = {
  production: false,
  apiUrl: 'http://localhost:8000',
  // Vacío = sin verificación Turnstile todavía (igual que el backend sin
  // TURNSTILE_SECRET_KEY) — poné tu site key acá cuando crees la cuenta en
  // Cloudflare; el widget se activa solo.
  turnstileSiteKey: '',
};