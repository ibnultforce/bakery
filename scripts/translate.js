#!/usr/bin/env node
/**
 * Multilingual sites (lib/i18n.js): manage the site's languages and translate its pages with Claude.
 *
 *   node scripts/translate.js --add=fr [--label="Français"] [--locale=fr_FR]   add a language
 *   node scripts/translate.js --remove=fr                                       stop building it (files stay)
 *   node scripts/translate.js --status [--json=<file>]                          every page's state per language
 *   node scripts/translate.js fr                                                translate every page missing in fr
 *   node scripts/translate.js fr --update                                       … and every outdated one
 *   node scripts/translate.js fr <page>                                         one page (slug, address or file)
 *   add --dry-run to print what would be written, and write nothing
 *
 * Translating needs ANTHROPIC_API_KEY. The model is TWINSTACK_MODEL, else site.config.json →
 * automation.model; TWINSTACK_FAST_MODEL is tried first when set, and the main model takes over
 * when it fails or its reply doesn't pass the checks (lib/translate-rules.js). Each translation
 * is checked, corrected once if needed, and only written when it passes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { loadSite, readJson, ROOT } from './lib/content.js';
import { dataPath, dataSourcesPath, isLanguageCode, languageMenuSettings, languageName, menuLabels, menuPath, siteLanguages, sourceHash, translationPath, translationStatus } from './lib/i18n.js';
import { dataProblems, dataPrompts, finishTranslation, menuProblems, menuPrompts, translationPrompts, translationProblems } from './lib/translate-rules.js';
import { requestClaude, stripFence } from './lib/claude-writer.js';
import { recordWork, withKnowledge } from './lib/knowledge.js';

const argv = process.argv.slice(2);
const option = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => argv.includes(`--${name}`);
const positional = argv.filter((a) => !a.startsWith('--'));
const dryRun = has('dry-run');
const CONFIG = path.join(ROOT, 'site.config.json');
const MAX_TOKENS = 32000;

function fail(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

function writeConfig(config) {
  if (dryRun) return console.log('  (dry run: site.config.json not changed)');
  fs.writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
}

/* ------------------------------------------------------------ languages */

function addLanguage(code) {
  if (!isLanguageCode(code)) fail(`"${code}" isn't a language code. Use one like fr, de, es or pt-BR.`);
  const config = readJson(CONFIG);
  const languages = siteLanguages(config);
  if (languages.primary.code.toLowerCase() === code.toLowerCase()) fail(`${code} is already the site's own language.`);
  if (languages.others.some((l) => l.code.toLowerCase() === code.toLowerCase())) fail(`The site already has ${code}.`);
  const entry = { code, label: option('label')?.trim() || languageName(code) };
  if (option('locale')) entry.locale = option('locale').trim();
  config.languages = [...(Array.isArray(config.languages) ? config.languages : []), entry];
  writeConfig(config);
  console.log(`\n  Added ${entry.label} (${code}). Translate the pages with: npm run translate -- ${code}\n`);
}

function removeLanguage(code) {
  const config = readJson(CONFIG);
  const before = Array.isArray(config.languages) ? config.languages : [];
  const after = before.filter((l) => (typeof l === 'string' ? l : l?.code) !== code);
  if (after.length === before.length) fail(`The site doesn't have ${code}.`);
  config.languages = after;
  writeConfig(config);
  console.log(`\n  Removed ${code}. Its translations stay in content/translations/${code}/ but aren't built.\n`);
}

/** Shows a language to visitors again (`hidden` false), or hides it: kept, translated, in previews only. */
function setHidden(code, hidden) {
  const config = readJson(CONFIG);
  const list = Array.isArray(config.languages) ? config.languages : [];
  const at = list.findIndex((l) => (typeof l === 'string' ? l : l?.code) === code);
  if (at === -1) fail(`The site doesn't have ${code}.`);
  const entry = typeof list[at] === 'string' ? { code } : { ...list[at] };
  if (hidden) entry.hidden = true;
  else delete entry.hidden;
  list[at] = entry;
  config.languages = list;
  writeConfig(config);
  console.log(hidden ? `\n  ${code} is hidden from visitors. Its translations are kept, and previews still show it.\n` : `\n  ${code} is shown to visitors.\n`);
}

/** The language menu's settings (site.config.json → languageMenu): --menu=on|off shows the dropdown or leaves it out, --remember=on|off keeps a visitor's choice while their tab is open. */
function setMenu() {
  const config = readJson(CONFIG);
  const menu = { ...languageMenuSettings(config) };
  for (const [flag, key] of [['menu', 'show'], ['remember', 'remember']]) {
    const value = option(flag);
    if (value === undefined) continue;
    if (value !== 'on' && value !== 'off') fail(`--${flag} takes on or off.`);
    menu[key] = value === 'on';
  }
  config.languageMenu = menu;
  writeConfig(config);
  console.log(`\n  Language menu: ${menu.show ? 'shown on every page' : 'not shown'}; ${menu.remember ? 'remembers' : "doesn't remember"} a visitor's choice while their tab is open.\n`);
}

/* ------------------------------------------------------------ status */

const readSource = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function status(model) {
  const report = { primary: model.languages.primary, menu: languageMenuSettings(model.site), languages: translationStatus(model, readSource), orphans: model.orphanTranslations };
  const json = option('json');
  if (json) {
    const target = path.resolve(ROOT, json);
    if (!target.startsWith(ROOT + path.sep)) fail('--json must be a file inside the repository.');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${JSON.stringify(report, null, 2)}\n`);
  }
  console.log(`\n  Site language: ${report.primary.label} (${report.primary.code})`);
  if (!report.languages.length) console.log('  No other languages. Add one with: npm run translate -- --add=fr');
  for (const language of report.languages) {
    const count = (s) => language.pages.filter((p) => p.status === s).length;
    const dataDone = language.data.filter((d) => d.status === 'translated').length;
    console.log(`\n  ${language.label} (${language.code})${language.hidden ? ' [hidden from visitors]' : ''}: ${count('translated')} translated, ${count('outdated')} outdated, ${count('missing')} missing; menu ${language.menu.translated} of ${language.menu.total} labels; shared wording ${dataDone} of ${language.data.length} files`);
    for (const page of language.pages) console.log(`    ${page.status.padEnd(10)} ${page.url}  ${page.file}`);
  }
  for (const orphan of report.orphans) console.log(`\n  ! ${orphan.file} has no page to translate, so it isn't built.`);
  console.log('');
}

/* ------------------------------------------------------------ translating */

/** The pages a request names: one (slug, address or file), else every page in the site's language. */
function pagesFor(model, wanted) {
  const sources = model.all.filter((e) => !e.translationOf && !e.notFound && String(e.sourceFile).split(path.sep).join('/').startsWith('content/'));
  if (!wanted) return sources;
  const file = wanted.split(path.sep).join('/');
  const match = sources.find((e) => e.slug === wanted || e.url === wanted || e.url === `/${wanted}.html` || String(e.sourceFile).split(path.sep).join('/') === file);
  if (!match) fail(`No page "${wanted}". Give its slug (about), address (/about.html) or file (content/pages/about.md).`);
  return [match];
}

async function translateOne({ apiKey, models, language, primary, file }) {
  const source = readSource(file);
  const prompts = translationPrompts({ code: language.code, label: language.label, source, file, primary: primary.code });
  const system = withKnowledge(prompts.system);
  let last = null;
  for (const model of models) {
    const messages = [{ role: 'user', content: prompts.user }];
    // One correction per model: Claude gets its reply back with what's wrong.
    for (let attempt = 0; attempt < 2; attempt++) {
      let reply;
      try {
        reply = await requestClaude({ apiKey, model, systemPrompt: system, messages, maxTokens: MAX_TOKENS, effort: 'medium' });
      } catch (error) {
        console.log(`  ! ${model} couldn't translate ${file}: ${error.message}`);
        last = { problems: [error.message] };
        break;
      }
      const text = stripFence(reply.text);
      const problems = translationProblems(source, text, { stopReason: reply.stopReason });
      if (!problems.length) return { content: finishTranslation(source, text), model };
      console.log(`  ! ${file} (${model}): ${problems.join(' ')}`);
      last = { problems };
      messages.push({ role: 'assistant', content: reply.text }, { role: 'user', content: `That translation can't be used yet:\n- ${problems.join('\n- ')}\n\nReturn the whole corrected file.` });
    }
  }
  return { problems: last?.problems ?? ['No model could translate it.'] };
}

/** Translates the menu labels `labels` and adds them to the language's menu.json; false when it couldn't. */
async function translateMenu({ apiKey, models, model, language, labels }) {
  const file = menuPath(language.code);
  console.log(`\n  Menu (${labels.length} label${labels.length === 1 ? '' : 's'}) -> ${file}`);
  const prompts = menuPrompts({ code: language.code, label: language.label, labels, primary: model.languages.primary.code });
  for (const name of models) {
    const messages = [{ role: 'user', content: prompts.user }];
    for (let attempt = 0; attempt < 2; attempt++) {
      let reply;
      try {
        reply = await requestClaude({ apiKey, model: name, systemPrompt: prompts.system, messages, maxTokens: 4000, effort: 'low' });
      } catch (error) {
        console.log(`  ! ${name} couldn't translate the menu: ${error.message}`);
        break;
      }
      const result = menuProblems(labels, reply.text);
      if (result.labels) {
        if (dryRun) {
          console.log(`  (dry run: the menu passed the checks)\n${JSON.stringify(result.labels, null, 2)}`);
          return true;
        }
        const merged = { ...(model.menuTranslations?.[language.code] ?? {}), ...result.labels };
        fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true });
        fs.writeFileSync(path.join(ROOT, file), `${JSON.stringify(merged, null, 2)}\n`);
        recordWork({ command: 'translate', file, instruction: `Translate the menu into ${language.label}`, summary: [`Translated ${labels.length} menu label${labels.length === 1 ? '' : 's'} into ${language.label} (${name})`] });
        console.log(`  Written (${name}).`);
        return true;
      }
      console.log(`  ! The menu (${name}): ${result.problems.join(' ')}`);
      messages.push({ role: 'assistant', content: reply.text }, { role: 'user', content: `That can't be used yet:\n- ${result.problems.join('\n- ')}\n\nReply with the whole corrected JSON object.` });
    }
  }
  console.log('  x The menu was not translated.');
  return false;
}

/** Translates one content/data file's wording into content/translations/<code>/data/<name>.json; false when it couldn't. */
async function translateData({ apiKey, models, model, language, name }) {
  const sourceFile = `content/data/${name}.json`;
  const target = dataPath(language.code, name);
  const json = readSource(sourceFile);
  console.log(`\n  ${sourceFile} -> ${target}`);
  const prompts = dataPrompts({ code: language.code, label: language.label, name, json, primary: model.languages.primary.code });
  for (const modelName of models) {
    const messages = [{ role: 'user', content: prompts.user }];
    for (let attempt = 0; attempt < 2; attempt++) {
      let reply;
      try {
        reply = await requestClaude({ apiKey, model: modelName, systemPrompt: withKnowledge(prompts.system), messages, maxTokens: 32000, effort: 'low' });
      } catch (error) {
        console.log(`  ! ${modelName} couldn't translate ${sourceFile}: ${error.message}`);
        break;
      }
      const result = reply.stopReason === 'max_tokens' ? { problems: ['The reply was cut off.'], data: null } : dataProblems(json, reply.text);
      if (result.data) {
        if (dryRun) {
          console.log(`  (dry run: ${sourceFile} passed the checks)`);
          return true;
        }
        fs.mkdirSync(path.dirname(path.join(ROOT, target)), { recursive: true });
        fs.writeFileSync(path.join(ROOT, target), `${JSON.stringify(result.data, null, 2)}\n`);
        const sources = { ...(model.dataSources?.[language.code] ?? {}), [name]: sourceHash(json) };
        model.dataSources = { ...model.dataSources, [language.code]: sources };
        fs.writeFileSync(path.join(ROOT, dataSourcesPath(language.code)), `${JSON.stringify(sources, null, 2)}\n`);
        recordWork({ command: 'translate', file: target, instruction: `Translate ${sourceFile} into ${language.label}`, summary: [`Translated the wording in ${sourceFile} into ${language.label} (${modelName})`] });
        console.log(`  Written (${modelName}).`);
        return true;
      }
      console.log(`  ! ${sourceFile} (${modelName}): ${result.problems.join(' ')}`);
      messages.push({ role: 'assistant', content: reply.text }, { role: 'user', content: `That can't be used yet:\n- ${result.problems.join('\n- ')}\n\nReply with the whole corrected JSON.` });
    }
  }
  console.log(`  x ${sourceFile} was not translated.`);
  return false;
}

async function translate(model, code, wanted) {
  const language = model.languages.others.find((l) => l.code === code);
  if (!language) fail(`The site doesn't have ${code}. Add it first: npm run translate -- --add=${code}`);
  const statuses = new Map(translationStatus(model, readSource).find((l) => l.code === code).pages.map((p) => [p.file, p.status]));
  const pages = pagesFor(model, wanted).filter((entry) => {
    const s = statuses.get(String(entry.sourceFile).split(path.sep).join('/'));
    return wanted || s === 'missing' || (s === 'outdated' && has('update'));
  });
  const labelsToDo = wanted ? [] : menuLabels(model.nav).filter((l) => typeof model.menuTranslations?.[code]?.[l] !== 'string');
  // The shared wording (content/data), with every language run: missing files, and changed ones with --update.
  const dataToDo = wanted
    ? []
    : translationStatus(model, readSource).find((l) => l.code === code).data.filter((d) => d.status === 'missing' || (d.status === 'outdated' && has('update')));
  if (!pages.length && !labelsToDo.length && !dataToDo.length) return console.log(`\n  Nothing to translate into ${language.label}${has('update') ? '' : ' (add --update for outdated pages)'}.\n`);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) fail('ANTHROPIC_API_KEY is not set.');
  const config = readJson(CONFIG);
  const main = process.env.TWINSTACK_MODEL || config.automation?.model;
  const models = [...new Set([process.env.TWINSTACK_FAST_MODEL, main].filter(Boolean))];
  if (!models.length) fail('No model: set TWINSTACK_MODEL or site.config.json → automation.model.');

  let written = 0;
  const failed = [];
  // The menu's wording, with every language run (not a one-page one): only the labels it lacks.
  if (labelsToDo.length && !(await translateMenu({ apiKey, models, model, language, labels: labelsToDo }))) failed.push(menuPath(code));
  for (const item of dataToDo) {
    if (!(await translateData({ apiKey, models, model, language, name: item.name }))) failed.push(item.file);
  }
  for (const entry of pages) {
    const file = String(entry.sourceFile).split(path.sep).join('/');
    const target = translationPath(file, code);
    console.log(`\n  ${file} -> ${target}`);
    const result = await translateOne({ apiKey, models, language, primary: model.languages.primary, file });
    if (!result.content) {
      failed.push(file);
      console.log(`  x Not written: ${result.problems.join(' ')}`);
      continue;
    }
    if (dryRun) {
      console.log(`  (dry run: ${result.model}'s translation passed the checks)\n${result.content}`);
      continue;
    }
    fs.mkdirSync(path.dirname(path.join(ROOT, target)), { recursive: true });
    fs.writeFileSync(path.join(ROOT, target), result.content);
    recordWork({ command: 'translate', file: target, instruction: `Translate ${file} into ${language.label}`, summary: [`Translated ${entry.url} into ${language.label} (${result.model})`] });
    written++;
    console.log(`  Written (${result.model}).`);
  }
  console.log(`\n  ${written} page${written === 1 ? '' : 's'} translated into ${language.label}${failed.length ? `, ${failed.length} not: ${failed.join(', ')}` : ''}. Run npm run check next.\n`);
  if (failed.length) process.exitCode = 1;
}

/* ------------------------------------------------------------ main */

if (option('add')) addLanguage(option('add').trim());
else if (option('remove')) removeLanguage(option('remove').trim());
else if (option('show')) setHidden(option('show').trim(), false);
else if (option('hide')) setHidden(option('hide').trim(), true);
else if (option('menu') || option('remember')) setMenu();
else {
  const model = loadSite({ includeDrafts: true, includeFuture: true });
  if (has('status') || !positional.length) status(model);
  else await translate(model, positional[0], positional[1]);
}
