import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

// The labels of the fields that must be filled in. One field starts at each "  - type:".
const requiredFields = (form) =>
  read(`.github/ISSUE_TEMPLATE/${form}.yml`)
    .split(/^  - type: /m)
    .slice(1)
    .filter((field) => /^ {4}validations:\n {6}required: true$/m.test(field))
    .map((field) => field.match(/^ {6}label: (.+)$/m)[1]);

test('the feature form asks for user stories, acceptance criteria and test scenarios', () => {
  assert.deepEqual(requiredFields('feature'), ['User Stories', 'Acceptance Criteria', 'Test Scenarios']);
});

test('the bug form asks for the steps to reproduce', () => {
  assert.equal(requiredFields('bug')[0], 'Steps to Reproduce');
});

test('the pull request template asks for the issue and a test for each criterion', () => {
  const template = read('.github/pull_request_template.md');
  assert.match(template, /^Closes #$/m);
  assert.match(template, /^\| Acceptance criterion \| Test \|$/m);
});

test('the guide covers setup, branch, test-first, commit and pull request', () => {
  const guide = read('CONTRIBUTING.md');
  for (const text of ['npm test', 'Load unpacked', '<type>/<issue number>-<short description>', 'failing test', 'Make it pass', 'Clean up', '## 5. Commit']) {
    assert.ok(guide.includes(text), text);
  }
  const { scripts } = JSON.parse(read('package.json'));
  for (const [, name] of guide.matchAll(/npm run ([\w-]+)/g)) assert.ok(scripts[name], `npm run ${name}`);
});

const READMES = { 'README.md': 'README.zh-TW.md', 'README.zh-TW.md': 'README.md' };

for (const [file, other] of Object.entries(READMES)) test(`${file} links to the guide and the other language, and shows checks, release and license`, () => {
  const readme = read(file);
  assert.ok(readme.split('\n').slice(0, 4).join('\n').includes(`](${other})`), 'the other language comes first');
  for (const text of ['(CONTRIBUTING.md)', 'test.yml/badge.svg', 'img.shields.io/github/v/release/', 'img.shields.io/github/license/']) {
    assert.ok(readme.includes(text), text);
  }
});

// What both versions must share: the order of headings, table rows, list items, code blocks and pictures.
const structure = (markdown) =>
  markdown.split('\n').map((line) => line.match(/^(#+ |\||- |\d+\. |```|!\[)/)?.[1]).filter(Boolean);

test('both READMEs have the same sections and content', () => {
  const [english, chinese] = Object.keys(READMES).map(read);
  assert.deepEqual(structure(english), structure(chinese));
  // Commands, files and shortcuts are the same in every language.
  const code = (text) => [...new Set(text.match(/`[^`\n]+`/g))].filter((c) => !/[<\u4e00-\u9fff]|Drag/.test(c)).sort();
  assert.deepEqual(code(english), code(chinese));
});

test('the security policy explains private reporting', () => {
  assert.match(read('SECURITY.md'), /do not open a public issue[\s\S]*\/security\/advisories\/new/);
});

test('links between the documents lead to files that exist', () => {
  for (const file of ['README.md', 'README.zh-TW.md', 'CONTRIBUTING.md', 'SECURITY.md']) {
    const links = [...read(file).matchAll(/\]\(([^)#\s]+)\)/g)].map((m) => m[1]).filter((link) => !/^(https?:|\.\.\/\.\.\/)/.test(link));
    for (const link of links) assert.ok(existsSync(new URL(link, root)), `${file} links to ${link}`);
  }
});
