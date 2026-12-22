// Public deployment configuration only. Keep disabled until the actual backend,
// CAPTCHA, private storage and review flow have passed end-to-end acceptance.
export const COMMUNITY = Object.freeze({
  enabled: false,
  endpoint: '',  // https://<project-ref>.supabase.co/functions/v1/community-submit
  turnstileSiteKey: '' // public site key, never secret/service-role key
});
