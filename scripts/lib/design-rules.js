/**
 * The design brief every Claude request that writes a page or template gets
 * (edit-page.js in every mode, scaffold-schedule.js). One place, so they never
 * drift apart. There is no design system: Claude designs each page, and
 * styleReference() shows it a page the site already has so the site stays one
 * design. The Twinstack web app's "Ask Claude" assistant states the same
 * responsive rule in its own prompt (server/src/assistant/prompt.js).
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './content.js';
import { parseFrontmatter } from './markdown.js';

/** Always sent: what Claude may use, what good looks like, and how it must behave on every screen. */
export const DESIGN_RULES = `DESIGN — you are the designer
There is no design system to follow. Design this page the way an excellent web designer would: modern, polished and clearly made for this business, never a generic template. Unless you're given a design reference to follow, never imitate another website's design: give it one clear visual idea of its own and make it better than what the business's competitors have.

What you can use
- Tailwind CSS v4 utilities, any of them: the stock palette (zinc, stone, neutral, slate, emerald…), arbitrary values (bg-[#0c2b25], text-[clamp(2.5rem,6vw,4.75rem)], grid-cols-[1.2fr_0.8fr]), gradients (bg-linear-to-br, bg-radial, from-*/via-*/to-*), shadows and coloured shadows, rings, blur and backdrop filters, transforms, transitions and animations. Tailwind only sees class names written out in full in the HTML, so never assemble one from pieces.
- The site defines two things you may use: its font (font-sans, already the default) and its accent colour "brand" (bg-brand, text-brand, from-brand, border-brand/20…). The header and footer use them, so using them keeps the page in step.
- CSS that utilities can't express (keyframes, masks, a custom scroll effect): one <style> block at the start of the body, every selector scoped under a class unique to this page (e.g. .p-pricing …).
- Interaction (tabs, an accordion, a carousel, counters, entrance on scroll): one small <script> at the end of the body, plain JavaScript, no libraries. The page must read completely without it: never hide content in CSS unless the script itself has added the class that hides it.
- A display font for headings, if the design needs one: a Google Fonts <link rel="stylesheet"> at the start of the body, used with font-[…]. One extra family at most.

What good looks like: a design only this business could have
- Start from the business, not from a template. Its own brand comes first: the colours of its logo and its existing pages (sample them when you're shown them), its real photographs (use the images you're given generously: large, well cropped, carrying the page), its voice and the world its customers live in. Read the content you have and let it decide the sections.
- Commit to one art direction that fits this business and its audience, and carry it through every section. For example: editorial magazine (big serif headlines, columns, pull quotes, photo essays); documentary and photo-led (full-bleed real photography, captions, quiet type); Swiss typographic (strict grid, bold sans, generous white, colour blocks); bold poster (oversized type as the graphic, one strong colour); warm and humanist (soft natural palette from the brand, rounded type, hand-made details); technical and precise (fine rules, monospace details, diagrams built in HTML); refined and minimal (lots of space, one accent, impeccable type). Write the choice as the first line of the body: <!-- Direction: name — one sentence on why it fits this business -->. When the site already has a look (THE SITE'S ART DIRECTION or THE SITE'S LOOK below), that is the direction: follow it instead of choosing another, unless the request asks for a new look or a redesign.
- Type does most of the work: pair one characterful display face suited to the direction (a Google Font) with the site's text font, a confident size scale, and real typographic detail (tracking on small caps, tight leading on big headlines, measured line lengths).
- One signature element that belongs to this business and to no other site, built from its own content: for an offline field-data tool, a strip showing a form syncing as the signal returns; for a bakery, the day's bakes as a hand-lettered board; for a law firm, a timeline of how a case runs. Not a generic widget.
- Rhythm and composition: vary section layouts with intent (asymmetric splits, a full-bleed photo band, a long editorial column with a pull quote, an oversized number with its real meaning), and let some sections breathe with nothing but type. Each section looks made for its content.
- Polish: every link, button and card has a hover and focus state; motion is rare, purposeful and motion-safe.

Never the generic AI look. These read as a template the moment a visitor sees them, so don't use them:
- a dark navy or black hero with floating "UI cards", mock dashboards or app screenshots built from divs;
- bento grids; rows of three identical cards with an icon in a tinted rounded square; "Plan / Build / Support"-style triads; numbered "01 / 02 / 03" steps as decoration;
- dot, grid or noise background patterns; blurred gradient blobs and glows; glassmorphism; gradient text; purple-to-blue or teal-to-purple gradients;
- a pill badge above every heading; a centred hero with a headline and two buttons and nothing else; a stats strip with numbers the business didn't give;
- reveal-on-scroll animation on every section; emoji or generic stroke icons standing in for real content;
- cream or beige backgrounds by default; italic serif accent words inside sans headlines;
- stock phrases ("Empowering", "Seamless", "Unlock", "Elevate", "Transform your business", "Built for the future");
- invented logos, ratings, testimonials, clients or statistics.
Before you finish, look at what you wrote against this list and change anything on it.

Every screen size
- Mobile first: the page must read and work at 360px wide with no horizontal scrolling, then adapt from sm:, md: and lg: up.
- Each section has an inner container with a side gutter, e.g. "mx-auto max-w-7xl px-5 sm:px-8" (narrower, such as max-w-3xl, for reading text).
- Columns stack on small screens and only split from md: or lg: up, e.g. "grid gap-6 md:grid-cols-2 lg:grid-cols-3". Never a fixed multi-column grid without a breakpoint.
- No fixed pixel widths or heights for boxes: use w-full, max-w-*, aspect-* and let text wrap. Images get "h-auto max-w-full" (or w-full object-cover inside an aspect box), with width and height attributes where known.
- A table goes inside <div class="overflow-x-auto">; long words and URLs get "wrap-break-word". A code block gets overflow-x-auto; a map or video embed gets "w-full" (with an aspect-* box), never a width attribute wider than a phone.
- Headings scale with the screen: a base size a phone can hold (text-4xl or a clamp() whose minimum is at most 2.75rem), larger only from sm:/md:/lg: up. Never join words with &nbsp; or whitespace-nowrap in a heading or a long label.
- Rows of buttons, tags or links wrap: "flex flex-wrap gap-3" (or stack with flex-col sm:flex-row), never a nowrap row that runs off a phone's screen.
- Decorative shapes, glows and images placed past a section's edge (-right-40, a 600px blurred circle) sit inside a section with "relative overflow-hidden", so nothing pokes out sideways.
- A flex or grid child holding long text or a wide element gets "min-w-0" so it can shrink instead of widening the row.
- Things people tap are comfortably large on phones (at least 44px high); body text stays at least 16px.
- Accessible: text meets WCAG AA contrast on its background, headings go in order, every image has alt text, and focus stays visible.`;

/** True when a layout draws the page's title itself, so the body must not repeat it. */
export function layoutShowsTitle(layoutSource) {
  return /\bpage\.(title|heroHeading)\b/.test(layoutSource || '');
}

/** For a layout that shows only page.content: the body is the whole page, written as HTML. */
export const BLANK_LAYOUT_RULES = `THE BODY IS THE WHOLE PAGE
- This page's layout shows only its body, between the site's header and footer: no title, hero, call to action or FAQ is added around it. Design the page in the body.
- The header and footer are the same on every page and are added around the body automatically: never draw a header, logo bar, menu or footer in the body.
- Start with the page's one <h1> (normally the title), then its sections. Write the body as HTML: one <section> per band of the page, each with its own inner container.
- Markdown isn't converted inside HTML, so inside a section use HTML elements (h2, p, ul, a, img, table), not markdown. Long reading text (an article, a policy) goes inside <div class="prose prose-zinc max-w-none">…</div>, which styles plain HTML elements for reading; adjust it with prose-* modifiers (prose-lg, prose-a:text-brand, prose-headings:tracking-tight).
- Lists that the site keeps (blog posts, products, services, case studies) come from looping the collection with {{# each … }}, never from typing entries by hand. A post shows its own date with {{ page.dateFormatted }}.`;

const REFERENCE_CHARS = 14000;
// Placeholder lines of the starting bodies (scaffold-templates.js, nav-scaffold.js, site-tree-content/):
// a page that still has one hasn't been designed yet, so it's no reference.
const STARTER_TEXT = /One sentence on (what|how)|Replace this with|Opening paragraph: the specific situation/;

/** True when a page body is a design of its own: HTML sections, not a starter skeleton. */
export const isDesigned = (body) => /<section\b[^>]*class=/.test(body) && !STARTER_TEXT.test(body);

/**
 * A page the site already has, for Claude to match its look: the homepage, or
 * when that's the file being written (or missing), the most recently changed
 * other page with designed HTML in its body. '' when there's none yet.
 */
export function styleReference(relFile = '') {
  const pages = contentFiles().filter((file) => file !== relFile);
  const designed = pages
    .map((file) => ({ file, body: bodyOf(file) }))
    // A page copied from the owner's old website is a design too, though its markup is the old site's.
    .filter(({ body }) => isDesigned(body) || COPIED_BODY.test(body));
  if (!designed.length) return '';
  // The page that set the site's art direction leads (a redesign writes it as the body's first line),
  // then the homepage, then the latest designed page.
  const home = designed.find(({ file }) => file === 'content/pages/home.md');
  const directed = designed.filter(({ body }) => DIRECTION.test(body));
  // A copied homepage is the site's look until a redesign gives the homepage a direction.
  const latest = (list) => [...list].sort((a, b) => mtime(b.file) - mtime(a.file))[0];
  const pick =
    (home && (DIRECTION.test(home.body) || COPIED_BODY.test(home.body)) ? home : null) ||
    latest(designed.filter(({ body }) => COPIED_BODY.test(body))) ||
    latest(directed) ||
    home ||
    latest(designed);
  const { file, body } = pick;
  const direction = DIRECTION.exec(body)?.[1]?.trim();
  const shown = body.length > REFERENCE_CHARS ? `${body.slice(0, REFERENCE_CHARS)}\n[… the rest of the page is left out …]` : body;
  // A page is told to reuse a copied page's stylesheet; the header and footer have their own.
  const copied = relFile.startsWith('content/') ? copiedLook(file, body) : null;
  const lead = direction
    ? `THE SITE'S ART DIRECTION: ${direction}
Every page of the site, and its header and footer, follow this one direction, so the whole site reads as one design. Begin this page's body with the same line (<!-- Direction: … -->) and build it from the same parts as ${file} below: the same <style> tokens and class names (copy the reference's <style> block, keeping only the rules this page uses), typefaces, colours, labels, rules, buttons, photo treatment and signature motifs, laid out for this page's own content, with photos the site has that the reference page doesn't already use where there are any. Only an explicit request for a different direction overrides it.

`
    : '';
  if (copied) {
    return `${lead}THE SITE'S LOOK (copied from the owner's old website)
${file} is a page copied from the owner's website, with its own scoped stylesheet. This page must look like part of the same website, not a new design (choose no art direction of your own and write no Direction line): give its frontmatter \`stylesheet: ${copied.stylesheet}\`${copied.fonts ? ` and the same \`fonts\` list (${copied.fonts})` : ''}, wrap the whole body in <div class="${copied.wrapper}">…</div> (never copy its data-chrome-source attribute) and build every section from the markup patterns and class names of ${file} below (they're all prefixed imp-, and only classes that appear in it are styled): the same section and container structure, headings, text, buttons, cards and image treatment, with this page's own content. Use the copied page's own rows and columns for text sections too (text beside a photo, or set across its content width), so no section is a narrow strip beside empty space. Don't invent new class names or Tailwind utilities inside it; if something really has no pattern to follow, add a small <style> block scoped to .imported-page that uses the same fonts and colours. Never draw a header, menu or footer: the site's copied ones frame every page. If the request asks for a new look or a redesign, follow the request instead.
----- ${file} -----
${shown}
----- end ${file} -----`;
  }
  return `${lead}THE SITE'S LOOK
This is the body of ${file}, a page the site already has. Match its look on this page so the site reads as one design: the same fonts, colours and accent, corner radius, button and card style, spacing and section rhythm. Don't copy its content or its exact layout. If the request asks for a new look or a redesign, follow the request instead.
----- ${file} -----
${shown}
----- end ${file} -----`;
}

// A redesign states its art direction as the body's first line: <!-- Direction: name — why -->.
const DIRECTION = /<!--\s*Direction:\s*([\s\S]*?)-->/i;
const COPIED_BODY = /^\s*<div\s+class="imported-page[\s"]/;

/**
 * For a page copied from the owner's old website (a converted page keeping its styles): the
 * stylesheet, fonts and wrapper a new page reuses to look like part of it. null otherwise.
 */
function copiedLook(file, body) {
  let front = {};
  try {
    front = parseFrontmatter(fs.readFileSync(path.join(ROOT, file), 'utf8')).data || {};
  } catch {
    return null;
  }
  const stylesheet = typeof front.stylesheet === 'string' && front.stylesheet.startsWith('/assets/css/imported/') ? front.stylesheet : null;
  const wrapper = /^\s*<div\s+class="(imported-page[^"]*)"/.exec(body)?.[1];
  if (!stylesheet || !wrapper) return null;
  const fonts = Array.isArray(front.fonts) && front.fonts.length ? front.fonts.join(', ') : '';
  return { stylesheet, wrapper, fonts };
}

function contentFiles(dir = 'content') {
  const out = [];
  let entries = [];
  try {
    entries = fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      if (rel !== 'content/data') out.push(...contentFiles(rel));
    } else if (entry.name.endsWith('.md')) {
      out.push(rel);
    }
  }
  return out;
}

function bodyOf(file) {
  try {
    return parseFrontmatter(fs.readFileSync(path.join(ROOT, file), 'utf8')).body.trim();
  } catch {
    return '';
  }
}

function mtime(file) {
  try {
    return fs.statSync(path.join(ROOT, file)).mtimeMs;
  } catch {
    return 0;
  }
}
