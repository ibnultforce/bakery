/**
 * Multilingual sites: the site's own language (site.config.json → language) plus the languages in
 * site.config.json → languages ([{ code, label, locale }]). A page's translation is a markdown file
 * at the same path under content/translations/<code>/ as the page under content/, e.g.
 *
 *   content/pages/about.md                     /about.html
 *   content/translations/fr/pages/about.md     /fr/about.html
 *
 * A translation takes its address, layout, order and date from the page it translates (the fields
 * in LOCKED_FIELDS are ignored in its frontmatter), and carries `sourceHash`: the hash of the
 * page's file when it was translated, so a page changed since shows as outdated. Without
 * `languages` (or with an empty list) nothing here changes what's built.
 */

import crypto from 'node:crypto';

export const TRANSLATIONS_DIR = 'content/translations';

/** Fields a translation never sets for itself: they come from the page it translates. */
export const LOCKED_FIELDS = ['slug', 'url', 'layout', 'order', 'date', 'draft'];

// "fr", "pt-BR", "zh-Hant": a BCP 47 language with an optional region or script.
const CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

export const isLanguageCode = (code) => typeof code === 'string' && CODE.test(code);

/** The language's own name for itself ("Français"), else its English name, else the code. */
export function languageName(code, inLanguage = code) {
  try {
    const name = new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code);
    if (name && name !== code) return name.charAt(0).toLocaleUpperCase(inLanguage) + name.slice(1);
  } catch {
    // An unknown code: fall through.
  }
  return code;
}

/**
 * The site's languages, checked: `primary` ({ code, label, locale }) and `others`, the ones pages
 * may be translated into (never the primary one, each once, only valid codes). A language marked
 * `hidden: true` stays the site's (its translations are kept and translated) but isn't shown to
 * visitors: `others` leaves it out unless `includeHidden` (previews, translate.js).
 */
export function siteLanguages(site = {}, { includeHidden = false } = {}) {
  const primaryCode = isLanguageCode(site.language) ? site.language : 'en';
  const primary = {
    code: primaryCode,
    label: clean(site.languageLabel) || languageName(primaryCode),
    locale: clean(site.locale) || primaryCode.replace('-', '_'),
  };
  const seen = new Set([primaryCode.toLowerCase()]);
  const others = [];
  for (const item of Array.isArray(site.languages) ? site.languages : []) {
    const code = typeof item === 'string' ? item : item?.code;
    if (!isLanguageCode(code) || seen.has(code.toLowerCase())) continue;
    seen.add(code.toLowerCase());
    const hidden = item?.hidden === true;
    if (hidden && !includeHidden) continue;
    others.push({ code, label: clean(item?.label) || languageName(code), locale: clean(item?.locale) || code.replace('-', '_'), hidden });
  }
  return { primary, others, all: [primary, ...others], multilingual: others.length > 0 };
}

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** A page's address in another language: /about.html → /fr/about.html, / → /fr/. */
export function translatedUrl(url, code) {
  if (url === '/') return `/${code}/`;
  return `/${code}${url.startsWith('/') ? url : `/${url}`}`;
}

/** Where a page's translation lives: content/pages/about.md → content/translations/fr/pages/about.md. */
export function translationPath(sourceFile, code) {
  const rel = String(sourceFile).split('\\').join('/');
  if (!rel.startsWith('content/')) throw new Error(`${sourceFile} isn't under content/, so it can't be translated.`);
  return `${TRANSLATIONS_DIR}/${code}/${rel.slice('content/'.length)}`;
}

/** The page a translation file translates: content/translations/fr/pages/about.md → content/pages/about.md (and its language). */
export function sourceOfTranslation(file) {
  const rel = String(file).split('\\').join('/');
  const match = rel.match(/^content\/translations\/([^/]+)\/(.+)$/);
  return match ? { code: match[1], sourceFile: `content/${match[2]}` } : null;
}

/** The hash a translation records of the page's file it was made from (line endings don't count). */
export function sourceHash(text) {
  // Starts with a letter, so frontmatter never reads it as a number.
  return `h${crypto.createHash('sha256').update(String(text).replace(/\r\n/g, '\n')).digest('hex').slice(0, 12)}`;
}

/** Where a language's menu wording lives: { "<label in the site's language>": "<translation>" }. */
export const menuPath = (code) => `${TRANSLATIONS_DIR}/${code}/menu.json`;

/**
 * Every piece of menu wording the site shows (header and footer links, dropdowns, the header
 * button, footer column titles, legal links, the footer's call to action), each once.
 */
export function menuLabels(nav) {
  const out = new Set();
  const add = (text) => typeof text === 'string' && text.trim() && out.add(text.trim());
  const items = (list = []) => list.forEach((item) => (add(item.label), items(item.children || [])));
  items(nav?.header?.items);
  add(nav?.header?.cta?.label);
  for (const column of nav?.footer || []) (add(column.title), items(column.links));
  items(nav?.legal);
  const cta = nav?.appearance?.footer?.cta;
  if (cta) (add(cta.title), add(cta.text), add(cta.label));
  return [...out];
}

/**
 * The navigation for a page in another language: every internal link pointed at its translation
 * where `urls` (page address → translated address) has one, and every label in `labels` (menu.json)
 * in that language. Links to pages without a translation keep their address, so a visitor is never
 * sent to a page that doesn't exist; wording without a translation stays as it is.
 */
export function localiseNav(nav, urls, labels = {}) {
  const hasLabels = labels && typeof labels === 'object' && Object.keys(labels).length > 0;
  if (!urls?.size && !hasLabels) return nav;
  const to = (url) => (typeof url === 'string' && urls?.has(url) ? urls.get(url) : url);
  const say = (text) => {
    const own = typeof text === 'string' ? labels?.[text.trim()] : undefined;
    return typeof own === 'string' && own.trim() ? own : text;
  };
  const items = (list = []) => list.map((item) => ({ ...item, label: say(item.label), url: to(item.url), children: items(item.children || []) }));
  const footerCta = nav.appearance?.footer?.cta;
  return {
    ...nav,
    header: { ...nav.header, items: items(nav.header?.items), cta: nav.header?.cta ? { ...nav.header.cta, label: say(nav.header.cta.label), url: to(nav.header.cta.url) } : nav.header?.cta ?? null },
    footer: (nav.footer || []).map((column) => ({ ...column, title: say(column.title), links: items(column.links) })),
    legal: items(nav.legal),
    appearance: footerCta
      ? { ...nav.appearance, footer: { ...nav.appearance.footer, cta: { ...footerCta, title: say(footerCta.title), text: say(footerCta.text), label: say(footerCta.label), url: to(footerCta.url) } } }
      : nav.appearance,
  };
}

/**
 * Each page's other-language versions, for hreflang links and the language switcher: a map from a
 * page's address to [{ code, label, url, absoluteUrl, current }] in the site's language order,
 * only for pages that exist in more than one language.
 */
export function alternatesByUrl(entries, languages) {
  const groups = new Map();
  for (const entry of entries) {
    // A page shown in another language without a translation yet isn't one: search engines hear only of real ones.
    if (entry.fallback) continue;
    const key = entry.translationOf || entry.url;
    if (!groups.has(key)) groups.set(key, new Map());
    groups.get(key).set(entry.lang, entry);
  }
  const out = new Map();
  for (const group of groups.values()) {
    if (group.size < 2) continue;
    const versions = languages.all
      .filter((language) => group.has(language.code))
      .map((language) => ({ code: language.code, label: language.label, url: group.get(language.code).url, absoluteUrl: group.get(language.code).absoluteUrl }));
    for (const entry of group.values()) {
      out.set(entry.url, versions.map((v) => ({ ...v, current: v.code === entry.lang, ariaCurrent: v.code === entry.lang ? ' aria-current="true"' : '' })));
    }
  }
  return out;
}

/**
 * The language dropdown's links for every page of a multilingual site: `switcherLinks(entry)` gives
 * [{ code, label, url, current, ariaCurrent }] in the site's language order. Every page exists in
 * every language the site shows (a page not translated yet is built there with its own words, see
 * `fallback` in lib/content.js), so each language leads to the same page in that language.
 * Null for a site in one language (it never shows the dropdown).
 */
export function languageSwitcher(languages) {
  if (!languages.multilingual) return () => null;
  return (entry) => {
    const original = entry.translationOf || entry.url;
    const current = entry.lang || languages.primary.code;
    return languages.all.map((language) => {
      const here = language.code === current;
      const url = language.code === languages.primary.code ? original : translatedUrl(original, language.code);
      return { code: language.code, label: language.label, url, current: here, ariaCurrent: here ? ' aria-current="true"' : '' };
    });
  };
}

/**
 * How the language menu behaves, from site.config.json → languageMenu: `show` (default true) puts
 * the dropdown at the top of every page of a multilingual site, false leaves it out (the pages in
 * each language are still built); `remember` (default false) keeps a visitor in the language they
 * picked for as long as their tab is open (sessionStorage, in assets/js/site.js).
 */
export function languageMenuSettings(site = {}) {
  const menu = site.languageMenu && typeof site.languageMenu === 'object' ? site.languageMenu : {};
  return { show: menu.show !== false, remember: menu.remember === true };
}

/** Where a language's version of a content/data file lives: content/translations/<code>/data/<name>.json. */
export const dataPath = (code, name) => `${TRANSLATIONS_DIR}/${code}/data/${name}.json`;

/** The hashes of the content/data files each translated data file was made from: { "<name>": "<hash>" }. */
export const dataSourcesPath = (code) => `${TRANSLATIONS_DIR}/${code}/data/_sources.json`;

/** Shared files that aren't wording to translate: the menu has menu.json, the rest are addresses and code. */
export const UNTRANSLATED_DATA = new Set(['navigation', 'redirects', 'scripts']);

/**
 * `base` (a content/data file) with the strings `over` (its translation) gives in their place:
 * objects by key, lists by position, only where both have the same kind of value, so a translation
 * that's out of step never breaks a page.
 */
export function mergeData(base, over) {
  if (typeof base === 'string') return typeof over === 'string' && over.trim() ? over : base;
  if (Array.isArray(base)) return Array.isArray(over) ? base.map((item, i) => mergeData(item, over[i])) : base;
  if (base && typeof base === 'object') {
    if (!over || typeof over !== 'object' || Array.isArray(over)) return base;
    return Object.fromEntries(Object.entries(base).map(([key, value]) => [key, mergeData(value, over[key])]));
  }
  return base;
}

/**
 * Each language's translation status for every page: { code, label, pages: [{ file, url, title,
 * translation, status }] } with status "translated", "outdated" (the page changed since) or
 * "missing". `readSource(file)` gives a page's file text, for its current hash.
 */
export function translationStatus(model, readSource) {
  const { languages } = model;
  const sources = model.all.filter((entry) => !entry.translationOf && !entry.notFound && String(entry.sourceFile).split('\\').join('/').startsWith('content/'));
  const labels = menuLabels(model.nav);
  const dataNames = Object.keys(model.data || {}).filter((name) => !UNTRANSLATED_DATA.has(name));
  return languages.others.map((language) => ({
    code: language.code,
    label: language.label,
    hidden: language.hidden === true,
    // The shared wording in content/data: each file translated, changed since, or not yet.
    data: dataNames.map((name) => {
      const own = model.dataTranslations?.[language.code]?.[name];
      const made = model.dataSources?.[language.code]?.[name];
      const now = sourceHash(readSource(`content/data/${name}.json`));
      return { name, file: `content/data/${name}.json`, status: !own ? 'missing' : made && made !== now ? 'outdated' : 'translated' };
    }),
    // The menu's wording (menu.json): how many of its labels have a translation.
    menu: { total: labels.length, translated: labels.filter((l) => typeof model.menuTranslations?.[language.code]?.[l] === 'string').length },
    pages: sources.map((entry) => {
      const file = String(entry.sourceFile).split('\\').join('/');
      const translation = model.translations.find((t) => t.lang === language.code && t.translationOf === entry.url);
      const status = !translation ? 'missing' : translation.sourceHash && translation.sourceHash !== sourceHash(readSource(file)) ? 'outdated' : 'translated';
      return { file, url: entry.url, title: entry.title, translation: translationPath(file, language.code), status };
    }),
  }));
}
