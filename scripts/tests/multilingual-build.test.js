// Multilingual sites, end to end: a copy of this site with translations is built and checked,
// and scripts/translate.js translates pages through a stand-in for Claude's API.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { askedFile, fakeClaude, makeSite, read, removeSite, run, runAsync, write } from './helpers.js';
import { sourceHash } from '../lib/i18n.js';

const page = (front, body) => `---\n${front.trim()}\n---\n${body.trim()}\n`;

const HOME = page('title: Home\ndescription: The bakery on the corner, open every day.\nurl: /', '<section class="p-8"><h1>Fresh bread every morning</h1><p>Welcome to our bakery.</p><a href="/about.html">About us</a></section>');
const ABOUT = page('title: About us\ndescription: Who we are and how we bake our bread every day.', '<section class="p-8"><h1>About us</h1><p>We have baked bread since 1990.</p></section>');
const CONTACT = page('title: Contact\ndescription: How to reach the bakery by email or phone.', '<section class="p-8"><h1>Contact</h1><p>Write to us.</p></section>');
const NAV = JSON.stringify({ header: { items: [{ label: 'About', url: '/about.html' }, { label: 'Contact', url: '/contact.html' }] }, footer: [], legal: [] });

const FILES = {
  'content/pages/home.md': HOME,
  'content/pages/about.md': ABOUT,
  'content/pages/contact.md': CONTACT,
  'content/data/navigation.json': NAV,
};

describe('a multilingual site', () => {
  let dir;
  let checkRun;
  before(() => {
    dir = makeSite(
      {
        ...FILES,
        'content/translations/fr/pages/home.md': page(`title: Accueil\ndescription: La boulangerie du coin, ouverte tous les jours.\nsourceHash: ${sourceHash(HOME)}`, '<section class="p-8"><h1>Du pain frais chaque matin</h1><p>Bienvenue dans notre boulangerie.</p><a href="/about.html">À propos</a></section>'),
        'content/translations/fr/pages/about.md': page('title: About us\ndescription: Qui nous sommes et comment nous faisons notre pain chaque jour.\nsourceHash: hstale0000000\nurl: /somewhere-else.html', '<section class="p-8"><h1>À propos</h1><p>Nous faisons du pain depuis 1990.</p></section>'),
        'content/translations/fr/pages/gone.md': page('title: Disparu', '<p>Pas de page.</p>'),
        'content/translations/fr/menu.json': JSON.stringify({ Contact: 'Nous écrire' }),
      },
      { config: { language: 'en', locale: 'en_GB', languages: [{ code: 'fr', label: 'Français' }] } },
    );
    const built = run(dir, 'build.js');
    assert.equal(built.status, 0, built.out);
    checkRun = run(dir, 'check.js');
  });
  after(() => removeSite(dir));

  test('builds each translation at /<code>/ with the language set', () => {
    const fr = read(dir, 'dist/fr/index.html');
    assert.match(fr, /<html lang="fr">/);
    assert.match(fr, /og:locale" content="fr"/);
    assert.match(fr, /Du pain frais chaque matin/);
    assert.match(read(dir, 'dist/index.html'), /<html lang="en">/);
    // A translation's own url is ignored: it always mirrors its page.
    assert.ok(fs.existsSync(path.join(dir, 'dist/fr/about.html')));
    assert.ok(!fs.existsSync(path.join(dir, 'dist/somewhere-else.html')));
  });

  test('links every language version with hreflang, and x-default to the site language', () => {
    for (const file of ['dist/about.html', 'dist/fr/about.html']) {
      const html = read(dir, file);
      assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/example.com\/about.html">/);
      assert.match(html, /<link rel="alternate" hreflang="fr" href="https:\/\/example.com\/fr\/about.html">/);
      assert.match(html, /hreflang="x-default" href="https:\/\/example.com\/about.html"/);
    }
    assert.doesNotMatch(read(dir, 'dist/contact.html'), /<link rel="alternate" hreflang/, 'a page in one language has none');
  });

  test('shows a language switcher marking the current language', () => {
    const fr = read(dir, 'dist/fr/about.html');
    assert.match(fr, /data-language-switcher/);
    assert.match(fr, /<a href="\/fr\/about.html" hreflang="fr" lang="fr" aria-current="true"/);
    assert.match(fr, /<a href="\/about.html" hreflang="en" lang="en" class/);
    assert.match(fr, />Français</);
    assert.match(fr, /<summary[^>]*aria-label="Choose a language">[\s\S]*?<span lang="fr">Français<\/span>/, 'a dropdown showing the current language');
    // Contact has no French translation: French still leads to /fr/contact.html, and Google hears of no alternate.
    const contact = read(dir, 'dist/contact.html');
    assert.match(contact, /data-language-switcher/);
    assert.match(contact, /<a href="\/fr\/contact.html" hreflang="fr" lang="fr"/);
    assert.doesNotMatch(contact, /<link rel="alternate" hreflang/);
  });

  test("a page not translated yet is still in every language: its own words, that language's menus, not for search engines", () => {
    const fr = read(dir, 'dist/fr/contact.html');
    assert.match(fr, /<h1>Contact<\/h1>/, "the page's own words");
    assert.match(fr, /<html lang="en">/, 'its words are English');
    assert.match(fr, />\s*Nous écrire/, 'the French menu wording');
    assert.match(fr, /<meta name="robots" content="noindex/);
    assert.match(fr, /<link rel="canonical" href="https:\/\/example.com\/contact.html">/);
    assert.match(fr, /aria-current="true"[^>]*>Français/, 'the dropdown says French is chosen');
    assert.doesNotMatch(read(dir, 'dist/sitemap.xml'), /fr\/contact.html/, 'not in the sitemap');
  });

  test("menus on a translated page use that language's wording from menu.json, where there is some", () => {
    const fr = read(dir, 'dist/fr/index.html');
    assert.match(fr, /href="\/fr\/contact.html"[^>]*>\s*Nous écrire/);
    assert.match(fr, /href="\/fr\/about.html"[^>]*>\s*About/, 'no French wording for About, so as it is');
    assert.doesNotMatch(read(dir, 'dist/index.html'), /Nous écrire/, 'never on the English pages');
  });

  test("menus on a translated page lead to that language's pages where they exist", () => {
    const fr = read(dir, 'dist/fr/index.html');
    assert.match(fr, /href="\/fr\/about.html"/);
    assert.match(fr, /href="\/fr\/contact.html"/, "the French contact page, though it isn't translated yet");
    assert.doesNotMatch(fr, /href="\/contact.html"/, 'never back to English from the menus');
    assert.doesNotMatch(read(dir, 'dist/index.html'), /href="\/fr\/about.html"[^>]*>About/);
  });

  test("links in a translated page's own text lead to that language's pages, the switcher's don't", () => {
    const fr = read(dir, 'dist/fr/index.html');
    assert.match(fr, /<a href="\/fr\/about.html">À propos<\/a>/, 'the body link, written as /about.html in the translation');
    assert.match(read(dir, 'dist/index.html'), /<a href="\/about.html">About us<\/a>/, 'the English page keeps its own');
    assert.match(fr, /<a href="\/" hreflang="en"/, 'the switcher still offers English');
  });

  test('pages in different languages never count as duplicate titles', () => {
    // The French about page keeps the English title "About us" (a name, say): not a duplicate.
    assert.match(read(dir, 'dist/fr/about.html'), /<title>About us/);
    assert.doesNotMatch(checkRun.out, /Same title as/);
  });

  test('the sitemap lists every version with its alternates', () => {
    const sitemap = read(dir, 'dist/sitemap.xml');
    assert.match(sitemap, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
    assert.match(sitemap, /<loc>https:\/\/example.com\/fr\/about.html<\/loc>/);
    assert.match(sitemap, /<xhtml:link rel="alternate" hreflang="fr" href="https:\/\/example.com\/fr\/about.html"\/>/);
  });

  test('the search index says which language each page is in', () => {
    const index = JSON.parse(read(dir, 'dist/search-index.json'));
    assert.equal(index.find((p) => p.url === '/fr/').lang, 'fr');
    assert.equal(index.find((p) => p.url === '/').lang, 'en');
  });

  test('passes the check, warning about a translation with no page', () => {
    assert.equal(checkRun.status, 0, checkRun.out);
    assert.match(checkRun.out, /content\/translations\/fr\/pages\/gone.md: no page at the same path/);
  });

  test('status reports translated, outdated and missing pages', () => {
    const result = run(dir, 'translate.js', ['--status', '--json=.git-status.json']);
    assert.equal(result.status, 0, result.out);
    const report = JSON.parse(read(dir, '.git-status.json'));
    const fr = Object.fromEntries(report.languages[0].pages.map((p) => [p.url, p.status]));
    assert.deepEqual(report.languages[0].menu, { total: 2, translated: 1 }, 'About and Contact; only Contact has French wording');
    assert.deepEqual(fr, { '/': 'translated', '/about.html': 'outdated', '/contact.html': 'missing' });
    assert.equal(report.orphans[0].file, 'content/translations/fr/pages/gone.md');
  });
});

describe('shared wording and hidden languages', () => {
  test("a page in another language shows that language's shared wording, even before the page is translated", () => {
    const dir = makeSite(
      {
        ...FILES,
        'content/data/greeting.json': JSON.stringify({ text: 'Welcome in' }),
        'content/translations/fr/data/greeting.json': JSON.stringify({ text: 'Bienvenue' }),
        'content/pages/hello.md': page('title: Hello\ndescription: A page that shows shared wording from content data.', '<p class="greeting">{{ data.greeting.text }}</p>'),
      },
      { config: { language: 'en', languages: [{ code: 'fr' }] } },
    );
    try {
      assert.equal(run(dir, 'build.js').status, 0);
      assert.match(read(dir, 'dist/hello.html'), /<p class="greeting">Welcome in<\/p>/);
      assert.match(read(dir, 'dist/fr/hello.html'), /<p class="greeting">Bienvenue<\/p>/);
    } finally {
      removeSite(dir);
    }
  });

  test('a hidden language is kept and shown in previews, never to visitors', () => {
    const dir = makeSite(
      { ...FILES, 'content/translations/fr/pages/about.md': page('title: À propos\ndescription: Qui nous sommes et comment nous faisons notre pain.', '<h1>À propos</h1>') },
      { config: { language: 'en', languages: [{ code: 'fr', hidden: true }] } },
    );
    try {
      assert.equal(run(dir, 'build.js').status, 0);
      assert.ok(!fs.existsSync(path.join(dir, 'dist/fr/about.html')), 'not published');
      assert.doesNotMatch(read(dir, 'dist/about.html'), /data-language-switcher/);
      assert.equal(run(dir, 'build.js', ['--drafts']).status, 0);
      assert.match(read(dir, 'dist/fr/about.html'), /<h1>À propos<\/h1>/, 'the preview has it');
      assert.match(read(dir, 'dist/about.html'), /data-language-switcher/);
      assert.match(run(dir, 'translate.js', ['--status']).out, /\[hidden from visitors\]/);
      run(dir, 'translate.js', ['--show=fr']);
      assert.equal(JSON.parse(read(dir, 'site.config.json')).languages[0].hidden, undefined);
      assert.equal(run(dir, 'build.js').status, 0);
      assert.ok(fs.existsSync(path.join(dir, 'dist/fr/about.html')), 'shown again');
    } finally {
      removeSite(dir);
    }
  });
});

describe('the language menu settings', () => {
  test('menu off: no dropdown on any page, the pages in each language still built; on with remember: marked for site.js', () => {
    const files = { ...FILES, 'content/translations/fr/pages/about.md': page('title: À propos\ndescription: Qui nous sommes et comment nous faisons notre pain.', '<h1>À propos</h1>') };
    const dir = makeSite(files, { config: { language: 'en', languages: [{ code: 'fr' }] } });
    try {
      // The default: shown everywhere, not remembering.
      assert.equal(run(dir, 'build.js').status, 0);
      assert.match(read(dir, 'dist/index.html'), /<div data-language-switcher class=/);
      assert.match(run(dir, 'translate.js', ['--status', '--json=.git-status.json']).out, /Site language/);
      assert.deepEqual(JSON.parse(read(dir, '.git-status.json')).menu, { show: true, remember: false });

      assert.equal(run(dir, 'translate.js', ['--menu=off']).status, 0);
      assert.deepEqual(JSON.parse(read(dir, 'site.config.json')).languageMenu, { show: false, remember: false });
      assert.equal(run(dir, 'build.js').status, 0);
      for (const file of ['dist/index.html', 'dist/about.html', 'dist/fr/about.html', 'dist/fr/index.html']) assert.doesNotMatch(read(dir, file), /data-language-switcher/, file);
      assert.match(read(dir, 'dist/fr/about.html'), /<h1>À propos<\/h1>/, 'the French pages are still there');
      assert.match(read(dir, 'dist/about.html'), /<link rel="alternate" hreflang="fr"/, 'and still told to search engines');

      assert.equal(run(dir, 'translate.js', ['--menu=on', '--remember=on']).status, 0);
      assert.equal(run(dir, 'build.js').status, 0);
      assert.match(read(dir, 'dist/contact.html'), /<div data-language-switcher data-remember class=/);
      assert.notEqual(run(dir, 'translate.js', ['--menu=maybe']).status, 0, 'on or off only');
    } finally {
      removeSite(dir);
    }
  });
});

describe('a site in one language', () => {
  test('builds as before: no hreflang, no switcher, no lang in the search index', () => {
    const dir = makeSite(FILES);
    try {
      const built = run(dir, 'build.js');
      assert.equal(built.status, 0, built.out);
      const html = read(dir, 'dist/about.html');
      assert.match(html, /<html lang="en">/);
      assert.doesNotMatch(html, /hreflang|data-language-switcher/);
      assert.doesNotMatch(read(dir, 'dist/sitemap.xml'), /xhtml/);
      assert.equal(JSON.parse(read(dir, 'dist/search-index.json'))[0].lang, undefined);
    } finally {
      removeSite(dir);
    }
  });
});

// A "translation" the stand-in makes: English words swapped for German ones, markup untouched.
const GERMAN = [['title: Contact', 'title: Kontakt'], ['How to reach the bakery by email or phone.', 'So erreichen Sie die Bäckerei per E-Mail oder Telefon.'], ['<h1>Contact</h1>', '<h1>Kontakt</h1>'], ['Write to us.', 'Schreiben Sie uns.'], ['title: About us', 'title: Über uns'], ['<h1>About us</h1>', '<h1>Über uns</h1>'], ['title: Home', 'title: Startseite']];
const german = (text) => GERMAN.reduce((t, [a, b]) => t.split(a).join(b), text);
// The stand-in's reply: German menu wording for a menu request, else the page in "German".
const MENU_DE = { About: 'Über uns', Contact: 'Kontakt' };
const reply = (body) =>
  body.messages[0].content.startsWith('Translate these menu labels')
    ? JSON.stringify(Object.fromEntries(JSON.parse(body.messages[0].content.slice(body.messages[0].content.indexOf('['))).map((l) => [l, MENU_DE[l] ?? l])))
    : german(askedFile(body));

describe('npm run translate', () => {
  let dir;
  before(() => {
    dir = makeSite(FILES);
  });
  after(() => removeSite(dir));

  test('adds a language to site.config.json', () => {
    const result = run(dir, 'translate.js', ['--add=de']);
    assert.equal(result.status, 0, result.out);
    assert.deepEqual(JSON.parse(read(dir, 'site.config.json')).languages, [{ code: 'de', label: 'Deutsch' }]);
    assert.notEqual(run(dir, 'translate.js', ['--add=de']).status, 0, 'not twice');
    assert.notEqual(run(dir, 'translate.js', ['--add=en']).status, 0, 'not the site language');
    assert.notEqual(run(dir, 'translate.js', ['--add=../x']).status, 0, 'not a bad code');
  });

  test('translates one page, writing it only once it passes the checks', async () => {
    // The first reply drops a template-free page's heading tag; the correction is right.
    const claude = await fakeClaude((body, n) => (n === 0 ? german(askedFile(body)).replace('<h1>Kontakt</h1>', 'Kontakt') : german(askedFile(body))));
    try {
      const result = await runAsync(dir, 'translate.js', ['de', 'contact'], { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: claude.url, TWINSTACK_MODEL: 'claude-test' });
      assert.equal(result.status, 0, result.out);
      assert.equal(claude.requests.length, 2, 'one correction');
      assert.match(claude.requests[1].messages.at(-1).content, /HTML elements changed/);
      assert.match(claude.requests[0].system, /into Deutsch/);
      const written = read(dir, 'content/translations/de/pages/contact.md');
      assert.match(written, /title: Kontakt/);
      assert.match(written, /<h1>Kontakt<\/h1>/);
      assert.match(written, new RegExp(`sourceHash: ${sourceHash(CONTACT)}`));
      assert.match(read(dir, 'knowledge/work-log.md'), /translate · content\/translations\/de\/pages\/contact.md/);
    } finally {
      await claude.close();
    }
  });

  test('translates every missing page, and the site builds and checks with them', async () => {
    const claude = await fakeClaude(reply);
    try {
      const result = await runAsync(dir, 'translate.js', ['de'], { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: claude.url, TWINSTACK_MODEL: 'claude-test' });
      assert.equal(result.status, 0, result.out);
      const asked = (start) => claude.requests.filter((b) => b.messages[0].content.startsWith(start)).length;
      assert.equal(asked('Translate these menu labels'), 1, result.out);
      assert.equal(asked('Translate this file'), 2, 'home and about; contact is already done');
      // The shared wording: every content/data file but navigation, redirects and scripts.
      assert.equal(asked('Translate the strings in content/data/'), 3, 'company, faq and testimonials');
      assert.ok(fs.existsSync(path.join(dir, 'content/translations/de/data/company.json')));
      assert.match(read(dir, 'content/translations/de/data/_sources.json'), /"company": "h[0-9a-f]{12}"/);
      assert.deepEqual(JSON.parse(read(dir, 'content/translations/de/menu.json')), MENU_DE);
      assert.match(read(dir, 'content/translations/de/pages/about.md'), /title: Über uns/);
      const built = run(dir, 'build.js');
      assert.equal(built.status, 0, built.out);
      assert.match(read(dir, 'dist/de/about.html'), /<h1>Über uns<\/h1>/);
      const checked = run(dir, 'check.js');
      assert.equal(checked.status, 0, checked.out);
    } finally {
      await claude.close();
    }
  });

  test('never writes a translation that keeps failing the checks', async () => {
    write(dir, 'content/pages/hours.md', page('title: Hours\ndescription: When the bakery is open during the week.', '<p>Open {{ site.contact.hours }}.</p>'));
    const claude = await fakeClaude((body) => askedFile(body).replace('{{ site.contact.hours }}', 'tous les jours'));
    try {
      const result = await runAsync(dir, 'translate.js', ['de', 'hours'], { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: claude.url, TWINSTACK_MODEL: 'claude-test' });
      assert.notEqual(result.status, 0);
      assert.match(result.out, /Template tags changed/);
      assert.ok(!fs.existsSync(path.join(dir, 'content/translations/de/pages/hours.md')));
    } finally {
      await claude.close();
    }
  });

  test('an edited page shows as outdated and --update translates it again', async () => {
    write(dir, 'content/pages/about.md', ABOUT.replace('since 1990', 'since 1991'));
    const status = run(dir, 'translate.js', ['--status']);
    assert.match(status.out, /outdated\s+\/about.html/);
    const claude = await fakeClaude((body) => german(askedFile(body)).replace('since 1991', 'seit 1991'));
    try {
      const plain = await runAsync(dir, 'translate.js', ['de'], { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: claude.url, TWINSTACK_MODEL: 'claude-test' });
      assert.equal(claude.requests.length, 1, 'only the missing hours page without --update');
      assert.match(plain.out, /hours/);
      await runAsync(dir, 'translate.js', ['de', '--update'], { ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: claude.url, TWINSTACK_MODEL: 'claude-test' });
      assert.match(read(dir, 'content/translations/de/pages/about.md'), /seit 1991/);
    } finally {
      await claude.close();
    }
  });
});
