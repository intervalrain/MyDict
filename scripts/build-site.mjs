/**
 * Build the pages of the website that repeat a document of this repository, so that they need no link to it:
 *   node scripts/build-site.mjs
 * Run it after changing PRIVACY.md, CHANGELOG.md, the sources in README.zh-TW.md or extension/data/LICENSE.txt.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), 'utf8');

const inline = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
  .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https:[^)]+|licenses\.txt)\)/g, '<a href="$2">$1</a>');

/** The Markdown that these documents use: headings, paragraphs, lists and tables. */
function toHtml(markdown) {
  return markdown.trim().split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    const heading = block.match(/^(#{1,2}) (.+)$/);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (/^\*\*[^*]+\*\*$/.test(block)) return `<h2>${inline(block.slice(2, -2))}</h2>`;
    if (lines.every((line) => line.startsWith('- '))) return `<ul>\n${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('\n')}\n</ul>`;
    if (lines.every((line) => line.startsWith('|'))) {
      const [head, , ...rows] = lines.map((line) => line.slice(1, -1).split('|').map((cell) => inline(cell.trim())));
      return `<div class="scroll" role="region" aria-label="表格" tabindex="0"><table>\n<thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead>\n<tbody>\n${rows.map((row) => `<tr>${row.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}\n</tbody></table></div>`;
    }
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('\n');
}

const page = (title, body) => `<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}｜VocabMon 單字盟</title>
<meta name="theme-color" content="#4f3bd1">
<link rel="icon" href="img/32.png">
<link rel="stylesheet" href="site.css">

<header>
  <div class="wrap top">
    <a class="brand" href="./"><img src="img/128.png" alt="" width="36" height="36">VocabMon <span>單字盟</span></a>
    <nav aria-label="網站"><a href="./#features">功能</a><a href="./#styles">風格</a><a href="./#privacy">隱私</a><a href="./#install">安裝</a></nav>
  </div>
</header>

<main class="wrap text">
${body}
</main>

<footer>
  <div class="wrap">
    <p><a href="./">首頁</a><a href="changelog.html">更新紀錄</a><a href="privacy.html">隱私權政策</a><a href="sources.html">資料來源與授權</a></p>
  </div>
</footer>
</html>
`;

export function pages() {
  const [chinese, english] = read('PRIVACY.md').split('**English**');
  const [, about] = read('README.zh-TW.md').split('## 資料來源與授權\n');
  const sources = about.trim().split(/\n{2,}/).slice(1).join('\n\n'); // the first paragraph is about the files of the repository
  const license = '字典資料採用 CC BY-SA 4.0，其中韓文字典採用 CC BY-SA 2.0 KR，見[授權說明](licenses.txt)。字型採用各自的授權，附在擴充功能的 fonts 資料夾。';
  return {
    'privacy.html': page('隱私權政策', `${toHtml(chinese)}\n<section lang="en">\n${toHtml(`**English**${english}`)}\n</section>`),
    'changelog.html': page('更新紀錄', toHtml(read('CHANGELOG.md').replace('# Changelog', '# 更新紀錄'))),
    'sources.html': page('資料來源與授權', toHtml(`# 資料來源與授權\n\n${license}\n\n${sources}`)),
    'licenses.txt': read('extension/data/LICENSE.txt'),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, content] of Object.entries(pages())) writeFileSync(url(`site/${name}`), content);
}
