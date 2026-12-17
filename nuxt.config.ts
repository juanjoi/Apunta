// https://nuxt.com/docs/api/configuration/nuxt-config
const ACCENT = '#16a34a'
const BACKGROUND = '#f4f7f2'

export default defineNuxtConfig({

  modules: ['@nuxt/eslint', '@vite-pwa/nuxt'],
  ssr: false,
  devtools: { enabled: false },

  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: '¡Apunta!',
      meta: [
        // resizes-content: with the keyboard open, the page shrinks instead of
        // sliding up, so the top bar stays in sight and the add bar sits on
        // the keyboard (Chrome on Android).
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'description', content: 'La lista de la compra de casa' },
        { name: 'theme-color', content: ACCENT },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },

  css: ['~/assets/css/main.css'],

  // Overridable at runtime with NUXT_DATA_DIR and NUXT_ALLOWED_ORIGINS.
  runtimeConfig: {
    dataDir: './data',
    allowedOrigins: '',
  },
  compatibilityDate: '2026-11-01',

  // The SPA shell is prerendered so the service worker can serve it offline.
  nitro: {
    prerender: {
      routes: ['/'],
    },
  },

  typescript: {
    strict: true,
  },
  telemetry: false,

  eslint: {
    config: {
      stylistic: true,
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: '¡Apunta!',
      short_name: 'Apunta',
      description: 'La lista de la compra de casa',
      lang: 'es',
      display: 'standalone',
      orientation: 'portrait',
      start_url: '/',
      scope: '/',
      theme_color: ACCENT,
      background_color: BACKGROUND,
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//, /^\/health/],
      globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
      // The API is not cached here: the app keeps its own copy of the list
      // and a queue of pending changes, so it works fully offline (RF-30).
    },
    client: {
      installPrompt: false,
    },
    devOptions: {
      enabled: false,
    },
  },
})
