/**
 * Global site configuration.
 * Edit BRAND_NAME here to rebrand the entire site across both Persian and English.
 */
export const BRAND_NAME = Object.freeze({
  fa: 'هوش‌یار سازمانی',
  en: 'HooshYar AI',
});

export const SITE_CONFIG = Object.freeze({
  defaultLang: 'fa',
  storageKey: 'b2b_landing_lang',
  themeStorageKey: 'b2b_landing_theme',
  defaultTheme: 'light',
  audio: {
    // Drop your custom instrumental lo-fi MP3 at public/assets/lofi-background.mp3
    src: './assets/lofi-background.mp3',
    defaultVolume: 0.36,
  },
  telegram: {
    // Live Telegram AI assistant (@hoshyar_helpbot)
    assistantUsername: 'hoshyar_helpbot',
    // Live Cloudflare Worker bridging consultation forms to Telegram + powering the AI bot brain
    webhookUrl: 'https://hooshyar-telegram-bot.mostafahz1392.workers.dev/api/consultation',
  },
  form: {
    // Default backend endpoint (works out-of-the-box on Cloud Run / Node.js)
    endpoint: '/api/consultation',
    // Optional direct Webhook URL for purely static hosting (e.g. Cloudflare Worker -> Telegram)
    // Leave empty to use the built-in Node.js endpoint above.
    directWebhookUrl: '',
  },
  roiAssumptions: {
    // Conservative 62% automation & AI workflow reduction on repetitive weekly tasks
    automationEfficiency: 0.62,
    weeksPerMonth: 4.33,
    standardWeeklyHours: 40,
  },
});
