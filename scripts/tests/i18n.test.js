// Multilingual sites: the pure rules (lib/i18n.js, lib/translate-rules.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alternatesByUrl,
  isLanguageCode,
  languageSwitcher,
  localiseNav,
  menuLabels,
  mergeData,
  siteLanguages,
  sourceHash,
  sourceOfTranslation,
  translatedUrl,
  translationPath,
} from '../lib/i18n.js';
import { dataProblems, finishTranslation, menuProblems, translationProblems } from '../lib/translate-rules.js';

test('translated shared wording keeps the shape, addresses and template tags', () => {
  const source = JSON.stringify({ intro: 'Hello {{ site.name }}', items: [{ title: 'Tickets', url: '/visit.html', image: 'hall.jpg', email: 'a@b.co', n: 3 }] });
  const good = JSON.stringify({ intro: 'Bonjour {{ site.name }}', items: [{ title: 'Billets', url: '/visit.html', image: 'hall.jpg', email: 'a@b.co', n: 3 }] });
  assert.deepEqual(dataProblems(source, good).problems, []);
  const bad = (change) => dataProblems(source, JSON.stringify(change(JSON.parse(good)))).problems.join(' ');
  assert.match(bad((d) => ((d.items[0].url = '/visite.html'), d)), /address or code/);
  assert.match(bad((d) => ((d.items[0].image = 'salle.jpg'), d)), /address or code/);
  assert.match(bad((d) => ((d.items[0].n = 4), d)), /must stay 3/);
  assert.match(bad((d) => ((d.intro = 'Bonjour'), d)), /template tags/);
  assert.match(bad((d) => ((d.items = []), d)), /0 items instead of 1/);
  assert.match(bad((d) => ((d.extra = 'x'), d)), /keys the original doesn't/);
  assert.match(bad((d) => (delete d.intro, d)), /"intro" is missing/);
  assert.match(dataProblems(source, 'not json').problems[0], /not valid JSON/);
});
import { parseFrontmatter } from '../lib/markdown.js';

test('reads the site languages, dropping bad, repeated and primary codes', () => {
  const languages = siteLanguages({
    language: 'en',
    locale: 'en_GB',
    languages: [{ code: 'fr', label: 'Français' }, 'de', { code: 'en' }, { code: 'fr' }, { code: 'not a code' }, { code: 'pt-BR', locale: 'pt_BR' }],
  });
  assert.equal(languages.primary.code, 'en');
  assert.equal(languages.primary.locale, 'en_GB');
  assert.deepEqual(languages.others.map((l) => l.code), ['fr', 'de', 'pt-BR']);
  assert.equal(languages.others[0].label, 'Français');
  assert.equal(languages.others[1].label, 'Deutsch'); // from Intl when not given
  assert.equal(languages.others[2].locale, 'pt_BR');
  assert.equal(languages.multilingual, true);
  assert.equal(siteLanguages({ language: 'en' }).multilingual, false);
  assert.equal(siteLanguages({ language: 'en', languages: [] }).multilingual, false);
});

test('language codes', () => {
  for (const ok of ['fr', 'de', 'pt-BR', 'zh-Hant', 'haw']) assert.equal(isLanguageCode(ok), true, ok);
  for (const bad of ['', 'FR', 'french', '../x', 'fr/x', 'f', null]) assert.equal(isLanguageCode(bad), false, String(bad));
});

test('addresses and files of translations', () => {
  assert.equal(translatedUrl('/', 'fr'), '/fr/');
  assert.equal(translatedUrl('/about.html', 'fr'), '/fr/about.html');
  assert.equal(translatedUrl('/blog/post.html', 'de'), '/de/blog/post.html');
  assert.equal(translationPath('content/pages/about.md', 'fr'), 'content/translations/fr/pages/about.md');
  assert.equal(translationPath('content\\blog\\a.md', 'fr'), 'content/translations/fr/blog/a.md');
  assert.deepEqual(sourceOfTranslation('content/translations/fr/pages/about.md'), { code: 'fr', sourceFile: 'content/pages/about.md' });
  assert.equal(sourceOfTranslation('content/pages/about.md'), null);
  assert.throws(() => translationPath('templates/partials/header.html', 'fr'));
});

test('a source hash ignores line endings and never reads as a number', () => {
  assert.equal(sourceHash('a\r\nb'), sourceHash('a\nb'));
  assert.notEqual(sourceHash('a'), sourceHash('b'));
  assert.match(sourceHash('x'), /^h[0-9a-f]{12}$/);
});

test('menus point at translations where they exist, and keep other links', () => {
  const nav = {
    header: { items: [{ label: 'About', url: '/about.html', children: [{ label: 'Team', url: '/team.html', children: [] }] }, { label: 'Out', url: 'https://x.com', children: [] }], cta: { label: 'Contact', url: '/contact.html' } },
    footer: [{ title: 'Pages', links: [{ label: 'About', url: '/about.html', children: [] }] }],
    legal: [{ label: 'Terms', url: '/terms.html', children: [] }],
    appearance: { footer: { cta: { label: 'Go', url: '/about.html' } } },
  };
  const out = localiseNav(nav, new Map([['/about.html', '/fr/about.html'], ['/contact.html', '/fr/contact.html']]));
  assert.equal(out.header.items[0].url, '/fr/about.html');
  assert.equal(out.header.items[0].children[0].url, '/team.html');
  assert.equal(out.header.items[1].url, 'https://x.com');
  assert.equal(out.header.cta.url, '/fr/contact.html');
  assert.equal(out.footer[0].links[0].url, '/fr/about.html');
  assert.equal(out.legal[0].url, '/terms.html');
  assert.equal(out.appearance.footer.cta.url, '/fr/about.html');
  assert.equal(nav.header.items[0].url, '/about.html', 'the original is left alone');
  assert.equal(localiseNav(nav, new Map()), nav);
});

test('menu wording: every label once, and translated where menu.json has it', () => {
  const nav = {
    header: { items: [{ label: 'About', url: '/about.html', children: [{ label: 'Team', url: '/team.html' }] }], cta: { label: 'Book', url: '/book.html' } },
    footer: [{ title: 'Company', links: [{ label: 'About', url: '/about.html' }] }],
    legal: [{ label: 'Privacy', url: '/privacy.html' }],
    appearance: { footer: { cta: { title: 'Hungry?', text: 'Come in', label: 'Book', url: '/book.html' } } },
  };
  assert.deepEqual(menuLabels(nav), ['About', 'Team', 'Book', 'Company', 'Privacy', 'Hungry?', 'Come in']);
  const fr = localiseNav(nav, new Map([['/about.html', '/fr/about.html']]), { About: 'À propos', Book: 'Réserver', Company: 'Société', 'Hungry?': 'Faim ?' });
  assert.equal(fr.header.items[0].label, 'À propos');
  assert.equal(fr.header.items[0].url, '/fr/about.html');
  assert.equal(fr.header.items[0].children[0].label, 'Team', 'no wording: as it is');
  assert.equal(fr.header.cta.label, 'Réserver');
  assert.equal(fr.footer[0].title, 'Société');
  assert.equal(fr.footer[0].links[0].label, 'À propos');
  assert.equal(fr.appearance.footer.cta.title, 'Faim ?');
  assert.equal(fr.appearance.footer.cta.text, 'Come in');
  // Wording alone (no translated pages yet) still applies.
  assert.equal(localiseNav(nav, new Map(), { About: 'À propos' }).header.items[0].label, 'À propos');
});

test("a menu reply is used only when it translates every label, plainly", () => {
  const labels = ['About', 'Contact'];
  assert.deepEqual(menuProblems(labels, '{"About":"À propos","Contact":"Contact"}'), { problems: [], labels: { About: 'À propos', Contact: 'Contact' } });
  assert.deepEqual(menuProblems(labels, '```json\n{"About":"À propos","Contact":"Nous écrire"}\n```').labels, { About: 'À propos', Contact: 'Nous écrire' });
  assert.match(menuProblems(labels, '{"About":"À propos"}').problems[0], /No translation for "Contact"/);
  assert.match(menuProblems(labels, '{"About":"<b>À propos</b>","Contact":"x"}').problems[0], /markup/);
  assert.match(menuProblems(labels, `{"About":"${'a'.repeat(200)}","Contact":"x"}`).problems[0], /too long/);
  assert.match(menuProblems(labels, 'Sure! Here you go').problems[0], /not a JSON object/);
  assert.match(menuProblems(labels, '["About"]').problems[0], /not a JSON object/);
});

test('the language dropdown lists every language shown, each leading to the same page in it', () => {
  const links = languageSwitcher(siteLanguages({ language: 'en', languages: ['fr', 'bn'] }));
  assert.deepEqual(links({ url: '/about.html', lang: 'en' }).map((l) => [l.code, l.url, l.current]), [['en', '/about.html', true], ['fr', '/fr/about.html', false], ['bn', '/bn/about.html', false]]);
  assert.deepEqual(links({ url: '/bn/', lang: 'bn', translationOf: '/' }).map((l) => [l.code, l.url, l.current]), [['en', '/', false], ['fr', '/fr/', false], ['bn', '/bn/', true]]);
  assert.equal(languageSwitcher(siteLanguages({ language: 'en' }))({ url: '/', lang: 'en' }), null, 'one language: no dropdown');
});

test("a hidden language stays the site's but is only built for previews", () => {
  const site = { language: 'en', languages: [{ code: 'fr' }, { code: 'bn', hidden: true }] };
  assert.deepEqual(siteLanguages(site).others.map((l) => l.code), ['fr']);
  assert.deepEqual(siteLanguages(site, { includeHidden: true }).others.map((l) => [l.code, l.hidden]), [['fr', false], ['bn', true]]);
  assert.equal(siteLanguages({ language: 'en', languages: [{ code: 'bn', hidden: true }] }).multilingual, false, 'only hidden languages: none shown');
});

test('translated shared wording replaces strings only where it fits', () => {
  const base = { intro: 'Hello', email: 'a@b.c', items: [{ title: 'One', n: 1 }, { title: 'Two', n: 2 }], nested: { label: 'Go' } };
  const over = { intro: 'Bonjour', items: [{ title: 'Un', n: 99 }], nested: 'oops', extra: 'x' };
  assert.deepEqual(mergeData(base, over), { intro: 'Bonjour', email: 'a@b.c', items: [{ title: 'Un', n: 1 }, { title: 'Two', n: 2 }], nested: { label: 'Go' } });
  assert.deepEqual(mergeData(base, undefined), base);
});

test('alternates only for pages in more than one language, in the site order', () => {
  const languages = siteLanguages({ language: 'en', languages: ['fr', 'de'] });
  const entries = [
    { url: '/about.html', absoluteUrl: 'https://e.com/about.html', lang: 'en' },
    { url: '/de/about.html', absoluteUrl: 'https://e.com/de/about.html', lang: 'de', translationOf: '/about.html' },
    { url: '/fr/about.html', absoluteUrl: 'https://e.com/fr/about.html', lang: 'fr', translationOf: '/about.html' },
    { url: '/contact.html', absoluteUrl: 'https://e.com/contact.html', lang: 'en' },
  ];
  const map = alternatesByUrl(entries, languages);
  assert.deepEqual(map.get('/fr/about.html').map((a) => a.code), ['en', 'fr', 'de']);
  assert.equal(map.get('/fr/about.html').find((a) => a.current).code, 'fr');
  assert.equal(map.get('/about.html').find((a) => a.current).code, 'en');
  assert.equal(map.has('/contact.html'), false);
});

const SOURCE = `---
title: About us
description: Who we are
layout: page
order: 2
---
<section class="py-12">
  <h1 class="text-3xl">About us</h1>
  <p>We make bread. Email {{ site.contact.email }}.</p>
  {{# if site.contact.phone }}<p>Call {{ site.contact.phone }}</p>{{/ if }}
  <img src="/assets/img/shop.jpg" alt="Our shop">
  <a href="/contact.html">Contact us</a>
</section>
`;

const GOOD = SOURCE.replace('title: About us', 'title: À propos')
  .replace('description: Who we are', 'description: Qui nous sommes')
  .replace('>About us<', '>À propos<')
  .replace('We make bread. Email', 'Nous faisons du pain. Écrivez à')
  .replace('Call ', 'Appelez ')
  .replace('alt="Our shop"', 'alt="Notre boutique"')
  .replace('Contact us', 'Nous contacter');

test('a faithful translation passes the checks', () => {
  assert.deepEqual(translationProblems(SOURCE, GOOD), []);
});

test('a translation that breaks the page is refused, saying why', () => {
  const cases = [
    [GOOD.replace('{{ site.contact.email }}', '{{ site.contact.courriel }}'), /Template tags changed/],
    [GOOD.replace('{{/ if }}', ''), /Template tags changed/],
    [GOOD.replace('<h1 class="text-3xl">À propos</h1>', '<h2>À propos</h2>'), /HTML elements changed/],
    [GOOD.replace('/contact.html', '/fr/contact.html'), /Links or images changed/],
    [GOOD.replace('/assets/img/shop.jpg', '/assets/img/boutique.jpg'), /Links or images changed/],
    [GOOD.replace('title: À propos\n', ''), /no title/],
    [`\`\`\`markdown\n${GOOD}\`\`\``, /code fence/],
    [GOOD.replace('---\n<section', '<section'), /frontmatter/],
    ['', /empty/],
  ];
  for (const [reply, problem] of cases) {
    const problems = translationProblems(SOURCE, reply);
    assert.ok(problems.some((p) => problem.test(p)), `${problem}: got ${JSON.stringify(problems)}`);
  }
  assert.ok(translationProblems(SOURCE, GOOD, { stopReason: 'max_tokens' }).some((p) => /cut off/.test(p)));
});

test('the written translation drops the locked fields and records the source hash', () => {
  const file = finishTranslation(SOURCE, GOOD.replace('order: 2', 'order: 2\nslug: a-propos\nurl: /a-propos.html'));
  const { data, body } = parseFrontmatter(file);
  assert.equal(data.title, 'À propos');
  for (const field of ['layout', 'order', 'slug', 'url']) assert.equal(data[field], undefined, field);
  assert.equal(data.sourceHash, sourceHash(SOURCE));
  assert.match(body, /Nous faisons du pain/);
  assert.ok(file.endsWith('</section>\n'));
});
