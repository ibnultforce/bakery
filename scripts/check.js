#!/usr/bin/env node
/**
 * Validates the built site before it goes anywhere. Run after build.
 *
 *   node scripts/check.js
 *
 * Fails the build on broken internal links, duplicate URLs or a page cut off by a
 * tag that's never closed (an unclosed <textarea> hides the rest of the page). Warns on SEO
 * problems (lib/seo.js: missing, overlong or duplicate titles and descriptions,
 * broken social images or canonicals), missing alt text and thin pages.
 * npm run seo shows the full audit, with tips and search-result previews.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, basePath, paths, loadSite, sameAddress, unclosedRawText } from './lib/content.js';
import { auditPages } from './lib/seo.js';

if (!fs.existsSync(paths.dist)) {
  console.error('\n  dist/ does not exist. Run the build first.\n');
  process.exit(1);
}

const { all, site, data, orphanTranslations = [] } = loadSite();
const errors = [];
const warnings = [];

// Mirrors scripts/build.js: every internal href/src is written with the base
// prefix (/dist in development, /<repo> on a Pages project site), so links
// must be stripped back to their real dist/ path before checking they resolve
// to a file that was actually written.
const base = basePath();
function stripBase(href) {
  return base && href.startsWith(base) ? href.slice(base.length) || '/' : href;
}

/* Every URL the built site actually serves */
const served = new Set();
(function walk(dir, prefix = '') {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full, `${prefix}/${item.name}`);
    else {
      // A folder's index.html is served at the folder's address and at its own: imported pages
      // often link to /index.html, which GitHub Pages serves.
      if (item.name === 'index.html') served.add(`${prefix}/`);
      // GitHub Pages serves about.html at /about too, so a link to /about (an imported page's or a
      // copied header's, say) reaches it.
      else if (item.name.endsWith('.html')) served.add(`${prefix}/${item.name.slice(0, -5)}`);
      served.add(`${prefix}/${item.name}`);
    }
  }
})(paths.dist);

/* Duplicate URLs */
// "/pricing" and "/pricing/" are one address: both build pricing/index.html.
const seen = new Map();
for (const entry of all) {
  const address = entry.url.endsWith('/') || path.extname(entry.url) ? entry.url : `${entry.url}/`;
  if (seen.has(address)) {
    errors.push(`duplicate URL ${entry.url}: ${seen.get(address)} and ${entry.sourceFile}`);
  }
  seen.set(address, entry.sourceFile);
}

/* Internal links and images */
// Either quote: an imported page or a copied header may use single quotes.
// "//host/…" is another website's address without its scheme (a chat widget's script), never a file here.
const linkPattern = /(?:href|src)=(["'])(\/(?!\/)[^"'#?]*)(?:[#?][^"']*)?\1/g;
for (const entry of all) {
  const file = path.join(paths.dist, entry.url === '/' ? 'index.html' : entry.url.endsWith('.html') ? entry.url.slice(1) : `${entry.url.slice(1)}index.html`);
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');

  for (const [, , href] of html.matchAll(linkPattern)) {
    const bare = stripBase(href);
    const target = bare.endsWith('/') || path.extname(bare) ? bare : `${bare}/`;
    if (!served.has(target) && !served.has(bare)) {
      errors.push(`${entry.url} links to missing ${href}`);
    }
  }

  // A page cut off mid-tag (an AI reply that stopped early, say) hides everything after that tag.
  const unclosed = unclosedRawText(html);
  if (unclosed) errors.push(`${entry.url} is cut off: ${unclosed} is never closed, so everything after it is hidden (${entry.sourceFile})`);

  const imagesWithoutAlt = [...html.matchAll(/<img (?![^>]*\balt=)[^>]*>/g)];
  if (imagesWithoutAlt.length) warnings.push(`${entry.url}: ${imagesWithoutAlt.length} image(s) without alt`);
}

/* Scripts that would break their pages, or are set to run on a page that's gone (content/data/scripts.json) */
const published = new Set([...all.map((entry) => sameAddress(entry.url)), sameAddress('/404.html')]);
for (const item of Array.isArray(data.scripts?.items) ? data.scripts.items : []) {
  if (item?.on !== true) continue;
  // On its own: in a built page, a later </script> would seem to close it, swallowing what's between.
  const unclosed = unclosedRawText(item.code);
  if (unclosed) errors.push(`content/data/scripts.json: "${item.name}" has ${unclosed} that's never closed, which hides part of every page it's on`);
  for (const page of Array.isArray(item.pages) ? item.pages : []) {
    if (!published.has(sameAddress(page))) warnings.push(`content/data/scripts.json: "${item.name}" is set to run on ${page}, which isn't a published page`);
  }
}

/* SEO and content hygiene */
// A translation (content/translations/<code>/…) with no page at the same path under content/ isn't built.
for (const { file } of orphanTranslations) {
  warnings.push(`${file}: no page at the same path under content/ to translate, so it isn't built (lib/i18n.js)`);
}

for (const { page, issues } of auditPages(all, site, ROOT)) {
  for (const issue of issues) {
    if (issue.level === 'error' || (issue.level === 'warning' && issue.field !== 'body')) warnings.push(`${page.url}: ${issue.message}`);
  }
}
for (const entry of all) {
  if (entry.collection === 'blog' && !entry.date) errors.push(`${entry.sourceFile}: blog post without a date`);
  if (entry.body.trim().length < 120 && entry.collection !== 'pages') {
    warnings.push(`${entry.url}: very little body content`);
  }
}

/* Report */
const dedupe = (list) => [...new Set(list)];
for (const warning of dedupe(warnings)) console.log(`  warning  ${warning}`);
for (const error of dedupe(errors)) console.error(`  error    ${error}`);

console.log(`\n  ${site.name}: ${all.length} pages checked, ${dedupe(errors).length} errors, ${dedupe(warnings).length} warnings\n`);
process.exit(dedupe(errors).length ? 1 : 0);
