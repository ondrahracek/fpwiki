// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'
import { existsSync, readdirSync } from 'node:fs'
import remarkStudyVideos from './modules/remark-study-videos/plugin'
import { WIKILINK_ALIAS_DIVIDER } from './modules/remark-wikilink-pipe-unescape/build'

// Empty-content guard. content/ and public/wiki-assets/ are .gitignored and
// fetched at build time by scripts/fetch-content.ts (see CONTRIBUTING.md).
// If they're empty when a build/dev command starts, the predev/prebuild hook
// failed to run and we'd otherwise silently deploy an empty site. Trip loud.
//
// Skip during `nuxt prepare` (postinstall) — content may legitimately not yet
// exist if fetch-content failed soft (e.g., offline first install). The guard
// only fires for commands that actually render or serve content.
const _cmd = process.argv[2]
const _needsContent = ['dev', 'build', 'generate', 'preview', 'start'].includes(_cmd ?? '')
if (_needsContent && !process.env.NUXT_CONTENT_ALLOW_EMPTY) {
  const _empty = !existsSync('content') || readdirSync('content').length === 0
  if (_empty) {
    throw new Error(
      '[fpwiki] content/ is empty. Run `pnpm fetch-content` to populate it from ' +
        'fpwiki-content (see CONTRIBUTING.md). Set NUXT_CONTENT_ALLOW_EMPTY=1 to ' +
        'bypass this check (not recommended outside CI bootstrap).',
    )
  }
}

export default defineNuxtConfig({
  compatibilityDate: '2025-04-01',
  devtools: { enabled: true },

  modules: [
    // wiki-slug-index MUST run first: it mutates the @nuxt/content remark
    // plugin options (files + urlResolver for @flowershow/remark-wiki-link)
    // before @nuxt/content snapshots them during its own setup.
    '~~/modules/wiki-slug-index',
    // remark-callouts runs after wiki-slug-index but before @nuxt/content,
    // so it can prepend its plugin entry into the remarkPlugins map (which
    // @nuxt/content snapshots during its setup).
    '~~/modules/remark-callouts',
    // remark-graphs transforms ```graph fenced code blocks into <graph-mount>
    // elements at build time. Same module-ordering rule as remark-callouts:
    // must run before @nuxt/content snapshots the markdown plugin map.
    '~~/modules/remark-graphs',
    // math-display-fix registers a content:file:beforeParse hook that expands
    // single-line $$…$$ to multi-line block math before remark parses them.
    // micromark-extension-math rejects $ in the fence info-string, so any
    // single-line $$content$$ fails as block math and \tag{} errors in KaTeX.
    '~~/modules/math-display-fix',
    // remark-wikilink-pipe-unescape rewrites the alias divider (`|` or `\|`)
    // inside [[wiki-links]] and ![[embeds]] to WIKILINK_ALIAS_DIVIDER before
    // remark parses the file, so GFM never splits a table cell mid-link and
    // @flowershow/remark-wiki-link@3.4.0 never sees the `\`. Same beforeParse
    // pattern as math-display-fix. See CLAUDE.md pitfall #21.
    '~~/modules/remark-wikilink-pipe-unescape',
    '@nuxt/ui',
    '@nuxt/content',
    '@nuxt/eslint',
    '@nuxt/test-utils/module',
  ],

  css: ['~/assets/css/main.css'],

  typescript: {
    strict: true,
    typeCheck: false, // run via `pnpm typecheck` (vue-tsc) — keep dev fast
  },

  eslint: {
    config: {
      stylistic: false, // Prettier owns formatting
    },
  },

  colorMode: {
    preference: 'system',
    fallback: 'light',
    classSuffix: '',
  },

  // Pin font weights/styles. @nuxt/fonts auto-detection only requests styles
  // it sees in CSS, so the italic Source Serif 4 used by blockquotes won't be
  // emitted unless we force it with `global: true`.
  fonts: {
    families: [
      { name: 'Inter', provider: 'google', weights: [400, 500, 600, 700], styles: ['normal'] },
      {
        name: 'Source Serif 4',
        provider: 'google',
        weights: [400, 500, 600],
        styles: ['normal'],
      },
      {
        name: 'Source Serif 4',
        provider: 'google',
        weights: [400],
        styles: ['italic'],
        global: true,
      },
      { name: 'JetBrains Mono', provider: 'google', weights: [400, 500], styles: ['normal'] },
    ],
  },

  content: {
    build: {
      markdown: {
        // Keys match colorMode's html classes; `light` must be set or the MDC
        // default theme is merged in under it. Untagged and ```text fences are
        // never highlighted.
        highlight: {
          theme: { default: 'github-light', light: 'github-light', dark: 'github-dark' },
          langs: ['r', 'matlab'],
        },
        // @nuxt/content v3 plugin shape is `{ instance?, options? }` — passing
        // flat options at this level is silently ignored (see node_modules
        // /@nuxt/content/.../module.mjs `importPlugins`).
        remarkPlugins: {
          '@flowershow/remark-wiki-link': {
            // `files` and `urlResolver` are INJECTED into `options` at build
            // time by modules/wiki-slug-index/index.ts. The resolver routes
            // through shared/wiki-routes.ts (single URL contract). Plugin
            // handles both [[link]] and ![[image]].
            options: {
              format: 'shortestPossible',
              aliasDivider: WIKILINK_ALIAS_DIVIDER,
              className: 'wikilink',
              newClassName: 'wikilink-broken',
            },
          },
          'remark-study-videos': { instance: remarkStudyVideos, options: {} },
          'remark-math': { options: {} },
        },
        rehypePlugins: {
          'rehype-katex': {
            options: {
              output: 'mathml',
              // KaTeX's default strict='warn' fires `unicodeTextInMathMode`
              // for any accented character in math mode — including inside
              // `\text{...}`, which is the canonical way to embed Czech
              // labels in equations (e.g. `$$E_{\text{nabídky}}$$`). Czech
              // content makes this fire dozens of times per build with no
              // actionable per-equation fix. Silence ONLY this code; keep
              // every other strict check at 'warn' so real authoring
              // mistakes (unknown commands, \tag in inline math, etc.)
              // still surface in build logs.
              strict: (errorCode: string) =>
                errorCode === 'unicodeTextInMathMode' ? 'ignore' : 'warn',
            },
          },
        },
      },
    },
  },

  // FPWIKI_ON_DEMAND=1 skips prerendering for a fast local production build.
  routeRules: process.env.FPWIKI_ON_DEMAND ? {} : { '/**': { prerender: true } },

  nitro: {
    preset: process.env.NITRO_PRESET, // auto-detected by Firebase App Hosting
    prerender: process.env.FPWIKI_ON_DEMAND
      ? { crawlLinks: false, routes: [] }
      : {
          crawlLinks: true,
          failOnError: false,
          // /sitemap.xml is a server route; explicit listing forces prerender
          // even though crawlLinks won't reach it from any <NuxtLink>. The other
          // entries are belt-and-braces against nav regressions — AppPrimaryNav
          // links to all of them on every page, so crawlLinks would reach them
          // anyway, but pinning here protects against accidental nav changes.
          routes: [
            '/',
            '/courses',
            '/tags',
            '/recent',
            '/about/jak-vznika-obsah',
            '/about/soukromi',
            '/sitemap.xml',
          ],
        },
  },

  runtimeConfig: {
    public: {
      // Absolute origin of the deployed site (no trailing slash). Used to
      // absolutize og:image, og:url, canonical, and sitemap entries. Set via
      // NUXT_PUBLIC_SITE_URL in apphosting.yaml. Empty string = relative URLs
      // (acceptable for local dev; production must set this).
      siteUrl: '',
      // GA4 Measurement ID (e.g. "G-XXXXXXXXXX"). Empty = analytics disabled.
      // Production sets NUXT_PUBLIC_GA_ID via App Hosting Backend → Settings →
      // Environment (console). Forks and local dev leave it empty and the
      // plugin in app/plugins/gtag.ts no-ops.
      gaId: '',
    },
  },

  alias: ((): Record<string, string> => {
    // Targeted Windows-only fix for the `nuxt dev` module-not-found bug.
    //
    // @nuxt/schema sets the `#build` alias to `withTrailingSlash(buildDir)`
    // by design. On Windows that trailing slash combines with
    // @nuxt/nitro-server's `import("#build/dist/server/server.mjs")`
    // template (in dist/runtime/utils/renderer/build-files.mjs) and
    // produces a `.nuxt//dist/server/server.mjs` URL that Node 20+'s
    // Windows ESM resolver cannot find — every dev request 500s with
    // ERR_MODULE_NOT_FOUND. Linux/Mac normalise the double slash, so the
    // bug is Windows-only; CI is unaffected.
    //
    // Why this fix is dev-only:
    // - `nuxt dev` externalises these three imports as runtime `file://`
    //   dynamic imports, so the alias substitution decides the URL Node
    //   later tries to resolve. This is where the bug fires.
    // - `nuxt build` (production) bundles them via Rollup at compile
    //   time. With the targeted alias active, Rollup tries to read the
    //   files on disk before they exist (ENOENT), breaking the build.
    //   Without it, the schema default + Rollup's resolution path work
    //   fine on Windows because production bundling never emits the
    //   problematic `file://` URL.
    // - vitest/`@nuxt/test-utils` rely on Vite's virtual-id matcher
    //   resolving `#build/nuxt.config.mjs` and `#build/root-component.mjs`
    //   to their virtual entries. Overriding `#build` itself (or any
    //   ancestor of those paths) breaks 19 of 32 test files. The three
    //   targeted aliases below do not intersect those virtual ids.
    //
    // We canNOT override `#build` itself: it would break test virtuals.
    // We canNOT apply the targeted aliases in production build: Rollup
    // tries to read the unyet-emitted files. So gate on `nuxt dev`.
    //
    // Forward slashes are required — Vite keeps separators verbatim,
    // and `fileURLToPath` returns backslashes on Windows which produce
    // mixed-separator paths downstream consumers mishandle.
    // See CLAUDE.md pitfall #19.
    if (process.argv[2] !== 'dev') return {}
    const buildDir = fileURLToPath(new URL('.nuxt', import.meta.url)).replaceAll('\\', '/')
    return {
      '#build/dist/server/server.mjs': `${buildDir}/dist/server/server.mjs`,
      '#build/dist/server/client.manifest.mjs': `${buildDir}/dist/server/client.manifest.mjs`,
      '#build/dist/server/client.precomputed.mjs': `${buildDir}/dist/server/client.precomputed.mjs`,
    }
  })(),

  app: {
    head: {
      htmlAttrs: { lang: 'cs' },
      title: 'fpwiki',
      link: [{ rel: 'icon', type: 'image/png', href: '/icons/icon-withbg-256.png' }],
      meta: [
        {
          name: 'description',
          content: 'Neoficiální studijní wiki se zápisky k vybraným předmětům na FP VUT v Brně.',
        },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },
})
