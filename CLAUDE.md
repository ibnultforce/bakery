# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Working on this repository

Instructions for Claude (or any agent) asked to change this site.

## What this is

A static site generator: the template a new site starts from, so it holds no
company's details (`site.config.json` starts with neutral placeholders and empty
contact fields, which the templates leave out). Content is markdown with
frontmatter, templates are logic-light HTML styled with Tailwind, everything
else is derived. Node 18+ and one `npm install` (Tailwind only) are the
requirements — no framework, no bundler.

**Read `TAILWIND-GUIDELINES.md` before writing any CSS or class name.** There is no design system: each page designs itself.

```
site.config.json     brand, contact, collections, deploy, automation settings
content/data/*.json  navigation, shared facts, FAQ, redirects, blog queue
content/<type>/*.md  the pages themselves
templates/layouts/   page.html (blank: shows only the page's body) and imported.html
templates/partials/  the page shell (base.html), header, footer and the default 404 page (not-found.html)
styles/main.css      Tailwind source: the font, the brand accent and a small base
assets/              compiled CSS, JS, images — copied to dist/assets
scripts/             build, dev server, checker, scaffolder, blog writer, page editor
knowledge/           what Claude knows from previous work: owner's notes + automatic work log
dist/                generated output; never edit, never commit
```

**Starter templates are built from this template.** twinstack-web's new-site gallery (`server/kits/`) shows each template as this site built with its pages, and copies those pages into new sites. They rely on the header and footer partials, `base.html`, `styles/main.css`, `{{ site.* }}` in page bodies (`site.name`, `site.description`, `site.contact.*`), `{{# if }}`, and `STARTER_TEXT` in `scripts/lib/design-rules.js` never matching their text. After a change to any of those, run `npm --prefix ../Twinstack-web/server run kits:build` (it builds and checks every template, failing on any check warning) and commit the new previews in twinstack-web; its kit test fails until you do.

## Commands

```bash
npm install                    # once — Tailwind is the only dependency
npm run build                  # build to dist/ (compiles CSS too)
npm run dev                    # preview at http://localhost:4321; rebuilds on change, drafts visible
npm run check                  # build, then fail on broken internal links or duplicate URLs
npm run css / npm run css:watch   # compile styles/main.css -> assets/css/main.css directly
npm run new <type> "Title"     # scaffold a product, service, page, post or case study
npm run nav:add -- "Label" "/url/" [--collection=name --limit=n]
npm run nav:remove -- "Label"
npm run scaffold                       # create every page listed in scripts/site-tree.md that's missing
npm run scaffold:preview                # same, print the plan, write nothing
npm run scaffold:schedule               # run every due job in scripts/scaffold-schedule.md, Claude writes real copy
npm run scaffold:schedule:preview       # same, print what's due, write and mark nothing
npm run changelog                       # regenerate CHANGELOG.md from git log
npm run migrate                         # run scripts/migrations/ not yet recorded in site.config.json
npm run page:edit -- <page> "<instruction>"        # edit one existing content/template file with Claude, now
npm run page:edit:preview -- <page> "<instruction>" # same, print only, write nothing
npm run page:edit                                  # run every queued edit in scripts/page-commands.json
npm run page:edit:preview                          # same, print only, write nothing
npm run page:edit:list                             # list the pending queue, run nothing
npm run page:generate -- <page> ["<direction>"]    # Claude turns the page's own draft (.md) into the finished page
npm run page:generate:preview -- <page>            # same, print only, write nothing
npm run page:edit -- <page> --from-html=<file.html> [--css=<file.css>]  # bring an HTML page in as it is, with its own CSS
npm run page:edit:preview -- <page> --from-html=<file.html>         # same, print only, write nothing
npm run page:edit -- <page> --from-html=<file.html> --markdown ["<direction>"]  # Claude rewrites it as markdown in the site's design
npm run md:edit -- <file.md> "<instruction>"       # edit a markdown file outside content/ with Claude
npm run md:edit:preview -- <file.md> "<instruction>" # same, print only, write nothing
npm run md:edit:list                               # list the markdown files md:edit can change
npm run seo                                        # SEO audit of every page: score, issues (add --preview for search results)
npm run seo -- <page>                              # one page, shown as a Google result
npm run seo -- <page> --title="…" --description="…" --keyword="…"  # set a page's SEO fields by hand
npm run seo:claude -- <page> ["<direction>"]       # Claude writes the title, description and keyphrase
npm run seo:claude:preview -- <page>               # same, print only, write nothing
npm run seo:claude -- --all ["<direction>"]        # every page without its own SEO title or description (--force: all)
npm run seo:report                                 # seo-report.html (gitignored): every page as a search result
npm run translate -- --add=fr [--label="Français"]  # add a language to site.config.json (--remove=fr stops building it)
npm run translate -- --hide=fr / --show=fr          # keep a language but show it only in previews, or to visitors again
npm run translate -- --menu=on|off --remember=on|off  # the language dropdown on every page, and keeping a visitor's choice for their tab
npm run translate -- fr [--update]                 # Claude translates every page, menu label and content/data file missing in fr (--update: outdated ones too)
npm run translate -- fr <page>                     # one page; npm run translate:preview prints, writes nothing
npm run translate:status                           # every page's state per language (--json=<file> for the web app)
npm test                                           # node --test scripts/tests/*.test.js (multilingual sites)
```

`npm run check` (build + link/URL/SEO validation) is the correctness gate; `npm test` covers
only the multilingual code. There is no way to build or check a single page; both always run
over the whole site.

**Multilingual sites** (`scripts/lib/i18n.js`, `scripts/translate.js`, rules in
`scripts/lib/translate-rules.js`): `site.config.json` → `languages` (`[{ code, label, locale }]`,
besides `language`, the site's own). A page's translation is the file at the same path under
`content/translations/<code>/` (`content/pages/about.md` → `content/translations/fr/pages/about.md`),
built at `/<code>/…`; it takes `slug`, `url`, `layout`, `order`, `date` and `draft` from its page
(`LOCKED_FIELDS`) and records `sourceHash`, so a page edited since shows as outdated. Translations
stay out of the collections (listings and menus show one language) but are in `all`, the sitemap
(with `xhtml:link` alternates) and the search and agent indexes (`lang`). On a translated page the
build points menu links, listings, `pageUrls` and the page's own `href`s at that language's
pages where they exist (`localiseNav`, `localiseLinks`) and takes menu wording from
`content/translations/<code>/menu.json`; `base.html` sets `lang`, `og:locale` and hreflang links
(x-default: the site's language) and shows `templates/partials/language-switcher.html` (a
`<details>` dropdown; `site.js` closes it on Esc or a click outside, and moves a header fixed or absolute at `top: 0`, as imported headers often are, below it) on every page of a multilingual
site (`languageSwitcher`), listing every language it shows. Every page exists in every shown
language: one not translated yet is built at `/<code>/…` with its own words (`fallbackPages` in
`lib/content.js`: `fallback`, `contentLang` for `<html lang>`, `noindex`, canonical to the page),
inside that language's menus, links and wording, so a language is on the site from the moment it's
added until it's removed; hreflang, the sitemap and the indexes list only real translations. A
language with `hidden: true` keeps its files and is translated but built only for previews
(`--drafts`; `siteLanguages(site, { includeHidden })`). Shared wording in `content/data/<name>.json`
(not navigation, redirects or scripts) has its translation in
`content/translations/<code>/data/<name>.json`, merged over the file for that language's pages
(`mergeData`: strings only, where the shape matches), with each source file's hash in
`data/_sources.json`; `dataProblems` refuses a reply that changes keys, lists, numbers, addresses or
template tags. `site.config.json` → `languageMenu` (`languageMenuSettings`): `show` (default on) leaves the dropdown out when false, every language's pages still built; `remember` (default off) puts `data-remember` on it, and `site.js` then keeps the language a visitor picks in `sessionStorage` (`twinstack-language`) and moves a page in another language to that one, until the tab closes. A site without `languages` builds exactly as before. Claude's translation must keep every
HTML element, template tag and link of the page (`translationProblems`); it gets one correction and
is never written while it fails. `check.js` warns about a translation with no page, and the SEO
audit compares titles only within a language. The Twinstack web app's Languages tool runs these
commands and detects support by `scripts/translate.js`.

`site.config.json` → `googleTranslate: true` adds Google's free website translator (`templates/partials/google-translate.html`, included from `base.html`; the Twinstack web app detects support by `site.googleTranslate` in `base.html`): a fixed box in the bottom-left corner, so it never covers the header, with Google's top banner hidden. Visitors translate in their browser; nothing is saved or indexed.

## Architecture

`scripts/build.js` drives everything, using `scripts/lib/`:

1. `lib/content.js` loads `site.config.json`, every file under `content/data/`,
   and every markdown file in each collection directory named in
   `site.config.json` → `collections` (frontmatter + body), producing one
   `model` with `site`, `data`, `collections`, `nav`, `all` (every page) and
   `byUrl`.
2. `lib/template.js` is a tiny dependency-free logic-light engine (`{{ value }}`,
   `{{{ raw }}}`, `{{#if}}`/`{{#unless}}`, `{{#each}}`, `{{> partial}}`,
   `{{> [value] }}` to include a partial named by a looked-up value instead of a
   literal — how a data file's list of sections can pick which partial renders
   each one). Name lookup walks the whole context stack, so a partial or `{{#each}}` block
   reaches `site`/`nav`/`page` without prop drilling. Every
   `templates/partials/*.html` is registered by filename; every
   `templates/layouts/*.html` is registered as `layout:<name>`.
3. Per page: the markdown body is rendered as a template first — this is what
   makes `{{ site.contact.email }}` and `{{> stats }}` work inside content
   files — then through `lib/markdown.js`, then through the layout named in
   frontmatter, then wrapped in `templates/partials/base.html` together with
   JSON-LD from `lib/schema.js` and `page.seo` (the title, description,
   canonical, robots and social tags, from `lib/seo.js`).
4. After all pages are written, `build.js` generates `sitemap.xml`, `rss.xml`,
   `robots.txt`, `search-index.json` and `_redirects` (from
   `content/data/redirects.json`, whose rules are `{ from, to, active }`; an older rule with a
   `status` and no `active` counts as active). GitHub Pages ignores `_redirects`, so each active rule
   also gets a small page at its old address (`redirectPage`: instant refresh plus `location.replace`
   keeping `?…`/`#…`, canonical, noindex), unless a built page or a `static/` file is already there.
   Then it copies `assets/` and any `static/` into
   `dist/`. `lib/css.js` compiles `styles/main.css` with the Tailwind CLI after
   pages render (so Tailwind sees the generated HTML) and before assets are
   copied.
5. `scripts/dev.js` reruns this whole build (with `--drafts`) on any change
   under `content/`, `templates/`, `styles/`, `assets/js`, `assets/img`,
   `site.config.json` or `scripts/`, and serves `dist/` with clean URLs. Every
   root-relative `href`/`src` (and `poster`, `action`, `data-bg`, each `srcset` candidate and `url(…)`; `withBase` in `build.js`) is written with `basePath()` from
   `lib/content.js` as a prefix: `/dist` in dev (`NODE_ENV=development`),
   `BASE_PATH` otherwise (the deploy workflow passes `/<repo>` for a GitHub
   Pages project site, nothing on a custom domain). Absolute URLs (canonical,
   `og:*`, JSON-LD, sitemap, RSS) come from `site.url`, which `SITE_URL`
   overrides (the workflow passes the Pages address). `scripts/check.js` strips
   the same prefix back off before checking that links resolve to real output
   files. `CNAME` is only written when `site.url`'s host is `deploy.cname`, so a
   copy published on github.io never claims the domain.
6. `scripts/check.js` reloads the same content model, walks the built `dist/`
   tree, and errors on duplicate URLs, internal links/images pointing at
   files that don't exist, and pages cut off by a `<textarea>`, `<script>`,
   `<style>`, `<title>` or comment that's never closed (`unclosedRawText` in
   `lib/content.js`: browsers hide everything after it; `edit-page.js` refuses a
   reply like that too, and the Twinstack web app reads the error line); it warns on SEO problems (the errors and warnings
   of `lib/seo.js`'s audit), missing `alt` text and thin body content.

`node scripts/build.js --proposal=<file.json> --out=<dir>` builds the whole site as it would be with a
proposal from `edit-page.js --proposal-out` applied, without touching any file: `loadSite({ overrides })`
reads the proposed page and `content/data/*.json` texts instead of the files, `assets/` files in the
proposal (a converted page's CSS and scripts) are written over the copied ones, and the CSS is compiled
from a copy of `styles/main.css` (relative paths made absolute) with the proposed files added as a
Tailwind `@source`, so classes only the proposal uses exist. Drafts are included. It writes
`<out>/.proposal.json` (`file`, the page's `url`, the proposal's `createdAt`), which the Twinstack web
app reads to show the page; its working files are dot-files beside the site. `--out` must be inside the
repo. The web app detects support by the literal `--proposal=` in `build.js`.

Navigation never links to a page the site doesn't have. `loadSite` drops header,
footer and legal links (and the header button) whose internal URL isn't a page,
a generated file or a file in `assets/`/`static/` (`pageExists`); a dropdown
whose own page is missing keeps its children as an unlinked button. The build
prints what it left out (`nav.missing`), so a site tree that replaces the
template's pages (no `/contact.html`, `/products.html`…) still passes
`npm run check`. Templates link to such pages only through `pageUrls` (the
contact page and each collection's listing page, null when missing), and a
breadcrumb parent whose listing page is missing is left out.

Nothing in the pipeline is page-specific: a page exists because a markdown file
exists in a collection directory, and navigation highlighting, listing pages,
the sitemap, RSS, the search index and JSON-LD are all derived from `model` at
build time.

## Rules

1. **Never edit `dist/` or `assets/css/main.css`.** Both are generated. CSS is
   compiled from `styles/main.css` on every build.
2. **Never hardcode anything that appears on more than one page.** Contact
   details, nav links, stats and FAQ entries live in `site.config.json` or
   `content/data/`. If you find yourself typing the same string twice, it
   belongs in one of those files.
3. **Never hand-list content.** Product grids, service menus, blog listings and
   the footer are generated from collections. Adding a markdown file is the
   whole job.
4. **Pages design themselves, and responsively.** The only layout,
   `templates/layouts/page.html`, shows the page's body between the header and
   footer, nothing else. A page's body is the whole page: its `<h1>`, sections
   and any collection loops, written as HTML with any Tailwind utilities, plus
   its own `<style>` and `<script>` when it needs them. There is no design
   system or component layer; a new page matches the look of the pages the
   site already has (`styleReference`: the homepage when it states an art
   direction (`<!-- Direction: … -->`, its first line after a redesign) or was
   copied, else a copied page, a page with a direction, the homepage or the
   latest designed page). A direction is passed on as THE SITE'S ART DIRECTION,
   which every page and the header and footer follow; a copied look makes new
   pages reuse the copied stylesheet, wrapper and `imp-` class patterns. `scripts/lib/scaffold-templates.js` has the
   starting bodies. Everything written must work from 360px wide up: mobile
   first, columns only from `md:` or `lg:` up, no fixed pixel widths.
   `scripts/lib/design-rules.js` holds the design brief (`DESIGN_RULES`), and
   every Claude request that writes a page gets it. Page writing streams the
   reply at `high` effort with room for 64000 tokens (`PAGE_MAX_TOKENS` in
   `lib/claude-writer.js`).
5. **Run `npm run check` before saying you are done.** It builds and then fails
   on broken internal links and duplicate URLs.
6. **Markdown bodies are templated first, then rendered.** `{{ site.contact.email }}`
   and `{{> stats }}` work inside content files. Escape literal braces if a post
   needs to show template syntax.
7. **Do not invent facts.** Statistics, client names, release numbers and
   claims about how a product or platform behaves need a source. If unsure, describe the shape of the
   thing rather than quantifying it.
8. **Read `knowledge/notes.md` and `knowledge/work-log.md` before changing
   content.** They hold the owner's standing instructions and what earlier
   Claude runs changed. Follow the notes; treat the log as history, not fact.

## Common tasks

**Add a product, service, page, post or case study**

```bash
npm run new product "Field Audit Trail Viewer"
```

Fill in the frontmatter. Navigation, listing pages, the footer, sitemap, RSS and
the search index all update on the next build. Nothing else needs touching.

**Change something site-wide**

| Change | File |
| --- | --- |
| Phone, email, address, opening hours, booking link | `site.config.json` → `contact` (`phone`, `address` and `hours` are free text; the footer shows them with the email when `showContact` is on, and `lib/schema.js` adds the phone and address to the organisation's structured data). Sites made before they existed get them, empty, from migration `0001-contact-phone-address-hours`, because the web app only saves fields a file already has |
| Logo, icon, favicon, name | `site.config.json` → `brand`: `logo` (the full logo, in place of the icon and name in the header), `logoDark` (the dark footer's; empty uses `logo`), `logoMark` (the square icon beside `logoText` when there's no logo), `favicon` (empty uses `logoMark`). Empty means not set. The web app uploads them to `assets/img/brand/` |
| Nav or footer structure | `content/data/navigation.json`. A page can also add itself: frontmatter `menu: header`, `footer` or `both` (optional `menuLabel`, `menuOrder`) puts it after the listed links, once (`selfListed` in `lib/content.js`); footer ones go into the column marked `"auto": true`, else the first, else a new "Pages" column. Drafts never do |
| Header and footer look | `content/data/navigation.json` → `appearance`: `header` `theme` (`light`/`dark`/`brand`), `layout` (`right`/`center`/`left`: where the menu sits), `sticky`, `style` (`bar`/`floating`: a rounded bar with space around it), `transparent` (see-through over the top of the page until scrolled), `shrink` (lower once scrolled); `footer` `theme` (`dark`/`light`/`brand`), `layout` (`columns`/`centered`/`minimal`), `showTagline`, `showContact`, `showSocial` (icons for `site.config.json` → `social`, as `nav.social`), `cta` (`{ title, text, label, url }`: a call-to-action strip above the footer, shown with a label and a link that resolves), `copyright` (after `© <year>`; empty = site name, "All rights reserved."). `navAppearance` in `lib/content.js` checks and defaults them into `nav.appearance` (on `nav`, not `data`, because `scaffold-schedule.js` renders the partials with only `site` and `nav`), adding `tone`, the `logo` for that background and `footer.hasContact` (whether any contact detail is set, for a designed footer's contact heading). `header.html`/`footer.html` put `theme`/`tone`/`layout`/`style` in data attributes and style them with `group-data-[…]/header` variants, since templates can't compare values; `assets/js/site.js` keeps the header's `data-scrolled` up to date for `transparent` and `shrink`. The Twinstack web app detects support by `nav.appearance` in both partials and `navAppearance` in `content.js`, and the newer options by `nav.appearance.header.style` in `header.html` and `nav.appearance.footer.layout` in `footer.html`; its installer copies both partials, `content.js` and `site.js` |
| Headline stats | `content/data/company.json` |
| FAQ entries | `content/data/faq.json` |
| The homepage | `content/pages/home.md` (`url: /`). It's an ordinary page with the `page` layout, so its body is what it shows. Older copies have a `home` layout fed by `content/data/home.json` |
| The site's font and accent colour | `styles/main.css` → `@theme` (`--font-sans`, loaded in `base.html`; `--color-brand`) |
| Page shell, meta tags, schema | `templates/partials/base.html` (renders `page.seo`), `scripts/lib/seo.js`, `scripts/lib/schema.js` |
| The "page not found" page | `templates/partials/not-found.html`, which `build.js` builds as `404.html` (GitHub Pages serves it for any missing address). A page of the site's own at `url: /404.html` replaces it. Either way the page gets `notFound: true`; it isn't in the sitemap, the search index or `check.js`'s pages |
| Visit counting | `site.config.json` → `analytics` (`endpoint`, `key`), written by the Twinstack web app when the owner turns analytics on; `base.html` then loads `assets/js/analytics.js`. Cookieless: it sends the path (without the base path), the outside referrer's host, `utm_source`/`utm_medium`/`utm_campaign`, the screen width and the time zone, plus clicks on phone, email, WhatsApp and outside links. It sends nothing on localhost, with Do Not Track or Global Privacy Control, or after `?twinstack-analytics=off`. The web app detects support by `site.analytics.key` in `base.html` and reads the event fields (`t`, `p`, `nf`, `r`, `us`, `um`, `uc`, `w`, `tz`, `k`, `h`), so keep them in step |
| Site agent (the chat helper in the page's corner) | `site.config.json` → `agent` (`endpoint`, `key`, `name`, `greeting`, and when set `remember` (days), `consent: "banner"`, `color`, `position`, `icon`, `iconImage`, `label`; `base.html` passes each as a `data-` attribute, with `site.brand.logoMark` as `data-logo`). While it has a key, `build.js` also writes `agent-index.json`: every page's visible text from its rendered main part (`lib/agent-index.js`, `AGENT_TEXT_MAX`), which the web app's agent answers from, written by the Twinstack web app when the owner turns the site agent on; `base.html` then loads `assets/js/agent.js`. Dependency-free, in a shadow root (keyboard reachable, Esc closes, respects `prefers-reduced-motion`, lifts itself above a cookie or consent banner fixed to the bottom, takes `--color-brand`). It posts `text/plain` JSON batches to `<endpoint>/<key>/events` (`s` session id from sessionStorage, `p` path without the base path, `w` width, `e` events: `v` page view, `h` hover with `l` label, `u` link (site path, `ext:<host>`, `tel`, `mail`), `x` kind and `d` ms, `c` click, `s` scroll %, `t` seconds, `x` leaving), sends a link or button's rest while the pointer is still on it (slipping off its edge for under 0.3 s, `SLIP_MS`, doesn't end the rest) (on touch screens, which have no hover, scrolling stopping for `STILL_MS` with a link or button in the middle of the screen counts as resting on it, else the section there, `inFocus`; and a fast flick back to the top after 10 s counts as leaving) (at 0.4, 1.5 and 2.5 s, `CHECKPOINTS`, each only what's new) and a batch held back by one in flight as soon as it returns, shows a suggestion the answer may carry, reports `accepted`/`dismissed`/`ignored` to `/outcome` and sends typed questions to `/ask`. Never reads form fields, form values or other page text; with Do Not Track or Global Privacy Control it only sends questions. The web app detects support by `site.agent.key` in `base.html` and reads those fields (`server/src/site-agent-rules.js`), so keep them in step |
| Other services' code (Google Analytics, a chat widget) | `content/data/scripts.json` → `items`: `name`, `code`, `place` (`head`, or `body`: the end of the page), `pages` (`"all"`, which includes the 404 page, or a list of addresses), `on`. `pageScripts` in `lib/content.js` picks a page's code and `build.js` hands it to `base.html` as `customHead`/`customBody`, only for a published build: `--drafts` and `--proposal` builds (the web app's previews) leave it out. `check.js` errors on a script with an unclosed tag and warns about an address that isn't a published page. The Twinstack web app edits the file on its Custom code screen and detects support by `customHead` in `base.html`. Pages kept as they are in `static/` don't go through `base.html`, so they don't get these |
| Title format, X handle, search console verification | `site.config.json` → `seo` (see "Search engine optimisation" below) |
| A page's structure | The page's own body. Old copies' per-type layouts in `templates/layouts/` |

**Add a new content type** (for example, `events`)

1. Add an entry to `site.config.json` → `collections`.
2. Give it `"layout": "page"` (and `"layout": "page"` in its `index`). Its listing page loops the collection in its body, as `scaffoldBody('listing')` writes it. `npm run nav:add` does all of this.
3. Create `content/events/` and add markdown.
4. Optionally add a `type: "collection"` entry to `navigation.json`.

No build code changes.

**Edit an existing page with Claude**

```bash
npm run page:edit:preview -- products "Add a short section listing the 5 most recent blog posts"
npm run page:edit -- products "Add a short section listing the 5 most recent blog posts"
```

`<page>` is a content slug, a URL, or a path under `content/` or `templates/`.
`scripts/edit-page.js` reads the whole file, sends it to Claude with the
template engine syntax and the context variables available to that file
(collections, `content/data/` files and partials are read from the site as it
is, so new ones reach the prompt automatically), and writes back the complete
file. A file over `PATCH_ABOVE` (24,000 characters, usually a page copied from a website) isn't written again: Claude replies with up to 40 FIND/REPLACE edits (`PATCH_OUTPUT`), applied in place by `applyPatchReply`, which asks once more for any whose FIND didn't match exactly once and then runs the same checks; rewriting 100 KB of HTML took minutes, most of a new account's free credits, and was cut off at the token limit. It refuses to write if Claude's reply was cut off at the token limit,
looks truncated, drops a required frontmatter field, or has unbalanced
`{{#if}}`/`{{#each}}` blocks.

A content page whose layout reads shared data (`pageSources`: `data.<name>` in
its layout and the partials it includes, by name or through a data file's
`"partial"` fields) is edited together with that data. (The template's
homepage is an ordinary page; in older copies its `home` layout shows the
sections listed in `content/data/home.json`, never `home.md`'s body.) Claude
then gets the page, those `content/data/*.json` files and the templates for
reference, and returns each file it changes in a `===== FILE: <path> =====`
block (`buildPageEditPrompts`, `readPageEditReply`). A data file must stay
valid JSON and a section may only name a partial that exists; the changed data
files go in the proposal's `"files"` and are written with the page. The
`section-content` partial shows the page's body as a section, which is how
free-form content gets onto such a page: list
`{ "partial": "section-content", "heading": … }` where it should appear.

**Write a page yourself, then let Claude finish it**

```bash
npm run page:generate:preview -- permission-audit
npm run page:generate -- permission-audit "Keep it to three sections"
```

Write the page's `.md` the way you'd brief a writer: rough copy, pasted text,
lists, `![](…)` images, `<img src>`, bare image URLs or `assets/img/…` paths,
and notes to the writer (`<!-- … -->`, `TODO`, `[note: …]`). `--generate`
sends that draft to Claude together with the page's layout template, so
Claude fills the frontmatter fields the layout renders (a service's
`tagline`, `deliverables`, `steps`…) from the draft, writes the body in house
style and places every image with alt text. Every image in the draft is found
automatically and sent as vision input (up to 20, 18 MB). If the API can't
download an image URL, the request is retried with that URL named but not
shown. The draft is the only source of facts: Claude is told to add none.
Its reply is checked before anything is written. These **problems** block the
write: a changed or added `slug`, `url`, `layout`, `date`, `draft` or `order`;
an image from the draft that's missing, or one that appears from nowhere; a
partial that doesn't exist; frontmatter the site's parser can't read; a reply
cut off at the token limit. **Warnings** are printed but don't block: links to
pages that don't exist, leftover notes, a `# ` heading, banned phrases, a
draft image that isn't in the repo yet. Queue entries take
`"mode": "generate"`, and then the instruction may be empty.

**Convert an existing HTML page into a page**

```bash
npm run new page "About us"
npm run page:edit:preview -- about-us --from-html=old-site/about.html
npm run page:edit -- about-us --from-html=old-site/about.html "Put the history table last"
```

`--from-html=<file>` takes an HTML file inside the repo (up to 2 MB) and
replaces the page with it. By default the page keeps its own HTML and CSS (the
`--keep-styles` behaviour described below, which is still accepted as a
flag); queue entries do the same unless they say `"markdown": true`. With
`--markdown` its content is converted to markdown instead, as this section
describes first. The target must
already exist under `content/`, because it decides where the page lives. The
replacement is complete: before Claude sees the page, `replacedPage` cuts its
frontmatter down to `REPLACE_KEEPS` (the locked fields plus `title`,
`description`, `noindex`, `navHidden`, `author`, `category`, `tags`,
`focusKeyword`, `canonical`) and drops
its body, so the old hero, highlights, FAQ topics, call to action and copy
can't carry over. The old description always goes, and the old title goes
when the HTML has a `<title>` or `<h1>`. A meta description of at most 160
characters is put in as the description by code; `replacementProblems`
refuses a reply that changes it or has no title, and Claude retries. In
markdown the title comes from the `<h1>`; with `--keep-styles` from the
`<title>` without the old site's name, because the page shows its own heading.
Claude fills other layout fields only from the HTML. The dropped fields are
listed as a warning. Replies are read with `fileFromReply`, which takes the
file from its frontmatter on, because a review reply sometimes starts with a
checklist.
`scripts/lib/html-source.js` cleans the HTML before Claude sees it. It
removes scripts, styles, comments and embedded `data:` images. When `<main>`
holds most of the text, it removes everything outside `<main>`. It also
removes the old site's header, footer, navigation, sidebars and cookie banners,
which it finds by tag (`header`, `footer`, `nav`, `aside`), by role (`banner`,
`contentinfo`, `navigation`, `complementary`) and by class or id
(`site-header`, `footer`, `navbar`…). A `<header>` or `<footer>` inside `<main>`
or `<article>` is the content's own (an article's title or date) and stays. A
`<nav>` counts as the old site's only above the page's `<h1>` or below its last
heading. Between the headings (a section bar, a table of contents) it's the
page's own and stays. Breadcrumbs always go, except with `--keep-sidebars` (below). Claude is told to leave out any chrome that is
still there, and to keep the page's wording rather than rewrite it. Placeholder
frontmatter from `npm run new` is filled from the HTML (the meta description,
the `<h1>`, the intro paragraph). The content is refused if it's over 150,000
characters once cleaned. Images with http(s) URLs and images whose paths exist
in the repo are sent as vision input. Relative paths to the old site's files
are left out, and each one is listed as a warning. These **problems** block the
write: the same frontmatter, locked-field, partial and cut-off checks as
`--generate`, and an image that isn't in the HTML or the repo. **Warnings**: a
page with less than half the HTML's text, an image from the HTML that was
dropped, links to pages that don't exist, and the list of what was removed.

A conversion is checked and corrected, never trusted on Claude's first reply
(`reviewConversion`, up to `MAX_ATTEMPTS` = 3 requests). After each reply the
script runs the checks above plus `missingContent`. That check lists every
heading, paragraph, list item, table cell, quote and caption of the HTML (not
the `<h1>`, which becomes the title) whose first eight words aren't in the
file. The second request always happens: Claude gets its conversion back with
the issues found, or with a request to review it against the HTML line by
line. A third request happens only if issues remain. The attempt with the
fewest problems, then the least missing content, is kept, with later attempts
winning ties. The first request and the reviews are cached (`requestClaude`'s
`cache`), so each review pays a tenth for the HTML and the earlier replies it
resends. Missing content in the kept version becomes warnings, and the
proposal's `"checks"` lists each attempt's result.
The work log records `page:convert`, the proposal has `"mode": "convert"` and
`"source"`, and queue entries take `"mode": "convert", "source": "<file.html>"`.
The Twinstack web app detects the feature by searching `edit-page.js` for the
literal `--from-html`.

Add `--keep-styles` (plus `--css=<file.css>` for each stylesheet the page
links) to keep the old page's look instead of converting it to markdown:

```bash
npm run page:edit -- about-us --from-html=old-site/about.html --keep-styles --css=old-site/css/style.css
```

The body is then copied by code, not by Claude. Header, footer and navigation
are removed as above (a mobile menu or off-canvas drawer counts as
navigation, and skip links go everywhere), but what sits outside `<main>` is
kept: there it's the page's own, like a chat button, a pop-up form or a toast,
and the copy must have it. The rest keeps its elements, classes, ids, inline
styles, SVG, `data-*`, event handlers, `javascript:` links, `<template>`,
`<canvas>` and `<noscript>` (only `srcset`/`sizes` and integrity attributes go).
Each class is prefixed `imp-`, so the site's components and
Tailwind utilities (Tailwind scans `content/`) never match imported markup.
The body is written as one raw HTML block inside `<div class="imported-page">`,
with no blank lines (the markdown renderer ends a raw block at one) and with
`{{`/`}}` escaped as entities.

`scripts/lib/css-scope.js` builds the page's stylesheet. Its inputs are the
`<style>` blocks and the uploaded files, in the page's own cascade order: an
upload whose file name matches a `<link href>` takes that link's place, and
the rest come first. A link nothing was uploaded for (and that no global
stylesheet stands in for) is downloaded from its address, as Claude Code would
fetch it: a CDN's icon font such as Font Awesome, a framework, or a relative
path on the old site when the page names its address (`<base href>`, its
canonical link or `og:url`, see `pageBaseUrl`). The download's `url()`s are made
absolute against where it came from, and the sheets it `@import`s are
downloaded into it (`downloadStylesheet` in `edit-page.js`). Only a download
that fails is a warning. The same address resolves the page's relative images,
scripts and inline `url()`s, which then load from the old site, with a warning
to upload them if this site will replace it. A `media` attribute wraps its
sheet in `@media`, so a print stylesheet stays print-only. The non-blocking
patterns count as what they become once loaded (`linkedStylesheet` in
`html-source.js`): `media="print" onload="this.media='all'"` is a sheet for every
medium, and `rel="preload" as="style" onload="this.rel='stylesheet'"` is a
stylesheet. A `<noscript>` copy of a link is left out. Linked stylesheets from web-font services
(Google Fonts, Bunny, Typekit, Fontshare) go into the page's `fonts`
frontmatter list, which `base.html` loads in `<head>` the way the original did,
so text never shows in fallback fonts first. Every selector is put under
`.imported-page`, and class names get the same prefix. Rules for classes or
ids that no longer exist in the body are dropped, which removes the old header
and footer CSS and unused framework rules. Classes inside `:not()`, `:is()`,
`:where()` and `:has()` don't count for that.

Other pages' CSS is handled too:
- `html`/`body`/`:root` rules become the wrapper's, keeping pseudo-elements
  (`body::before` is the wrapper's `::before`).
- The old `<html>` and `<body>` classes and ids go onto the wrapper, so
  `body.home .x`, `.home .x` and `#page .x` still apply. A class that elements
  inside the page carry too (`<html class="w-full">` and `<svg class="w-full">`)
  keeps matching them as well as the wrapper.
- `*` and `*::before` also match the wrapper, through `:where()` so they keep
  zero specificity, as they matched `<body>`.
- `[class^="col-"]`-style attribute selectors get the prefix.
- `@keyframes` names get the prefix (and `animation` values follow, as do
  custom properties like Tailwind 4's `--animate-spin`), so they can't clash
  with the site's `pulse` or `spin`.
- `@layer` names get the prefix, with an order statement at the top.
- CSS nesting has its class names prefixed.
- When the page set its root font size (`html { font-size: 62.5% }`), its rem
  values in CSS and inline styles are rescaled. Sizes relative to the parent on
  root rules become px, because the wrapper's parent is the site's page.
- `inherit` in a `body` rule takes what the page's `html` rules set
  (`htmlDeclarations`), or the initial value: both are the wrapper, so it
  would otherwise inherit the site's page (Tailwind's preflight sets
  `html { line-height: 1.5 }` then `body { line-height: inherit }`).
- `overflow: hidden` on the root becomes `clip`. On a real page it belongs to
  the viewport, but on the wrapper it would make a scroll container and break
  `position: sticky`.

Two zero-specificity rules isolate the page from the site:
`:where(.imported-page) { all: initial; display: block; margin: 8px }` makes
the wrapper start like a fresh `<body>`, with the browser's default margin
rather than the site body's size, and
`:where(.imported-page *:not(svg, svg *)) { all: revert }` rolls the site's
preflight and base layer (heading colours, `text-wrap: balance`, img display)
back to browser defaults. SVG is left out because its geometry (`r`, `cx`,
`d`, `width`) comes from attributes that count as styling, which `revert`
would wipe; `<svg>` itself only reverts `display`, `vertical-align` and
`box-sizing`. SVG definitions the kept content uses but that lived outside it
(an icon sprite of `<symbol>`s for `<use href="#i-arrow">`, a gradient for
`fill="url(#g)"`) are copied into a hidden `<svg>` at the end of the body
(`svgDefinitions` in `html-source.js`). Matching rules do the same for `::before`/`::after` (the reset
would make them border-box and resize them), `::marker`, `::placeholder` and
`::selection`.

`revert` also removes the styling browsers give old HTML attributes (and the 1px padding a `<table>` gives its cells even without `cellpadding`). So
`presentationalHints` in `html-source.js` turns those attributes into
zero-specificity rules placed after the isolation: `<font color face size>`,
`bgcolor`, `background`, `align`, `valign`, `width`/`height` (with the image's
aspect ratio), `nowrap`, table `border`, `cellpadding` and `cellspacing`, and
the old `<body>`'s `bgcolor`/`text`. They rank like browsers rank attribute
styling: above defaults, below every real rule. When the imported CSS uses
layers, the isolation and these rules go in `imp-reset` and `imp-attributes`
layers ordered before the page's own. Every imported rule still wins over all
of these.

Scroll-reveal effects are kept when the CSS shows the common pattern
(`detectReveal` in `css-scope.js`). In that pattern, `.R .T { opacity: 0 }`
hides elements until a script puts `R` (usually `js`) on `<html>`, and
`.R .T.S` shows them once the script adds `S`. Those rules are kept with `R`
moved onto the wrapper (`.imported-page.imp-js .imp-rv`), and the wrapper gets
`data-reveal`, `data-reveal-root` and `data-reveal-state`. When the page's own
script uses the usual forms, the wrapper also gets `data-reveal-margin` and
`data-reveal-threshold` (from an IntersectionObserver) and
`data-reveal-stagger` (from a `(i % n) * ms` transition delay).
`assets/js/site.js` plays the effect back, and only it adds the root class, so
without JavaScript nothing is ever hidden; when the page's own script is kept
it does the same, harmlessly. The result goes to
`assets/css/imported/<page>.css` (refused over 600 KB).

**The page's scripts are kept** (`keptScripts` in `edit-page.js`, from
`scriptsIn` in `html-source.js`), in document order and place: ones in
`<head>` stay in `<head>`, the rest go at the end of the body, before
`DOMContentLoaded` as they ran. Inline scripts are saved as
`assets/js/imported/<page>/inline-<n>.js`; ones from a URL load from it; ones
from the old site's own files come from `--js=<file.js>` uploads (matched by
file name like `--css`, saved to the same folder) or the repo, and a missing one
is a warning. JSON-LD and non-JavaScript script types are left out. The page's
frontmatter lists them as `scripts:` (`src`, `head`, `module`, `nomodule`,
`defer`, `async`, all always written, because template lookup walks the
context stack), and `base.html` loads `assets/js/imported-page.js` before them
with `scriptHtmlClass`, `scriptBodyClass` and `scriptRemoved`. That runtime
makes the copy look like the original to its scripts:
- each element gets its original class names back next to the `imp-` ones, and
  a class a script adds or removes later (or an element it inserts, or a
  `<template>` it clones) is mirrored to its `imp-` twin by a MutationObserver;
- the old `<html>`/`<body>` classes go on the site's `<html>`/`<body>`, and what
  scripts change there is mirrored onto the wrapper (where the CSS has them);
- `getElementById`/`querySelector` for an id or class that left with the old
  header, footer or navigation return a detached stand-in rather than null, so
  a script that set up the old menu first doesn't stop with an error.

With scripts kept, `scopeCss` gets `scripted`: rules for classes and ids that
aren't in the markup stay (a script may add `is-open` or a library
`aos-animate` later), bar the removed parts' (`dropClasses`/`dropIds`). A
leading class that's on no element (`.js .reveal`) is matched both on the
wrapper and on an element inside. **Pass 5** (`scriptCheck` in
`render-check.js`) loads the original and the copy with their scripts running,
scrolls through each, and warns about errors (uncaught exceptions,
`console.error`) the copy raises that the original doesn't. Known limit: a
script that finds the old header by tag (`header`, `nav`) rather than id or
class gets nothing, or the site's own header. `site.js` skips imported pages'
elements (an imported `group` class isn't the site menu).

Claude writes only the frontmatter, from a text version of the page. It's
checked after each reply, and Claude gets up to `MAX_ATTEMPTS` (3) tries to
fix problems such as a changed locked field. The script adds
`stylesheet: /assets/css/imported/<page>.css`, `fonts` and `hideCta: true`,
because the page brings its own call to action.

Then the copy is tested before it's shown or written (`testStyledPage`):
- **Pass 1** pushes the body through the site's own template engine and
  markdown renderer. It must come out unchanged, and with all of the
  original's text. A failure is a problem, which blocks the write.
- **Passes 2–4** are `scripts/lib/render-check.js`, which renders the original
  and the copy side by side in headless Chrome at 1280, 768 and 390px.
  - The original side is the old page minus what's removed on purpose, with
    no scripts, the uploads standing in for its links, and a viewport tag.
  - The copy side is the site's compiled `assets/css/main.css` with the page's
    fonts and stylesheet, and the rendered body inside `<main>`.
  - It compares every element's box and computed style, every
    `::before`/`::after`, and the forced `:hover` state of each class the CSS
    gives one.
  - Differences become warnings: the first five per width, and a count.

The browser comes from `CHROME_PATH`, the usual install locations or PATH. It
needs Node 22+ for the built-in WebSocket. Without either, those passes are
skipped and say why. `--no-render-check` skips them on purpose. The results
are printed and saved as the proposal's `"checks"`.
`templates/partials/base.html` loads `page.stylesheet` after `main.css`. A
page whose `stylesheet` is under `/assets/css/imported/` renders through
`templates/layouts/imported.html` whatever its `layout` (`scripts/build.js`):
its HTML edge to edge between the site's header and footer, with no hero,
`.prose-site`, FAQ, call to action or related items, and no FAQ schema. Claude
only writes `title` and `description`; the frontmatter is limited to
`REPLACE_KEEPS` after every reply, so no old content field survives.

**Global stylesheets.** A `.css` line in `scripts/site-tree.md`
(`- css/style.css`) declares CSS the design's pages share. Scaffolding creates
it as `styles/global/<path>` (from `scripts/site-tree-content/<path>` if that
exists, otherwise a starter comment); `globalStylesheets()` in
`lib/scaffold-tree-runner.js` lists them. Every `--keep-styles` conversion
applies the declared globals the page links, without an upload
(`globalSheets`/`standIns` in `edit-page.js`): each one a `<link>` points at
(same file name, path suffix preferred) takes that link's place in the
cascade. A global the page doesn't link isn't applied (with a warning): the
page may come from another design, and its reset or root font size would
change it. Uploads still win: a `--css` upload with a global's file
name is used for the page and saved over `styles/global/<path>` (it's in the
proposal's `"files"`), with a warning that pages converted earlier keep the
old version until they're converted again. Global CSS is scoped and pruned
into each page's own stylesheet like the rest, so it never reaches the site's
own pages, header or footer. Tailwind doesn't scan `styles/global/`.

Warnings list linked stylesheets that weren't uploaded (other external ones
are never fetched), `url()` references to files the site doesn't have, and
images that were left out. The dry-run proposal carries the stylesheet in
`"files": [{ "file", "content" }]`, and queue entries take
`"keepStyles": true, "css": [...]`. The web app detects this by searching for
the literal `--keep-styles`. Imported stylesheets are the one exception to
TAILWIND-GUIDELINES.md: they're the old site's CSS, regenerated by converting
again, so don't hand-edit them into the design system.

Pass `--image=<path|url>` (repeatable) to give Claude images to look at and
place in the page. A path is a file in the repo, such as
`assets/img/uploads/team.jpg`, which the page references as
`/assets/img/uploads/team.jpg`. A URL is used as-is. Both are sent as vision
input through `resolveImages()` in `scripts/lib/claude-writer.js`, and queue
entries accept an `images` list. With `--dry-run`,
`--proposal-out=<file>` also saves the complete proposed file as JSON
(`file`, `mode`, `content`, `problems`, `warnings`…). The Twinstack web app
uses it to show the preview and then write exactly that version, and it
detects what a copy supports by searching `edit-page.js` for the literal
strings `--proposal-out`, `--generate`, `--from-html` and `--keep-styles`, so
keep all four in the file.
`ANTHROPIC_BASE_URL` overrides the API host for a proxy or a mock.

The model is `TWINSTACK_MODEL` when set (the Twinstack web app passes the account's chosen
model), otherwise `site.config.json` → `automation.model` (`claude-opus-5-5`); each script
reads it into `CLAUDE_MODEL`. The scripts also read `TWINSTACK_FAST_MODEL` (the web app sets it
to a cheaper `deepseek-*` model its proxy routes), and every use of it falls back to
`CLAUDE_MODEL` when its request fails, is declined or its result fails the checks:
- `edit-page.js` (`pageModel`): an edit or a generated page under `content/`, when there's a
  design to follow (the page's own for an edit, `isDesigned`, or another page's,
  `styleReference`). A `--markdown` conversion too (the HTML page holds all its content):
  its review and correction use the same model, and `CLAUDE_MODEL` also takes over if its best
  attempt leaves out any of the page's content. Photos from the site's files go with it (it reads images); a photo by web
  address keeps the request on `CLAUDE_MODEL`, which fetches it.
- `TWINSTACK_TASK_SIZE` (the web app measures each page edit, generated page and header and footer
  request from its instruction: `small`, `standard` or `complex`) comes first in `pageModel` (header
  and footer requests ignore it, below): `complex`
  stays on `CLAUDE_MODEL`, and a `small` edit (wording, facts, removals, a one-property tweak) goes
  to `TWINSTACK_FAST_MODEL` even on a page with no design yet. Unset or `standard`, the rules below
  decide. The web app detects support by the literal `TWINSTACK_TASK_SIZE` in `edit-page.js`.
- `TWINSTACK_EFFORT` (`low`/`medium`/`high`, default `high`) is the effort `edit-page.js` asks for
  when it writes a page (`askClaude`) or the header and footer (`applyChrome`). The web app passes
  `medium` for a site's first homepage and first header and footer. Conversions' reviews keep
  `high`.
- `TWINSTACK_DESIGN_REVIEW` (0–3, or `--design-review[=<n>]`; the web app passes 1 for a site's
  first homepage) makes `edit-page.js` look at the page it wrote (`reviewDesign`):
  `lib/design-review.js` builds the site with the page in place (`build.js --proposal --out` into
  `.git/twinstack-design-review/`), serves it on a loopback port and screenshots it in headless
  Chrome, one screen at a time at 1280 and 390 px wide; the screenshots go to
  `TWINSTACK_REVIEW_MODEL` (else `CLAUDE_MODEL`, at medium effort) in the same conversation, which
  answers with `<<<<<<< FIND` / `=======` / `>>>>>>> REPLACE` fixes (or `NO CHANGES`); it's told how many
  phone screens long the page is (past about 8, it tightens it) and to take out sample people, opening
  hours, prices or contact details the request didn't give. The fixes are applied by
  `applyFixes` (a FIND that isn't in the page exactly once is skipped). The fixed page must pass
  the same checks as the first reply, or the last good version stays; each round is listed in the
  proposal's `checks`. Edits of shared data
  (multi-file) and conversions aren't reviewed. Without Chrome or Node 22+ it's skipped with a
  warning, never a failure.
- `edit-page.js` (`chromeModel`): every `--chrome` request, whatever the site's design and
  `TWINSTACK_TASK_SIZE` (a site with no design yet and a complex direction included);
  `CLAUDE_MODEL` only takes over when its result errors, is declined or fails the checks.
- `edit-page.js` (`writeFrontmatter`): a `--keep-styles` conversion's title and description (the
  body is copied by code either way).
- `scaffold-schedule.js` (`jobModel`): a scheduled page on a site with a designed page, when the
  job needs no web research (the cheaper model can't search).
- `edit-md.js`: markdown file edits.
- `seo.js --claude` (`writeSearchText` in `lib/seo.js`) and new pages' search text (below). Its
  best attempt is kept even with issues left (shown as warnings): `CLAUDE_MODEL` is asked only when
  it errors, is declined or brings back no title and description.
- The work-log summary (`summarizeChange`, falling back to `SUMMARY_MODEL`).

The proposal's `model` names the model that wrote it, and `checks` says so in plain words. The
first design, markdown conversions and the header and footer always use `CLAUDE_MODEL`.

**New pages get search text** (`lib/search-text.js`, `addSearchText`): when `edit-page.js` writes a
page's first real content (its skeleton or draft written for the first time, or an HTML page
brought in) and when `scaffold-schedule.js` writes a scheduled page, `TWINSTACK_FAST_MODEL` writes
its `metaTitle`, `metaDescription` and `focusKeyword` with the same prompt and checks as
`seo.js --claude`, falling back to `CLAUDE_MODEL`. Only missing fields are set (plus a missing or
placeholder `description`), `noindex` pages get none, and without `TWINSTACK_FAST_MODEL` nothing is
added. Later edits of a designed page leave the search text alone. A failure is a warning, never a
failed change. The file must exist when it runs (the site is loaded with the new text in its
place), so `scaffold-schedule.js` writes the page first. Every request
goes through `modelOptions` in `lib/claude-writer.js` (copied into `edit-md.js` and
`seo.js`, which the web app installs without it): an effort level (`high` for page
writing, `medium` otherwise) on models that take one,
and server-side refusal fallbacks (`fallbacks: "default"`) on the 5.x models. These
models think on every request and the thinking counts toward `max_tokens`, so limits
leave room for it. `requestClaude` streams the reply, so page writing can use
`PAGE_MAX_TOKENS` (64000); `edit-md.js` and `seo.js` make their own unstreamed
requests, so keep those at 16000 or less, or a reply can outlast fetch's 5-minute wait.

Run with no `<page>` argument and it works through the queue in
`scripts/page-commands.json` instead — a list of `{ file, instruction }` jobs,
applied in order, each one removed from the queue once it's written. Add jobs
to that file by hand any time; `npm run page:edit:list` prints what's pending
without running anything. A `<page>` argument on the command line always runs
that one edit immediately and never touches the queue file. Always
`npm run check` afterwards.

**Design the header and footer with Claude**

```bash
npm run chrome:design:preview                         # print Claude's header and footer, write nothing
npm run chrome:design -- "A dark header with the phone number"
```

`edit-page.js --chrome ["<direction>"]` has Claude design `templates/partials/header.html`
and `footer.html` together, in one request, in the look of the site's pages
(`styleReference`). `base.html` puts them around every page, so the result is one design
across the whole site, and page bodies never draw their own (`BLANK_LAYOUT_RULES`).
`scripts/lib/chrome.js` holds the brief (`CHROME_RULES`) and the checks: the look is
Claude's, but everything shown comes from data — the menu, dropdowns, button, footer
columns and legal links from `content/data/navigation.json`, the logo from
`nav.appearance.*.logoOnLight`/`logoOnDark`, the copyright, tagline and contact switches
from `appearance.footer`. These **problems** block the write: a missing file or any lost
piece of that data, the phone menu's contract with `assets/js/site.js`
(`data-nav-toggle`, `id="primary-nav"`, `data-open="false"`), the `data-designed="claude"`
mark, a `<script>`, `page.*` (scaffold-schedule renders the partials with only `site` and
`nav`), unbalanced blocks or a render error. The reply is two `===== FILE: <path> =====`
blocks. `--dry-run --proposal-out=` saves a proposal with `"mode": "chrome"`, the header as
`file`/`content` and the footer in `"files"`; `build.js --proposal` builds them as partial
overrides and writes `url: "/"`. The work log records `chrome:design`. The Twinstack web app
detects support by the literal `--chrome` in `edit-page.js`, and hides the header and
footer style switches when the partials carry `data-designed="claude"`.

**Keep a converted page's own header and footer**

`--with-header` and/or `--with-footer` (with `--from-html`, keeping styles) make the
page's own header and footer the site's, copied exactly (`buildChrome` in `edit-page.js`).
`cleanHtml` hands back what it removed as `chrome.header` (header, navigation and mobile
menus before the content starts) and `chrome.footer` (footers, cookie banners, anything
after it); breadcrumbs and sidebars are never kept. Each part is written into its partial
inside `<div class="imported-chrome" data-designed="copied" data-chrome-id="<id>"
data-chrome-from="<file>">`, with classes prefixed `imp-` like the page's, and its CSS is
scoped to `.imported-chrome` into `assets/css/imported/chrome-<id>.css`, which the partial
links (`scopeCss({ chrome: true })`: no body margin, and from `html`/`body` rules only what
they pass down: font, colour…). `<id>` hashes the HTML, so another conversion never takes
these files. The scripts that drive them (inline ones naming one of their ids or own
classes, and the files and URLs the page loads, bar analytics) are copied to
`assets/js/imported/chrome-<id>/` and listed in a `<template>`; a loader writes them in after
`assets/js/imported-page.js` (now multi-root and safe to load twice), with stand-ins for the
converted page's own parts. On the converted page itself (its wrapper has
`data-chrome-source="<id>"`) the page's scripts already run them, so the loader stops. On
other pages, links to the converted page's sections (`#pricing`) are pointed at it, and a
fixed or floating header gets a spacer of its height (`[data-chrome-spacer]`, hidden on
imported pages, which were made for it). The render check compares the header and footer
too. The proposal carries both partials, the CSS and the scripts in `"files"`; the web app
allows the partials only with `data-designed="copied"`, detects support by the literal
`--with-header`, and puts the standard ones back with its header and footer installer.

How the header and footer are found and shared (`chromeKind`/`CHROME_TOKEN` in `html-source.js`, `buildChrome`/`chromeKey`/`ownChrome` in `edit-page.js`):
- A site's navigation box (`main-nav`, `site-navigation`, `nav-wrap`, BEM `__container`…) at the page's edges is the header with the logo it holds, not just its inner `<nav>`.
- An outer box is part of the header or footer it holds (`#header-outer`, `.footer-wrap`, `site-footer-container`), so none stays behind as an empty bar or a second footer. A theme's slide-out or off-canvas panel (`#slide-out-widget-area`, `.offcanvas-nav`, `.side-drawer`) is taken whole, so its menu stays hidden until opened. Page numbers under a list of posts stay with the page.
- Boxes the header sat in give the part's own wrapper their classes, ids (as `imp-id-<id>` classes, `wrapperIdClass`) and data attributes, per part, never the other part's. A box the page's content sits in too (a theme's page-wide wrapper, `shared` in `ancestorsAt`'s results) only passes styles down, like `<body>`: its z-index or size never reaches the header.
- Rules for a part's own ids also apply when a theme's script moves the element into the page (`alsoIn`).
- Pages share the site's header and footer when a visitor sees the same thing (`chromeKey`): the same words, links (however the address is written) and pictures (at any size). Which menu item is marked current, per-page classes and leftover attributes don't count. The shared menu marks the page being shown itself.

`--keep-sidebars` (keeping styles) keeps the page's own breadcrumbs and sidebars (`keepPageParts` in
`cleanHtml`): the Twinstack web app passes it for pages of a copied website ("Copy a website"), whose
sidebar is part of the design being copied. They still never become the site's header or footer. The
web app detects support by the literal `--keep-sidebars`.

`--own-chrome` keeps the page's own header and footer on that page alone, without the site's (frontmatter
`ownChrome: true`, which `base.html` reads), and `--site-chrome` always gives it the site's. Without either,
`ownChrome` in `edit-page.js` decides. The web app asks the owner when an HTML file is uploaded on its Files
screen, and detects support by the literal `--own-chrome`.

**Edit other markdown files with Claude**

```bash
npm run md:edit:preview -- scripts/site-tree.md "Add a careers page after faq.html"
npm run md:edit -- scripts/scaffold-schedule.md "Add a blog job for 2 November about field history limits"
```

`scripts/edit-md.js` is `page:edit` for markdown outside `content/`:
`scripts/site-tree.md`, `scripts/scaffold-schedule.md`,
`scripts/site-tree-content/*.md` and the docs. It refuses `content/` (use
`page:edit`), `dist/`, `node_modules/`, `static/`, dot-directories,
`CHANGELOG.md` and files over 40 KB. Claude returns the whole file, and the
file's line endings are kept. These **problems** block the write: a reply cut
off at the token limit, an empty reply, an unclosed ``` fence, frontmatter
that lost its closing `---`, a schedule job list that no longer parses
(`scripts/lib/schedule-jobs.js`, shared with `scaffold-schedule.js`), and a
site tree with no page lines left. **Warnings**: pages added to or removed
from the tree, a changed job count, a done job that changed, a file that
shrank by half. `--dry-run --proposal-out=<file>` saves the proposal with
`"mode": "markdown"`, which is how the Twinstack web app previews it. The web
app only offers the command when `scripts/edit-md.js` exists, and otherwise
installs `scripts/edit-md.js` and `scripts/lib/schedule-jobs.js` from this
repo's default branch into older copies. So `edit-md.js` imports only `ROOT`
and `readJson` from `lib/content.js` plus `lib/schedule-jobs.js`, and keeps its
own API call and site-tree parser: don't make it import anything newer.

**Search engine optimisation**

Every page's SEO is optional flat frontmatter (the parser has no nested maps):
`metaTitle` (the whole `<title>`, used as-is), `metaDescription`,
`focusKeyword` (the search phrase it's for; only the audit reads it),
`ogImage`, `ogImageAlt`, `canonical` (absolute, or root-relative) and
`noindex`. Without them a page gets the site's defaults:
`site.config.json` → `seo` → `titleTemplate` (`{title} | {site}`; also
`{name}` and `{tagline}`) or `homeTitle` for `/`, its `description` (or
the start of its body, `descriptionAuto` from `lib/content.js`), and its
`image` or `brand.defaultOgImage`. `seo` also holds `twitterHandle`,
`googleVerification` and `bingVerification`, and every key is optional.

`scripts/lib/seo.js` is the one place these rules live. `pageSeo()` gives
`build.js` the `page.seo` that `base.html` renders (title, description,
canonical, robots, Open Graph, Twitter, `article:published_time`), and a page
whose canonical points elsewhere is left out of the sitemap. `auditPages()`
scores every page out of 100 from its issues (`error` −25, `warning` −10,
`tip` −3, `note` 0): a missing or placeholder description, a title over
600px or description over 920px (measured with an Arial width table at 20px
and 13px, as search result previews do), duplicates, a keyphrase missing from
the title, description, heading or introduction, a social image that doesn't
exist or is an SVG, a bad canonical, images without alt text, thin pages.
`check.js` prints its errors and warnings. `setFrontmatterFields()` writes
fields in place, adding new ones after `description` and keeping line
endings; an empty value removes the field.

`scripts/seo.js` is the command line for all of it (usage in its header).
The writing rules live in `lib/seo.js` (`searchTextPrompts`, `searchTextIssues`,
`searchTextAttempts`, `writeSearchText`, which take the caller's own request function), shared
with new pages' search text (`lib/search-text.js`); `seo.js` keeps its own unstreamed request.
`--claude` sends Claude the page, the other pages' titles and descriptions,
and the knowledge files, asks for JSON (`metaTitle`, `metaDescription`,
`focusKeyword`), measures the reply like the audit does and asks for
corrections up to 3 times, keeping the best attempt. A page's own keyphrase is
kept unless a direction is given. Claude never sets the image, canonical or
noindex. A written change is logged as `seo:claude` with the new values as its
summary points (no extra request). `--all` reloads the site after each page,
so later pages don't repeat earlier ones. `--report=<file>` saves the audit as
JSON after any change and `--dry-run --proposal-out=<file>` saves a one-page
proposal (`"mode": "seo"`, the whole file in `content`, the fields in
`seo`): the Twinstack web app's SEO tab reads both, so keep their shapes in
step with its `server/src/seo.js`, and its `client/src/lib/seo.ts` copies the
width table and limits.

**Scaffold the whole page tree, or schedule pages for later**

`scripts/site-tree.md` is an indented bullet list of every page path the site
should have, each optionally followed by `— instruction` text for Claude to
write the body from. `npm run scaffold` walks it and creates whatever markdown
files are missing (`--force` to also overwrite existing ones, `--file=` to use
a different tree file); `npm run scaffold:preview` prints the plan without
writing. A line whose path ends in `.css` declares a global stylesheet and is
scaffolded to `styles/global/<path>` (see "Global stylesheets" above). A page
path may contain spaces (`about 2.html` becomes `about-2`), a path without an
extension is a page (`thank-you` is `thank-you.html`), a duplicate is
skipped, and a folder heading (`css/`) is ignored. Stylesheet paths may only
use letters, digits, `_`, `-`, `.` and `/`. The scaffold prints a note for each
line it skipped or read differently.

`scripts/scaffold-schedule.md` holds a fenced JSON array of dated one-off
jobs (`location`, `title`, `date`, `description`, plus optional `content`,
`images`, `research`) — each one runs once its date arrives, Claude writes the
real body copy (not a placeholder), and the job is marked `"done": true` so it
never runs twice. `npm run scaffold:schedule` runs whatever is due;
`npm run scaffold:schedule:preview` prints it without writing or marking
anything. Both scaffold commands need `ANTHROPIC_API_KEY`.

Both scaffold commands append to `CHANGELOG.md` afterwards (via
`scripts/lib/changelog.js`); `npm run changelog` regenerates it from `git log`
directly. Treat `CHANGELOG.md` as generated — like `dist/`, don't hand-edit it.

**What Claude knows from previous work (`knowledge/`)**

Every Claude request (`page:edit`, `page:generate`, `md:edit`,
`scaffold:schedule`) sends two files along in its system prompt, through
`scripts/lib/knowledge.js`:

- `knowledge/notes.md`: the owner's standing notes (voice, audience,
  decisions, things to avoid). Hand-edit it, or use
  `npm run md:edit -- knowledge/notes.md "<instruction>"`. HTML comments and
  empty sections aren't sent, so the starter file sends nothing. Only the
  first 12,000 characters are sent.
- `knowledge/work-log.md`: one entry per change Claude wrote, appended
  automatically after the write. The entry is a line,
  `- <date> · <command> · <file> · <instruction>`, followed by up to 5
  indented `  - ` points (each at most 200 characters) saying what the change
  actually did. Entries from before summaries are just the line.
  - **The points:** `summarizeChange` in `knowledge.js` makes them with one
    small extra request on the web app's `TWINSTACK_FAST_MODEL` when it sets one,
    else (or when that fails) on `SUMMARY_MODEL` (Haiku 4.5), whatever model wrote
    the change; the Twinstack web app's credits must price both. It sends the request that
    was made and the part of the file that changed: lines shared at the start
    and end are left out, and each side is capped at 9,000 characters.
  - **Conversions that kept the old page's styles** send the frontmatter
    change and the conversion's facts instead of the copied HTML.
  - **Failure:** with no key, or if the request fails, the entry is just the
    line, and the change never fails because of it.
  - **Previews:** a preview with `--proposal-out` (the web app's preview) also
    makes the summary and saves it as the proposal's `"summary"`, because the
    web app logs the change on apply without calling Claude.
  - **Rotation:** once the log passes 60 entries, all but the newest 30 move,
    whole, to `knowledge/archive/work-log-<date>.md`, which is never sent.
  - **Nothing logged:** other previews (`--dry-run`) and edits to
    `knowledge/` itself.

Claude is told the notes are instructions and the log is history: the current
files win over the log, and the log is never a source of facts.

The committed log only holds the checked-out branch's lines, so the Twinstack
web app also keeps each site's log in its database, where a change counts as
soon as it's made, not when its pull request merges. Before every Claude run it
writes the latest log to a file in `.git/` and sets `TWINSTACK_WORK_LOG` to
that path. `knowledge.js` then reads the prompt's log from that file and adds
new entries to it as well as to `knowledge/work-log.md`. The web app also logs
changes it applies from a preview (`server/src/site-files.js`), so the entry
format (the line, the indented summary points and their limits) and the two
rotation limits live in both places. `edit-md.js` imports `knowledge.js`
optionally, because the web app installs `edit-md.js` into older copies on its
own.

**Release an update to existing sites**

Sites copied from this repo get its changes through the Twinstack web app's one-click update
(`server/src/site-update.js` there). **Every push to the default branch is an update:** a site
is offered one whenever this repo's newest commit isn't in its history yet, and installing it
brings everything up to that commit, half-finished work included. Commit messages are listed on
the site's Build tools screen (prefixes like `fix:` dropped), so write them as plain sentences.

1. Say who owns each file in `twinstack-update.json`. `site` globs are the owner's and are never
   changed (only added, when an update brings a file the site never had). `template` globs are
   this repo's and take its version. `keepDesigned` (the header and footer) stays the owner's
   while it carries `data-designed`. `packages` (`package.json`) is this repo's plus the owner's
   extra scripts and packages. Anything else is merged line by line, and Claude combines the
   lines both sides changed. A new file type the app or Claude writes in a site belongs under
   `site`, or updates will treat it as shared.
2. Files deleted here stay in existing sites, because their pages may still use them. List a
   file in `remove` to delete it from them.
3. When a change needs the site's own files in a new shape, add a migration
   (`scripts/migrations/README.md`) and run `npm run migrate` here, in the same push.

Each update is one merge commit with a `Twinstack-Update: <template commit>` trailer, so the changelog
reads `git log --first-parent`: an update is one entry, not the template's commits. The web app
builds and checks the updated site before publishing it, and refuses an update that adds a check
error the site didn't already have.

## Frontmatter reference

Shared by every type: `title`, `description`, `slug`, `url`, `layout`, `order`,
`draft`, `noindex`, `navHidden`, `menu` (`header`/`footer`/`both`: the page adds itself
to those menus), `menuLabel`, `menuOrder`, `image`, `faqTopics`, `showFaq` (FAQ entries go
into the page's structured data, and a body can loop `faqItems`), and the SEO
fields `metaTitle`, `metaDescription`, `focusKeyword`, `ogImage`, `ogImageAlt`,
`canonical`. Any other field is the page's own: its body can read it as
`{{ page.<field> }}`, and listings read `tagline`, `excerpt` and `image`.

- **blog** — `date`, `category`, `author`, `tags[]`, `relatedProduct`, `excerpt`,
  `generated`

Older copies' layouts read more (`heroHeading`, `heroText`, `kicker`,
`ctaHeading`, a product's `highlights[]`…). The page editor's prompts check what
the page's layout reads (`layoutShowsTitle`, `layoutSection` in `edit-page.js`),
so they suit both.

## CSS

No design system. Pages use any Tailwind utilities (stock palette and arbitrary
values included) and, when needed, their own `<style>` block scoped to the
page. `styles/main.css` holds only the font, the `brand` accent, a small base
layer (including phone guards: long words wrap, embeds and code blocks stay in
their column, `#main` clips sideways overflow, and below 40rem grid children
may shrink), `.table-scroll` and the reduced-motion rule. `assets/js/site.js`
wraps a table in `<main>` that's wider than its column in `.table-scroll`.
`scripts/lib/responsive-check.js` warns (never refuses) when a page edit adds
fixed widths, columns or text sizes that don't fit a phone. Details in
`TAILWIND-GUIDELINES.md`.

## Style

British spelling. Sentence case headings. Plain verbs. No exclamation marks, no
"unlock", "seamless", "game-changing" or "dive in". Claims about how a product
or platform behaves should be ones a reader could verify.
